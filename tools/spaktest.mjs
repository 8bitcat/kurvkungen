// Spak-styrningen på pekskärm (standard sedan 2026-12-17): dra dit bilen ska köra, dra bakåt = backa,
// fast mot räcket = bilen backar loss själv.
//   node tools/spaktest.mjs [sv|en]   → tools/out/spak-*.png
import { createRequire } from 'module';
const require = createRequire('D:/Qisy/QISYFrontend/QISYFrontend-1/package.json');
const { chromium } = require('playwright');
const lang = process.argv[2] || 'sv';
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true });
const errors = [];
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error' && !/ERR_|Failed to load resource/.test(m.text())) errors.push(m.text()); if (m.text().startsWith('LANGMISS:')) errors.push(m.text()); });
await page.goto(`http://localhost:8803/index.html?lang=${lang}&langmiss=1&safe=28`);
await page.evaluate(() => localStorage.clear()); await page.reload();
await page.waitForFunction(() => window.KK && window.KK.G.state === 'title', null, { timeout: 60000 });
await page.waitForTimeout(800);
const cdp = await page.context().newCDPSession(page);
const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
const tap = async (x, y) => { await touch('touchStart', x, y); await touch('touchEnd'); await page.waitForTimeout(250); };
await tap(300, 200); await page.waitForTimeout(300);
await page.evaluate(() => { const K = window.KK; K.startRace({ track: 'sjoviken', laps: 3, mode: 'race', opponents: [], prizeMul: 0 }); });
await page.waitForFunction(() => window.KK.G.state === 'race' && window.KK.G.race.phase === 'race' && window.KK.G.race.raceTime > 0.5, null, { timeout: 90000 });
const deg = (a) => Math.round(((a * 180 / Math.PI) % 360 + 540) % 360 - 180);
const P = () => page.evaluate(() => { const p = window.KK.G.race.player; return { mode: window.KK.input ? window.KK.input.touchMode : '?', ang: p.ang, vf: Math.round(p.vf), gas: p.inp.gas, brake: p.inp.brake, steer: +p.inp.steer.toFixed(2), x: Math.round(p.x), y: Math.round(p.y) }; });
const show = (t, p) => console.log(t.padEnd(34), JSON.stringify({ ...p, ang: deg(p.ang) }));
// världsriktning → skärmriktning (iso 2:1)
const scr = (a, L = 60) => { const wx = Math.cos(a), wy = Math.sin(a); const sx = wx - wy, sy = (wx + wy) / 2, l = Math.hypot(sx, sy); return [sx / l * L, sy / l * L]; };
let ok = true;
const check = (cond, t) => { console.log((cond ? '✓ ' : '✗ ') + t); if (!cond) ok = false; };

const p0 = await P(); show('start', p0);
// 1. dra rakt fram (bilens riktning) → kör framåt
let [dx, dy] = scr(p0.ang);
await touch('touchStart', 300, 250); await touch('touchMove', 300 + dx, 250 + dy); await page.waitForTimeout(1800);
const p1 = await P(); show('drar framåt 1,8 s', p1);
check(p1.vf > 60 && p1.gas === 1, 'framåt: bilen gasar');
// 2. dra 35° åt höger om bilen → bilen svänger dit (bästa läget under 1 s räknas, sedan kan banan ta slut)
const target = p1.ang + 0.6; [dx, dy] = scr(target);
await touch('touchMove', 300 + dx, 250 + dy);
let best = 999;
for (let k = 0; k < 8; k++) { await page.waitForTimeout(120); const q = await P(); best = Math.min(best, Math.abs(deg(q.ang - target))); if (k === 3) await page.screenshot({ path: `tools/out/spak-${lang}-1-sving.png` }); }
const p2 = await P(); show('drar 35° höger 1 s', p2);
check(best < 8, `svänger mot spaken (närmast ${best}°)`);
// 3. dra bakåt → bromsar, backar och vänder fronten mot spaken
const back = p2.ang + Math.PI * 0.9; [dx, dy] = scr(back);
await touch('touchMove', 300 + dx, 250 + dy);
let rev = false, shot = false;
for (let k = 0; k < 14; k++) { await page.waitForTimeout(120); const q = await P(); if (q.brake === 1 && q.vf < -5) { rev = true; if (!shot) { shot = true; await page.screenshot({ path: `tools/out/spak-${lang}-2-backa.png` }); } } }
const p3b = await P(); show('drar bakåt 1,7 s', p3b);
check(rev, 'bakåt: bilen backar');
await page.waitForTimeout(2500);
const p3c = await P(); show('drar bakåt 4,1 s', p3c);
check(Math.abs(deg(p3c.ang - back)) < 60, `har vänt mot spaken (kvar ${Math.abs(deg(p3c.ang - back))}°)`);
await touch('touchEnd'); await page.waitForTimeout(1500);
// 4. fast mot räcket: ställ bilen vinkelrätt mot vägkanten och gasa in i den
const set = await page.evaluate(() => {
  const R = window.KK.G.race, p = R.player, T = R.T; let i = p.si;
  for (let k = 0; k < T.X.length; k++) { const j = (p.si + 40 + k) % T.X.length; if (T.flags[j] & 2) { i = j; break; } }
  const d = T.HW ? T.HW[i] : p.hw;
  p.placeAt(T, i, d + 1, 0); p.ang = Math.atan2(T.NY[i], T.NX[i]) - 0.25; // fronten mot räcket på höger sida
  return { i, rail: !!(T.flags[i] & 2) };
});
console.log('ställd mot räcket', JSON.stringify(set));
const p4a = await P();
[dx, dy] = scr(p4a.ang); // fingret pekar rakt in i räcket
await touch('touchStart', 300, 250); await touch('touchMove', 300 + dx, 250 + dy);
let sawBack = false;
for (let k = 0; k < 14; k++) { await page.waitForTimeout(200); const q = await P(); if (q.brake === 1 && q.vf < -3) sawBack = true; }
const p4 = await P(); show('mot räcket 2,8 s', p4);
check(sawBack, 'fast mot räcket: backar loss själv');
await touch('touchEnd');
console.log(errors.length ? errors.join('\n') : 'inga fel');
console.log(ok ? 'ALLT OK' : 'NÅGOT FEL');
await browser.close();
