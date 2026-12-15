// Provar utbyggnaden Mars (1.2) i webbläsaren: node tools/marstest.mjs
// Marspaketet, Marssamlingen, Stjärnbussen/Dammstormen, Marsveckans gåva och uppdrag, NYTT-märket, ett Marslopp.
// Skärmdumpar i tools/out/marstest-*.png. Avslutar med ALLT OK eller en lista med fel (exit 1).
import { createRequire } from 'module';
const require = createRequire('D:/Qisy/QISYFrontend/QISYFrontend-1/package.json');
const { chromium } = require('playwright');
const PORT = process.env.PORT || '8803';
const fel = [], ok = (v, msg) => { console.log((v ? '✓ ' : '✗ ') + msg); if (!v) fel.push(msg); };
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2 });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
await page.goto(`http://localhost:${PORT}/index.html?handelsedag=2026-12-23`);
await page.evaluate(() => localStorage.clear());
await page.reload();
await page.waitForFunction(() => window.KK && window.KK.G.state === 'title', null, { timeout: 90000 });
const E = (f, a) => page.evaluate(f, a);
// hoppa över guiden och dagens belöning
await E(() => { window.KK.save.guide = { steg: 99 }; window.KK.backToMain(); });
await page.waitForTimeout(500);
let r = await E(() => ({ guld: window.KK.save.guld, h: window.KK.save.handelse }));
ok(r.h && r.h.gava === '2026-12-23' && r.guld >= 30, `Marsveckan dag 2: gåvan +30 guld (${JSON.stringify(r)})`);
await E(() => window.KK.backToMain());
const g2 = await E(() => window.KK.save.guld);
ok(g2 === r.guld, 'gåvan bara en gång per dag');
await page.screenshot({ path: 'tools/out/marstest-1-hub.png' });
ok(await E(() => !window.KK.save.sagMars), 'NYTT-märket visas innan GP-stegen öppnats');
await E(() => window.KK.openLadder());
ok(await E(() => window.KK.save.sagMars === true), 'GP-stegen öppnad: NYTT försvinner');
await E(() => window.KK.backToMain());
// Marspaketet
const p = await E(async () => {
  const prog = await import('./js/prog.js?v=7');
  window.KK.save.garage.skolbussen = undefined; delete window.KK.save.garage.skolbussen;
  const fore = window.KK.save.guld;
  const g = prog.grantProduct('marspaket'), igen = prog.grantProduct('marspaket');
  const bil = window.KK.save.garage.stjarnbussen;
  const alla = Object.values(window.KK.save.garage).every((x) => ['stjarnor', 'kratrar', 'stoftstorm', 'kretskort'].every((m) => x.patterns.includes(m)));
  prog.giveCar('pirat');
  const ny = window.KK.save.garage.pirat.patterns.includes('kratrar');
  return { g, igen, bil: !!bil, alla, ny, plus: window.KK.save.guld - fore, lock: prog.carLockText('dammstormen'), shop: prog.SHOP_LEGENDS.includes('dammstormen') };
});
ok(p.g && !p.igen, 'Marspaketet ges en gång');
ok(p.bil, 'Stjärnbussen står i garaget');
ok(p.alla, 'alla fyra Marslacker på alla bilar');
ok(p.ny, 'en bil man får efter köpet har också Marslackerna');
ok(p.plus === 200, `+200 guld (${p.plus})`);
ok(p.shop && /750 GULD/.test(p.lock), `Dammstormen säljs för guld (${p.lock})`);
// Marssamlingen
const s = await E(async () => { const prog = await import('./js/prog.js?v=7'); const f = window.KK.save.guld; const a = prog.marsSamling(), b = prog.marsSamling(); return { a, b, plus: window.KK.save.guld - f }; });
ok(s.a === 300 && s.b === 0 && s.plus === 300, `Marssamlingen ger 300 guld en gång (${JSON.stringify(s)})`);
// dagens uppdrag: vinn på en Marsbana
const u = await E(async () => { const h = await import('./js/handelse.js?v=7'); const a = h.uppdragVunnet('sjoviken'), b = h.uppdragVunnet('olympus_r'), c = h.uppdragVunnet('marsbasen'); return { a, b, c }; });
ok(!u.a && u.b && u.b.kr === 1500 && !u.c, `uppdraget: bara Marsbana, en gång per dag (${JSON.stringify(u)})`);
// butiken: Marspaketet bland erbjudandena
await E(() => window.KK.openShop(window.KK.backToMain, 'offers'));
await page.waitForTimeout(400);
ok(await E(() => window.KK.G.menu.items.some((i) => i.label === 'MARSPAKETET')), 'Marspaketet finns i ERBJUDANDEN');
await page.screenshot({ path: 'tools/out/marstest-2-butik.png' });
// ett Marslopp
await E(() => window.KK.startRace({ track: 'olympus', laps: 1, mode: 'race', opponents: [] }));
await page.waitForFunction(() => window.KK.G.state === 'race', null, { timeout: 120000 }).catch(() => {});
await page.waitForTimeout(3000);
ok(await E(() => window.KK.G.state === 'race'), 'loppet på Olympus startar');
await page.screenshot({ path: 'tools/out/marstest-3-lopp.png' });
ok(errors.length === 0, 'inga fel i sidan' + (errors.length ? ': ' + errors.join(' | ') : ''));
await browser.close();
console.log(fel.length ? `\n${fel.length} FEL` : '\nALLT OK');
process.exit(fel.length ? 1 : 0);
