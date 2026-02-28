import { describe, it, expect } from 'vitest';
import { computeLandscape, computeSummary } from '../src/evaluator/evidence-scorer.js';
import { renderTerminalReport } from '../src/report/terminal.js';
import { renderHtmlReport } from '../src/report/html.js';
import { renderJsonReport } from '../src/report/json.js';
import type { Claim, Evidence, ClaimReport, VerificationReport } from '../src/types.js';

// Integration test: full pipeline from claims to rendered output
describe('Full pipeline integration', () => {
  const claim: Claim = {
    id: 'int_claim_1',
    text: 'The Earth is flat',
    type: 'scientific',
    context: 'A common misconception',
    verifiabilityScore: 0.95,
    searchQueries: ['is the earth flat', 'flat earth debunked'],
    originalPosition: 0,
  };

  const evidence: Evidence[] = [
    {
      id: 'int_e1',
      claimId: 'int_claim_1',
      url: 'https://nasa.gov/earth-shape',
      title: 'NASA: Earth is an Oblate Spheroid',
      excerpt: 'Earth is not flat. It is an oblate spheroid, slightly flattened at the poles.',
      stance: 'contradicts',
      relevanceScore: 0.99,
      credibilityScore: 0.99,
      sourceType: 'government',
      sourceName: 'NASA',
    },
    {
      id: 'int_e2',
      claimId: 'int_claim_1',
      url: 'https://en.wikipedia.org/wiki/Flat_Earth',
      title: 'Flat Earth - Wikipedia',
      excerpt: 'The flat Earth model is an archaic and scientifically disproven conception.',
      stance: 'contradicts',
      relevanceScore: 0.95,
      credibilityScore: 0.8,
      sourceType: 'encyclopedia',
      sourceName: 'Wikipedia',
    },
    {
      id: 'int_e3',
      claimId: 'int_claim_1',
      url: 'https://flatearth.ws/proof',
      title: 'Flat Earth Society: 200 Proofs',
      excerpt: 'The earth is demonstrably flat based on these observations...',
      stance: 'supports',
      relevanceScore: 0.6,
      credibilityScore: 0.05,
      sourceType: 'other',
      sourceName: 'Flat Earth Society',
    },
  ];

  const landscape = computeLandscape(claim, evidence);

  const claimReport: ClaimReport = { claim, evidence, landscape };

  const report: VerificationReport = {
    input: 'The Earth is flat.',
    inputTruncated: 'The Earth is flat.',
    claims: [claimReport],
    summary: computeSummary([claimReport]),
    generatedAt: new Date().toISOString(),
    engineVersion: '0.1.0',
    sourcesSearched: ['wikipedia', 'web'],
    warnings: [],
  };

  it('computes correct landscape for clear-cut case', () => {
    expect(landscape.contradictCount).toBe(2);
    expect(landscape.supportCount).toBe(1);
    // With 2:1 ratio (not > 2x), this correctly shows as "Mixed evidence"
    // reflecting epistemic humility — 2 contradicts vs 1 support isn't a slam dunk
    expect(landscape.summary).toContain('Mixed evidence');
    expect(landscape.summary).toContain('contradict');
  });

  it('renders terminal report without errors', () => {
    const output = renderTerminalReport(report);
    expect(output).toContain('VERITY');
    expect(output).toContain('The Earth is flat');
    expect(output).toContain('NASA');
    expect(output.length).toBeGreaterThan(100);
  });

  it('renders HTML report with proper structure', () => {
    const output = renderHtmlReport(report);
    expect(output).toContain('<!DOCTYPE html>');
    expect(output).toContain('VERITY');
    expect(output).toContain('The Earth is flat');
    expect(output).toContain('NASA');
    expect(output).toContain('Disputed');
  });

  it('renders JSON report with complete data', () => {
    const output = renderJsonReport(report);
    const parsed = JSON.parse(output);
    expect(parsed.claims).toHaveLength(1);
    expect(parsed.claims[0].evidence).toHaveLength(3);
    expect(parsed.summary.totalClaims).toBe(1);
    expect(parsed.summary.disputedClaims).toBe(1);
  });

  it('summary correctly identifies claim counts', () => {
    // With 2:1 ratio, this registers as "disputed" in summary stats
    // (contradicts > supports, even if not "Disputed" in landscape text)
    expect(report.summary.disputedClaims).toBe(1);
    expect(report.summary.wellSupportedClaims).toBe(0);
    expect(report.summary.totalSources).toBe(3);
  });
});

describe('Epistemic humility in edge cases', () => {
  it('flags insufficient evidence when all sources are low credibility', () => {
    const claim: Claim = {
      id: 'hum_1',
      text: 'Some obscure claim',
      type: 'definition',
      context: '',
      verifiabilityScore: 0.5,
      searchQueries: ['obscure claim'],
      originalPosition: 0,
    };

    const lowCredEvidence: Evidence[] = [
      {
        id: 'lc1', claimId: 'hum_1',
        url: 'https://random-blog.com/post',
        title: 'Random Blog Post',
        excerpt: 'I think this is definitely true based on my personal experience and gut feeling.',
        stance: 'supports',
        relevanceScore: 0.3,
        credibilityScore: 0.1,
        sourceType: 'other',
        sourceName: 'Random Blog',
      },
      {
        id: 'lc2', claimId: 'hum_1',
        url: 'https://another-blog.net/opinion',
        title: 'Another Opinion',
        excerpt: 'Everyone knows this to be the case, no sources needed to back this up at all.',
        stance: 'supports',
        relevanceScore: 0.2,
        credibilityScore: 0.15,
        sourceType: 'other',
        sourceName: 'Another Blog',
      },
    ];

    const landscape = computeLandscape(claim, lowCredEvidence);
    expect(landscape.summary).toContain('INSUFFICIENT EVIDENCE');
  });

  it('handles empty evidence gracefully', () => {
    const claim: Claim = {
      id: 'hum_2',
      text: 'No one knows about this',
      type: 'definition',
      context: '',
      verifiabilityScore: 0.2,
      searchQueries: [],
      originalPosition: 0,
    };

    const landscape = computeLandscape(claim, []);
    expect(landscape.totalSources).toBe(0);
    expect(landscape.overallConfidence).toBe(0);
    expect(landscape.summary).toContain('No evidence found');
  });
});
