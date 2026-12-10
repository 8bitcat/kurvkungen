// Appens nya skärmar (0.6.0): dagbonus, Grand Prix-stegen, låsta bilar, butiken (låtsasköp), passet, kompisar mot
// riktiga servern, kodinmatning, veckans GP, notisinställningar och ett GP-slut som ger en ny bil.
//   node tools/appui.mjs [bredd] [höjd]       skärmdumpar i tools/out/app-*.png
import { createRequire } from 'module';
const require = createRequire('D:/Qisy/QISYFrontend/QISYFrontend-1/package.json');
const { chromium } = require('playwright');
const [,, w = '1280', h = '720'] = process.argv;
const PORT = process.env.PORT || '8803';
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: +(process.env.DPR || 1), hasTouch: !!process.env.DPR });
const errors = [];
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message + '\n' + (e.stack || '').split('\n').slice(0, 4).join('\n')));
page.on('console', (m) => { if (m.type() === 'error' && !/ERR_|Failed to load resource/.test(m.text())) errors.push(m.text()); });
await page.goto(`http://localhost:${PORT}/index.html?testkop=1&fast=6`);
await page.evaluate(() => localStorage.clear());
await page.reload();
await page.waitForFunction(() => window.KK && window.KK.G.state === 'title', null, { timeout: 60000 });
await page.waitForTimeout(2000);
let n = 0;
const shot = async (name) => { await page.waitForTimeout(250); await page.screenshot({ path: `tools/out/app${process.env.DPR ? 'm' : ''}-${String(n++).padStart(2, '0')}-${name}.png` }); };
const key = async (k, times = 1) => { for (let i = 0; i < times; i++) { await page.keyboard.press(k); await page.waitForTimeout(110); } };
const ev = (f, a) => page.evaluate(f, a);
const state = () => ev(() => window.KK.G.state);
const log = (...a) => console.log(...a);

await key('Enter'); await shot('dagbonus');
log('dagbonus:', await state(), await ev(() => JSON.stringify(window.KK.save.streak)));
await key('Enter'); await shot('huvudmeny');
log('meny:', await state(), 'pengar', await ev(() => window.KK.save.money));
// Grand Prix-stegen
await ev(() => window.KK.openLadder()); await shot('stegen');
await key('ArrowDown', 3); await shot('stegen-last');
await key('Enter'); log('låst GP → läge', await state());
// garaget: låst bil, köpbar bil
await ev(() => window.KK.openGarage(() => window.KK.backToMain())); await key('ArrowRight'); await shot('garage-traktorn');
await key('ArrowRight', 3); await shot('garage-last');
await key('ArrowLeft', 6); await shot('garage-legend');
await key('Escape');
// butiken
await ev(() => window.KK.openShop(() => window.KK.backToMain())); await shot('butik');
await key('Enter'); await shot('butik-erbjudanden');
await key('Enter'); await page.waitForTimeout(400); await shot('butik-startpaket-kopt');
log('startpaket:', await ev(() => JSON.stringify({ kop: window.KK.save.kop, guld: window.KK.save.guld, komet: !!window.KK.save.garage.komet, pengar: window.KK.save.money })));
await key('Escape'); await key('ArrowDown', 2); await key('Enter'); await shot('butik-legend');
await key('ArrowDown', 2); await key('Enter'); await page.waitForTimeout(300);
log('neonsvävaren köpt:', await ev(() => !!window.KK.save.garage.neonsvavaren), 'guld', await ev(() => window.KK.save.guld));
await key('Escape'); await key('Escape');
// passet
await ev(() => window.KK.openPass(() => window.KK.backToMain())); await shot('passet');
await key('Enter'); await page.waitForTimeout(300); await shot('passet-kopt');
await key('Escape');
// kompisar mot riktiga servern
await ev(() => window.KK.openFriends()); await page.waitForTimeout(2500); await ev(() => window.KK.openFriends()); await shot('kompisar');
log('vänkod:', await ev(() => window.KK.V.kod), 'online', await ev(() => window.KK.V.online));
await ev(() => window.KK.openCode('van')); await page.keyboard.type('ZZZZ22'); await page.waitForTimeout(200); await shot('vankod');
await key('Enter'); await page.waitForTimeout(2500); await shot('vankod-fel');
await key('Escape', 7);
// veckans GP och notiser
await ev(() => window.KK.openWeekly()); await page.waitForTimeout(2500); await shot('veckans-gp');
await ev(() => { window.KK.G.menu = window.KK.notisMenu(); window.KK.G.state = 'sub'; }); await shot('notiser');
// GP-slut: sista loppet i Sjövikens GP med ledning i poäng → Traktorn
await ev(() => {
  const K = window.KK, g = K.GPS[0], opp = K.makeOpponents(g, g.cars);
  K.save.champ = { cup: g.id, race: g.tracks.length - 1, opp, pts: Object.fromEntries([...opp.map((o) => [o.name, 0]), ['Du', 50]]), grid: [...opp.map((o) => o.name), 'Du'] };
  K.startRace({ track: g.tracks[g.tracks.length - 1], laps: 1, mode: 'race', opponents: opp, grid: K.save.champ.grid, prizeMul: g.prize, champ: true, autopilot: true });
});
await page.waitForFunction(() => window.KK.G.state === 'results', null, { timeout: 240000 });
await shot('resultat');
await key('Enter'); await shot('slutstallning');
await key('Enter'); await shot('ny-bil');
log('traktorn vunnen:', await ev(() => !!window.KK.save.garage.traktorn), 'gp1', await ev(() => JSON.stringify(window.KK.save.cups)), 'gp2 öppet:', await ev(() => window.KK.save.cups.gp1 && window.KK.save.cups.gp1.best <= 3));
await key('Enter'); await page.waitForTimeout(400);
await ev(() => window.KK.openLadder()); await shot('stegen-efter');
log('läge:', await state());
if (errors.length) log('FEL:\n' + [...new Set(errors)].join('\n')); else log('inga fel i konsolen');
await browser.close();
