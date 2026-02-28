#!/usr/bin/env node

import { Command } from 'commander';
import chalk from 'chalk';
import ora from 'ora';
import { readFileSync } from 'node:fs';
import { writeFileSync } from 'node:fs';
import { verify, checkSafety } from './index.js';
import { renderTerminalReport } from './report/terminal.js';
import { renderHtmlReport } from './report/html.js';
import { renderJsonReport } from './report/json.js';
import { setLogLevel } from './utils/logger.js';
import { SAFETY_BANNER } from './utils/safety.js';
import type { VerityEvent } from './types.js';

const BANNER = chalk.cyan(`
  ██╗   ██╗███████╗██████╗ ██╗████████╗██╗   ██╗
  ██║   ██║██╔════╝██╔══██╗██║╚══██╔══╝╚██╗ ██╔╝
  ██║   ██║█████╗  ██████╔╝██║   ██║    ╚████╔╝
  ╚██╗ ██╔╝██╔══╝  ██╔══██╗██║   ██║     ╚██╔╝
   ╚████╔╝ ███████╗██║  ██║██║   ██║      ██║
    ╚═══╝  ╚══════╝╚═╝  ╚═╝╚═╝   ╚═╝      ╚═╝
`) + chalk.gray('  Show evidence, not verdicts.\n');

const program = new Command();

program
  .name('verity')
  .description('Open-source claim verification engine')
  .version('0.1.0');

program
  .command('check')
  .description('Verify claims in text or a file')
  .argument('<input>', 'Text string, file path, or "-" for stdin')
  .option('-f, --format <format>', 'Output format: terminal, html, json', 'terminal')
  .option('-o, --output <path>', 'Write report to file instead of stdout')
  .option('-m, --max-claims <n>', 'Maximum claims to extract', '10')
  .option('--sources <sources>', 'Comma-separated source list', 'wikipedia,semantic-scholar,web,factcheck')
  .option('-v, --verbose', 'Enable verbose logging')
  .option('--allow-people', 'Allow verification of claims about individuals (use responsibly)')
  .action(async (input: string, options) => {
    console.error(BANNER);

    if (options.verbose) {
      setLogLevel('debug');
    }

    // Read input
    let inputText: string;

    if (input === '-') {
      // Read from stdin
      const chunks: Buffer[] = [];
      for await (const chunk of process.stdin) {
        chunks.push(chunk);
      }
      inputText = Buffer.concat(chunks).toString('utf-8');
    } else {
      try {
        // Try as file first
        inputText = readFileSync(input, 'utf-8');
      } catch {
        // Treat as literal text
        inputText = input;
      }
    }

    if (!inputText.trim()) {
      console.error(chalk.red('Error: No input text provided.'));
      process.exit(1);
    }

    // Safety check — prevent harassment/doxxing use
    if (!options.allowPeople) {
      const safety = checkSafety(inputText);
      if (!safety.safe) {
        console.error(chalk.red(`\n  Safety check failed:`));
        console.error(chalk.yellow(`  ${safety.reason}`));
        console.error(chalk.gray(`\n  ${SAFETY_BANNER}`));
        process.exit(1);
      }
    }

    const spinner = ora({
      text: 'Extracting claims...',
      color: 'cyan',
    }).start();

    try {
      const report = await verify(
        inputText,
        {
          maxClaims: parseInt(options.maxClaims, 10),
          outputFormat: options.format,
        },
        (event: VerityEvent) => {
          switch (event.type) {
            case 'extracting':
              spinner.text = 'Extracting claims from text...';
              break;
            case 'claims_found':
              spinner.text = `Found ${event.count} claims. Searching sources...`;
              break;
            case 'searching_claim':
              spinner.text = `Searching sources for claim ${event.claimIndex + 1}: "${event.claimText.slice(0, 40)}..."`;
              break;
            case 'evaluating':
              spinner.text = `Evaluating evidence for claim ${event.claimIndex + 1}...`;
              break;
            case 'complete':
              spinner.succeed('Verification complete!');
              break;
            case 'error':
              spinner.fail(event.message);
              break;
          }
        }
      );

      // Render output
      let output: string;
      switch (options.format) {
        case 'html':
          output = renderHtmlReport(report);
          break;
        case 'json':
          output = renderJsonReport(report);
          break;
        default:
          output = renderTerminalReport(report);
      }

      if (options.output) {
        writeFileSync(options.output, output, 'utf-8');
        console.error(
          chalk.green(`\n  Report written to ${options.output}`)
        );
      } else {
        console.log(output);
      }
    } catch (err) {
      spinner.fail('Verification failed');
      console.error(chalk.red(`\n  Error: ${err instanceof Error ? err.message : err}`));
      process.exit(1);
    }
  });

program.parse();
