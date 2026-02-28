import type { Evidence } from '../types.js';
import { log } from '../utils/logger.js';

const WIKIPEDIA_API = 'https://en.wikipedia.org/w/api.php';

interface WikiSearchResult {
  title: string;
  snippet: string;
  pageid: number;
}

export async function searchWikipedia(
  query: string,
  claimId: string,
  maxResults: number = 3
): Promise<Evidence[]> {
  log.debug(`Wikipedia search: "${query}"`);

  try {
    const params = new URLSearchParams({
      action: 'query',
      list: 'search',
      srsearch: query,
      srlimit: String(maxResults),
      srprop: 'snippet',
      format: 'json',
      origin: '*',
    });

    const response = await fetch(`${WIKIPEDIA_API}?${params}`);
    if (!response.ok) {
      log.warn(`Wikipedia API returned ${response.status}`);
      return [];
    }

    const data = (await response.json()) as {
      query?: { search: WikiSearchResult[] };
    };

    const results = data.query?.search ?? [];

    return results.map((result, i) => ({
      id: `wiki_${claimId}_${i}`,
      claimId,
      url: `https://en.wikipedia.org/wiki/${encodeURIComponent(result.title.replace(/ /g, '_'))}`,
      title: result.title,
      excerpt: stripHtml(result.snippet),
      stance: 'neutral' as const,
      relevanceScore: Math.max(0.3, 1 - i * 0.2),
      credibilityScore: 0.8,
      sourceType: 'encyclopedia' as const,
      sourceName: 'Wikipedia',
    }));
  } catch (err) {
    log.warn(`Wikipedia search failed: ${err}`);
    return [];
  }
}

function stripHtml(html: string): string {
  return html
    .replace(/<[^>]*>/g, '')
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&#039;/g, "'");
}
