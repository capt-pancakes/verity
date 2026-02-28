# Verity

**Open-source claim verification engine — show evidence, not verdicts.**

Verity takes any text and produces a structured verification report. For each factual claim it finds, it searches academic databases, the web, Wikipedia, and fact-check organizations, then shows you the *evidence landscape* — what supports the claim, what contradicts it, and what's uncertain.

Verity doesn't tell you what's true. It shows you the evidence and lets you decide.

## Quick Start

```bash
# Install
npm install -g verity

# Set your API key (needed for claim extraction)
export ANTHROPIC_API_KEY=your-key-here
# or
export OPENAI_API_KEY=your-key-here

# Verify a claim
verity check "The Great Wall of China is visible from space"

# Verify a file
verity check article.txt

# Generate an HTML report
verity check article.txt --format html --output report.html

# Pipe from stdin
curl -s https://example.com/article | verity check -
```

## What It Does

```
Input: "Humans only use 10% of their brains"

 ┌──────────────────────────────────────────────────────┐
 │ CLAIM 1: "Humans only use 10% of their brains"      │
 │ Type: Scientific  Verifiability: 9/10                │
 ├──────────────────────────────────────────────────────┤
 │ Evidence Landscape:                                  │
 │ ████████████████████░ Contradicts (8 sources)        │
 │ ██░░░░░░░░░░░░░░░░░░ Supports   (1 source)          │
 │                                                      │
 │ Key Sources:                                         │
 │ ✗ Nature: "neuroimaging shows all areas active"      │
 │ ✗ Scientific American: "a myth"                      │
 │ ✗ Wikipedia: "debunked misconception"                │
 │                                                      │
 │ Disputed claim. 8 sources contradict this claim      │
 │ with only 1 supporting.                              │
 └──────────────────────────────────────────────────────┘
```

## Features

- **Claim Extraction** — LLM-powered extraction of factual claims from any text
- **Multi-Source Search** — Searches Wikipedia, Semantic Scholar, web, and fact-check databases in parallel
- **Evidence Landscape** — Shows what supports/contradicts each claim, not just "true/false"
- **Beautiful Output** — Rich terminal rendering with colors and progress indicators
- **HTML Reports** — Generate shareable, visual reports
- **JSON Output** — Machine-readable output for integration with other tools
- **Extensible** — Use as a CLI tool or import as a TypeScript library

## Source Integrations

| Source | What It Searches | Auth Required |
|--------|-----------------|---------------|
| Wikipedia | Factual, historical, definition claims | No |
| Semantic Scholar | Academic papers (214M+ indexed) | No |
| DuckDuckGo | General web search | No |
| Brave Search | General web search (better quality) | API key |
| Google Fact Check | Verified fact-check organizations | API key |

## Optional API Keys

Verity works with just an LLM API key, but additional keys improve results:

```bash
export BRAVE_SEARCH_API_KEY=your-key    # Better web search results
export GOOGLE_FACTCHECK_API_KEY=your-key # Access to fact-check databases
```

## As a Library

```typescript
import { verify } from 'verity';

const report = await verify("Your text here", {
  maxClaims: 5,
  sources: [
    { name: 'wikipedia', enabled: true, maxResults: 3 },
    { name: 'semantic-scholar', enabled: true, maxResults: 3 },
  ],
});

for (const claim of report.claims) {
  console.log(`Claim: ${claim.claim.text}`);
  console.log(`Evidence: ${claim.landscape.summary}`);
}
```

## Design Philosophy

1. **Evidence, not verdicts** — We show sources, not "true/false"
2. **Local-first** — No cloud service, no accounts, runs on your machine
3. **Transparent** — Every score shows what it's based on
4. **Fast** — Parallel searches with progress indicators
5. **Open** — MIT licensed, fully open source

## License

MIT
