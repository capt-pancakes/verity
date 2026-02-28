/**
 * Verity Demo — Run this to see Verity in action
 *
 * Usage: npx tsx demo/demo.ts
 *
 * Requires: ANTHROPIC_API_KEY or OPENAI_API_KEY environment variable
 */

import { verify } from '../src/index.js';
import { renderTerminalReport } from '../src/report/terminal.js';
import { renderHtmlReport } from '../src/report/html.js';
import { writeFileSync } from 'node:fs';
import chalk from 'chalk';
import ora from 'ora';

const DEMO_TEXT = `
The Great Wall of China is the only man-made structure visible from space.
Einstein failed math in school before becoming the greatest physicist of all time.
Humans only use 10% of their brains. Lightning never strikes the same place twice.
Goldfish have a 3-second memory span. The average person swallows 8 spiders per year
while sleeping. Vitamin C prevents the common cold. We lose most of our body heat
through our heads. Sugar makes children hyperactive. Cracking your knuckles causes
arthritis.
`;

async function main() {
  console.log(chalk.cyan(`
  ██╗   ██╗███████╗██████╗ ██╗████████╗██╗   ██╗
  ██║   ██║██╔════╝██╔══██╗██║╚══██╔══╝╚██╗ ██╔╝
  ██║   ██║█████╗  ██████╔╝██║   ██║    ╚████╔╝
  ╚██╗ ██╔╝██╔══╝  ██╔══██╗██║   ██║     ╚██╔╝
   ╚████╔╝ ███████╗██║  ██║██║   ██║      ██║
    ╚═══╝  ╚══════╝╚═╝  ╚═╝╚═╝   ╚═╝      ╚═╝
`));

  console.log(chalk.gray('  Demo: Verifying common myths and misconceptions\n'));
  console.log(chalk.gray('  Input text contains popular claims that are widely'));
  console.log(chalk.gray('  believed but many are actually false.\n'));

  const spinner = ora({
    text: 'Starting verification...',
    color: 'cyan',
  }).start();

  try {
    const report = await verify(
      DEMO_TEXT,
      { maxClaims: 5 },
      (event) => {
        switch (event.type) {
          case 'extracting':
            spinner.text = 'Extracting claims from text...';
            break;
          case 'claims_found':
            spinner.text = `Found ${event.count} claims. Searching sources...`;
            break;
          case 'searching_claim':
            spinner.text = `[${event.claimIndex + 1}/5] Searching: "${event.claimText.slice(0, 50)}..."`;
            break;
          case 'evaluating':
            spinner.text = `Evaluating evidence for claim ${event.claimIndex + 1}...`;
            break;
          case 'complete':
            spinner.succeed('Verification complete!\n');
            break;
        }
      }
    );

    // Terminal output
    console.log(renderTerminalReport(report));

    // Also generate HTML report
    const htmlReport = renderHtmlReport(report);
    writeFileSync('demo/report.html', htmlReport, 'utf-8');
    console.log(chalk.green('\n  HTML report saved to demo/report.html'));
    console.log(chalk.gray('  Open it in your browser for a beautiful visual report.\n'));

  } catch (err) {
    spinner.fail('Demo failed');
    console.error(chalk.red(`\n  Error: ${err instanceof Error ? err.message : err}`));
    console.error(chalk.gray('\n  Make sure ANTHROPIC_API_KEY or OPENAI_API_KEY is set.'));
    process.exit(1);
  }
}

main();
