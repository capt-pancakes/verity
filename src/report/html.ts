import type { ClaimReport, VerificationReport } from '../types.js';

export function renderHtmlReport(report: VerificationReport): string {
  const claimsHtml = report.claims.map((c, i) => renderClaimCard(c, i + 1)).join('\n');

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Verity Verification Report</title>
  <style>
    :root {
      --bg: #0a0a0f;
      --surface: #12121a;
      --border: #1e1e2e;
      --text: #e0e0e8;
      --text-dim: #888899;
      --green: #4ade80;
      --red: #f87171;
      --yellow: #fbbf24;
      --blue: #60a5fa;
      --cyan: #22d3ee;
    }

    * { box-sizing: border-box; margin: 0; padding: 0; }

    body {
      font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
      background: var(--bg);
      color: var(--text);
      line-height: 1.6;
      min-height: 100vh;
    }

    .container {
      max-width: 900px;
      margin: 0 auto;
      padding: 40px 24px;
    }

    header {
      text-align: center;
      margin-bottom: 48px;
    }

    header h1 {
      font-size: 2.5rem;
      font-weight: 700;
      background: linear-gradient(135deg, var(--cyan), var(--blue));
      -webkit-background-clip: text;
      -webkit-text-fill-color: transparent;
      margin-bottom: 8px;
    }

    header p {
      color: var(--text-dim);
      font-size: 1.1rem;
    }

    .input-box {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 12px;
      padding: 20px;
      margin-bottom: 32px;
    }

    .input-box label {
      color: var(--text-dim);
      font-size: 0.85rem;
      text-transform: uppercase;
      letter-spacing: 0.05em;
    }

    .input-box p {
      margin-top: 8px;
      font-style: italic;
    }

    .summary-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));
      gap: 16px;
      margin-bottom: 40px;
    }

    .summary-card {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 12px;
      padding: 20px;
      text-align: center;
    }

    .summary-card .number {
      font-size: 2rem;
      font-weight: 700;
    }

    .summary-card .label {
      color: var(--text-dim);
      font-size: 0.85rem;
    }

    .number.green { color: var(--green); }
    .number.red { color: var(--red); }
    .number.yellow { color: var(--yellow); }
    .number.blue { color: var(--blue); }

    .claim-card {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 12px;
      padding: 24px;
      margin-bottom: 24px;
      transition: border-color 0.2s;
    }

    .claim-card:hover {
      border-color: var(--blue);
    }

    .claim-header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      margin-bottom: 16px;
    }

    .claim-number {
      background: var(--border);
      color: var(--text-dim);
      padding: 2px 10px;
      border-radius: 20px;
      font-size: 0.8rem;
      font-weight: 600;
    }

    .claim-type {
      background: rgba(96, 165, 250, 0.15);
      color: var(--blue);
      padding: 2px 10px;
      border-radius: 20px;
      font-size: 0.8rem;
    }

    .claim-text {
      font-size: 1.15rem;
      font-weight: 500;
      margin-bottom: 20px;
    }

    .evidence-bars {
      margin-bottom: 16px;
    }

    .bar-row {
      display: flex;
      align-items: center;
      gap: 12px;
      margin-bottom: 6px;
    }

    .bar-label {
      width: 90px;
      font-size: 0.85rem;
      text-align: right;
    }

    .bar-track {
      flex: 1;
      height: 8px;
      background: var(--border);
      border-radius: 4px;
      overflow: hidden;
    }

    .bar-fill {
      height: 100%;
      border-radius: 4px;
      transition: width 0.5s ease;
    }

    .bar-fill.green { background: var(--green); }
    .bar-fill.red { background: var(--red); }
    .bar-fill.yellow { background: var(--yellow); }

    .bar-count {
      width: 30px;
      font-size: 0.85rem;
      color: var(--text-dim);
    }

    .sources-list {
      list-style: none;
      margin-bottom: 16px;
    }

    .source-item {
      display: flex;
      align-items: flex-start;
      gap: 10px;
      padding: 8px 0;
      border-bottom: 1px solid var(--border);
    }

    .source-item:last-child { border-bottom: none; }

    .stance-icon {
      font-size: 1.1rem;
      margin-top: 2px;
    }

    .stance-supports { color: var(--green); }
    .stance-contradicts { color: var(--red); }
    .stance-neutral { color: var(--yellow); }
    .stance-insufficient { color: var(--text-dim); }

    .source-info { flex: 1; }

    .source-title a {
      color: var(--text);
      text-decoration: none;
    }

    .source-title a:hover { color: var(--cyan); text-decoration: underline; }

    .source-type {
      background: var(--border);
      color: var(--text-dim);
      padding: 1px 8px;
      border-radius: 10px;
      font-size: 0.75rem;
      margin-left: 8px;
    }

    .source-excerpt {
      color: var(--text-dim);
      font-size: 0.9rem;
      margin-top: 4px;
    }

    .landscape-summary {
      background: rgba(96, 165, 250, 0.08);
      border-left: 3px solid var(--blue);
      padding: 12px 16px;
      border-radius: 0 8px 8px 0;
      font-style: italic;
      color: var(--text-dim);
    }

    .warnings {
      background: rgba(251, 191, 36, 0.08);
      border: 1px solid rgba(251, 191, 36, 0.3);
      border-radius: 12px;
      padding: 20px;
      margin-bottom: 32px;
    }

    .warnings h3 { color: var(--yellow); margin-bottom: 8px; }
    .warnings li { color: var(--text-dim); margin-left: 20px; }

    footer {
      text-align: center;
      padding: 40px 0;
      color: var(--text-dim);
      font-size: 0.85rem;
    }

    footer a { color: var(--cyan); text-decoration: none; }
    footer a:hover { text-decoration: underline; }
  </style>
</head>
<body>
  <div class="container">
    <header>
      <h1>VERITY</h1>
      <p>Claim Verification Report</p>
    </header>

    <div class="input-box">
      <label>Analyzed Text</label>
      <p>"${escapeHtml(report.inputTruncated)}"</p>
    </div>

    <div class="summary-grid">
      <div class="summary-card">
        <div class="number blue">${report.summary.totalClaims}</div>
        <div class="label">Claims Found</div>
      </div>
      <div class="summary-card">
        <div class="number green">${report.summary.wellSupportedClaims}</div>
        <div class="label">Well Supported</div>
      </div>
      <div class="summary-card">
        <div class="number red">${report.summary.disputedClaims}</div>
        <div class="label">Disputed</div>
      </div>
      <div class="summary-card">
        <div class="number yellow">${report.summary.unverifiableClaims}</div>
        <div class="label">Unverifiable</div>
      </div>
      <div class="summary-card">
        <div class="number blue">${report.summary.totalSources}</div>
        <div class="label">Sources Found</div>
      </div>
      <div class="summary-card">
        <div class="number">${(report.summary.averageConfidence * 100).toFixed(0)}%</div>
        <div class="label">Avg. Confidence</div>
      </div>
    </div>

    ${report.warnings.length > 0 ? `
    <div class="warnings">
      <h3>Warnings</h3>
      <ul>${report.warnings.map(w => `<li>${escapeHtml(w)}</li>`).join('')}</ul>
    </div>` : ''}

    ${claimsHtml}

    <footer>
      <p>Generated by Verity v${report.engineVersion} on ${report.generatedAt}</p>
      <p style="margin-top: 8px">Verity shows evidence, not verdicts. Always verify important claims yourself.</p>
    </footer>
  </div>
</body>
</html>`;
}

function renderClaimCard(report: ClaimReport, index: number): string {
  const { claim, evidence, landscape } = report;
  const total = Math.max(1, landscape.totalSources);

  const supportPct = (landscape.supportCount / total) * 100;
  const contradictPct = (landscape.contradictCount / total) * 100;
  const neutralPct = (landscape.neutralCount / total) * 100;

  const topEvidence = [...evidence]
    .sort((a, b) => b.relevanceScore - a.relevanceScore)
    .slice(0, 6);

  const stanceIcons: Record<string, string> = {
    supports: '✓',
    contradicts: '✗',
    neutral: '○',
    insufficient: '?',
  };

  return `
    <div class="claim-card">
      <div class="claim-header">
        <span class="claim-number">Claim ${index}</span>
        <span class="claim-type">${claim.type}</span>
      </div>
      <div class="claim-text">${escapeHtml(claim.text)}</div>

      <div class="evidence-bars">
        ${landscape.supportCount > 0 ? `
        <div class="bar-row">
          <span class="bar-label" style="color: var(--green)">Supports</span>
          <div class="bar-track"><div class="bar-fill green" style="width: ${supportPct}%"></div></div>
          <span class="bar-count">${landscape.supportCount}</span>
        </div>` : ''}
        ${landscape.contradictCount > 0 ? `
        <div class="bar-row">
          <span class="bar-label" style="color: var(--red)">Contradicts</span>
          <div class="bar-track"><div class="bar-fill red" style="width: ${contradictPct}%"></div></div>
          <span class="bar-count">${landscape.contradictCount}</span>
        </div>` : ''}
        ${landscape.neutralCount > 0 ? `
        <div class="bar-row">
          <span class="bar-label" style="color: var(--yellow)">Neutral</span>
          <div class="bar-track"><div class="bar-fill yellow" style="width: ${neutralPct}%"></div></div>
          <span class="bar-count">${landscape.neutralCount}</span>
        </div>` : ''}
        ${landscape.totalSources === 0 ? '<p style="color: var(--text-dim); font-style: italic;">No evidence found for this claim.</p>' : ''}
      </div>

      ${topEvidence.length > 0 ? `
      <ul class="sources-list">
        ${topEvidence.map(e => `
        <li class="source-item">
          <span class="stance-icon stance-${e.stance}">${stanceIcons[e.stance] || '?'}</span>
          <div class="source-info">
            <div class="source-title">
              <a href="${escapeHtml(e.url)}" target="_blank" rel="noopener">${escapeHtml(e.title)}</a>
              <span class="source-type">${e.sourceType}</span>
            </div>
            <div class="source-excerpt">${escapeHtml(e.excerpt.slice(0, 200))}</div>
          </div>
        </li>`).join('')}
      </ul>` : ''}

      <div class="landscape-summary">${escapeHtml(landscape.summary)}</div>
    </div>`;
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}
