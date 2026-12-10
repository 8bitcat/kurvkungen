// UX-flödet (0.8.1): ett tryck på SPELA startar loppet, introduktion i första loppet, bekräftelse vid avbrott.
//   DPR=3 node tools/uxflow.mjs 844 390 [en|sv]   → tools/out/ux-*.png
import { createRequire } from 'module';
const require = createRequire('D:/Qisy/QISYFrontend/QISYFrontend-1/package.json');
const { chromium } = require('playwright');
const [,, w = '844', h = '390', lang = 'en'] = process.argv;
const touch = !!process.env.DPR;
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: +(process.env.DPR || 1), hasTouch: touch, isMobile: touch });
const errors = [];
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error' && !/ERR_|Failed to load resource/.test(m.text())) errors.push(m.text()); if (m.text().startsWith('LANGMISS:')) errors.push(m.text()); });
await page.goto(`http://localhost:8803/index.html?lang=${lang}&langmiss=1&safe=28`);
await page.evaluate(() => localStorage.clear()); await page.reload();
await page.waitForFunction(() => window.KK && window.KK.G.state === 'title', null, { timeout: 60000 });
await page.waitForTimeout(1200);
const ev = (f, a) => page.evaluate(f, a);
const st = () => ev(() => window.KK.G.state);
let n = 0; const shot = async (nm) => { await page.waitForTimeout(250); await page.screenshot({ path: `tools/out/ux-${lang}-${n++}-${nm}.png` }); };
const tapL = async (x, y) => {
  const p = await ev(([x, y]) => { const c = document.getElementById('game'), r = c.getBoundingClientRect(), d = devicePixelRatio, S = Math.floor(Math.min(c.width / 400, c.height / 225)), VW = Math.floor(c.width / S), VH = Math.floor(c.height / S), ox = (c.width - VW * S) / 2, oy = (c.height - VH * S) / 2; return [r.left + (x * S + ox + S / 2) / d, r.top + (y * S + oy + S / 2) / d]; }, [x, y]);
  if (touch) await page.touchscreen.tap(p[0], p[1]); else await page.mouse.click(p[0], p[1]);
  await page.waitForTimeout(250);
};
const tapItem = async (id) => { const r = await ev((id) => { const i = window.KK.G.menu.items.find((x) => x.id === id); return i && i.r; }, id); const l = await ev(() => window.KK.SAFE.l); await tapL(r.x + l + r.w / 2, r.y + r.h / 2); };
if (touch) { await tapL(200, 120); await tapL(200, 200); } else { await page.keyboard.press('Enter'); await page.waitForTimeout(300); await page.keyboard.press('Enter'); await page.waitForTimeout(300); }
console.log('efter titel och dagbonus:', await st());
await shot('hub');
await tapItem('play'); console.log('efter SPELA:', await st());
await page.waitForFunction(() => window.KK.G.state === 'race', null, { timeout: 60000 });
await page.waitForTimeout(1500); await shot('forsta-loppet');
console.log('coach:', await ev(() => [window.KK.G.coach, window.KK.save.coach]));
await page.keyboard.press('Escape'); await page.waitForTimeout(300); console.log('paus:', await st());
const quitIdx = await ev(() => window.KK.G.menu.items.findIndex((i) => /AVSLUTA|LÄMNA/.test(i.label)));
await ev((i) => { window.KK.G.menu.sel = i; }, quitIdx);
await page.keyboard.press('Enter'); await page.waitForTimeout(200); await shot('paus-tryck-igen');
console.log('efter ett tryck på avsluta:', await st());
await page.keyboard.press('Enter'); await page.waitForTimeout(800);
console.log('efter andra trycket:', await st());
await shot('efter-avslut');
console.log(errors.length ? errors.join('\n') : 'inga fel');
await browser.close();
