// UI-kit i spelpixlar: kort, knappar, ikoner, reglage, valutapiller och ett rutnät med fokus
// som styrs med pekskärm, mus, tangentbord och handkontroll.
import { drawText, GRAD, tw } from './text.js?v=6';
import { sfx } from './audio.js?v=6';
import { input } from './input.js?v=6';

// Säker zon (notch, hemindikator) i logiska pixlar. ox = hur långt UI:t är förskjutet åt höger.
export const SAFE = { l: 0, r: 0, t: 0, b: 0, ox: 0 };
// pekarens läge i UI:ts koordinater
export const ptr = (p) => (p ? [p[0] - SAFE.ox, p[1]] : null);
export const inR = (p, r) => p && r && p[0] >= r.x && p[0] < r.x + r.w && p[1] >= r.y && p[1] < r.y + r.h;

// ---------- grundformer ----------
// hörnprofil: hur långt in varje rad uppifrån börjar (pixelrundad cirkel)
const PROF = { 1: [1], 2: [2, 1], 3: [3, 1, 1], 4: [4, 2, 1, 1], 5: [5, 3, 2, 1, 1] };
const prof = (rad, w, h) => PROF[Math.max(0, Math.min(rad, Math.floor(Math.min(w, h) / 2), 5))] || [];
// rektangel med rundade hörn i pixlar
export function rrect(ctx, x, y, w, h, fill, rad = 2) {
  x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
  ctx.fillStyle = fill;
  const p = prof(rad, w, h), n = p.length;
  for (let j = 0; j < n; j++) { ctx.fillRect(x + p[j], y + j, w - p[j] * 2, 1); ctx.fillRect(x + p[j], y + h - 1 - j, w - p[j] * 2, 1); }
  ctx.fillRect(x, y + n, w, h - n * 2);
}
// kontur med rundade hörn
export function rline(ctx, x, y, w, h, col, rad = 2) {
  x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
  ctx.fillStyle = col;
  const p = prof(rad, w, h), n = p.length;
  for (let j = 0; j < n; j++) {
    const a = p[j], b = j ? p[j - 1] : w / 2, len = Math.max(1, j ? b - a : w - a * 2);
    if (!j) { ctx.fillRect(x + a, y, w - a * 2, 1); ctx.fillRect(x + a, y + h - 1, w - a * 2, 1); continue; }
    for (const yy of [y + j, y + h - 1 - j]) { ctx.fillRect(x + a, yy, len, 1); ctx.fillRect(x + w - a - len, yy, len, 1); }
  }
  ctx.fillRect(x, y + n, 1, h - n * 2); ctx.fillRect(x + w - 1, y + n, 1, h - n * 2);
}
// kort: mörkt glas med mjuk kant och skugga
export function card(ctx, x, y, w, h, opt = {}) {
  rrect(ctx, x + 1, y + 2, w, h, 'rgba(6,4,14,0.55)', 3);
  rrect(ctx, x, y, w, h, opt.fill || 'rgba(22,17,42,0.92)', 3);
  rline(ctx, x, y, w, h, opt.border || '#3e3866', 3);
  ctx.fillStyle = 'rgba(255,255,255,0.06)'; ctx.fillRect(Math.round(x) + 3, Math.round(y) + 1, Math.round(w) - 6, 1);
}

// ---------- knappstilar ----------
const STYLE = {
  primary: { fill: '#c8262e', hi: '#ff6a52', lo: '#7a1218', text: GRAD.white },
  gold: { fill: '#d89a18', hi: '#ffe680', lo: '#7a4a08', text: GRAD.white },
  green: { fill: '#2f9a44', hi: '#8ef07a', lo: '#14501e', text: GRAD.white },
  red: { fill: '#b3202a', hi: '#ff7a64', lo: '#5c0c12', text: GRAD.white },
  tile: { fill: '#2a2448', hi: '#4a4278', lo: '#15112a', text: GRAD.white },
  dark: { fill: '#1c1834', hi: '#3a3460', lo: '#0c0a18', text: GRAD.white },
};
// knappyta: fylld, med ljus överkant och mörk underkant (3D), nedtryckt = sjunker 1 px
export function btn(ctx, r, style = 'tile', st = {}) {
  const S = STYLE[style] || STYLE.tile;
  const down = st.pressed ? 1 : 0;
  const x = r.x, y = r.y + down, w = r.w, h = r.h - down;
  if (!down) rrect(ctx, x, y + 1, w, h, S.lo, 3);
  rrect(ctx, x, y, w, h - (down ? 0 : 1), st.dis ? '#2a2638' : S.fill, 3);
  ctx.fillStyle = st.dis ? 'rgba(255,255,255,0.05)' : S.hi; ctx.globalAlpha = st.dis ? 1 : 0.55;
  ctx.fillRect(Math.round(x) + 3, Math.round(y) + 1, Math.round(w) - 6, 1);
  ctx.globalAlpha = 1;
  if (st.focus) focusRing(ctx, r, st.t || 0);
}
// fokusram för tangentbord/handkontroll (pulserar lätt)
export function focusRing(ctx, r, t) {
  const a = 0.75 + Math.sin(t * 6) * 0.25;
  ctx.globalAlpha = a;
  rline(ctx, r.x - 2, r.y - 2, r.w + 4, r.h + 4, '#fff2a0', 4);
  ctx.globalAlpha = 1;
}
// liten röd/grön bricka med text eller bara en prick
export function badge(ctx, x, y, text = '', col = '#e8341c') {
  if (!text) { rrect(ctx, x - 3, y - 3, 7, 7, '#1a1426', 2); rrect(ctx, x - 2, y - 2, 5, 5, col, 1); ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.fillRect(x - 1, y - 2, 2, 1); return; }
  const w = Math.max(9, tw(text) + 6);
  rrect(ctx, x - w / 2 - 1, y - 5, w + 2, 11, '#1a1426', 3);
  rrect(ctx, x - w / 2, y - 4, w, 9, col, 3);
  drawText(ctx, text, x, y - 2, { color: 0xffffff, align: 'c', shadow: false, outline: null });
}
// av/på-reglage
export function toggle(ctx, x, y, on, t = 0) {
  const w = 20, h = 10;
  rrect(ctx, x, y, w, h, on ? '#2f9a44' : '#3a3450', 4);
  rline(ctx, x, y, w, h, on ? '#8ef07a' : '#5a5478', 4);
  const kx = on ? x + w - 9 : x + 1;
  rrect(ctx, kx, y + 1, 8, 8, '#f2f0ec', 3);
  ctx.fillStyle = '#b8b4c0'; ctx.fillRect(kx + 2, y + 7, 4, 1);
  void t;
  return w;
}
// fyllnadsstapel
export function bar(ctx, x, y, w, h, frac, col = '#f2c21c', bg = '#141026') {
  rrect(ctx, x, y, w, h, bg, h >= 5 ? 2 : 0);
  const fw = Math.round((w - 2) * Math.max(0, Math.min(1, frac)));
  if (fw > 0) { rrect(ctx, x + 1, y + 1, fw, h - 2, col, h >= 6 ? 1 : 0); ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(x + 1, y + 1, fw, 1); }
}

// ---------- ikoner (pixelkartor, 1 = huvudfärg, 2 = skugga, 3 = ljus) ----------
const ICONS = {
  trophy: ['3111112', '1311112', '1.111.1', '1.111.1', '.11112.', '..112..', '...1...', '..112..', '.11112.'],
  star: ['....3....', '...313...', '...111...', '311111112', '.1111112.', '..11112..', '..112112.', '.112...12', '.12.....2'],
  friends: ['......22..', '.33..2222.', '3111.2222.', '1111..22..', '.11.......', '.....22222', '3111122222', '1111112222', '1111112222'],
  flag: ['1........', '13232323.', '12323232.', '13232323.', '12323232.', '1........', '1........', '1........', '1........'],
  watch: ['...111...', '....1....', '..31112..', '.3.....2.', '1....1..2', '1...1...2', '1.......2', '.1.....2.', '..11112..'],
  f1: ['3.........3.', '11...33..112', '111111111112', '211111111112', '.44.....44..', '.44.....44..'],
  car: ['...3311...', '..1....2..', '.3111111..', '3111111112', '1111111112', '.22....22.'],
  bag: ['...111...', '..1...2..', '..1...2..', '311111112', '311111112', '311111112', '311111112', '311111112', '.2222222.'],
  crown: ['1...3...1', '13.111.12', '111111112', '111111112', '.1111112.', '.2222222.'],
  gear: ['...1.1...', '.3111112.', '..12.12..', '.12...12.', '.12...12.', '..12.12..', '.1111112.', '...2.2...'],
  back: ['...1.....', '..11.....', '.11111111', '111111111', '.11111111', '..11.....', '...1.....'],
  check: ['.......11', '......11.', '11...11..', '.11.11...', '..111....', '...1.....'],
  chev: ['1..', '11.', '.11', '11.', '1..'],
  up: ['..1..', '.111.', '11.11', '1...1'],
  down: ['1...1', '11.11', '.111.', '..1..'],
  coin: ['.3311.', '311112', '312112', '312112', '311112', '.2222.'],
  gem: ['.3311.', '311112', '.1112.', '..12..'],
  play: ['1....', '131..', '1111.', '11112', '1112.', '112..', '1....'],
  lockI: ['.111.', '1...1', '1...1', '31112', '31.12', '31112'],
};
const ICOL = {
  trophy: '#ffcc33', star: '#ffcc33', friends: '#7ad0ff', flag: '#f2f0ec', watch: '#a8e0ff', f1: '#ff5a48',
  car: '#ff7a48', bag: '#ffb030', crown: '#ffcc33', gear: '#c8c4d8', back: '#f2f0ec', check: '#7ae06a',
  chev: '#9a94b0', up: '#d8d4e8', down: '#d8d4e8', coin: '#d8dce8', gem: '#ffcc33', play: '#ffffff', lockI: '#c8c0d8',
};
function shade(hex, k) {
  const n = parseInt(hex.slice(1), 16), f = (c) => Math.max(0, Math.min(255, Math.round(k > 0 ? c + (255 - c) * k : c * (1 + k))));
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
}
const icache = new Map();
function iconCanvas(name, col, sc) {
  const key = name + col + sc;
  let c = icache.get(key);
  if (c) return c;
  const m = ICONS[name];
  const w = Math.max(...m.map((r) => r.length)), h = m.length;
  c = document.createElement('canvas'); c.width = (w + 2) * sc; c.height = (h + 2) * sc;
  const g = c.getContext('2d');
  const C = { 1: col, 2: shade(col, -0.35), 3: shade(col, 0.45), 4: '#3a3450' };
  if (name === 'flag') { C[2] = '#2a2640'; C[3] = '#f2f0ec'; C[1] = '#c8c4d0'; }
  if (name === 'coin') { C[1] = '#c8ccd8'; C[2] = '#7a8098'; C[3] = '#ffffff'; }
  g.fillStyle = '#1a1426';
  m.forEach((r, j) => [...r].forEach((ch, i) => { if (ch !== '.') for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [1, 1]]) g.fillRect((i + 1 + dx) * sc, (j + 1 + dy) * sc, sc, sc); }));
  m.forEach((r, j) => [...r].forEach((ch, i) => { if (C[ch]) { g.fillStyle = C[ch]; g.fillRect((i + 1) * sc, (j + 1) * sc, sc, sc); } }));
  c.iw = w * sc; c.ih = h * sc;
  if (icache.size > 300) icache.clear();
  icache.set(key, c);
  return c;
}
// ritar ikonen med övre vänstra hörnet i x,y; returnerar bredden
export function icon(ctx, name, x, y, sc = 1, col = null) {
  if (!ICONS[name]) return 0;
  const c = iconCanvas(name, col || ICOL[name], sc);
  ctx.drawImage(c, Math.round(x) - sc, Math.round(y) - sc);
  return c.iw;
}
export const iconSize = (name, sc = 1) => { const m = ICONS[name]; return m ? [Math.max(...m.map((r) => r.length)) * sc, m.length * sc] : [0, 0]; };

// valutapille: ikon + tal, högerjusterad mot x; returnerar vänsterkanten
export function pill(ctx, xr, y, ic, text, col = 0xffe080, st = {}) {
  const w = tw(text) + 22, x = xr - w;
  rrect(ctx, x, y, w, 14, st.pressed ? 'rgba(60,52,96,0.95)' : 'rgba(14,10,30,0.82)', 4);
  rline(ctx, x, y, w, 14, '#3e3866', 4);
  icon(ctx, ic, x + 4, y + (ic === 'gem' ? 5 : 4));
  drawText(ctx, text, x + 14, y + 5, { color: col });
  return { x, y, w, h: 14 };
}

// ---------- rutnät med fokus ----------
// items: [{ id, r: {x,y,w,h} (sätts av layout), draw(ctx, r, st), ok(), dis(), noFocus }]
export class Grid {
  constructor(items, opt = {}) { this.items = items; this.sel = opt.sel || 0; this.opt = opt; this.hub = true; }
  get cur() { return this.items[this.sel]; }
  focusable(i) { const it = this.items[i]; return it && it.r && !it.noFocus; }
  move(dx, dy) {
    const a = this.cur && this.cur.r; if (!a) return;
    const ax = a.x + a.w / 2, ay = a.y + a.h / 2;
    let best = -1, bs = 1e9;
    this.items.forEach((it, i) => {
      if (i === this.sel || !this.focusable(i)) return;
      const b = it.r, bx = b.x + b.w / 2, by = b.y + b.h / 2;
      // kanten i rörelseriktningen måste ligga förbi den nuvarande
      const ahead = dx > 0 ? b.x >= a.x + a.w - 2 : dx < 0 ? b.x + b.w <= a.x + 2 : dy > 0 ? b.y >= a.y + a.h - 2 : b.y + b.h <= a.y + 2;
      if (!ahead) return;
      const main = dx ? Math.abs(bx - ax) : Math.abs(by - ay);
      const ov = dx ? Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y)) : Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x));
      const side = dx ? Math.abs(by - ay) : Math.abs(bx - ax);
      const s = main + (ov > 0 ? 0 : side * 2) - ov * 0.1;
      if (s < bs) { bs = s; best = i; }
    });
    if (best >= 0) { this.sel = best; sfx('menu'); }
  }
  fire(i) {
    const it = this.items[i]; if (!it) return;
    if (it.dis && it.dis()) { sfx('deny'); if (it.denied) it.denied(); return; }
    if (it.ok) it.ok();
  }
  action(a) {
    if (a === 'up') this.move(0, -1);
    else if (a === 'down') this.move(0, 1);
    else if (a === 'left') this.move(-1, 0);
    else if (a === 'right') this.move(1, 0);
    else if (a === 'ok') this.fire(this.sel);
    else if (a === 'back' && this.opt.back) { sfx('back'); this.opt.back(); }
    else if (a && a.tap) {
      for (let i = this.items.length - 1; i >= 0; i--) {
        const it = this.items[i];
        if (inR(a.tap, it.hit || it.r)) { if (!it.noFocus) this.sel = i; this.fire(i); return; }
      }
    }
  }
  draw(ctx, vw, vh, t) {
    if (this.opt.layout) this.opt.layout(this.items, vw, vh);
    // musen väljer det den svävar över
    const p = ptr(input.pointer);
    if (!input.touch && p && (!this.lastP || p[0] !== this.lastP[0] || p[1] !== this.lastP[1])) {
      this.items.forEach((it, i) => { if (!it.noFocus && inR(p, it.r)) this.sel = i; });
    }
    this.lastP = p;
    const pr = ptr(input.press);
    const kb = input.lastDevice !== 'touch';
    this.items.forEach((it, i) => {
      if (!it.r || !it.draw) return;
      it.draw(ctx, it.r, { focus: kb && i === this.sel, sel: i === this.sel, pressed: inR(pr, it.hit || it.r), t, dis: it.dis && it.dis() });
    });
  }
}
