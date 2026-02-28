import type { Claim, Evidence, SourceConfig } from '../types.js';
import { searchWikipedia } from './wikipedia.js';
import { searchSemanticScholar } from './semantic-scholar.js';
import { searchFactChecks } from './factcheck.js';
import { searchWeb } from './web-search.js';
import { log } from '../utils/logger.js';

export interface SearchOptions {
  sources: SourceConfig[];
  factcheckApiKey?: string;
  braveApiKey?: string;
}

/**
 * Search all configured sources in parallel for evidence on a single claim.
 * Uses the claim's searchQueries to cast a wide net.
 */
export async function searchForEvidence(
  claim: Claim,
  options: SearchOptions
): Promise<Evidence[]> {
  const { sources } = options;
  const allEvidence: Evidence[] = [];

  // Use the primary claim text and first search query
  const primaryQuery = claim.searchQueries[0] || claim.text;
  const secondaryQuery = claim.searchQueries[1] || claim.text;

  const searchPromises: Promise<Evidence[]>[] = [];

  for (const source of sources) {
    if (!source.enabled) continue;

    switch (source.name) {
      case 'wikipedia':
        searchPromises.push(
          searchWikipedia(primaryQuery, claim.id, source.maxResults)
        );
        break;

      case 'semantic-scholar':
        searchPromises.push(
          searchSemanticScholar(primaryQuery, claim.id, source.maxResults)
        );
        break;

      case 'factcheck':
        searchPromises.push(
          searchFactChecks(primaryQuery, claim.id, options.factcheckApiKey, source.maxResults)
        );
        break;

      case 'web':
        // Search with both primary and secondary queries
        searchPromises.push(
          searchWeb(primaryQuery, claim.id, Math.ceil(source.maxResults / 2), options.braveApiKey)
        );
        searchPromises.push(
          searchWeb(secondaryQuery, claim.id, Math.floor(source.maxResults / 2), options.braveApiKey)
        );
        break;
    }
  }

  // Run all searches in parallel
  const results = await Promise.allSettled(searchPromises);

  for (const result of results) {
    if (result.status === 'fulfilled') {
      allEvidence.push(...result.value);
    } else {
      log.warn(`Search source failed: ${result.reason}`);
    }
  }

  // Deduplicate by URL
  const seen = new Set<string>();
  const deduplicated = allEvidence.filter((e) => {
    if (seen.has(e.url)) return false;
    seen.add(e.url);
    return true;
  });

  log.info(
    `Found ${deduplicated.length} unique sources for claim: "${claim.text.slice(0, 60)}..."`
  );

  return deduplicated;
}

/**
 * Search for evidence on all claims in parallel.
 */
export async function searchAllClaims(
  claims: Claim[],
  options: SearchOptions,
  onProgress?: (claimIndex: number, resultCount: number) => void
): Promise<Map<string, Evidence[]>> {
  const evidenceMap = new Map<string, Evidence[]>();

  // Search all claims in parallel (with concurrency limit)
  const CONCURRENCY = 3;
  const chunks: Claim[][] = [];
  for (let i = 0; i < claims.length; i += CONCURRENCY) {
    chunks.push(claims.slice(i, i + CONCURRENCY));
  }

  for (const chunk of chunks) {
    const results = await Promise.all(
      chunk.map(async (claim, i) => {
        const evidence = await searchForEvidence(claim, options);
        const globalIndex = claims.indexOf(claim);
        onProgress?.(globalIndex, evidence.length);
        return { claimId: claim.id, evidence };
      })
    );

    for (const { claimId, evidence } of results) {
      evidenceMap.set(claimId, evidence);
    }
  }

  return evidenceMap;
}
