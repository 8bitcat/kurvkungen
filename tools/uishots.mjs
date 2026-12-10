// Skärmdumpar av menyerna (UI-genomgången 0.8): hub, inställningar, snabbt lopp, butik, garage, stegen, passet,
// kompisar, dagbonus och paus – i telefonformat med säker zon och på datorn.
//   DPR=3 node tools/uishots.mjs 844 390 [sv|en] [safe]     → tools/out/ui-<lang>-*.png
import { createRequire } from 'module';
const require = createRequire('D:/Qisy/QISYFrontend/QISYFrontend-1/package.json');
const { chromium } = require('playwright');
const [,, w = '1280', h = '720', lang = 'en', safe = ''] = process.argv;
const PORT = process.env.PORT || '8803';
const touch = !!process.env.DPR;
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: +(process.env.DPR || 1), hasTouch: touch, isMobile: touch });
const errors = [];
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message + '\n' + (e.stack || '').split('\n').slice(0, 4).join('\n')));
page.on('console', (m) => { if (m.type() === 'error' && !/ERR_|Failed to load resource/.test(m.text())) errors.push(m.text()); if (m.text().startsWith('LANGMISS:')) errors.push(m.text()); });
const url = `http://localhost:${PORT}/index.html?testkop=1&lang=${lang}&langmiss=1${safe ? '&safe=' + safe : ''}`;
await page.goto(url);
await page.evaluate(() => localStorage.clear());
await page.reload();
await page.waitForFunction(() => window.KK && window.KK.G.state === 'title', null, { timeout: 60000 });
await page.waitForTimeout(1500);
const tag = `${touch ? 'm' : 'd'}-${lang}`;
let n = 0;
const shot = async (name) => { await page.waitForTimeout(300); await page.screenshot({ path: `tools/out/ui-${tag}-${String(n++).padStart(2, '0')}-${name}.png` }); };
const ev = (f, a) => page.evaluate(f, a);
const key = async (k, times = 1) => { for (let i = 0; i < times; i++) { await page.keyboard.press(k); await page.waitForTimeout(110); } };
// tryck i logiska koordinater → skärmpunkter
const tapL = async (x, y) => {
  const p = await ev(([x, y]) => { const c = document.getElementById('game'); const r = c.getBoundingClientRect(); const dpr = devicePixelRatio; const S = Math.floor(Math.min(c.width / 400, c.height / 225)); const VW = Math.floor(c.width / S), VH = Math.floor(c.height / S); const ox = (c.width - VW * S) / 2, oy = (c.height - VH * S) / 2; return [r.left + (x * S + ox + S / 2) / dpr, r.top + (y * S + oy + S / 2) / dpr]; }, [x, y]);
  if (touch) await page.touchscreen.tap(p[0], p[1]); else await page.mouse.click(p[0], p[1]);
  await page.waitForTimeout(200);
};

await key('Enter'); await shot('dagbonus');
await key('Enter'); await shot('hub');
const st = () => ev(() => window.KK.G.state);
// tryck på kugghjulet (Grid → inställningar)
const gear = await ev(() => { const g = window.KK.G.menu.items.find((i) => i.id === 'gear'); return g && g.r; });
const safeL = await ev(() => window.KK.SAFE.l);
if (gear) { await tapL(gear.x + safeL + gear.w / 2, gear.y + gear.h / 2); }
console.log('efter tryck på kugghjul:', await st());
await shot('installningar');
await key('Escape'); console.log('efter Esc:', await st());
await key('ArrowRight'); await key('ArrowDown'); await shot('hub-fokus');
await ev(() => { window.KK.G.menu = window.KK.quickMenu(); window.KK.G.state = 'sub'; }); await shot('snabbt-lopp');
await ev(() => window.KK.openShop(() => window.KK.backToMain())); await shot('butik');
await key('Enter'); await shot('butik-erbjudanden');
await key('Escape'); await key('ArrowDown'); await key('Enter'); await shot('butik-guld');
await ev(() => window.KK.openGarage(() => window.KK.backToMain())); await shot('garage');
await ev(() => window.KK.openLadder()); await key('ArrowDown', 11); await shot('stegen-rullad');
await ev(() => window.KK.openPass(() => window.KK.backToMain())); await shot('passet');
await ev(() => window.KK.openFriends()); await page.waitForTimeout(1500); await shot('kompisar');
await ev(() => { window.KK.G.menu = window.KK.notisMenu(); window.KK.G.state = 'sub'; }); await shot('notiser');
await ev(() => window.KK.backToMain()); await shot('hub-igen');
console.log(errors.length ? errors.join('\n') : 'inga fel');
await browser.close();
