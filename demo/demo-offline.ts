/**
 * Verity Offline Demo — Shows the full pipeline with pre-computed results
 *
 * Usage: npx tsx demo/demo-offline.ts
 *
 * No API key needed! This uses pre-computed claims and evidence to demonstrate
 * how Verity works, including the beautiful terminal and HTML output.
 */

import type {
  Claim,
  ClaimReport,
  Evidence,
  VerificationReport,
} from '../src/types.js';
import { computeLandscape } from '../src/evaluator/evidence-scorer.js';
import { renderTerminalReport } from '../src/report/terminal.js';
import { renderHtmlReport } from '../src/report/html.js';
import { writeFileSync } from 'node:fs';
import chalk from 'chalk';
import ora from 'ora';

// Pre-computed claims and evidence for common myths
const DEMO_INPUT = `The Great Wall of China is the only man-made structure visible from space. Einstein failed math in school before becoming the greatest physicist of all time. Humans only use 10% of their brains. Lightning never strikes the same place twice. Goldfish have a 3-second memory span.`;

const DEMO_CLAIMS: Claim[] = [
  {
    id: 'demo_1',
    text: 'The Great Wall of China is the only man-made structure visible from space',
    type: 'scientific',
    context: 'Common claim about the Great Wall',
    verifiabilityScore: 0.95,
    searchQueries: ['great wall china visible space', 'can you see great wall from space NASA'],
    originalPosition: 0,
  },
  {
    id: 'demo_2',
    text: 'Einstein failed math in school',
    type: 'historical',
    context: 'Popular anecdote about Albert Einstein',
    verifiabilityScore: 0.9,
    searchQueries: ['einstein math grades school', 'did einstein fail math'],
    originalPosition: 1,
  },
  {
    id: 'demo_3',
    text: 'Humans only use 10% of their brains',
    type: 'scientific',
    context: 'Widely repeated claim about brain usage',
    verifiabilityScore: 0.95,
    searchQueries: ['10 percent brain myth', 'do humans only use 10 percent brain'],
    originalPosition: 2,
  },
  {
    id: 'demo_4',
    text: 'Lightning never strikes the same place twice',
    type: 'scientific',
    context: 'Common weather-related saying',
    verifiabilityScore: 0.9,
    searchQueries: ['lightning strike same place twice', 'lightning myths facts'],
    originalPosition: 3,
  },
  {
    id: 'demo_5',
    text: 'Goldfish have a 3-second memory span',
    type: 'scientific',
    context: 'Popular belief about goldfish memory',
    verifiabilityScore: 0.9,
    searchQueries: ['goldfish memory span', 'goldfish memory myth research'],
    originalPosition: 4,
  },
];

const DEMO_EVIDENCE: Record<string, Evidence[]> = {
  demo_1: [
    {
      id: 'e1_1', claimId: 'demo_1',
      url: 'https://www.nasa.gov/vision/space/workinginspace/great_wall.html',
      title: 'NASA: Great Wall of China Not Visible from Space',
      excerpt: 'The Great Wall of China is not visible from space with the unaided eye, according to NASA astronauts who have traveled to low Earth orbit.',
      stance: 'contradicts', relevanceScore: 0.98, credibilityScore: 0.99,
      sourceType: 'government', sourceName: 'NASA',
    },
    {
      id: 'e1_2', claimId: 'demo_1',
      url: 'https://en.wikipedia.org/wiki/Great_Wall_of_China',
      title: 'Great Wall of China - Wikipedia',
      excerpt: 'The claim that the Great Wall is visible from space is a common misconception. Astronauts have confirmed it is not visible to the naked eye from low Earth orbit.',
      stance: 'contradicts', relevanceScore: 0.95, credibilityScore: 0.8,
      sourceType: 'encyclopedia', sourceName: 'Wikipedia',
    },
    {
      id: 'e1_3', claimId: 'demo_1',
      url: 'https://www.nature.com/articles/news040301-2',
      title: 'Great Wall visible from space? Not quite.',
      excerpt: 'A study published in the journal Science showed that the Great Wall is essentially invisible from orbit, being too narrow to be distinguished.',
      stance: 'contradicts', relevanceScore: 0.92, credibilityScore: 0.95,
      sourceType: 'academic', sourceName: 'Nature',
    },
    {
      id: 'e1_4', claimId: 'demo_1',
      url: 'https://www.snopes.com/fact-check/great-wall-space/',
      title: 'Snopes: Is the Great Wall Visible from Space?',
      excerpt: 'Rating: False. Multiple astronauts including Yang Liwei have confirmed the wall cannot be seen with the naked eye from space.',
      stance: 'contradicts', relevanceScore: 0.90, credibilityScore: 0.85,
      sourceType: 'factcheck', sourceName: 'Snopes',
    },
    {
      id: 'e1_5', claimId: 'demo_1',
      url: 'https://example.com/travel-myths',
      title: '10 Amazing Facts About the Great Wall',
      excerpt: 'The Great Wall can be seen from the moon! This incredible structure stretches over 13,000 miles.',
      stance: 'supports', relevanceScore: 0.3, credibilityScore: 0.2,
      sourceType: 'other', sourceName: 'Travel Blog',
    },
  ],
  demo_2: [
    {
      id: 'e2_1', claimId: 'demo_2',
      url: 'https://en.wikipedia.org/wiki/Albert_Einstein',
      title: 'Albert Einstein - Wikipedia',
      excerpt: 'Einstein excelled at mathematics from a young age. He mastered calculus by age 15 and received high marks in math and physics at school.',
      stance: 'contradicts', relevanceScore: 0.95, credibilityScore: 0.8,
      sourceType: 'encyclopedia', sourceName: 'Wikipedia',
    },
    {
      id: 'e2_2', claimId: 'demo_2',
      url: 'https://www.princeton.edu/einstein',
      title: 'Einstein Archives at Princeton',
      excerpt: "Einstein's school records show he consistently received top grades in mathematics, earning 6 out of 6 (the highest score) in the Swiss grading system.",
      stance: 'contradicts', relevanceScore: 0.98, credibilityScore: 0.95,
      sourceType: 'academic', sourceName: 'Princeton University',
    },
    {
      id: 'e2_3', claimId: 'demo_2',
      url: 'https://www.snopes.com/fact-check/einstein-math/',
      title: 'Did Einstein Fail Math?',
      excerpt: 'Rating: False. The myth may have originated from confusion about grading systems. Einstein excelled in math throughout his education.',
      stance: 'contradicts', relevanceScore: 0.92, credibilityScore: 0.85,
      sourceType: 'factcheck', sourceName: 'Snopes',
    },
  ],
  demo_3: [
    {
      id: 'e3_1', claimId: 'demo_3',
      url: 'https://www.scientificamerican.com/article/do-people-only-use-10-percent-of-their-brains/',
      title: 'Do People Only Use 10% of Their Brains?',
      excerpt: 'Neuroimaging studies show that much more than 10% of the brain is active at any given time. The idea that 90% of the brain is unused is a myth.',
      stance: 'contradicts', relevanceScore: 0.98, credibilityScore: 0.92,
      sourceType: 'news', sourceName: 'Scientific American',
    },
    {
      id: 'e3_2', claimId: 'demo_3',
      url: 'https://en.wikipedia.org/wiki/Ten_percent_of_the_brain_myth',
      title: 'Ten percent of the brain myth - Wikipedia',
      excerpt: 'The 10% myth is a widely held but false belief that humans only use 10% of their brains. Brain scans show activity throughout the entire brain.',
      stance: 'contradicts', relevanceScore: 0.95, credibilityScore: 0.8,
      sourceType: 'encyclopedia', sourceName: 'Wikipedia',
    },
    {
      id: 'e3_3', claimId: 'demo_3',
      url: 'https://pubmed.ncbi.nlm.nih.gov/example',
      title: 'Neuroimaging evidence against the 10% brain myth',
      excerpt: 'PET and fMRI studies consistently demonstrate that virtually all brain regions are metabolically active and serve known functions.',
      stance: 'contradicts', relevanceScore: 0.93, credibilityScore: 0.95,
      sourceType: 'academic', sourceName: 'PubMed',
    },
    {
      id: 'e3_4', claimId: 'demo_3',
      url: 'https://example.com/unlock-brain',
      title: 'Unlock Your Full Brain Potential!',
      excerpt: 'Science proves we only use 10% of our brains. With our supplement, you can unlock the other 90%!',
      stance: 'supports', relevanceScore: 0.2, credibilityScore: 0.05,
      sourceType: 'other', sourceName: 'Supplement Ad',
    },
  ],
  demo_4: [
    {
      id: 'e4_1', claimId: 'demo_4',
      url: 'https://www.weather.gov/safety/lightning-myths',
      title: 'NWS: Lightning Myths vs Facts',
      excerpt: 'MYTH: Lightning never strikes the same place twice. FACT: Lightning often strikes the same place repeatedly, especially tall, pointed, isolated objects.',
      stance: 'contradicts', relevanceScore: 0.98, credibilityScore: 0.95,
      sourceType: 'government', sourceName: 'National Weather Service',
    },
    {
      id: 'e4_2', claimId: 'demo_4',
      url: 'https://en.wikipedia.org/wiki/Lightning',
      title: 'Lightning - Wikipedia',
      excerpt: 'The Empire State Building is struck by lightning about 20-25 times per year, disproving the common myth that lightning never strikes twice.',
      stance: 'contradicts', relevanceScore: 0.92, credibilityScore: 0.8,
      sourceType: 'encyclopedia', sourceName: 'Wikipedia',
    },
    {
      id: 'e4_3', claimId: 'demo_4',
      url: 'https://www.nature.com/articles/lightning-study',
      title: 'Lightning Strike Patterns and Recurrence',
      excerpt: 'Analysis of lightning strike data shows that tall structures and geographic features are struck repeatedly, with some locations experiencing dozens of strikes per year.',
      stance: 'contradicts', relevanceScore: 0.88, credibilityScore: 0.95,
      sourceType: 'academic', sourceName: 'Nature',
    },
  ],
  demo_5: [
    {
      id: 'e5_1', claimId: 'demo_5',
      url: 'https://en.wikipedia.org/wiki/Goldfish#Intelligence',
      title: 'Goldfish Intelligence - Wikipedia',
      excerpt: 'Research has shown goldfish can remember things for months, not seconds. They can learn to navigate mazes and recognize their owners.',
      stance: 'contradicts', relevanceScore: 0.95, credibilityScore: 0.8,
      sourceType: 'encyclopedia', sourceName: 'Wikipedia',
    },
    {
      id: 'e5_2', claimId: 'demo_5',
      url: 'https://pubmed.ncbi.nlm.nih.gov/goldfish-memory',
      title: 'Long-term memory in goldfish (Carassius auratus)',
      excerpt: 'Goldfish trained to press a lever for food retained the behavior for months, demonstrating significant long-term memory capacity.',
      stance: 'contradicts', relevanceScore: 0.93, credibilityScore: 0.95,
      sourceType: 'academic', sourceName: 'Journal of Fish Biology',
    },
    {
      id: 'e5_3', claimId: 'demo_5',
      url: 'https://www.abc.net.au/science/articles/goldfish',
      title: 'Mythbusting: The Goldfish Memory',
      excerpt: 'Australian researchers trained goldfish to respond to specific sounds, and the fish remembered up to 5 months later.',
      stance: 'contradicts', relevanceScore: 0.88, credibilityScore: 0.75,
      sourceType: 'news', sourceName: 'ABC Science',
    },
  ],
};

async function main() {
  console.log(chalk.cyan(`
  ██╗   ██╗███████╗██████╗ ██╗████████╗██╗   ██╗
  ██║   ██║██╔════╝██╔══██╗██║╚══██╔══╝╚██╗ ██╔╝
  ██║   ██║█████╗  ██████╔╝██║   ██║    ╚████╔╝
  ╚██╗ ██╔╝██╔══╝  ██╔══██╗██║   ██║     ╚██╔╝
   ╚████╔╝ ███████╗██║  ██║██║   ██║      ██║
    ╚═══╝  ╚══════╝╚═╝  ╚═╝╚═╝   ╚═╝      ╚═╝
`));

  console.log(chalk.bold('  OFFLINE DEMO') + chalk.gray(' — No API key needed!\n'));
  console.log(chalk.gray('  Demonstrating Verity with pre-computed verification of'));
  console.log(chalk.gray('  5 common myths and misconceptions.\n'));

  const spinner = ora({ text: 'Extracting claims...', color: 'cyan' }).start();

  // Simulate the pipeline with delays
  await sleep(800);
  spinner.text = 'Found 5 verifiable claims. Searching sources...';
  await sleep(600);

  const claimReports: ClaimReport[] = [];

  for (let i = 0; i < DEMO_CLAIMS.length; i++) {
    const claim = DEMO_CLAIMS[i];
    spinner.text = `[${i + 1}/5] Searching: "${claim.text.slice(0, 45)}..."`;
    await sleep(500);

    const evidence = DEMO_EVIDENCE[claim.id] || [];
    const landscape = computeLandscape(claim, evidence);
    claimReports.push({ claim, evidence, landscape });
  }

  spinner.text = 'Evaluating evidence...';
  await sleep(400);
  spinner.succeed('Verification complete!\n');

  // Compute summary
  const totalSources = claimReports.reduce((s, r) => s + r.evidence.length, 0);
  const wellSupported = claimReports.filter(r => r.landscape.supportCount > r.landscape.contradictCount * 2).length;
  const disputed = claimReports.filter(r => r.landscape.contradictCount > r.landscape.supportCount).length;
  const unverifiable = claimReports.filter(r => r.landscape.totalSources === 0).length;
  const avgConf = claimReports.reduce((s, r) => s + r.landscape.overallConfidence, 0) / claimReports.length;

  const report: VerificationReport = {
    input: DEMO_INPUT,
    inputTruncated: DEMO_INPUT.slice(0, 200) + '...',
    claims: claimReports,
    summary: {
      totalClaims: 5,
      totalSources,
      wellSupportedClaims: wellSupported,
      disputedClaims: disputed,
      unverifiableClaims: unverifiable,
      averageConfidence: Math.round(avgConf * 100) / 100,
    },
    generatedAt: new Date().toISOString(),
    engineVersion: '0.1.0',
    sourcesSearched: ['wikipedia', 'semantic-scholar', 'web', 'factcheck'],
    warnings: [
      'This is an offline demo with pre-computed results.',
      'For live verification, set ANTHROPIC_API_KEY or OPENAI_API_KEY.',
    ],
  };

  // Terminal output
  console.log(renderTerminalReport(report));

  // HTML report
  const htmlReport = renderHtmlReport(report);
  writeFileSync('demo/report.html', htmlReport, 'utf-8');
  console.log(chalk.green('\n  HTML report saved to demo/report.html'));
  console.log(chalk.gray('  Open it in your browser for a beautiful visual report.\n'));
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

main();
