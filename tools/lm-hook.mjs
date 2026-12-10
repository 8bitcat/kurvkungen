// Samlar text utan engelsk översättning medan vilket testverktyg som helst kör:
//   NODE_OPTIONS="--import ./tools/lm-hook.mjs" node tools/appui.mjs   → tools/out/langmiss.txt (en rad per sträng)
import fs from 'fs';
import { createRequire } from 'module';
const require = createRequire('D:/Qisy/QISYFrontend/QISYFrontend-1/package.json');
const { chromium } = require('playwright');
const UT = 'tools/out/langmiss.txt';
const seen = new Set(fs.existsSync(UT) ? fs.readFileSync(UT, 'utf8').split('\n').filter(Boolean) : []);
const init = () => { localStorage.setItem('kurvkungen.langmiss', '1'); localStorage.setItem('kurvkungen.lang', 'en'); };
const hookPage = async (page) => {
  await page.addInitScript(init);
  page.on('console', (m) => { const t = m.text(); if (t.startsWith('LANGMISS:')) { const s = t.slice(9); if (!seen.has(s)) { seen.add(s); fs.appendFileSync(UT, s + '\n'); } } });
  return page;
};
const launch = chromium.launch.bind(chromium);
chromium.launch = async (...a) => {
  const b = await launch(...a);
  const np = b.newPage.bind(b), nc = b.newContext.bind(b);
  b.newPage = async (...x) => hookPage(await np(...x));
  b.newContext = async (...x) => { const c = await nc(...x); const cp = c.newPage.bind(c); c.newPage = async (...y) => hookPage(await cp(...y)); return c; };
  return b;
};
