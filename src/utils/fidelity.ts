/**
 * Claim Fidelity — checks if extracted claims faithfully represent the input text.
 * Prevents the dangerous case where the LLM extracts a different claim than what was written.
 */

/**
 * Compute a simple token overlap (Jaccard similarity) between two strings.
 */
function tokenize(text: string): Set<string> {
  return new Set(
    text
      .toLowerCase()
      .replace(/[^\w\s]/g, '')
      .split(/\s+/)
      .filter((t) => t.length > 2) // Ignore very short tokens
  );
}

function jaccardSimilarity(a: Set<string>, b: Set<string>): number {
  const intersection = new Set([...a].filter((x) => b.has(x)));
  const union = new Set([...a, ...b]);
  if (union.size === 0) return 0;
  return intersection.size / union.size;
}

export interface FidelityResult {
  similarity: number; // 0-1
  faithful: boolean; // true if similarity is above threshold
  warning?: string;
}

/**
 * Check if an extracted claim is faithful to a portion of the original input.
 * Uses token overlap as a heuristic. Low overlap = the LLM may have rewritten the claim.
 */
export function checkClaimFidelity(
  originalInput: string,
  extractedClaimText: string,
  threshold: number = 0.15 // Intentionally low — claims are rephrased by nature
): FidelityResult {
  const inputTokens = tokenize(originalInput);
  const claimTokens = tokenize(extractedClaimText);

  const similarity = jaccardSimilarity(inputTokens, claimTokens);

  if (similarity < threshold) {
    return {
      similarity,
      faithful: false,
      warning: `Low fidelity: extracted claim may not faithfully represent the input (overlap: ${(similarity * 100).toFixed(0)}%). Verify the extracted claim matches the original text.`,
    };
  }

  return { similarity, faithful: true };
}

/**
 * Check if a claim contains temporal cues that make it time-sensitive.
 */
export function detectTemporalSensitivity(
  claimText: string
): { timeSensitive: boolean; cues: string[] } {
  const temporalCues = [
    'currently', 'now', 'today', 'this year', 'this month',
    'recent', 'recently', 'latest', 'as of', 'in 2024',
    'in 2025', 'in 2026', 'present', 'still', 'ongoing',
  ];

  const lower = claimText.toLowerCase();
  const foundCues = temporalCues.filter((cue) => lower.includes(cue));

  return {
    timeSensitive: foundCues.length > 0,
    cues: foundCues,
  };
}
