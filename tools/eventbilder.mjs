// Bilderna till App Store-händelsen Marsveckan (app/tools/asc-event.mjs): kortet 1920×1080 (kort.jpg) och sidan
// 1080×1920 (sida.jpg), samma för alla språk. Riktiga spelbilder från Marsbanorna utan HUD och utan text
// (App Store skriver händelsens namn själv): kortet = Olympus med vulkanen, sidan = Röda kanjonen över Marsbasen.
// Vinterveckan (s6): kortet = Snöbyn, sidan = Isjön över Norrskensleden på natten.
//   node tools/eventbilder.mjs [marsveckan|vinterveckan]   (spelet på http://localhost:8803, node tools/serve.mjs)
import { createRequire } from 'module';
import fs from 'node:fs';
const require = createRequire('D:/Qisy/QISYFrontend/QISYFrontend-1/package.json');
const { chromium } = require('playwright');
const PORT = process.env.PORT || '8803';
const ID = process.argv[2] || 'marsveckan';
const UPPL = { marsveckan: { gp: 12, banor: [['olympus', 16], ['rodakanjonen', 14], ['marsbasen', 18]] }, vinterveckan: { gp: 14, banor: [['snoby', 14], ['isjon', 16], ['norrsken_n', 18]] } }[ID];
if (!UPPL) throw new Error('okänd händelse: ' + ID);
const UT = 'app/store/event/' + ID;
fs.mkdirSync(UT, { recursive: true });
const browser = await chromium.launch({ args: ['--use-angle=d3d11'] });
const ctx = await browser.newContext({ viewport: { width: 960, height: 540 }, deviceScaleFactor: 2 });
const page = await ctx.newPage();
await page.goto(`http://localhost:${PORT}/index.html?lang=en`);
await page.waitForFunction(() => window.KK && window.KK.G.state === 'title', null, { timeout: 120000 });
await page.evaluate(() => { window.KK.save.coach = 9; window.KK.save.guide = { steg: 99 }; });

async function bild(track, sek) {
  await page.evaluate(([track, gp]) => { const K = window.KK; K.startRace({ track, laps: 3, mode: 'race', opponents: K.makeOpponents(K.GPS[gp], 5), autopilot: true }); }, [track, UPPL.gp]);
  await page.waitForFunction(() => window.KK.G.state === 'race' && window.KK.G.hud, null, { timeout: 180000 });
  await page.evaluate(() => { window.KK.G.hud.draw = () => {}; });
  await page.waitForTimeout(sek * 1000);
  return page.screenshot({ type: 'png' });
}
const [olympus, kanjon, basen] = [await bild(...UPPL.banor[0]), await bild(...UPPL.banor[1]), await bild(...UPPL.banor[2])];

// komponera i webbläsaren (canvas) och spara som JPEG
const ut = await page.evaluate(async (bilder) => {
  const ladda = (b64) => new Promise((ok) => { const im = new Image(); im.onload = () => ok(im); im.src = 'data:image/png;base64,' + b64; });
  const [o, k, b] = await Promise.all(bilder.map(ladda));
  const c1 = document.createElement('canvas'); c1.width = 1920; c1.height = 1080;
  c1.getContext('2d').drawImage(o, 0, 0, 1920, 1080);
  const c2 = document.createElement('canvas'); c2.width = 1080; c2.height = 1920;
  const x = c2.getContext('2d'); x.imageSmoothingEnabled = false;
  x.drawImage(k, 420, 60, 1080, 960, 0, 0, 1080, 960);
  x.drawImage(b, 420, 60, 1080, 960, 0, 960, 1080, 960);
  x.fillStyle = '#2a1c1e'; x.fillRect(0, 956, 1080, 8);
  return [c1.toDataURL('image/jpeg', 0.92).split(',')[1], c2.toDataURL('image/jpeg', 0.92).split(',')[1]];
}, [olympus, kanjon, basen].map((x) => x.toString('base64')));
fs.writeFileSync(`${UT}/kort.jpg`, Buffer.from(ut[0], 'base64'));
fs.writeFileSync(`${UT}/sida.jpg`, Buffer.from(ut[1], 'base64'));
console.log(`✓ ${UT}/kort.jpg (1920×1080), ${UT}/sida.jpg (1080×1920)`);
await browser.close();
