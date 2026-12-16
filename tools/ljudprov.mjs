// Ljudprov för iPhone-felet (LJUDFIX 16 dec): Capacitors filserver svarar på ljudfiler med status 0 (ok=false) fast
// filen kom. Provet gör om fetch så att audio/-filer får { ok:false, status:0 } som på iPhone, startar spelet och räknar
// hur många AI-effektljud som avkodas. Alla 31 ska komma fram.
//   node tools/serve.mjs 8811 &   node tools/ljudprov.mjs 8811
import { createRequire } from 'module';
const require = createRequire('D:/Qisy/QISYFrontend/QISYFrontend-1/package.json');
const { chromium } = require('playwright');
const PORT = process.argv[2] || '8803';
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const fel = [];
page.on('pageerror', (e) => fel.push(e.message));
await page.addInitScript(() => {
  window.__avkodat = 0; window.__iphoneFetch = 0;
  const f0 = window.fetch.bind(window);
  window.fetch = async (url, o) => {
    const r = await f0(url, o);
    if (!/audio\//.test(String(url))) return r;
    window.__iphoneFetch++;
    return { ok: false, status: 0, arrayBuffer: () => r.arrayBuffer(), blob: () => r.blob() };
  };
  const AC = window.AudioContext || window.webkitAudioContext;
  const d0 = AC.prototype.decodeAudioData;
  AC.prototype.decodeAudioData = function (b, ok, err) {
    return d0.call(this, b, (buf) => { window.__avkodat++; ok && ok(buf); }, err);
  };
});
await page.goto(`http://127.0.0.1:${PORT}/index.html`);
await page.waitForTimeout(1500);
await page.mouse.click(640, 360); await page.keyboard.press('Enter');
await page.waitForTimeout(6000);
const r = await page.evaluate(() => ({ hamtat: window.__iphoneFetch, avkodat: window.__avkodat }));
console.log(`ljudfiler hämtade med status 0: ${r.hamtat}, avkodade: ${r.avkodat}`, fel.length ? `\nfel: ${fel.join(' | ')}` : '');
await browser.close();
process.exit(r.hamtat > 0 && r.avkodat >= r.hamtat ? 0 : 1);
