// Provar guiden på startskärmen (grundregel 1c) som en ny spelare: node tools/guide.mjs [bredd] [höjd] [språk]
// Varje steg med en knapp ska gå vidare först när just den knappen trycks; HOPPA ÖVER och VISA GUIDEN ska fungera.
// Skärmdumpar i tools/out/guide-*.png. Avslutar med ALLT OK eller en lista med fel (exit 1).
import { createRequire } from 'module';
const require = createRequire('D:/Qisy/QISYFrontend/QISYFrontend-1/package.json');
const { chromium } = require('playwright');
const [,, w = '844', h = '390', lang = 'sv'] = process.argv;
const PORT = process.env.PORT || '8803';
const fel = [], ok = (v, msg) => { console.log((v ? '✓ ' : '✗ ') + msg); if (!v) fel.push(msg); };
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: +w, height: +h }, deviceScaleFactor: 2 });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
await page.goto(`http://localhost:${PORT}/index.html?lang=${lang}`);
await page.evaluate(() => localStorage.clear());
await page.reload();
await page.waitForFunction(() => window.KK && window.KK.G.state === 'title', null, { timeout: 90000 });
await page.waitForTimeout(1000);
const KK = (f, a) => page.evaluate(f, a);
const lage = () => KK(() => ({ st: window.KK.G.state, steg: window.KK.save.guide && window.KK.save.guide.steg }));
const rect = (id) => KK((id) => { const it = window.KK.G.menu.items.find((x) => x.id === id); const r = it && (it.hit || it.r); return r && [r.x + r.w / 2 + window.KK.SAFE.l, r.y + r.h / 2]; }, id);
const tryck = (p) => KK((p) => window.KK.handle({ tap: p }), p);
const bild = async (n) => { await page.waitForTimeout(350); await page.screenshot({ path: `tools/out/guide-${lang}-${n}.png` }); };

await KK(() => window.KK.handle('ok'));
await page.waitForTimeout(400);
if ((await lage()).st !== 'menu') await KK(() => window.KK.backToMain());
await page.waitForTimeout(400);
let l = await lage();
ok(l.st === 'menu' && l.steg === 0, `ny spelare: guiden visas på startskärmen (${JSON.stringify(l)})`);
await bild(1);
await tryck([300, 200]);
l = await lage(); ok(l.steg === 1, 'förklarande steg: tryck var som helst går vidare');
await bild(2);
await tryck(await rect('shop'));
l = await lage(); ok(l.st === 'menu' && l.steg === 1, 'tryck på BUTIK medan guiden pekar på GARAGET: inget händer');
await KK(() => window.KK.handle('back'));
l = await lage(); ok(l.st === 'menu' && l.steg === 1, 'bakåt medan guiden pekar: inget händer');
await tryck(await rect('garage'));
l = await lage(); ok(l.st === 'garage' && l.steg === 2, `tryck på GARAGET: garaget öppnas och guiden går vidare (${JSON.stringify(l)})`);
await KK(() => window.KK.backToMain());
await bild(3);
await tryck(await rect('gear'));
l = await lage(); ok(l.st === 'sub' && l.steg === 3, `tryck på kugghjulet: inställningarna öppnas (${JSON.stringify(l)})`);
const harVisa = await KK(() => window.KK.G.menu.items.some((i) => i.label === 'VISA GUIDEN'));
ok(harVisa, 'INSTÄLLNINGAR har VISA GUIDEN');
await KK(() => window.KK.backToMain());
await bild(4);
await tryck(await rect('play'));
await page.waitForTimeout(800);
l = await lage(); ok(l.steg === 4 && l.st !== 'menu', `tryck på SPELA: loppet startar och guiden är klar (${JSON.stringify(l)})`);
await page.waitForFunction(() => window.KK.G.state === 'race', null, { timeout: 90000 }).catch(() => {});
await page.waitForTimeout(1500);
await bild(5);
// öppna igen och hoppa över
await KK(() => { window.KK.G.race = window.KK.G.race; window.KK.backToMain(); window.KK.G.menu = window.KK.settingsMenu(); window.KK.G.state = 'sub'; });
await KK(() => { const m = window.KK.G.menu; m.sel = m.items.findIndex((i) => i.label === 'VISA GUIDEN'); });
await KK(() => window.KK.handle('ok'));
l = await lage(); ok(l.st === 'menu' && l.steg === 0, `VISA GUIDEN startar guiden igen (${JSON.stringify(l)})`);
await tryck([await KK(() => 844), 0].map(() => 0));   // ett tryck uppe till vänster (utanför HOPPA ÖVER) = förklarande steg → nästa
l = await lage(); ok(l.steg === 1, 'tryck var som helst i steg 1');
const hb = await KK(() => { const VW = window.KK.G.menu.items.find((x) => x.id === 'gear').r; return [0, 0]; });
void hb;
// HOPPA ÖVER sitter mitt upptill
const vw = await KK(() => { const g = window.KK.G.menu.items.find((x) => x.id === 'gear').r; return g.x + g.w + 6; });
await tryck([vw / 2 + (await KK(() => window.KK.SAFE.l)), 10]);
l = await lage(); ok(l.steg === 4 && l.st === 'menu', `HOPPA ÖVER stänger guiden (${JSON.stringify(l)})`);
ok(errors.length === 0, 'inga fel i sidan' + (errors.length ? ': ' + errors.join(' | ') : ''));
await browser.close();
console.log(fel.length ? `\n${fel.length} FEL` : '\nALLT OK');
process.exit(fel.length ? 1 : 0);
