// Appikonen och startbilden till Xcode-projektet. Ikonen ritas i 128×128 riktiga pixlar med spelets egen bilsprite (js/carsprites.js):
// solfjäder med varmt sken, kantsten och asfalt i en kurva, bilen i profil med däckrök och fartstreck, stor guldkrona –
// och förstoras ×8 utan utjämning. Startbilden är helsvart (appens bakgrund).
//   node app/tools/ikon.mjs [--bil pirat] [--vinkel 2] [--prov]   (--prov = bara app/out/ikon-prov.png, rör inte Xcode)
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
const BIL = arg('bil', 'pirat'), VINKEL = +arg('vinkel', 2), PROV = process.argv.includes('--prov');
const TEMA = arg('tema', 'sol');
const P = { GLOW_Y: arg('glow', 56), KURVA_Y: arg('kurvay', 250), KURVA_R: arg('kurvar', 160), ZOOM: arg('zoom', 3), BIL_X: arg('bilx', 66), BIL_Y: arg('bily', 92), KRONA_Y: arg('kronay', 6),
  STRECK: arg('streck', '[[2,70,22],[6,78,16],[0,86,26],[8,62,12],[4,96,14]]'), ROK: arg('rok', '[[40,103,6],[29,97,5],[50,110,4],[20,104,4],[12,98,3]]'), GNISTOR: '[[22,14],[106,20],[100,8],[28,30]]' };
fs.mkdirSync(OUT, { recursive: true });

const { GLOW_Y, KURVA_Y, KURVA_R, ZOOM, BIL_X, BIL_Y, KRONA_Y, STRECK, ROK, GNISTOR } = P;
const SIDA = (`<!doctype html><meta charset="utf-8"><body style="margin:0;background:#000"><script type="module">
import { renderCar, renderShadow, palette, ANGLES } from '/js/carsprites.js?v=1';
import { CARS } from '/js/cars.js?v=1';
// rutnätet är 64×64 «korn» à 2×2 punkter; bilen ritas i 128-upplösningen (zoom 3) så att den får plats
const N = 128, U = 1, cv = document.createElement('canvas'); cv.width = cv.height = N * U;
const g = cv.getContext('2d'), px = (x, y, c) => { g.fillStyle = c; g.fillRect(x * U, y * U, U, U); };
// Ikonen 2026-12-11: solfjäder i lila med varmt sken, kantsten och asfalt i en kurva längst ner, bilen stor i mitten
// med däckrök och fartstreck, och en stor guldkrona överst. Allt i 128×128 riktiga pixlar.
const B4 = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]];
const dith = (x, y, t) => t * 16 > B4[y & 3][x & 3] + 0.5;
const GX = 64, GY = ${GLOW_Y};
for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
  const a = Math.atan2(y - GY, x - GX), r = Math.hypot(x - GX, y - GY);
  const ray = Math.floor((a + Math.PI) / (Math.PI * 2) * 18) & 1;
  const TEMA = {
    sol: { ray: ['#2a1456', '#3a1d74'], b: ['#fff1a0', '#ffc94a', '#ff9a34', '#f0603a', '#b8306a', ['#521c6a', '#6a2478']] },
    natt: { ray: ['#0a1234', '#0e1a44'], b: ['#e8fdff', '#8aeaff', '#36b4ec', '#1c6ad0', '#1a3a98', ['#10205a', '#162a70']] },
    gron: { ray: ['#0a3a20', '#0f4a2a'], b: ['#fffbd0', '#f4f070', '#a8e040', '#4cb83a', '#2a8a34', ['#145a2a', '#1a6a32']] },
    rod: { ray: ['#420810', '#5a0a14'], b: ['#fff6c8', '#ffd84a', '#ffa020', '#e85a1a', '#b82a1a', ['#6a1014', '#80141a']] },
    guld: { ray: ['#1a1226', '#241a34'], b: ['#ffffff', '#fff1a0', '#ffd23f', '#e8a018', '#9a5a10', ['#3a2414', '#4a2e18']] },
  }['${TEMA}'];
  let c = TEMA.ray[ray];
  // sken i mitten, i dithrade band
  const BANDS = [[16, TEMA.b[0]], [24, TEMA.b[1]], [32, TEMA.b[2]], [41, TEMA.b[3]], [52, TEMA.b[4]], [64, TEMA.b[5][ray]]];
  for (let k = 0; k < BANDS.length; k++) {
    const [rr, col] = BANDS[k], prev = k ? BANDS[k - 1][0] : 0;
    if (r < rr) { const f = (r - prev) / (rr - prev); c = f > 0.6 && k < BANDS.length - 1 && !dith(x, y, (f - 0.6) / 0.4 * 0.5) ? col : f > 0.6 ? BANDS[Math.min(k + 1, BANDS.length - 1)][1] : col; break; }
  }
  px(x, y, c);
}
// kurvan längst ner: kantsten (röd/vit) och asfalt
const KX = 64, KY = ${KURVA_Y}, R0 = ${KURVA_R};
for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
  const r = Math.hypot(x - KX, y - KY), a = Math.atan2(y - KY, x - KX);
  if (r > R0) continue;
  if (r > R0 - 5) { px(x, y, r > R0 - 1 ? '#1a1030' : (Math.floor(a * 120 / Math.PI) & 1) ? '#f4f0e8' : '#d8282c'); continue; }
  if (r > R0 - 7) { px(x, y, '#2a2838'); continue; }
  const mitt = Math.abs(r - (R0 - 22)) < 0.8 && (Math.floor(a * 70 / Math.PI) & 1);
  px(x, y, mitt ? '#e8e2d0' : ((x * 7 + y * 3) % 11 === 0 ? '#4c4a5c' : (x + y) % 2 ? '#3a3848' : '#3e3c4c'));
}
// fartstreck bakom bilen
for (const [sx, sy, len] of ${STRECK}) { for (let k = 0; k < len; k++) px(sx + k, sy, k < 3 ? '#ffffff' : k < len - 4 ? '#fff4c8' : '#ffd88a'); }
// bilen (spelets egen sprite) med skugga och däckrök
const Z = ${ZOOM}, id = '${BIL}', m = CARS[id].model, ang = (${VINKEL} / ANGLES) * Math.PI * 2;
const sh = renderShadow(m, ang), sp = renderCar(m, { pal: palette(CARS[id].color), pattern: 'rander' }, ang, Z);
const bx = ${BIL_X}, by = ${BIL_Y};
g.imageSmoothingEnabled = false;
// rökpuffar (ljusa, med mörkare underkant) vid bakhjulen
for (const [cx, cy, rr] of ${ROK}) {
  for (let y = -rr; y <= rr; y++) for (let x = -rr; x <= rr; x++) {
    const d = Math.hypot(x, y); if (d > rr + 0.3) continue;
    px(cx + x, cy + y, d > rr - 1 ? '#8a86a0' : y > rr * 0.35 ? '#c4c0d4' : y < -rr * 0.4 && x < 0 ? '#ffffff' : '#e8e6f0');
  }
}
void sh; // ingen skugga: den blir en ruta mot skenet
// mörk kontur runt bilen så den lyfter mot bakgrunden
{
  const o = document.createElement('canvas'); o.width = sp.width; o.height = sp.height;
  const og = o.getContext('2d'); og.drawImage(sp, 0, 0); og.globalCompositeOperation = 'source-in'; og.fillStyle = '#120a22'; og.fillRect(0, 0, o.width, o.height);
  for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, -1], [-1, 1], [1, 1]]) g.drawImage(o, bx - sp.ox + dx, by - sp.oy + dy);
}
g.drawImage(sp, bx - sp.ox, by - sp.oy);
// guldkronan överst, dubbel storlek, med kontur och glans
const KRONA = [
  '..1.....1.....1..',
  '.121...121...121.',
  '..1.....1.....1..',
  '..11...111...11..',
  '..111.11211.111..',
  '..1221122221221..',
  '..1222222222221..',
  '..1232242232421..',
  '..1222222222221..',
  '..1111111111111..',
];
const F = { 1: '#7a4210', 2: '#ffd23f', 3: '#d8282c', 4: '#2a8ad8' };
const KS = 2, kx = Math.round(64 - 17 * KS / 2), ky = ${KRONA_Y};
const kp = (x, y, c) => { for (let a = 0; a < KS; a++) for (let b = 0; b < KS; b++) px(kx + x * KS + a, ky + y * KS + b, c); };
// kontur
KRONA.forEach((rad, y) => [...rad].forEach((c, x) => { if (!F[c]) return; for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) { const xx = kx + x * KS + (dx < 0 ? -1 : dx > 0 ? KS : 0), yy = ky + y * KS + (dy < 0 ? -1 : dy > 0 ? KS : 0); const nx = x + dx, ny = y + dy; if (!(KRONA[ny] && F[KRONA[ny][nx]])) for (let k = 0; k < KS; k++) px(dx ? xx : kx + x * KS + k, dy ? yy : ky + y * KS + k, '#1a0e08'); } }));
KRONA.forEach((rad, y) => [...rad].forEach((c, x) => { if (F[c]) kp(x, y, F[c]); }));
// skuggsida och glans
for (let x = 3; x < 14; x++) { px(kx + x * KS, ky + 8 * KS + 1, '#d89a18'); px(kx + x * KS + 1, ky + 8 * KS + 1, '#d89a18'); }
for (const [x, y] of [[4, 6], [5, 6], [6, 5], [9, 5]]) px(kx + x * KS, ky + y * KS, '#fff6c0');
// gnistor
for (const [x, y] of ${GNISTOR}) { px(x, y, '#ffffff'); px(x - 1, y, '#fff2a0'); px(x + 1, y, '#fff2a0'); px(x, y - 1, '#fff2a0'); px(x, y + 1, '#fff2a0'); }
window.ikon = cv.toDataURL('image/png');
</script>`);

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
if (PROV) execFileSync('python', ['-c', "import sys\nfrom PIL import Image\nImage.open(sys.argv[1]).convert('RGB').resize((1024,1024), Image.NEAREST).save(sys.argv[2])", ikon64, path.join(OUT, 'ikon-prov.png')], { stdio: 'inherit' });
else execFileSync('python', ['-c', py, ikon64, XC, OUT], { stdio: 'inherit' });
