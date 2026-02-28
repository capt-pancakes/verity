import type {
  VerificationReport,
  VerityConfig,
  VerityEventHandler,
} from './types.js';
import { extractClaims } from './extractor/claim-extractor.js';
import { searchAllClaims } from './sources/source-manager.js';
import {
  buildClaimReports,
  computeSummary,
} from './evaluator/evidence-scorer.js';
import { getConfig, validateConfig } from './utils/config.js';
import { checkSafety } from './utils/safety.js';
import { checkClaimFidelity, detectTemporalSensitivity } from './utils/fidelity.js';

export type { VerificationReport, VerityConfig } from './types.js';
export { checkSafety } from './utils/safety.js';

/**
 * Verity — Open-Source Claim Verification Engine
 *
 * Takes any text and produces a structured verification report showing
 * the evidence landscape for each factual claim found.
 *
 * @example
 * ```ts
 * import { verify } from 'verity';
 *
 * const report = await verify("The Great Wall of China is visible from space");
 * console.log(report.claims[0].landscape.summary);
 * ```
 */
export async function verify(
  inputText: string,
  configOverrides?: Partial<VerityConfig>,
  onEvent?: VerityEventHandler
): Promise<VerificationReport> {
  const config = getConfig(configOverrides);

  // Validate config
  const errors = validateConfig(config);
  if (errors.length > 0) {
    throw new Error(`Configuration errors:\n${errors.join('\n')}`);
  }

  const warnings: string[] = [];
  const sourcesSearched: string[] = [];

  // Step 1: Extract claims
  onEvent?.({ type: 'extracting', text: inputText.slice(0, 100) });

  const claims = await extractClaims(
    inputText,
    config.llmProvider,
    config.maxClaims
  );

  onEvent?.({ type: 'claims_found', count: claims.length });

  if (claims.length === 0) {
    warnings.push('No verifiable claims found in the input text.');
  }

  // Step 1b: Claim fidelity + temporal sensitivity checks
  for (const claim of claims) {
    const fidelity = checkClaimFidelity(inputText, claim.text);
    if (!fidelity.faithful) {
      warnings.push(
        `Claim "${claim.text.slice(0, 50)}..." — ${fidelity.warning}`
      );
    }

    const temporal = detectTemporalSensitivity(claim.text);
    if (temporal.timeSensitive) {
      warnings.push(
        `Claim "${claim.text.slice(0, 50)}..." appears time-sensitive (cues: ${temporal.cues.join(', ')}). Evidence may be outdated.`
      );
    }
  }

  // Step 2: Search for evidence across all sources
  for (const source of config.sources) {
    if (source.enabled) sourcesSearched.push(source.name);
  }

  const evidenceMap = await searchAllClaims(
    claims,
    {
      sources: config.sources,
      factcheckApiKey: process.env.GOOGLE_FACTCHECK_API_KEY,
      braveApiKey: process.env.BRAVE_SEARCH_API_KEY,
    },
    (claimIndex, resultCount) => {
      const claim = claims[claimIndex];
      onEvent?.({
        type: 'searching_claim',
        claimIndex,
        claimText: claim.text,
      });
    }
  );

  // Step 3: Evaluate evidence and build reports
  const claimReports = await buildClaimReports(
    claims,
    evidenceMap,
    config.llmProvider,
    (claimIndex) => {
      onEvent?.({ type: 'evaluating', claimIndex });
    }
  );

  // Step 4: Compute summary
  const summary = computeSummary(claimReports);

  // Check for gaps
  const noApiSources = config.sources.filter(
    (s) => s.enabled && s.name === 'factcheck' && !process.env.GOOGLE_FACTCHECK_API_KEY
  );
  if (noApiSources.length > 0) {
    warnings.push(
      'Google Fact Check API key not set. Set GOOGLE_FACTCHECK_API_KEY for additional fact-check results.'
    );
  }
  if (!process.env.BRAVE_SEARCH_API_KEY) {
    warnings.push(
      'Brave Search API key not set. Using DuckDuckGo (limited results). Set BRAVE_SEARCH_API_KEY for better web search.'
    );
  }

  const report: VerificationReport = {
    input: inputText,
    inputTruncated:
      inputText.length > 200
        ? inputText.slice(0, 200) + '...'
        : inputText,
    claims: claimReports,
    summary,
    generatedAt: new Date().toISOString(),
    engineVersion: '0.1.0',
    sourcesSearched,
    warnings,
  };

  onEvent?.({ type: 'complete', report });

  return report;
}
