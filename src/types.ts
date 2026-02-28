// ═══════════════════════════════════════════════════════════════
// Verity — Core Type Definitions
// ═══════════════════════════════════════════════════════════════

/** The type of factual claim extracted from text */
export type ClaimType =
  | 'statistical'   // Numbers, percentages, data points
  | 'causal'        // X causes Y, X leads to Y
  | 'quote'         // Attributed statements
  | 'historical'    // Events, dates, historical facts
  | 'scientific'    // Scientific findings, natural phenomena
  | 'definition'    // What something is or means
  | 'comparative'   // X is bigger/better/more than Y
  | 'predictive';   // Future claims, forecasts

/** A single factual claim extracted from input text */
export interface Claim {
  id: string;
  text: string;
  type: ClaimType;
  context: string;
  verifiabilityScore: number;
  searchQueries: string[];
  originalPosition: number;
}

/** Where evidence came from */
export type SourceType =
  | 'academic'
  | 'news'
  | 'factcheck'
  | 'encyclopedia'
  | 'government'
  | 'other';

/** The stance a piece of evidence takes toward a claim */
export type EvidenceStance =
  | 'supports'
  | 'contradicts'
  | 'neutral'
  | 'insufficient';

/** A single piece of evidence found for a claim */
export interface Evidence {
  id: string;
  claimId: string;
  url: string;
  title: string;
  excerpt: string;
  stance: EvidenceStance;
  relevanceScore: number;
  credibilityScore: number;
  sourceType: SourceType;
  sourceName: string;
  publishedDate?: string;
}

/** The evidence landscape for a single claim */
export interface VerdictLandscape {
  supportCount: number;
  contradictCount: number;
  neutralCount: number;
  totalSources: number;
  overallConfidence: number;
  summary: string;
}

/** Full report for a single claim */
export interface ClaimReport {
  claim: Claim;
  evidence: Evidence[];
  landscape: VerdictLandscape;
}

/** Summary statistics for the entire report */
export interface ReportSummary {
  totalClaims: number;
  totalSources: number;
  wellSupportedClaims: number;
  disputedClaims: number;
  unverifiableClaims: number;
  averageConfidence: number;
}

/** The complete verification report */
export interface VerificationReport {
  input: string;
  inputTruncated: string;
  claims: ClaimReport[];
  summary: ReportSummary;
  generatedAt: string;
  engineVersion: string;
  sourcesSearched: string[];
  warnings: string[];
}

/** Configuration for the verification engine */
export interface VerityConfig {
  maxClaims: number;
  sources: SourceConfig[];
  llmProvider: LLMProviderConfig;
  outputFormat: 'terminal' | 'html' | 'json';
  verbose: boolean;
}

export interface SourceConfig {
  name: string;
  enabled: boolean;
  apiKey?: string;
  maxResults: number;
}

export interface LLMProviderConfig {
  provider: 'anthropic' | 'openai';
  apiKey: string;
  model: string;
}

/** Events emitted during verification for progress tracking */
export type VerityEvent =
  | { type: 'extracting'; text: string }
  | { type: 'claims_found'; count: number }
  | { type: 'searching_claim'; claimIndex: number; claimText: string }
  | { type: 'source_result'; claimIndex: number; sourceName: string; resultCount: number }
  | { type: 'evaluating'; claimIndex: number }
  | { type: 'complete'; report: VerificationReport }
  | { type: 'error'; message: string };

export type VerityEventHandler = (event: VerityEvent) => void;
