const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function renderReport(summary, pages) {
    const sev = summary.issuesBySeverity;
    const worst = [...pages].sort((a, b) => b.issueCount - a.issueCount).slice(0, 25);
    const issueRows = Object.entries(summary.issuesByType)
        .map(([code, n]) => `<tr><td>${esc(code)}</td><td class="n">${n}</td></tr>`).join('');
    const brokenRows = summary.brokenLinks.slice(0, 200)
        .map((b) => `<tr><td>${esc(b.url)}</td><td class="n">${esc(b.statusCode ?? 'failed')}</td><td>${esc(b.type)}</td><td>${esc(b.foundOn)}</td></tr>`).join('');
    const pageRows = worst
        .map((p) => `<tr><td><a href="${esc(p.url)}">${esc(p.url)}</a></td><td class="n">${p.issueCount}</td><td>${p.issues.map((i) => `<span class="${i.severity}">${esc(i.message)}</span>`).join('<br>')}</td></tr>`).join('');
    const dupRows = [...summary.duplicateTitles.map((d) => ['Title', d]), ...summary.duplicateMetaDescriptions.map((d) => ['Meta description', d])]
        .map(([kind, d]) => `<tr><td>${kind}</td><td>${esc(d.value)}</td><td>${d.urls.map(esc).join('<br>')}</td></tr>`).join('');

    return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>SEO audit: ${esc(summary.startUrl)}</title>
<style>body{font:15px/1.5 system-ui,sans-serif;max-width:1000px;margin:2rem auto;padding:0 1rem;color:#222}
h1{font-size:1.5rem}table{border-collapse:collapse;width:100%;margin:1rem 0}td,th{border-bottom:1px solid #ddd;padding:.4rem;text-align:left;vertical-align:top;word-break:break-word}
.n{text-align:right;white-space:nowrap}.score{font-size:3rem;font-weight:700}.error{color:#b00020}.warning{color:#a15c00}.notice{color:#555}
.kpis{display:flex;gap:2rem;flex-wrap:wrap}.kpis div{min-width:120px}</style></head><body>
<h1>SEO audit for ${esc(summary.startUrl)}</h1>
<div class="kpis"><div><div class="score">${summary.score}</div>score out of 100</div>
<div><b>${summary.pagesAudited}</b><br>pages audited</div>
<div><b class="error">${sev.error || 0}</b><br>errors</div><div><b class="warning">${sev.warning || 0}</b><br>warnings</div>
<div><b>${sev.notice || 0}</b><br>notices</div><div><b>${summary.brokenLinks.length}</b><br>broken links</div></div>
${summary.stoppedEarlyForBudget ? '<p><b>Note:</b> the run stopped early because it reached your spending limit.</p>' : ''}
<h2>Issues by type</h2><table><tr><th>Issue</th><th class="n">Pages</th></tr>${issueRows || '<tr><td colspan="2">No issues found.</td></tr>'}</table>
<h2>Broken links</h2><table><tr><th>URL</th><th class="n">Status</th><th>Type</th><th>Found on</th></tr>${brokenRows || '<tr><td colspan="4">None found.</td></tr>'}</table>
<h2>Duplicate titles and descriptions</h2><table><tr><th>Field</th><th>Value</th><th>Pages</th></tr>${dupRows || '<tr><td colspan="3">None found.</td></tr>'}</table>
<h2>Pages with the most issues</h2><table><tr><th>Page</th><th class="n">Issues</th><th>Details</th></tr>${pageRows}</table>
<p style="color:#777">Generated ${esc(summary.generatedAt)}</p></body></html>`;
}
