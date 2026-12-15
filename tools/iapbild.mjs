// Granskningsbild för ett köp: butiken med köpet markerat, 2208×1242 (som app/store/iap-*.jpg).
//   node tools/iapbild.mjs marspaket [en]   → app/store/iap-<köp>.jpg
import { createRequire } from 'module';
const require = createRequire('D:/Qisy/QISYFrontend/QISYFrontend-1/package.json');
const { chromium } = require('playwright');
const [,, kop = 'marspaket', lang = 'en'] = process.argv;
const browser = await chromium.launch();
const page = await (await browser.newContext({ viewport: { width: 1104, height: 621 }, deviceScaleFactor: 2 })).newPage();
await page.goto(`http://localhost:${process.env.PORT || '8803'}/index.html?lang=${lang}`);
await page.waitForFunction(() => window.KK && window.KK.G.state === 'title', null, { timeout: 120000 });
await page.evaluate((kop) => {
  const K = window.KK; K.save.guide = { steg: 99 }; K.save.coach = 9;
  K.openShop(K.backToMain, 'offers');
  const m = K.G.menu; m.sel = m.items.findIndex((i) => i.shop && i.shop.k === kop);
}, kop);
await page.waitForTimeout(2500);
await page.screenshot({ path: `app/store/iap-${kop}.jpg`, type: 'jpeg', quality: 92 });
console.log(`✓ app/store/iap-${kop}.jpg`);
await browser.close();
