// Appikonen «Gryning» (Carl 2026-12-13: «en helt ny ikon med soluppgång och bilar som racar»). Ritas i 128×128 riktiga
// pixlar med spelets egna bilsprites (js/carsprites.js): himmel i gryningsfärger, en randig sol som går upp över
// horisonten, en raksträcka med kantsten och tre bilar som tävlar mot höger. Förstoras ×8 utan utjämning.
//   node app/tools/ikon-gryning.mjs          skriver AppIcon-512@2x.png (1024×1024 RGB, utan alfa) + app/out/gryning-1024.png
//   node app/tools/ikon-gryning.mjs --prov   bara app/out/gryning-1024.png, rör inte Xcode
import fs from 'fs';
import http from 'http';
import path from 'path';
import { execFileSync } from 'child_process';
import { createRequire } from 'module';
import { fileURLToPath } from 'url';

const APP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), ROOT = path.resolve(APP, '..');
const XC = path.join(APP, 'ios/App/App/Assets.xcassets'), OUT = path.join(APP, 'out');
const PROV = process.argv.includes('--prov');
fs.mkdirSync(OUT, { recursive: true });

const SIDA = `<!doctype html><meta charset="utf-8"><body style="margin:0;background:#000"><script type="module">
import { renderCar, palette, ANGLES } from '/js/carsprites.js?v=1';
import { CARS } from '/js/cars.js?v=1';
const N = 128, cv = document.createElement('canvas'); cv.width = cv.height = N;
const g = cv.getContext('2d'); g.imageSmoothingEnabled = false;
const px = (x, y, c) => { g.fillStyle = c; g.fillRect(x, y, 1, 1); };
const B4 = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]];
const dith = (x, y, t) => t * 16 > B4[y & 3][x & 3] + 0.5;
// band: [till y, färg]; övergången dithras över de sista pixlarna i varje band
const band = (lista, v, x, y, mjuk) => {
  for (let k = 0; k < lista.length; k++) {
    const [gr, col] = lista[k], prev = k ? lista[k - 1][0] : -1e9;
    if (v < gr) { const f = (gr - v) / mjuk; return k < lista.length - 1 && f < 1 && dith(x, y, 1 - f) ? lista[k + 1][1] : col; }
  }
  return lista[lista.length - 1][1];
};
const HY = 66;                       // horisonten
const SX = 64, SR = 36;              // solens mitt (på horisonten) och radie
// himlen: natt överst, rosa och orange mot horisonten, svaga strålar från solen
const HIMMEL = [[10, '#140c3a'], [22, '#24145a'], [33, '#43207a'], [43, '#7a2c86'], [52, '#c2407e'], [60, '#f06a6a'], [HY, '#ff9a5a']];
for (let y = 0; y < HY; y++) for (let x = 0; x < N; x++) {
  let c = band(HIMMEL, y, x, y, 4);
  const a = Math.atan2(y - HY, x - SX), r = Math.hypot(x - SX, y - HY);
  const stråle = Math.floor((a + Math.PI) / Math.PI * 16) & 1;
  if (stråle && r > SR + 2 && y < 56 && dith(x, y, 0.28)) c = y < 33 ? '#5a2a8e' : '#e0587e';
  px(x, y, c);
}
// stjärnor kvar i natthimlen
for (const [x, y] of [[10, 6], [27, 14], [112, 9], [99, 19], [118, 27], [6, 24], [44, 4], [84, 5]]) px(x, y, y < 16 ? '#ffffff' : '#c8b8ff');
// solen: gul i toppen, orange och rosa nertill, med horisontella springor (retrosol)
const SOL = [[HY - 28, '#fff6b0'], [HY - 20, '#ffe066'], [HY - 13, '#ffb840'], [HY - 6, '#ff8a3a'], [HY, '#ff5a5a']];
for (let y = HY - SR; y < HY; y++) for (let x = SX - SR; x <= SX + SR; x++) {
  const r = Math.hypot(x - SX, y - HY);
  if (r > SR) continue;
  const d = HY - y;                  // höjd över horisonten
  if (d < 18 && (d % 5 === 1 || (d < 9 && d % 5 === 3))) continue;   // springorna
  px(x, y, r > SR - 1 ? '#ffd27a' : band(SOL, y, x, y, 3));
}
// sken runt solen
for (let y = HY - SR - 6; y < HY; y++) for (let x = SX - SR - 6; x <= SX + SR + 6; x++) {
  const r = Math.hypot(x - SX, y - HY); if (r <= SR + 0.5 || r > SR + 5) continue;
  if (dith(x, y, (SR + 5 - r) / 5 * 0.6)) px(x, y, y > 56 ? '#ffb070' : '#f2809a');
}
// berg och träd i motljus vid horisonten
for (let x = 0; x < N; x++) {
  const h = Math.round(4 + 3 * Math.sin(x * 0.11) + 2 * Math.sin(x * 0.31 + 1) + (x < 30 || x > 98 ? 3 : 0));
  for (let y = HY - h; y < HY; y++) px(x, y, y === HY - h ? '#4a1a5a' : '#2a0f3e');
}
for (const tx of [8, 15, 112, 120]) for (let k = 0; k < 9; k++) for (let w = -Math.floor(k / 3); w <= Math.floor(k / 3); w++) px(tx + w, HY - 15 + k, '#1e0a30');
// mark mellan horisont och väg
for (let y = HY; y < 74; y++) for (let x = 0; x < N; x++) px(x, y, (y - HY) < 2 ? '#3a1640' : dith(x, y, (y - HY) / 8) ? '#24102c' : '#2e1236');
// vägen: kantsten överst och nederst, asfalt, streckad mittlinje, solreflex i asfalten
const VT = 74, VB = 124;
for (let y = VT; y < N; y++) for (let x = 0; x < N; x++) {
  let c;
  if (y < VT + 3) c = ((x >> 2) & 1) ? '#f4f0e8' : '#d8282c';
  else if (y === VT + 3) c = '#1a1024';
  else if (y >= VB && y < VB + 3) c = (((x + 2) >> 2) & 1) ? '#f4f0e8' : '#d8282c';
  else if (y >= VB + 3) c = '#2a0f3e';
  else {
    c = (x * 7 + y * 3) % 13 === 0 ? '#57506a' : (x + y) % 2 ? '#3a3448' : '#3e3850';
    const ref = Math.abs(x - SX) < 14 - (y - VT) * 0.12 && y < 92;   // solens spegling
    if (ref && dith(x, y, 0.45 - (y - VT) * 0.02)) c = '#6a4a6a';
    if (y === 99 && ((x >> 3) & 1)) c = '#e8e2d0';
  }
  px(x, y, c);
}
// en bil med mörk kontur
const ang = (2 / ANGLES) * Math.PI * 2;
function bil(id, bx, by, z, monster) {
  const sp = renderCar(CARS[id].model, { pal: palette(CARS[id].color), pattern: monster }, ang, z);
  const o = document.createElement('canvas'); o.width = sp.width; o.height = sp.height;
  const og = o.getContext('2d'); og.drawImage(sp, 0, 0); og.globalCompositeOperation = 'source-in'; og.fillStyle = '#120a22'; og.fillRect(0, 0, o.width, o.height);
  for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) g.drawImage(o, bx - sp.ox + dx, by - sp.oy + dy);
  g.drawImage(sp, bx - sp.ox, by - sp.oy);
}
function streck(lista) { for (const [sx, sy, len] of lista) for (let k = 0; k < len; k++) px(sx + k, sy, k < 2 ? '#ffffff' : k < len - 3 ? '#ffe4b0' : '#ff9a6a'); }
function rok(lista) {
  for (const [cx, cy, rr] of lista) for (let y = -rr; y <= rr; y++) for (let x = -rr; x <= rr; x++) {
    const d = Math.hypot(x, y); if (d > rr + 0.3) continue;
    px(cx + x, cy + y, d > rr - 1 ? '#8a7a9a' : y > rr * 0.35 ? '#c8b8cc' : y < -rr * 0.4 && x < 0 ? '#ffffff' : '#ece0ea');
  }
}
// tre bilar som tävlar mot höger: två jagande i bortre filen och bakom, ledaren störst och längst fram
// [id, x, y, zoom, fartstreck [[x,y,len]], rökpuffar [[x,y,r]]]
const BILAR = ${'${BILAR}'};
for (const [, , , , st, rk] of BILAR) { streck(st); rok(rk); }   // streck och rök först, så att bilarna ligger över
for (const [id, bx, by, z] of BILAR) bil(id, bx, by, z, 'rander');
// liten guldkrona över solen
const KRONA = [
  '1.....1.....1',
  '1121.121.1211',
  '.1222222222.1',
  '.12322423221.',
  '.11111111111.',
];
const KRONA2 = [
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
const KS = ${'${KS}'}, kx = Math.round(64 - 17 * KS / 2), ky = ${'${KRONA_Y}'};
const kp = (x, y, c) => { for (let a = 0; a < KS; a++) for (let b = 0; b < KS; b++) px(kx + x * KS + a, ky + y * KS + b, c); };
KRONA2.forEach((rad, y) => [...rad].forEach((c, x) => { if (!F[c]) return; for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) { const nx = x + dx, ny = y + dy; if (KRONA2[ny] && F[KRONA2[ny][nx]]) continue; for (let a = 0; a < KS; a++) { const xx = dx < 0 ? kx + x * KS - 1 : dx > 0 ? kx + x * KS + KS : kx + x * KS + a; const yy = dy < 0 ? ky + y * KS - 1 : dy > 0 ? ky + y * KS + KS : ky + y * KS + a; px(xx, yy, '#1a0e08'); } } }));
KRONA2.forEach((rad, y) => [...rad].forEach((c, x) => { if (F[c]) kp(x, y, F[c]); }));
for (let x = 3; x < 14; x++) for (let a = 0; a < KS; a++) px(kx + x * KS + a, ky + 8 * KS + KS - 1, '#d89a18');
for (const [x, y] of [[4, 6], [5, 6], [6, 5], [9, 5]]) px(kx + x * KS, ky + y * KS, '#fff6c0');
void KRONA;
window.ikon = cv.toDataURL('image/png');
</script>`;

const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i >= 0 ? process.argv[i + 1] : d; };
const BILAR = [
  ['komet', 28, 90, 1, [[0, 86, 12], [4, 91, 8]], [[16, 92, 2], [12, 90, 1]]],
  ['muskel', 58, 84, 1, [[30, 80, 10], [34, 85, 7]], [[46, 87, 2], [42, 85, 1]]],
  ['pirat', 92, 114, 2, [[18, 106, 22], [24, 113, 18], [16, 120, 24]], [[58, 120, 5], [49, 116, 4], [42, 121, 3]]],
];   // zoom måste vara ett heltal, annars blir spriten sönderhackad
const V = { BILAR: arg('bilar', JSON.stringify(BILAR)), KS: arg('ks', 2), KRONA_Y: arg('kronay', 4) };
const html = SIDA.replace(/\$\{(\w+)\}/g, (m, k) => (k in V ? String(V[k]) : m));

const server = http.createServer((req, res) => {
  const u = decodeURIComponent(req.url.split('?')[0]);
  if (u === '/ikon') { res.writeHead(200, { 'Content-Type': 'text/html' }); return res.end(html); }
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
const liten = path.join(OUT, 'gryning-128.png');
fs.writeFileSync(liten, Buffer.from((await page.evaluate(() => window.ikon)).split(',')[1], 'base64'));
await browser.close(); server.close();

const py = `
import sys
from PIL import Image
kalla, out, xc = sys.argv[1], sys.argv[2], sys.argv[3]
stor = Image.open(kalla).convert('RGB').resize((1024, 1024), Image.NEAREST)
stor.save(out + '/gryning-1024.png', optimize=True)
if xc != '-':
    stor.save(xc + '/AppIcon.appiconset/AppIcon-512@2x.png', optimize=True)
    print('AppIcon-512@2x.png skriven (1024 RGB)')
print('gryning-1024.png skriven')
`;
execFileSync('python', ['-c', py, liten, OUT, PROV ? '-' : XC], { stdio: 'inherit' });
