import chalk from 'chalk';

export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

let currentLevel: LogLevel = 'info';

const LEVELS: Record<LogLevel, number> = {
  debug: 0,
  info: 1,
  warn: 2,
  error: 3,
};

export function setLogLevel(level: LogLevel): void {
  currentLevel = level;
}

function shouldLog(level: LogLevel): boolean {
  return LEVELS[level] >= LEVELS[currentLevel];
}

export const log = {
  debug(msg: string): void {
    if (shouldLog('debug')) {
      console.error(chalk.gray(`  [debug] ${msg}`));
    }
  },
  info(msg: string): void {
    if (shouldLog('info')) {
      console.error(chalk.blue(`  [info] ${msg}`));
    }
  },
  warn(msg: string): void {
    if (shouldLog('warn')) {
      console.error(chalk.yellow(`  [warn] ${msg}`));
    }
  },
  error(msg: string): void {
    if (shouldLog('error')) {
      console.error(chalk.red(`  [error] ${msg}`));
    }
  },
};
