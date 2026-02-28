import type { VerityConfig } from '../types.js';

const DEFAULT_CONFIG: VerityConfig = {
  maxClaims: 10,
  sources: [
    { name: 'wikipedia', enabled: true, maxResults: 3 },
    { name: 'semantic-scholar', enabled: true, maxResults: 3 },
    { name: 'web', enabled: true, maxResults: 5 },
    { name: 'factcheck', enabled: true, maxResults: 3 },
  ],
  llmProvider: {
    provider: 'anthropic',
    apiKey: process.env.ANTHROPIC_API_KEY ?? '',
    model: 'claude-sonnet-4-20250514',
  },
  outputFormat: 'terminal',
  verbose: false,
};

export function getConfig(overrides?: Partial<VerityConfig>): VerityConfig {
  const config = { ...DEFAULT_CONFIG, ...overrides };

  // Check for API keys from environment
  if (!config.llmProvider.apiKey) {
    if (process.env.ANTHROPIC_API_KEY) {
      config.llmProvider = {
        ...config.llmProvider,
        provider: 'anthropic',
        apiKey: process.env.ANTHROPIC_API_KEY,
      };
    } else if (process.env.OPENAI_API_KEY) {
      config.llmProvider = {
        ...config.llmProvider,
        provider: 'openai',
        apiKey: process.env.OPENAI_API_KEY,
        model: 'gpt-4o-mini',
      };
    }
  }

  return config;
}

export function validateConfig(config: VerityConfig): string[] {
  const errors: string[] = [];

  if (!config.llmProvider.apiKey) {
    errors.push(
      'No LLM API key found. Set ANTHROPIC_API_KEY or OPENAI_API_KEY environment variable.'
    );
  }

  if (config.maxClaims < 1 || config.maxClaims > 50) {
    errors.push('maxClaims must be between 1 and 50');
  }

  return errors;
}
