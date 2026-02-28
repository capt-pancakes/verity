import { describe, it, expect } from 'vitest';
import { computeLandscape, computeSummary } from '../src/evaluator/evidence-scorer.js';
import type { Claim, Evidence, ClaimReport } from '../src/types.js';

function makeClaim(overrides?: Partial<Claim>): Claim {
  return {
    id: 'test_claim',
    text: 'Test claim',
    type: 'statistical',
    context: 'test',
    verifiabilityScore: 0.8,
    searchQueries: ['test'],
    originalPosition: 0,
    ...overrides,
  };
}

function makeEvidence(overrides?: Partial<Evidence>): Evidence {
  return {
    id: 'test_evidence',
    claimId: 'test_claim',
    url: 'https://example.com/article',
    title: 'Test Article',
    excerpt: 'This is a test excerpt with enough content to pass the substantive check easily.',
    stance: 'neutral',
    relevanceScore: 0.8,
    credibilityScore: 0.7,
    sourceType: 'news',
    sourceName: 'Example News',
    ...overrides,
  };
}

describe('computeLandscape', () => {
  it('returns insufficient evidence when no evidence exists', () => {
    const claim = makeClaim();
    const landscape = computeLandscape(claim, []);
    expect(landscape.totalSources).toBe(0);
    expect(landscape.overallConfidence).toBe(0);
    expect(landscape.summary).toContain('No evidence found');
  });

  it('correctly counts supports and contradicts', () => {
    const claim = makeClaim();
    const evidence = [
      makeEvidence({ id: 'e1', stance: 'supports', url: 'https://a.com/1' }),
      makeEvidence({ id: 'e2', stance: 'supports', url: 'https://b.com/1' }),
      makeEvidence({ id: 'e3', stance: 'contradicts', url: 'https://c.com/1' }),
    ];
    const landscape = computeLandscape(claim, evidence);
    expect(landscape.supportCount).toBe(2);
    expect(landscape.contradictCount).toBe(1);
    expect(landscape.totalSources).toBe(3);
  });

  it('flags disputed claims when contradictions outnumber supports', () => {
    const claim = makeClaim();
    const evidence = [
      makeEvidence({ id: 'e1', stance: 'contradicts', url: 'https://a.com/1' }),
      makeEvidence({ id: 'e2', stance: 'contradicts', url: 'https://b.com/1' }),
      makeEvidence({ id: 'e3', stance: 'contradicts', url: 'https://c.com/1' }),
    ];
    const landscape = computeLandscape(claim, evidence);
    expect(landscape.summary).toContain('Disputed');
  });

  it('applies penalty when sources share the same domain', () => {
    const claim = makeClaim();
    const sameDomaEvidence = [
      makeEvidence({ id: 'e1', stance: 'supports', url: 'https://example.com/a' }),
      makeEvidence({ id: 'e2', stance: 'supports', url: 'https://example.com/b' }),
      makeEvidence({ id: 'e3', stance: 'supports', url: 'https://example.com/c' }),
      makeEvidence({ id: 'e4', stance: 'supports', url: 'https://example.com/d' }),
    ];
    const diverseEvidence = [
      makeEvidence({ id: 'e5', stance: 'supports', url: 'https://a.com/1' }),
      makeEvidence({ id: 'e6', stance: 'supports', url: 'https://b.com/1' }),
      makeEvidence({ id: 'e7', stance: 'supports', url: 'https://c.com/1' }),
      makeEvidence({ id: 'e8', stance: 'supports', url: 'https://d.com/1' }),
    ];

    const sameDomainLandscape = computeLandscape(claim, sameDomaEvidence);
    const diverseLandscape = computeLandscape(claim, diverseEvidence);

    // Diverse sources should have higher confidence than correlated sources
    expect(diverseLandscape.overallConfidence).toBeGreaterThan(
      sameDomainLandscape.overallConfidence
    );
  });

  it('flags insufficient evidence for low-credibility sources', () => {
    const claim = makeClaim();
    const evidence = [
      makeEvidence({ id: 'e1', credibilityScore: 0.1, url: 'https://a.com/1' }),
      makeEvidence({ id: 'e2', credibilityScore: 0.2, url: 'https://b.com/1' }),
    ];
    const landscape = computeLandscape(claim, evidence);
    expect(landscape.summary).toContain('INSUFFICIENT EVIDENCE');
  });

  it('warns when only a single source domain is found', () => {
    const claim = makeClaim();
    const evidence = [
      makeEvidence({
        id: 'e1',
        stance: 'supports',
        url: 'https://only-source.com/a',
        credibilityScore: 0.8,
      }),
    ];
    const landscape = computeLandscape(claim, evidence);
    expect(landscape.summary).toContain('single source domain');
  });
});

describe('computeSummary', () => {
  it('computes correct summary statistics', () => {
    const reports: ClaimReport[] = [
      {
        claim: makeClaim({ id: 'c1' }),
        evidence: [
          makeEvidence({ id: 'e1', stance: 'supports', url: 'https://a.com' }),
          makeEvidence({ id: 'e2', stance: 'supports', url: 'https://b.com' }),
          makeEvidence({ id: 'e3', stance: 'supports', url: 'https://c.com' }),
        ],
        landscape: computeLandscape(makeClaim({ id: 'c1' }), [
          makeEvidence({ id: 'e1', stance: 'supports', url: 'https://a.com' }),
          makeEvidence({ id: 'e2', stance: 'supports', url: 'https://b.com' }),
          makeEvidence({ id: 'e3', stance: 'supports', url: 'https://c.com' }),
        ]),
      },
      {
        claim: makeClaim({ id: 'c2' }),
        evidence: [],
        landscape: computeLandscape(makeClaim({ id: 'c2' }), []),
      },
    ];

    const summary = computeSummary(reports);
    expect(summary.totalClaims).toBe(2);
    expect(summary.totalSources).toBe(3);
    expect(summary.wellSupportedClaims).toBe(1);
    expect(summary.unverifiableClaims).toBe(1);
  });
});
