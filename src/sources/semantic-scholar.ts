import type { Evidence } from '../types.js';
import { log } from '../utils/logger.js';

const S2_API = 'https://api.semanticscholar.org/graph/v1';

interface S2Paper {
  paperId: string;
  title: string;
  abstract: string | null;
  year: number | null;
  citationCount: number;
  url: string;
  venue: string | null;
}

export async function searchSemanticScholar(
  query: string,
  claimId: string,
  maxResults: number = 3
): Promise<Evidence[]> {
  log.debug(`Semantic Scholar search: "${query}"`);

  try {
    const params = new URLSearchParams({
      query,
      limit: String(maxResults),
      fields: 'title,abstract,year,citationCount,url,venue',
    });

    const response = await fetch(`${S2_API}/paper/search?${params}`, {
      headers: { 'Accept': 'application/json' },
    });

    if (!response.ok) {
      if (response.status === 429) {
        log.warn('Semantic Scholar rate limited, skipping...');
        return [];
      }
      log.warn(`Semantic Scholar API returned ${response.status}`);
      return [];
    }

    const data = (await response.json()) as { data?: S2Paper[] };
    const papers = data.data ?? [];

    return papers.map((paper, i) => {
      // Higher citation count = higher credibility
      const citationBoost = Math.min(0.3, (paper.citationCount || 0) / 1000);
      const credibility = Math.min(1, 0.7 + citationBoost);

      return {
        id: `s2_${claimId}_${i}`,
        claimId,
        url: paper.url || `https://www.semanticscholar.org/paper/${paper.paperId}`,
        title: paper.title,
        excerpt: paper.abstract
          ? paper.abstract.slice(0, 300) + (paper.abstract.length > 300 ? '...' : '')
          : 'No abstract available',
        stance: 'neutral' as const,
        relevanceScore: Math.max(0.3, 1 - i * 0.15),
        credibilityScore: credibility,
        sourceType: 'academic' as const,
        sourceName: paper.venue || 'Semantic Scholar',
        publishedDate: paper.year ? String(paper.year) : undefined,
      };
    });
  } catch (err) {
    log.warn(`Semantic Scholar search failed: ${err}`);
    return [];
  }
}
