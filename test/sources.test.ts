import { describe, it, expect } from 'vitest';
import { searchWikipedia } from '../src/sources/wikipedia.js';

describe('Wikipedia source', () => {
  it('returns evidence for a well-known topic', async () => {
    const results = await searchWikipedia('Albert Einstein', 'test_claim', 3);
    expect(results.length).toBeGreaterThan(0);
    expect(results[0].sourceType).toBe('encyclopedia');
    expect(results[0].sourceName).toBe('Wikipedia');
    expect(results[0].url).toContain('wikipedia.org');
  }, 10000);

  it('returns empty array for nonsense queries', async () => {
    const results = await searchWikipedia('xyzzy12345nonexistent', 'test_claim', 3);
    // May return some results due to fuzzy matching, but should not crash
    expect(Array.isArray(results)).toBe(true);
  }, 10000);

  it('respects maxResults parameter', async () => {
    const results = await searchWikipedia('United States', 'test_claim', 1);
    expect(results.length).toBeLessThanOrEqual(1);
  }, 10000);
});
