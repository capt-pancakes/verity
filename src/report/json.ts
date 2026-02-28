import type { VerificationReport } from '../types.js';

export function renderJsonReport(report: VerificationReport): string {
  return JSON.stringify(report, null, 2);
}
