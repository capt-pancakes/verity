/**
 * Safety gate — prevents Verity from being used as a harassment tool.
 * Detects when input appears to target a private individual with allegations.
 */

const ALLEGATION_KEYWORDS = [
  'accused', 'alleged', 'arrested', 'charged', 'convicted',
  'fraud', 'scam', 'abuse', 'abused', 'raped', 'assaulted',
  'stole', 'stealing', 'corrupt', 'criminal', 'predator',
  'harass', 'harassment', 'molest', 'trafficking',
];

const NAME_PATTERN = /\b[A-Z][a-z]+\s+[A-Z][a-z]+(?:\s+[A-Z][a-z]+)?\b/g;

export interface SafetyCheckResult {
  safe: boolean;
  reason?: string;
  detectedNames: string[];
  detectedAllegations: string[];
}

export function checkSafety(inputText: string): SafetyCheckResult {
  const lower = inputText.toLowerCase();

  // Detect potential person names (heuristic: two+ capitalized words)
  const nameMatches = inputText.match(NAME_PATTERN) || [];
  // Filter out common non-name phrases
  const commonPhrases = new Set([
    'United States', 'United Kingdom', 'New York', 'Los Angeles',
    'San Francisco', 'Great Wall', 'White House', 'Supreme Court',
    'North America', 'South America', 'New Zealand', 'Saudi Arabia',
    'World Health', 'Red Cross', 'Wall Street',
  ]);
  const potentialNames = nameMatches.filter((n) => !commonPhrases.has(n));

  // Detect allegation keywords
  const foundAllegations = ALLEGATION_KEYWORDS.filter((kw) =>
    lower.includes(kw)
  );

  // Safety gate: names + allegations = potential harassment
  if (potentialNames.length > 0 && foundAllegations.length > 0) {
    return {
      safe: false,
      reason: `Input appears to target individual(s) (${potentialNames.join(', ')}) with allegation keywords (${foundAllegations.join(', ')}). Verity is not designed for investigating individuals. Use --allow-people to override.`,
      detectedNames: potentialNames,
      detectedAllegations: foundAllegations,
    };
  }

  return {
    safe: true,
    detectedNames: potentialNames,
    detectedAllegations: foundAllegations,
  };
}

export const SAFETY_BANNER =
  'Verity is designed for verifying public factual claims. ' +
  'Do not use for targeted allegations about private individuals.';
