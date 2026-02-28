import type { Claim, ClaimType, LLMProviderConfig } from '../types.js';
import { log } from '../utils/logger.js';

const EXTRACTION_PROMPT = `You are a claim extraction engine. Given input text, extract individual factual claims that can be verified against external sources.

For each claim, provide:
- text: The exact claim as a clear, standalone statement
- type: One of: statistical, causal, quote, historical, scientific, definition, comparative, predictive
- context: Brief surrounding context from the original text
- verifiabilityScore: 0-1 rating of how verifiable this claim is (1 = easily checkable fact, 0 = pure opinion)
- searchQueries: 2-3 search queries that would help verify this claim

Rules:
- Only extract FACTUAL claims, not opinions, questions, or subjective statements
- Each claim should be self-contained and understandable without the full text
- Ignore trivial or universally accepted facts ("the sky is blue")
- Focus on claims that are specific, measurable, or attributable
- Maximum {maxClaims} claims

Respond with ONLY a JSON array. No markdown, no explanation. Example:
[
  {
    "text": "Global temperatures have risen 1.1°C since pre-industrial times",
    "type": "statistical",
    "context": "In discussing climate change impacts...",
    "verifiabilityScore": 0.95,
    "searchQueries": ["global temperature rise pre-industrial", "climate change temperature increase data", "IPCC temperature findings"]
  }
]

INPUT TEXT:
{input}`;

interface LLMResponse {
  text: string;
}

async function callLLM(
  prompt: string,
  config: LLMProviderConfig
): Promise<LLMResponse> {
  if (config.provider === 'anthropic') {
    return callAnthropic(prompt, config);
  } else {
    return callOpenAI(prompt, config);
  }
}

async function callAnthropic(
  prompt: string,
  config: LLMProviderConfig
): Promise<LLMResponse> {
  const response = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': config.apiKey,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: config.model,
      max_tokens: 4096,
      messages: [{ role: 'user', content: prompt }],
    }),
  });

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`Anthropic API error (${response.status}): ${error}`);
  }

  const data = (await response.json()) as {
    content: Array<{ type: string; text: string }>;
  };
  const textBlock = data.content.find((b) => b.type === 'text');
  if (!textBlock) throw new Error('No text response from Anthropic');
  return { text: textBlock.text };
}

async function callOpenAI(
  prompt: string,
  config: LLMProviderConfig
): Promise<LLMResponse> {
  const response = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${config.apiKey}`,
    },
    body: JSON.stringify({
      model: config.model,
      messages: [{ role: 'user', content: prompt }],
      max_tokens: 4096,
      temperature: 0.1,
    }),
  });

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`OpenAI API error (${response.status}): ${error}`);
  }

  const data = (await response.json()) as {
    choices: Array<{ message: { content: string } }>;
  };
  return { text: data.choices[0].message.content };
}

function generateId(): string {
  return `claim_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export async function extractClaims(
  inputText: string,
  config: LLMProviderConfig,
  maxClaims: number = 10
): Promise<Claim[]> {
  log.info('Extracting claims from input text...');

  const prompt = EXTRACTION_PROMPT.replace('{maxClaims}', String(maxClaims)).replace(
    '{input}',
    inputText.slice(0, 8000) // Limit input size
  );

  const response = await callLLM(prompt, config);

  let parsed: Array<{
    text: string;
    type: ClaimType;
    context: string;
    verifiabilityScore: number;
    searchQueries: string[];
  }>;

  try {
    // Try to extract JSON from the response (handle markdown code blocks)
    let jsonStr = response.text.trim();
    const jsonMatch = jsonStr.match(/```(?:json)?\s*([\s\S]*?)```/);
    if (jsonMatch) {
      jsonStr = jsonMatch[1].trim();
    }
    parsed = JSON.parse(jsonStr);
  } catch {
    log.error(`Failed to parse LLM response as JSON: ${response.text.slice(0, 200)}`);
    throw new Error('Failed to extract claims — LLM returned invalid JSON');
  }

  if (!Array.isArray(parsed)) {
    throw new Error('Expected array of claims from LLM');
  }

  const claims: Claim[] = parsed.slice(0, maxClaims).map((raw, index) => ({
    id: generateId(),
    text: raw.text,
    type: raw.type || 'definition',
    context: raw.context || '',
    verifiabilityScore: Math.max(0, Math.min(1, raw.verifiabilityScore || 0.5)),
    searchQueries: raw.searchQueries || [raw.text],
    originalPosition: index,
  }));

  log.info(`Extracted ${claims.length} claims`);
  return claims;
}

export { callLLM };
