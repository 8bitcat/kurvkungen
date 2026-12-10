// Appikonen och startbilden till Xcode-projektet. Ikonen ritas i 128×128 (64×64 korn) med spelets egen bilsprite (js/carsprites.js):
// gräs, en asfaltskurva med röd-vita kantstenar, bilen mitt i kurvan och en guldkrona – och förstoras ×8 utan
// utjämning. Startbilden är helsvart (appens bakgrund).
//   node app/tools/ikon.mjs [--bil pirat] [--vinkel 4]     (Playwright + PIL, samma vägar som spelets verktyg)
//   - AppIcon-512@2x.png       1024×1024 RGB utan alfakanal (Apple nekar ikoner med alfa)
//   - splash-2732x2732*.png    svart
//   - app/out/ikon-128.png     förlagan, för granskning
import fs from 'fs';
import http from 'http';
import path from 'path';
import { execFileSync } from 'child_process';
import { createRequire } from 'module';
import { fileURLToPath } from 'url';

const APP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), ROOT = path.resolve(APP, '..');
const XC = path.join(APP, 'ios/App/App/Assets.xcassets'), OUT = path.join(APP, 'out');
const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i >= 0 ? process.argv[i + 1] : d; };
const BIL = arg('bil', 'pirat'), VINKEL = +arg('vinkel', 4);
fs.mkdirSync(OUT, { recursive: true });

const SIDA = `<!doctype html><meta charset="utf-8"><body style="margin:0;background:#000"><script type="module">
import { renderCar, renderShadow, palette, ANGLES } from '/js/carsprites.js?v=1';
import { CARS } from '/js/cars.js?v=1';
// rutnätet är 64×64 «korn» à 2×2 punkter; bilen ritas i 128-upplösningen (zoom 3) så att den får plats
const N = 64, U = 2, cv = document.createElement('canvas'); cv.width = cv.height = N * U;
const g = cv.getContext('2d'), px = (x, y, c) => { g.fillStyle = c; g.fillRect(x * U, y * U, U, U); };
// gräs med rutigt brus (som spelets marker)
for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) px(x, y, ((x * 7 + y * 13) % 11 < 2) ? '#4e8f30' : ((x + y) % 2 ? '#3f7a28' : '#438029'));
// kurvan: en ring med mitten nere till höger, kantsten i 4-pixelsrutor
const CX = 68, CY = 70, R0 = 30, R1 = 52;
for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
  const r = Math.hypot(x + 0.5 - CX, y + 0.5 - CY), a = Math.atan2(y + 0.5 - CY, x + 0.5 - CX);
  if (r < R0 - 2.6 || r > R1 + 2.6) continue;
  if (r < R0 || r > R1) { px(x, y, (Math.floor(a * 40 / Math.PI) & 1) ? '#f2eee6' : '#d8282c'); continue; }
  const mitt = Math.abs(r - (R0 + R1) / 2) < 0.6 && (Math.floor(a * 30 / Math.PI) & 1);
  px(x, y, mitt ? '#d8d4c8' : ((x * 3 + y * 5) % 7 === 0 ? '#5a5866' : '#4a4856'));
}
// bilen i kurvan (spelets egen sprite, med skugga)
const Z = 3, id = '${BIL}', m = CARS[id].model, ang = (${VINKEL} / ANGLES) * Math.PI * 2;
const sh = renderShadow(m, ang), sp = renderCar(m, { pal: palette(CARS[id].color), pattern: 'rander' }, ang, Z);
const bx = 38 * U, by = 47 * U;
g.imageSmoothingEnabled = false;
g.drawImage(sh, bx - sh.ox * Z, by - sh.oy * Z, sh.width * Z, sh.height * Z); g.drawImage(sp, bx - sp.ox, by - sp.oy);
// guldkronan uppe till vänster
const KRONA = [
  '..1.....1.....1..',
  '.121...121...121.',
  '..1.....1.....1..',
  '..11...111...11..',
  '..111.11211.111..',
  '..1221122221221..',
  '..1222222222221..',
  '..1232232232321..',
  '..1222222222221..',
  '..1111111111111..',
];
const F = { 1: '#6a3a10', 2: '#ffd23f', 3: '#d8282c' };
KRONA.forEach((rad, y) => [...rad].forEach((c, x) => { if (F[c]) px(3 + x, 3 + y, F[c]); }));
// glans på kronan
px(7, 9, '#fff4b0'); px(8, 9, '#fff4b0'); px(12, 8, '#fff4b0');
window.ikon = cv.toDataURL('image/png');
</script>`;

const server = http.createServer((req, res) => {
  const u = decodeURIComponent(req.url.split('?')[0]);
  if (u === '/ikon') { res.writeHead(200, { 'Content-Type': 'text/html' }); return res.end(SIDA); }
  const f = path.join(ROOT, u);
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': f.endsWith('.js') ? 'text/javascript' : 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
}).listen(0);
const port = server.address().port;
const require = createRequire('D:/Qisy/QISYFrontend/QISYFrontend-1/package.json');   // samma Playwright som tools/shot.mjs
const { chromium } = require('playwright');
const browser = await chromium.launch();
const page = await browser.newPage();
page.on('pageerror', (e) => console.log('FEL:', e.message));
await page.goto(`http://localhost:${port}/ikon`);
await page.waitForFunction(() => window.ikon, null, { timeout: 30000 });
const ikon64 = path.join(OUT, 'ikon-128.png');
fs.writeFileSync(ikon64, Buffer.from((await page.evaluate(() => window.ikon)).split(',')[1], 'base64'));
await browser.close(); server.close();

const py = `
import sys
from PIL import Image
kalla, xc, out = sys.argv[1], sys.argv[2], sys.argv[3]
ikon = Image.open(kalla).convert('RGB')
stor = ikon.resize((1024, 1024), Image.NEAREST)
stor.save(xc + '/AppIcon.appiconset/AppIcon-512@2x.png', optimize=True)
stor.save(out + '/ikon-1024.png', optimize=True)
svart = Image.new('RGB', (2732, 2732), '#000000')
for f in ['splash-2732x2732.png', 'splash-2732x2732-1.png', 'splash-2732x2732-2.png']:
    svart.save(xc + '/Splash.imageset/' + f, optimize=True)
print('ikon 1024 (RGB) + svart startbild 2732 skrivna')
`;
execFileSync('python', ['-c', py, ikon64, XC, OUT], { stdio: 'inherit' });
