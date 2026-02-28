import type { Evidence, EvidenceStance } from '../types.js';
import { log } from '../utils/logger.js';

const FACTCHECK_API = 'https://factchecktools.googleapis.com/v1alpha1/claims:search';

interface FactCheckClaim {
  text: string;
  claimant: string;
  claimReview: Array<{
    publisher: { name: string; site: string };
    url: string;
    title: string;
    textualRating: string;
    languageCode: string;
  }>;
}

export async function searchFactChecks(
  query: string,
  claimId: string,
  apiKey?: string,
  maxResults: number = 3
): Promise<Evidence[]> {
  log.debug(`Fact check search: "${query}"`);

  // Without an API key, skip this source gracefully
  if (!apiKey) {
    log.debug('No Google Fact Check API key, skipping...');
    return [];
  }

  try {
    const params = new URLSearchParams({
      query,
      key: apiKey,
      pageSize: String(maxResults),
      languageCode: 'en',
    });

    const response = await fetch(`${FACTCHECK_API}?${params}`);
    if (!response.ok) {
      log.warn(`Fact Check API returned ${response.status}`);
      return [];
    }

    const data = (await response.json()) as { claims?: FactCheckClaim[] };
    const claims = data.claims ?? [];

    return claims.flatMap((claim, i) =>
      claim.claimReview.map((review, j) => ({
        id: `fc_${claimId}_${i}_${j}`,
        claimId,
        url: review.url,
        title: `${review.publisher.name}: ${review.title}`,
        excerpt: `Claim: "${claim.text}" — Rating: ${review.textualRating}`,
        stance: ratingToStance(review.textualRating),
        relevanceScore: Math.max(0.5, 1 - i * 0.1),
        credibilityScore: 0.9, // Fact-check organizations are generally credible
        sourceType: 'factcheck' as const,
        sourceName: review.publisher.name,
      }))
    );
  } catch (err) {
    log.warn(`Fact check search failed: ${err}`);
    return [];
  }
}

function ratingToStance(rating: string): EvidenceStance {
  const lower = rating.toLowerCase();

  if (
    lower.includes('true') ||
    lower.includes('correct') ||
    lower.includes('accurate')
  ) {
    return 'supports';
  }

  if (
    lower.includes('false') ||
    lower.includes('wrong') ||
    lower.includes('incorrect') ||
    lower.includes('pants on fire') ||
    lower.includes('misleading') ||
    lower.includes('mostly false')
  ) {
    return 'contradicts';
  }

  if (
    lower.includes('mixed') ||
    lower.includes('half') ||
    lower.includes('partly')
  ) {
    return 'neutral';
  }

  return 'neutral';
}
