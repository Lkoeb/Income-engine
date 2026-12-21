// Renders PDFs and PNG screenshots with Playwright. Usage: node render.js jobs.json
// jobs: [{"type":"pdf","html":"/abs/file.html","out":"/abs/out.pdf","footer":"..."},
//        {"type":"png","content":"<html>...","width":1280,"height":720,"out":"/abs/out.png"}]
const { chromium } = require('playwright');
const fs = require('fs');
(async () => {
  const jobs = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
  const browser = await chromium.launch();
  const page = await browser.newPage();
  for (const j of jobs) {
    if (j.type === 'pdf') {
      await page.goto('file://' + j.html);
      await page.pdf({
        path: j.out, format: 'Letter', printBackground: true,
        margin: { top: '0.7in', bottom: '0.7in', left: '0.75in', right: '0.75in' },
        displayHeaderFooter: true, headerTemplate: '<span></span>', footerTemplate: j.footer,
      });
    } else {
      await page.setViewportSize({ width: j.width, height: j.height });
      await page.setContent(j.content, { waitUntil: 'load' });
      await page.screenshot({ path: j.out });
    }
  }
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
