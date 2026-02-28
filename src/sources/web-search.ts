import type { Evidence, SourceType } from '../types.js';
import { log } from '../utils/logger.js';

// Use DuckDuckGo Instant Answer API (free, no key needed) as primary
// with Brave Search as optional upgrade
const DDG_API = 'https://api.duckduckgo.com/';

interface DDGResult {
  Abstract: string;
  AbstractText: string;
  AbstractSource: string;
  AbstractURL: string;
  Heading: string;
  RelatedTopics: Array<{
    Text: string;
    FirstURL: string;
    Result: string;
  }>;
}

export async function searchWeb(
  query: string,
  claimId: string,
  maxResults: number = 5,
  braveApiKey?: string
): Promise<Evidence[]> {
  log.debug(`Web search: "${query}"`);

  // Try Brave Search first if key is available
  if (braveApiKey) {
    const braveResults = await searchBrave(query, claimId, maxResults, braveApiKey);
    if (braveResults.length > 0) return braveResults;
  }

  // Fall back to DuckDuckGo
  return searchDuckDuckGo(query, claimId, maxResults);
}

async function searchDuckDuckGo(
  query: string,
  claimId: string,
  maxResults: number
): Promise<Evidence[]> {
  try {
    const params = new URLSearchParams({
      q: query,
      format: 'json',
      no_redirect: '1',
      no_html: '1',
      skip_disambig: '1',
    });

    const response = await fetch(`${DDG_API}?${params}`);
    if (!response.ok) {
      log.warn(`DuckDuckGo API returned ${response.status}`);
      return [];
    }

    const data = (await response.json()) as DDGResult;
    const evidence: Evidence[] = [];

    // Add abstract if available
    if (data.AbstractText && data.AbstractURL) {
      evidence.push({
        id: `ddg_${claimId}_abstract`,
        claimId,
        url: data.AbstractURL,
        title: data.Heading || data.AbstractSource,
        excerpt: data.AbstractText.slice(0, 300),
        stance: 'neutral' as const,
        relevanceScore: 0.8,
        credibilityScore: guessCredibility(data.AbstractSource),
        sourceType: guessSourceType(data.AbstractSource),
        sourceName: data.AbstractSource || 'DuckDuckGo',
      });
    }

    // Add related topics
    for (const topic of data.RelatedTopics.slice(0, maxResults - evidence.length)) {
      if (topic.Text && topic.FirstURL) {
        evidence.push({
          id: `ddg_${claimId}_${evidence.length}`,
          claimId,
          url: topic.FirstURL,
          title: topic.Text.split(' - ')[0] || topic.Text.slice(0, 80),
          excerpt: topic.Text.slice(0, 300),
          stance: 'neutral' as const,
          relevanceScore: 0.6,
          credibilityScore: 0.5,
          sourceType: 'other' as const,
          sourceName: 'DuckDuckGo',
        });
      }
    }

    return evidence.slice(0, maxResults);
  } catch (err) {
    log.warn(`DuckDuckGo search failed: ${err}`);
    return [];
  }
}

interface BraveSearchResult {
  web?: {
    results: Array<{
      title: string;
      url: string;
      description: string;
      age?: string;
    }>;
  };
}

async function searchBrave(
  query: string,
  claimId: string,
  maxResults: number,
  apiKey: string
): Promise<Evidence[]> {
  try {
    const params = new URLSearchParams({
      q: query,
      count: String(maxResults),
    });

    const response = await fetch(`https://api.search.brave.com/res/v1/web/search?${params}`, {
      headers: {
        'Accept': 'application/json',
        'X-Subscription-Token': apiKey,
      },
    });

    if (!response.ok) {
      log.warn(`Brave Search API returned ${response.status}`);
      return [];
    }

    const data = (await response.json()) as BraveSearchResult;
    const results = data.web?.results ?? [];

    return results.map((result, i) => ({
      id: `brave_${claimId}_${i}`,
      claimId,
      url: result.url,
      title: result.title,
      excerpt: result.description,
      stance: 'neutral' as const,
      relevanceScore: Math.max(0.3, 1 - i * 0.12),
      credibilityScore: guessCredibility(result.url),
      sourceType: guessSourceType(result.url),
      sourceName: new URL(result.url).hostname.replace('www.', ''),
      publishedDate: result.age,
    }));
  } catch (err) {
    log.warn(`Brave search failed: ${err}`);
    return [];
  }
}

function guessSourceType(source: string): SourceType {
  const lower = source.toLowerCase();
  if (lower.includes('wikipedia') || lower.includes('britannica'))
    return 'encyclopedia';
  if (lower.includes('.gov') || lower.includes('government'))
    return 'government';
  if (lower.includes('.edu') || lower.includes('university') || lower.includes('journal'))
    return 'academic';
  if (
    lower.includes('reuters') ||
    lower.includes('apnews') ||
    lower.includes('bbc') ||
    lower.includes('nyt')
  )
    return 'news';
  return 'other';
}

function guessCredibility(source: string): number {
  const lower = source.toLowerCase();
  if (lower.includes('.gov')) return 0.9;
  if (lower.includes('.edu')) return 0.85;
  if (lower.includes('wikipedia') || lower.includes('britannica')) return 0.8;
  if (
    lower.includes('reuters') ||
    lower.includes('apnews') ||
    lower.includes('bbc')
  )
    return 0.85;
  if (lower.includes('blog') || lower.includes('medium')) return 0.4;
  return 0.5;
}
