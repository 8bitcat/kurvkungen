// s2: spöket i tidsjakten. Bästa varvet spelas in (position var 0,1 s) och körs som en genomskinlig bil nästa gång.
// Eget spöke sparas lokalt per bana; i Veckans GP hämtas den snabbaste vännens spöke från servern.
// Format: «t,x,y,z,a;…» med t i 1/100 s, x/y/z i hela enheter och a i 1/100 radian (samma som servern sparar).
const KEY = 'kurvkungen.spoke.';
export const SPOKE_DT = 0.1;
export function koda(rec) { return rec.map((p) => p.join(',')).join(';'); }
export function avkoda(s) {
  if (!s) return null;
  const d = String(s).split(';').map((r) => r.split(',').map(Number)).filter((p) => p.length === 5 && p.every(Number.isFinite));
  return d.length > 3 ? d : null;
}
export function egetSpoke(bana) {
  try { const j = JSON.parse(localStorage.getItem(KEY + bana)); if (j && j.d) return { ...j, s: avkoda(j.d) }; } catch { /* tomt */ }
  return null;
}
export function sparaEget(bana, tid, rec, bil) {
  try { localStorage.setItem(KEY + bana, JSON.stringify({ tid, d: koda(rec), bil })); return true; } catch { return false; }
}
// en sampel: [t*100, x, y, z, a*100]
export const sampel = (lapT, c) => [Math.round(lapT * 100), Math.round(c.x), Math.round(c.y), Math.round(c.z), Math.round(c.ang * 100)];
// läget vid tiden lapT (interpolerat), eller sista läget när spöket är i mål
export function lage(g, lapT) {
  const s = g.s, tt = lapT * 100;
  if (!s || !s.length) return null;
  let i = g.i || 0;
  if (i >= s.length || s[i][0] > tt) i = 0;
  while (i < s.length - 1 && s[i + 1][0] <= tt) i++;
  g.i = i;
  const a = s[i], b = s[Math.min(s.length - 1, i + 1)], span = b[0] - a[0], f = span > 0 ? Math.max(0, Math.min(1, (tt - a[0]) / span)) : 0;
  let da = (b[4] - a[4]) / 100; while (da > Math.PI) da -= Math.PI * 2; while (da < -Math.PI) da += Math.PI * 2;
  return { x: a[1] + (b[1] - a[1]) * f, y: a[2] + (b[2] - a[2]) * f, z: a[3] + (b[3] - a[3]) * f, a: a[4] / 100 + da * f, klar: tt > s[s.length - 1][0] };
}
