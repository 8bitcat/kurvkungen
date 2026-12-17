// Menyer ritade i spelpixlar: lista med val, vänster/höger-värden, klick/tryck och tangentbord.
// Rader som stora knappar (pekvänliga), tillbaka-knapp i rubriken, reglage för PÅ/AV,
// pilknappar för val, pil för undermenyer och rullning när listan inte får plats.
import { drawText, GRAD, tw } from './text.js?v=7';
import { sfx } from './audio.js?v=9';
import { input } from './input.js?v=7';
import { card, rrect, btn, icon, iconSize, toggle, ptr, inR, focusRing } from './gui.js?v=7';

const BACK_LABELS = new Set(['TILLBAKA', 'KLAR']);
// huvudknappar (grön, centrerad text) och farliga val (röd text)
const PRIMARY = new Set(['KÖR!', 'HÄMTA', 'STARTA LOPPET!', 'STARTA SÄSONGEN', 'FORTSÄTT SÄSONGEN']);
const DANGER = new Set(['NOLLSTÄLL SPELET', 'AVSLUTA LOPPET', 'LÄMNA LOPPET', 'TA BORT VÄN', 'STÄNG RUMMET', 'LÄMNA RUMMET', 'AVBRYT GP:T']);
// «kör»-valen: flyttas ur listan till en stor grön knapp i menyns fot, bredvid en röd TILLBAKA
const GO = new Set(['KÖR!', 'TILL KVALET!', 'HÄMTA', 'STARTA LOPPET!', 'STARTA SÄSONGEN']);
const ON = new Set(['PÅ']), OFF = new Set(['AV']);

export class Menu {
  constructor(title, items, opt = {}) {
    this.title = title; this.items = items; this.sel = 0; this.opt = opt; this.hits = [];
    this.scroll = 0; this.dragAcc = 0; this.lastSel = -1;
    for (const it of items) {
      // undermenyer skrivs "NAMN  >": pilen ritas som ikon i stället
      if (typeof it.label === 'string' && /\s+>$/.test(it.label)) { it.label = it.label.replace(/\s+>$/, ''); it.chev = true; }
      // TILLBAKA/KLAR blir tillbaka-knappen i rubriken (finns rubrik)
      if (title && BACK_LABELS.has(it.label) && !it.value && !it.left && !it.right) it.isBack = true;
      if (PRIMARY.has(it.label) && !it.left && !it.right && it.primary !== false) it.primary = true;
      if (DANGER.has(it.label)) it.danger = true;
    }
    this.backItem = items.find((it) => it.isBack) || null;
    this.goItem = items.find((it) => GO.has(it.label) && !it.left && !it.right && it.primary !== false) || null;
    if (this.goItem) this.goItem.go = true;
    this.fix();
  }
  get backFn() { return this.backItem ? this.backItem.ok : this.opt.back || null; }
  skip(it) { return !it || it.sep || it.isBack || (it.dis && it.dis()); }
  fix() { let n = 0; while (this.items[this.sel] && this.skip(this.items[this.sel]) && n++ < this.items.length) this.sel = (this.sel + 1) % this.items.length; }
  move(d) {
    const n = this.items.length;
    for (let k = 1; k <= n; k++) {
      const j = (this.sel + d * k + n * 4) % n;
      if (!this.skip(this.items[j])) { this.sel = j; sfx('menu'); return; }
    }
  }
  // farliga val (avbryt, lämna, ta bort) kräver ett andra tryck inom tre sekunder
  armed(it) { return it.danger && !it.value && it._armT && performance.now() - it._armT < 3000; }
  run(it) {
    if (it.danger && !it.value && !this.armed(it)) { it._armT = performance.now(); sfx('deny'); return; }
    it._armT = 0; it.ok();
  }
  goBack() { const f = this.backFn; if (!f) return; if (this.backItem) this.backItem.ok(); else { sfx('back'); f(); } }
  action(a) {
    const it = this.items[this.sel];
    if (a === 'up') this.move(-1);
    else if (a === 'down') this.move(1);
    else if (a === 'left' && it && it.left) { it.left(); sfx('menu'); }
    else if (a === 'right' && it && it.right) { it.right(); sfx('menu'); }
    else if (a === 'ok' && it && it.ok) { if (it.dis && it.dis()) { sfx('deny'); return; } this.run(it); }
    else if (a === 'back') this.goBack();
    else if (a && a.drag != null) { this.dragAcc += a.drag; }
    else if (a && a.tap) {
      const [x, y] = a.tap;
      for (const h of this.hits) {
        if (x >= h.x && x < h.x + h.w && y >= h.y && y < h.y + h.h) {
          if (h.kind === 'back') { this.goBack(); return; }
          if (h.kind === 'su') { this.scroll--; sfx('menu'); return; }
          if (h.kind === 'sd') { this.scroll++; sfx('menu'); return; }
          const it2 = this.items[h.i];
          if (it2.dis && it2.dis()) { sfx('deny'); return; }
          if (h.kind === 'l' && it2.left) { this.sel = h.i; it2.left(); sfx('menu'); return; }
          if (h.kind === 'r' && it2.right) { this.sel = h.i; it2.right(); sfx('menu'); return; }
          this.sel = h.i; this.lastSel = h.i;
          if (it2.ok) this.run(it2); else if (it2.right) { it2.right(); sfx('menu'); }
          return;
        }
      }
      if (this.opt.back && this.opt.tapOutsideBack) this.opt.back();
    }
  }
  // menyns fot: röd TILLBAKA (pil) till vänster, grön KÖR (spela-ikon) till höger – stora tryckytor
  drawFoot(ctx, t, X, fy, W, fh, back, go) {
    const press = ptr(input.press), pp = ptr(input.pointer);
    const gap = 4, inner = W - 8;
    const bw = back && go ? Math.round(inner * 0.38) : back ? Math.round(inner * 0.5) : 0;
    const one = (r, style, ic, label, sub, focus) => {
      const pr = inR(press, r), dy = pr ? 1 : 0;
      btn(ctx, r, style, { pressed: pr, focus, t });
      const big = tw(label, { big: true }) + 14 < r.w;
      const iw = iconSize(ic)[0], lw = big ? tw(label, { big: true }) : tw(label), cw = iw + 5 + lw;
      const cx = Math.round(r.x + r.w / 2 - cw / 2);
      const ty = r.y + Math.round((r.h - (sub ? 16 : big ? 7 : 5)) / 2) + dy;
      icon(ctx, ic, cx, ty + (big ? 1 : 0), 1, '#ffffff');
      drawText(ctx, label, cx + iw + 5, ty, big ? { big: true, grad: GRAD.white } : { color: 0xffffff });
      if (sub) drawText(ctx, sub, r.x + r.w / 2, ty + 11, { color: style === 'green' ? 0xd8ffc8 : 0xffd8d0, align: 'c' });
    };
    if (back) {
      const r = { x: X + 4, y: fy, w: bw, h: fh };
      const lab = this.backItem ? this.backItem.label : 'TILLBAKA';
      one(r, 'red', lab === 'KLAR' ? 'check' : 'back', lab, null, false);
      this.hits.push({ ...r, kind: 'back' });
    }
    if (go) {
      const i = this.items.indexOf(go), dis = go.dis && go.dis();
      const r = { x: X + 4 + (bw ? bw + gap : 0), y: fy, w: inner - (bw ? bw + gap : 0), h: fh };
      if (!input.touch && pp && inR(pp, r) && this.lastP && (pp[0] !== this.lastP[0] || pp[1] !== this.lastP[1]) && !dis) this.sel = i;
      const sub = go.value ? String(go.value()) : '';
      one(r, dis ? 'dark' : 'green', 'play', go.label, sub && fh >= 22 ? sub : null, this.sel === i && input.lastDevice !== 'touch');
      this.hits.push({ ...r, i, kind: 'row' });
    }
  }
  // y < 0 = avstånd från nederkanten; top = lägsta y (under topplisten)
  draw(ctx, vw, vh, t, x = null, y = null, w = null, top = 6) {
    const o = this.opt;
    const W = w || o.w || 200;
    const rows = this.items.filter((it) => !it.isBack && !it.go);
    const n = rows.length;
    // u5: 44 pt-rader på pekskärm (26 bildpunkter), och opt.cols spalter (inställningarna, GP-listan)
    const cols = o.cols || 1, nr = Math.ceil(n / cols);
    let rowH = Math.max(o.rowH || 15, input.touch ? 26 : 15);
    const back = !!(this.title && this.backFn) && !o.noBack;   // noBack: ingen röd TILLBAKA i foten (pausmenyn har FORTSÄTT)
    const go = this.goItem;
    const headH = this.title ? 21 : 5;
    // foten: röd TILLBAKA och grön KÖR som stora knappar under listan
    const footH = back || go ? (input.touch ? 26 : 22) + 4 : 0;
    const avail = vh - top - 6 - headH - 6 - footH;
    // krymp hellre till 22 (37 pt) än att rulla, men aldrig mindre: annars rullar listan med hela rader
    if (nr && nr * rowH > avail) { const f = Math.floor(avail / nr); rowH = input.touch ? (f >= (o.minH || 22) ? f : rowH) : Math.max(13, f); }
    const vis = nr ? Math.max(1, Math.min(nr, Math.floor(avail / rowH))) : 0;
    const scrolls = vis < nr;
    const H = headH + vis * rowH + 4 + footH;
    const X = x ?? Math.round(vw / 2 - W / 2);
    let Y = y != null && y < 0 ? vh + y - H : y ?? Math.round(vh / 2 - H / 2 + (o.dy || 0));
    Y = Math.max(top, Math.min(Y, vh - H - 4));
    card(ctx, X, Y, W, H);
    this.hits = [];
    if (this.title) {
      drawText(ctx, this.title, X + W / 2, Y + 7, { big: true, scale: 1, grad: GRAD.gold, align: 'c' });
      ctx.fillStyle = 'rgba(242,194,28,0.35)'; ctx.fillRect(X + 6, Y + headH - 4, W - 12, 1);
    }
    if (footH) this.drawFoot(ctx, t, X, Y + H - footH, W, footH - 4, back, go);
    // rullning: håll det valda synligt, dra med fingret
    const selIdx = rows.indexOf(this.items[this.sel]), selRow = selIdx < 0 ? -1 : Math.floor(selIdx / cols);
    if (scrolls) {
      while (this.dragAcc <= -rowH) { this.scroll++; this.dragAcc += rowH; }
      while (this.dragAcc >= rowH) { this.scroll--; this.dragAcc -= rowH; }
      if (this.sel !== this.lastSel && selRow >= 0) {
        if (selRow < this.scroll) this.scroll = selRow;
        if (selRow >= this.scroll + vis) this.scroll = selRow - vis + 1;
      }
      this.scroll = Math.max(0, Math.min(nr - vis, this.scroll));
    } else { this.scroll = 0; this.dragAcc = 0; }
    this.lastSel = this.sel;
    // musen väljer raden den svävar över
    const pp = ptr(input.pointer);
    const hover = !input.touch && pp && (!this.lastP || pp[0] !== this.lastP[0] || pp[1] !== this.lastP[1]);
    this.lastP = pp;
    const press = ptr(input.press);
    const cw0 = Math.floor((W - 8 - (cols - 1) * 4) / cols);
    for (let cell = this.scroll * cols; cell < Math.min(n, (this.scroll + vis) * cols); cell++) {
      const it = rows[cell], i = this.items.indexOf(it);
      const yy = Y + headH + (Math.floor(cell / cols) - this.scroll) * rowH, cx0 = X + 4 + (cell % cols) * (cw0 + 4);
      if (it.sep) continue;
      const r = { x: cx0, y: yy, w: cols > 1 ? cw0 : W - 8, h: rowH - 2 };
      const RX = r.x + r.w - 6, CX = r.x + r.w / 2;
      if (hover && inR(pp, r) && !this.skip(it)) this.sel = i;
      const dis = it.dis && it.dis();
      const on = i === this.sel;
      const pressed = inR(press, r);
      const ty = r.y + Math.round((r.h - 5) / 2) + (pressed ? 1 : 0);
      if (it.primary) {
        // huvudknapp: grön, texten i mitten (värdet, t.ex. banan, står till höger)
        btn(ctx, r, dis ? 'dark' : 'green', { pressed, dis });
        if (on && input.lastDevice !== 'touch') focusRing(ctx, r, t);
        const big = r.h >= 16, ly = r.y + Math.round((r.h - (big ? 7 : 5)) / 2) + (pressed ? 1 : 0);
        drawText(ctx, it.label, CX, ly, big ? { big: true, grad: GRAD.white, align: 'c' } : { color: 0xffffff, align: 'c' });
        if (it.value) { const v = String(it.value()); if (v) drawText(ctx, v, RX, ty, { color: 0xe0ffd0, align: 'r' }); }
        this.hits.push({ x: r.x, y: yy - 1, w: r.w, h: rowH, i, kind: 'row' });
        continue;
      }
      if (on) btn(ctx, r, 'primary', { pressed });
      else rrect(ctx, r.x, r.y + (pressed ? 1 : 0), r.w, r.h, pressed ? 'rgba(255,255,255,0.12)' : 'rgba(255,255,255,0.045)', 3);
      const col = dis ? 0x6a6478 : on ? 0xffffff : it.danger ? 0xff8a78 : 0xd8d4e8;
      let lx = r.x + 7;
      // liten bild före texten (Fler spel: appens ikon); it.img(storlek) → duk eller null
      if (it.img) {
        const s = r.h - 2, im = it.img(s), iy = r.y + 1 + (pressed ? 1 : 0);
        if (im) ctx.drawImage(im, r.x + 3, iy, s, s);
        else rrect(ctx, r.x + 3, iy, s, s, 'rgba(255,255,255,0.1)', 3);
        lx = r.x + 3 + s + 5;
      }
      drawText(ctx, it.label, lx, ty, { color: col });
      let rx = RX;
      if (this.armed(it)) drawText(ctx, 'TRYCK IGEN', rx, ty, { color: on ? 0xffffff : 0xff8a78, align: 'r' });
      if (it.chev) { icon(ctx, 'chev', rx - 3, ty, 1, on ? '#ffffff' : '#8a84a0'); rx -= 10; }
      if (it.value) {
        const raw = it.value(), v = String(raw);
        const hasLR = it.left || it.right;
        const vc = it.vcol ? it.vcol() : on ? 0xffe080 : 0xc8c0a0;
        if (ON.has(v) || OFF.has(v)) toggle(ctx, rx - 20, r.y + Math.round((r.h - 10) / 2), ON.has(v), t);
        else if (hasLR) {
          const cw = 11, ch = Math.min(13, r.h - 4), cy = r.y + Math.round((r.h - ch) / 2);
          const chip = (cx, flip) => {
            rrect(ctx, cx, cy, cw, ch, on ? 'rgba(0,0,0,0.28)' : 'rgba(255,255,255,0.07)', 2);
            const ax = cx + 4, ay = cy + Math.round((ch - 5) / 2);
            ctx.fillStyle = on ? '#fff2a0' : '#a8a2c0';
            for (let j = 0; j < 5; j++) { const d = j < 3 ? j : 4 - j; ctx.fillRect(flip ? ax + 2 - d : ax + d, ay + j, 1, 1); ctx.fillRect(flip ? ax + 3 - d : ax + d + 1, ay + j, 1, 1); }
          };
          chip(rx - cw + 2, false);
          const vx = rx - cw - 3, sw = it.swatch && it.swatch();
          let vw2 = tw(v);
          if (sw) { vw2 = 16; rrect(ctx, vx - 16, cy + 1, 16, ch - 2, '#1a1426', 2); rrect(ctx, vx - 15, cy + 2, 14, ch - 4, sw, 1); ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(vx - 14, cy + 2, 12, 1); }
          else drawText(ctx, v, vx, ty, { color: vc, align: 'r' });
          chip(vx - vw2 - cw - 4, true);
          this.hits.push({ x: CX, y: yy - 1, w: r.w / 4, h: rowH, i, kind: 'l' }, { x: r.x + r.w * 3 / 4, y: yy - 1, w: r.w / 4 + 4, h: rowH, i, kind: 'r' });
        } else if (raw === 'LÅST' && cols > 1) icon(ctx, 'lockI', rx - 7, ty - 1, 1, on ? '#ffffff' : '#8a84a0');   // smala spalter: bara låset
        else if (v) { const vw3 = drawText(ctx, v, rx, ty, { color: vc, align: 'r' }); if (raw === 'LÅST') icon(ctx, 'lockI', rx - vw3 - 9, ty - 1, 1, on ? '#ffffff' : '#8a84a0'); }
      }
      if (it.pips) {
        const p = it.pips();
        if (p) {
          const [l, m] = p, px0 = r.x + Math.round(r.w * 0.42), py = r.y + Math.round((r.h - 8) / 2);
          for (let k2 = 0; k2 < m; k2++) {
            rrect(ctx, px0 + k2 * 8, py, 7, 8, '#1a1426', 1);
            ctx.fillStyle = k2 < l ? '#f2c21c' : '#3a3450'; ctx.fillRect(px0 + k2 * 8 + 1, py + 1, 5, 6);
            if (k2 < l) { ctx.fillStyle = '#fff2a0'; ctx.fillRect(px0 + k2 * 8 + 1, py + 1, 5, 1); }
          }
        }
      }
      this.hits.push({ x: r.x, y: yy - 1, w: r.w, h: rowH, i, kind: 'row' });
    }
    if (scrolls) {
      // rullningslist + pilar
      const sx = X + W - 3, sy = Y + headH, sh = vis * rowH - 2;
      ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.fillRect(sx, sy, 1, sh);
      const th = Math.max(6, Math.round(sh * vis / nr)), tp = sy + Math.round((sh - th) * this.scroll / (nr - vis));
      ctx.fillStyle = '#f2c21c'; ctx.fillRect(sx, tp, 1, th);
      if (this.scroll > 0) { icon(ctx, 'up', X + W / 2 - 2, Y + headH - 6, 1, '#f2c21c'); this.hits.unshift({ x: X + W / 2 - 20, y: Y + headH - 10, w: 40, h: 10, kind: 'su' }); }
      if (this.scroll < nr - vis) { icon(ctx, 'down', X + W / 2 - 2, Y + H - 4, 1, '#f2c21c'); this.hits.unshift({ x: X + W / 2 - 20, y: Y + H - 6, w: 40, h: 10, kind: 'sd' }); }
    }
    const it = this.items[this.sel];
    if (it && it.info) {
      const info = it.info();
      if (info) {
        const lines = Array.isArray(info) ? info : [info];
        const iw = Math.max(...lines.map((l) => tw(l))) + 14;
        const cx = Math.max(iw / 2 + 2, Math.min(vw - iw / 2 - 2, X + W / 2));
        const ih = lines.length * 8 + 7;
        const iy = Y + H + 4 + ih <= vh - 2 ? Y + H + 4 : Y - ih - 4;
        if (iy >= 2) {
          card(ctx, Math.round(cx - iw / 2), iy, iw, ih, { fill: 'rgba(14,10,30,0.92)', border: '#4a4478' });
          lines.forEach((l, k) => drawText(ctx, l, cx, iy + 4 + k * 8, { color: 0xd8d4e8, align: 'c' }));
        }
      }
    }
    return { X, Y, W, H };
  }
}

export const CUPS = [
  { id: 'brons', name: 'BRONSCUPEN', tracks: ['sjoviken', 'hostgarden', 'kanjonen', 'palmon'], skill: [0.15, 0.45], laps: 3, prize: 1, cars: 5, models: ['bubblan', 'pirat', 'komet', 'traktorn', 'pirat'], upg: 0, unlock: null },
  { id: 'silver', name: 'SILVERCUPEN', tracks: ['fjallet', 'hamnstaden', 'sjoviken_n', 'kanjonen_r', 'hostgarden_r'], skill: [0.35, 0.65], laps: 3, prize: 1.7, cars: 6, models: ['komet', 'buffel', 'polisen', 'muskel', 'skolbussen'], upg: 1, unlock: 'brons' },
  { id: 'guld', name: 'GULDCUPEN', tracks: ['vulkanen', 'palmon_r', 'hamnstaden_n', 'fjallet_r', 'manbasen'], skill: [0.55, 0.85], laps: 3, prize: 2.6, cars: 6, models: ['muskel', 'monstret', 'raket', 'svavaren', 'polisen'], upg: 2, unlock: 'silver' },
  { id: 'platina', name: 'PLATINACUPEN', tracks: ['manbasen_r', 'vulkanen_n', 'sjoviken_r_n', 'hamnstaden_r', 'kanjonen_n', 'fjallet_n'], skill: [0.7, 0.98], laps: 4, prize: 3.6, cars: 7, models: ['raket', 'formeln', 'pansarvagn', 'svavaren', 'monstret'], upg: 3, unlock: 'guld' },
  { id: 'kaos', name: 'KAOSCUPEN', tracks: ['hostgarden_n', 'palmon_n', 'vulkanen_r', 'manbasen_n'], skill: [0.5, 0.9], laps: 3, prize: 3, cars: 8, models: ['pansarvagn', 'skolbussen', 'traktorn', 'monstret', 'buffel'], upg: 3, unlock: 'silver' },
  { id: 'mars', name: 'MARSCUPEN', tracks: ['marsbasen', 'rodakanjonen_r', 'olympus', 'marsbasen_n', 'rodakanjonen_r_n', 'olympus_r'], skill: [0.75, 1.0], laps: 3, prize: 4, cars: 7, models: ['raket', 'formeln', 'monstret', 'svavaren', 'pansarvagn'], upg: 3, unlock: 'platina' },
];
export const PRIZES = [1000, 700, 500, 350, 250, 150];
export const POINTS = [10, 7, 5, 3, 2, 1];
