// App Store-skärmbilder: iPhone 6,3" (2622×1206) och iPad 13" (2752×2064)
// på engelska till en/ och svenska till sv/ (SPRAK=en för bara engelska). Kräver node tools/serve.mjs.
//   node tools/storebilder.mjs            → app/store/skarmbilder/<en|sv>/iphone-N.png, ipad-N.png
import fs from 'fs';
import { createRequire } from 'module';
const require = createRequire('D:/Qisy/QISYFrontend/QISYFrontend-1/package.json');
const { chromium } = require('playwright');
const PORT = process.env.PORT || '8803';
const BASE = `http://localhost:${PORT}/index.html`;
const DEV = { iphone: { w: 874, h: 402, dpr: 3 }, ipad: { w: 1376, h: 1032, dpr: 2 } };
const SPRAK = (process.env.SPRAK || 'en,sv').split(',');
SPRAK.forEach((l) => fs.mkdirSync(`app/store/skarmbilder/${l}`, { recursive: true }));

// en spelare som har kommit en bit: tre GP vunna, några bilar, streak
async function profil(page) {
  await page.goto(BASE);
  await page.waitForFunction(() => window.KK && window.KK.G.state === 'title', null, { timeout: 60000 });
  await page.evaluate(async () => {
    const P = await import('./js/prog.js?v=2');
    const s = window.KK.save;
    P.P();
    ['traktorn', 'komet', 'buffel', 'polisen', 'monstret', 'guldbubblan'].forEach((c) => P.giveCar(c));
    for (const id of ['gp1', 'gp2', 'gp3']) s.cups[id] = { done: true, best: 1 };
    s.cups.gp4 = { done: true, best: 2 };
    s.money = 18450; s.guld = 140;
    s.streak = { ...(s.streak || {}), n: 12, best: 12, last: P.dayKey() };
    s.car = 'monstret';
    localStorage.setItem('kurvkungen.save.v1', JSON.stringify(s));
  });
}

async function scen(page, query, waitMs) {
  await page.goto(`${BASE}?${query}`);
  await page.waitForFunction(() => window.KK && (window.KK.G.state === 'race' || window.KK.G.state === 'gp' || window.KK.G.state === 'title'), null, { timeout: 90000 });
  await page.waitForTimeout(waitMs);
}

const browser = await chromium.launch();
for (const lang of SPRAK) for (const [namn, d] of Object.entries(DEV)) {
  const page = await browser.newPage({ viewport: { width: d.w, height: d.h }, deviceScaleFactor: d.dpr, hasTouch: true, isMobile: false });
  await page.addInitScript((l) => localStorage.setItem('kurvkungen.lang', l), lang);
  const fel = [];
  page.on('pageerror', (e) => fel.push(e.message));
  await profil(page);
  let n = 1;
  const bild = async () => { fs.writeFileSync(`app/store/skarmbilder/${lang}/${namn}-${n}.png`, await page.screenshot()); console.log(lang, namn, n); n++; };

  await scen(page, 'race=vulkanen&auto=1&laps=3', 11000);                         // 1: vapen, fart och lava (1.3: nitro + träff framför)
  await page.evaluate(() => {
    const R = window.KK.G.race, P = R.player; P.nitroT = 2;
    const fx = Math.cos(P.ang), fy = Math.sin(P.ang);
    const fram = R.cars.filter((c) => c !== P).map((c) => ({ c, d: (c.x - P.x) * fx + (c.y - P.y) * fy, s: Math.hypot(c.x - P.x, c.y - P.y) })).filter((o) => o.d > 10 && o.s < 160).sort((a, b) => a.s - b.s)[0];
    if (fram) { R.fx.explosion(fram.c.x, fram.c.y, fram.c.z, fram.c.color, 1); fram.c.dmg = 70; }
  });
  await page.waitForTimeout(180); await bild();
  await scen(page, 'gp=kungsringen&laps=3&auto&fast=1', 16000); await bild();     // 2: Formel 1
  await scen(page, 'race=hamnstaden_n&auto=1&laps=3', 10000); await bild();       // 3: nattlopp med strålkastare
  await page.goto(BASE);
  await page.waitForFunction(() => window.KK && window.KK.G.state === 'title', null, { timeout: 60000 });
  await page.waitForTimeout(1500);
  await page.evaluate(() => window.KK.openLadder()); await page.waitForTimeout(400); await bild(); // 4: GP-stegen
  await page.evaluate(() => window.KK.openGarage(() => window.KK.backToMain()));
  await page.waitForTimeout(600); await bild();                                    // 5: garaget
  await page.evaluate(() => window.KK.openShop(() => window.KK.backToMain())); await page.waitForTimeout(400); await bild(); // 6: butiken
  if (fel.length) console.log('fel:', fel.slice(0, 3));
  await page.close();
}
await browser.close();
