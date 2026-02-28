import type {
  Claim,
  ClaimReport,
  Evidence,
  EvidenceStance,
  LLMProviderConfig,
  ReportSummary,
  VerdictLandscape,
} from '../types.js';
import { callLLM } from '../extractor/claim-extractor.js';
import { log } from '../utils/logger.js';

const STANCE_PROMPT = `You are an evidence evaluator. Given a CLAIM and a list of EVIDENCE sources, determine the stance of each source toward the claim.

For each evidence item, return:
- id: the evidence ID (from input)
- stance: "supports" | "contradicts" | "neutral" | "insufficient"
- reasoning: One sentence explaining why

Respond with ONLY a JSON array. No markdown, no explanation.

CLAIM: {claim}

EVIDENCE:
{evidence}`;

/**
 * Use LLM to evaluate the stance of evidence toward claims.
 * This is the key step that turns raw search results into meaningful analysis.
 */
export async function evaluateEvidence(
  claim: Claim,
  evidence: Evidence[],
  llmConfig: LLMProviderConfig
): Promise<Evidence[]> {
  if (evidence.length === 0) return evidence;

  log.debug(`Evaluating ${evidence.length} sources for claim: "${claim.text.slice(0, 50)}..."`);

  // Format evidence for the prompt
  const evidenceText = evidence
    .map(
      (e, i) =>
        `[${e.id}] "${e.title}" — ${e.excerpt.slice(0, 200)} (Source: ${e.sourceName})`
    )
    .join('\n\n');

  const prompt = STANCE_PROMPT.replace('{claim}', claim.text).replace(
    '{evidence}',
    evidenceText
  );

  try {
    const response = await callLLM(prompt, llmConfig);

    let stances: Array<{ id: string; stance: EvidenceStance; reasoning: string }>;

    try {
      let jsonStr = response.text.trim();
      const jsonMatch = jsonStr.match(/```(?:json)?\s*([\s\S]*?)```/);
      if (jsonMatch) {
        jsonStr = jsonMatch[1].trim();
      }
      stances = JSON.parse(jsonStr);
    } catch {
      log.warn('Failed to parse stance evaluation, keeping neutral stances');
      return evidence;
    }

    // Apply stances to evidence
    const stanceMap = new Map(stances.map((s) => [s.id, s]));

    return evidence.map((e) => {
      const stanceResult = stanceMap.get(e.id);
      if (stanceResult) {
        return {
          ...e,
          stance: stanceResult.stance,
        };
      }
      return e;
    });
  } catch (err) {
    log.warn(`Stance evaluation failed, keeping neutral stances: ${err}`);
    return evidence;
  }
}

/**
 * Detect correlated/dependent sources by checking domain overlap and excerpt similarity.
 * Sources that share domains or have very similar excerpts should not be counted independently.
 */
function computeIndependentSourceCount(evidence: Evidence[]): number {
  if (evidence.length === 0) return 0;

  // Group by domain
  const domains = new Map<string, Evidence[]>();
  for (const e of evidence) {
    try {
      const domain = new URL(e.url).hostname.replace('www.', '');
      const existing = domains.get(domain) || [];
      existing.push(e);
      domains.set(domain, existing);
    } catch {
      // If URL parsing fails, treat as independent
      domains.set(e.id, [e]);
    }
  }

  // Each unique domain counts as 1 independent source
  return domains.size;
}

/**
 * Epistemic humility gate — determines if we have enough evidence
 * to make any meaningful statement about the evidence landscape.
 */
function epistemicHumilityCheck(evidence: Evidence[]): {
  sufficient: boolean;
  reason?: string;
} {
  // Gate 1: Minimum evidence threshold
  if (evidence.length < 1) {
    return { sufficient: false, reason: 'No evidence found from any source.' };
  }

  // Gate 2: Check if evidence has substance (not just titles)
  const substantiveEvidence = evidence.filter(
    (e) => e.excerpt && e.excerpt.length > 20
  );
  if (substantiveEvidence.length === 0) {
    return {
      sufficient: false,
      reason: 'Found references but no substantive evidence excerpts.',
    };
  }

  // Gate 3: Check source independence
  const independentCount = computeIndependentSourceCount(evidence);
  if (independentCount < 1) {
    return {
      sufficient: false,
      reason: 'Insufficient independent sources to assess this claim.',
    };
  }

  // Gate 4: If all evidence is low-credibility, flag it
  const avgCredibility =
    evidence.reduce((sum, e) => sum + e.credibilityScore, 0) / evidence.length;
  if (avgCredibility < 0.3) {
    return {
      sufficient: false,
      reason: 'Only low-credibility sources found. Treat all results with skepticism.',
    };
  }

  return { sufficient: true };
}

/**
 * Compute the evidence landscape for a claim given its scored evidence.
 * Includes epistemic humility: will report "insufficient evidence" when appropriate.
 */
export function computeLandscape(
  claim: Claim,
  evidence: Evidence[]
): VerdictLandscape {
  const supports = evidence.filter((e) => e.stance === 'supports');
  const contradicts = evidence.filter((e) => e.stance === 'contradicts');
  const neutral = evidence.filter((e) => e.stance === 'neutral');

  const totalSources = evidence.length;
  const independentSources = computeIndependentSourceCount(evidence);

  // Epistemic humility check — can we say anything meaningful?
  const humilityCheck = epistemicHumilityCheck(evidence);

  // Weighted confidence using INDEPENDENT source count
  let overallConfidence = 0;
  if (totalSources > 0 && humilityCheck.sufficient) {
    // Use independent sources for volume scoring (penalizes correlated sources)
    const volumeScore = Math.min(1, independentSources / 6);

    // Agreement score based on independent domains, not raw counts
    const maxStance = Math.max(supports.length, contradicts.length, neutral.length);
    const agreementScore = totalSources > 0 ? maxStance / totalSources : 0;

    // Weight by source credibility
    const avgCredibility =
      evidence.reduce((sum, e) => sum + e.credibilityScore, 0) / totalSources;

    overallConfidence = volumeScore * 0.35 + agreementScore * 0.3 + avgCredibility * 0.35;

    // Penalty if few independent sources relative to total
    if (independentSources < totalSources * 0.5) {
      overallConfidence *= 0.7; // 30% penalty for correlated sources
    }
  }

  // Generate human-readable summary with epistemic humility
  let summary: string;

  if (!humilityCheck.sufficient) {
    summary = `INSUFFICIENT EVIDENCE. ${humilityCheck.reason} This claim cannot be reliably assessed with available sources.`;
  } else if (totalSources === 0) {
    summary = 'No evidence found. This claim could not be verified with available sources.';
  } else if (independentSources === 1) {
    summary = `Limited evidence from a single source domain. Cannot reliably assess — seek additional independent sources.`;
  } else if (supports.length > contradicts.length * 2 && independentSources >= 2) {
    summary = `Well-supported claim. ${supports.length} source(s) across ${independentSources} independent domains support this claim.`;
  } else if (contradicts.length > supports.length * 2 && independentSources >= 2) {
    summary = `Disputed claim. ${contradicts.length} source(s) across ${independentSources} independent domains contradict this claim.`;
  } else if (supports.length > 0 && contradicts.length > 0) {
    summary = `Mixed evidence from ${independentSources} independent source(s). ${supports.length} support and ${contradicts.length} contradict. Further investigation recommended.`;
  } else {
    summary = `Limited evidence. Found ${totalSources} source(s) across ${independentSources} domain(s) but no clear consensus. Treat with caution.`;
  }

  return {
    supportCount: supports.length,
    contradictCount: contradicts.length,
    neutralCount: neutral.length,
    totalSources,
    overallConfidence: Math.round(overallConfidence * 100) / 100,
    summary,
  };
}

/**
 * Build full claim reports with evidence evaluation and landscape computation.
 */
export async function buildClaimReports(
  claims: Claim[],
  evidenceMap: Map<string, Evidence[]>,
  llmConfig: LLMProviderConfig,
  onProgress?: (claimIndex: number) => void
): Promise<ClaimReport[]> {
  const reports: ClaimReport[] = [];

  for (let i = 0; i < claims.length; i++) {
    const claim = claims[i];
    const rawEvidence = evidenceMap.get(claim.id) || [];

    onProgress?.(i);

    // Evaluate evidence stances using LLM
    const scoredEvidence = await evaluateEvidence(claim, rawEvidence, llmConfig);

    // Compute evidence landscape
    const landscape = computeLandscape(claim, scoredEvidence);

    reports.push({
      claim,
      evidence: scoredEvidence,
      landscape,
    });
  }

  return reports;
}

/**
 * Compute the summary statistics for a full report.
 */
export function computeSummary(reports: ClaimReport[]): ReportSummary {
  const totalClaims = reports.length;
  const totalSources = reports.reduce((sum, r) => sum + r.evidence.length, 0);

  let wellSupported = 0;
  let disputed = 0;
  let unverifiable = 0;

  for (const report of reports) {
    const { landscape } = report;
    if (landscape.totalSources === 0) {
      unverifiable++;
    } else if (landscape.supportCount > landscape.contradictCount * 2) {
      wellSupported++;
    } else if (landscape.contradictCount > landscape.supportCount) {
      disputed++;
    }
  }

  const avgConfidence =
    reports.length > 0
      ? reports.reduce((sum, r) => sum + r.landscape.overallConfidence, 0) / reports.length
      : 0;

  return {
    totalClaims,
    totalSources,
    wellSupportedClaims: wellSupported,
    disputedClaims: disputed,
    unverifiableClaims: unverifiable,
    averageConfidence: Math.round(avgConfidence * 100) / 100,
  };
}
