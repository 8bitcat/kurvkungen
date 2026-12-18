// KURVKUNGEN – start, skalning, spelloop och alla skärmar (titel, menyer, garage, cuper, lopp, resultat).
import { World } from './world.js?v=7';
import { Race } from './race.js?v=7';
import { Hud, ordinal, fmtTime } from './hud.js?v=7';
import { drawRace, prewarm, carSprite } from './render.js?v=7';
import { renderCar, palette, CAR_COLORS, lookKey } from './carsprites.js?v=7';
import { drawText, GRAD, panel, tw } from './text.js?v=7';
import { Menu, CUPS, PRIZES, POINTS } from './ui.js?v=7';
import { Grid, SAFE, card, btn, icon, badge, bar, pill, rrect, iconSize } from './gui.js?v=7';
import { input, pollActions, driveInput, touchButtons, setPointerMap, heldTouches, driveTouch, DRAG_R, STICK_R } from './input.js?v=7';
import { initAudio, sfx, startMusic, stopMusic, makeEngines, stopEngines, engineSet, setMusic, setSfx, audio } from './audio.js?v=9';
import { save, persist, resetSave, hadSave } from './save.js?v=7';
import { CARS, CAR_ORDER, UPGRADES, UPG_ORDER, FRONT, REAR, DRIVERS, ACCESSORIES, ACC_ORDER, PATTERNS, PATTERN_ORDER, FRONT_ORDER, REAR_ORDER, carStats, MARS_PATTERNS, MARS_BONUS } from './cars.js?v=7';
import { TRACKS, TRACK_ORDER, BASE_TRACKS, trackName, THEMES, GP_ORDER } from './tracks.js?v=7';
import { TEAMS, COMPOUNDS, COMPOUND_ORDER, POINTS as F1_POINTS, LAP_OPTIONS, teamById, f1Stats } from './f1.js?v=7';
import { lapEstimate } from './gp.js?v=7';
import { VERSION } from './version.js?v=7';
import { css } from './pix.js?v=7';
import { Host, Client, snapshot } from './net.js?v=7';
import { Mirror } from './mirror.js?v=7';
import { buildTrack } from './trackgeo.js?v=7';
import { SPOKE_DT, egetSpoke, sparaEget, sampel, lage as spokeLage, avkoda, koda } from './spoke.js?v=7';
import { makeAI } from './ai.js?v=7';
import { GPS, gpById, gpIndex, gpOpen, gpWon, nextGP, GP_BONUS, LEGENDS, SHOP_LEGENDS, ALL_CARS, giveCar, carState, carLockText, carGP, P as prof, earn, addGuld, payGuld, checkDaily, saveStreak, DAILY, MILESTONES, FRYS_PRIS, buyFrys, freeFrysLeft, passState, passXP, raceXP, passReward, passCar, seasonEnds, seasonIndex, PASS_LEVELS, XP_PER_LEVEL, dailyChallenge, challengeDone, challengeCheck, weeklyTrack, isoWeek, EXCHANGE, exchange, buyLegend, teamOpen, unlockTeam, TEAM_ORDER, dayKey, marsHar, marsSamling } from './prog.js?v=7';
import { HANDELSE, aktiv as handelseAktiv, taGava, uppdragVunnet, uppdragKlart, dagNr, dagar as handelseDagar, isMars } from './handelse.js?v=7';
import { PRODUCTS, buy, restore, startShop, canBuy, priceText } from './butik.js?v=7';
import { turnering, spokeSpara, spokeVan, V, startVanner, lista, laggTill, taBort, bjud, lopp, present, taBrev, forstaGP, rekord, veckotid, topplista, bytNamn } from './vanner.js?v=7';
import { FLERSPEL_RESERV } from './flerspel-lista.js?v=7';
import { gcLogin, gcScore, gcAchieve, gcShow, gcState } from './gamecenter.js?v=7';
import { betygOgonblick, betygsatt } from './betyg.js?v=7';
import { startNotiser, askOnce, setFriendPush, notisApp } from './notiser.js?v=7';
import { startaAppuppdatering } from './appuppdatering.js?v=7';
import { t as tr, LANG, setLang, nextLang, langName } from './lang.js?v=7';
startaAppuppdatering(); // tidigt: Capgo vill ha notifyAppReady inom 15 s, på webben gör den ingenting

// anonym statistik till stats.8bitcat.io (js/stats8.js): slumpat id, vilka dagar och vilka steg nedan
try { window.stats8?.start('kurvkungen', { version: VERSION, befintlig: hadSave }); } catch { /* utan statistik */ }
const st8 = (h) => { try { window.stats8?.h(h); } catch { /* ok */ } };
// p3: speltillfällen – en ny start eller en återkomst efter minst 30 minuter räknas som ett nytt tillfälle
function nyttTillfalle() { const nu = Date.now(); if (!save.sistStart || nu - save.sistStart > 30 * 60e3) save.sessN = (save.sessN || 0) + 1; save.sistStart = nu; persist(); }
nyttTillfalle();
document.addEventListener('visibilitychange', () => { if (document.hidden) { save.sistStart = Date.now(); persist(); } else nyttTillfalle(); });
gcLogin();
setTimeout(() => kollaMars(), 3000);   // Marssamlingen för den som redan har lackerna // Game Center: tyst inloggning i appen, ingenting på webben – spelet väntar aldrig
// steg som bara räknas första gången (sparas i profilen)
function st8en(h) { save.st8 = save.st8 || []; if (save.st8.includes(h)) return; save.st8.push(h); persist(); st8(h); }
// ett lopp i mål (alla lägen): första loppet, introduktionen (de tre första loppen med knapptips), första vinsten
// Game Center och betygsfrågan efter varje lopp i mål (grundregel 8, bonus 12)
function malLopp(place) {
  save.loppN = (save.loppN || 0) + 1;
  const R = G.race, cfg = G.cfg || {};
  if (place === 1) {
    gcAchieve('forsta_vinst');
    if (R && R.f1) gcAchieve('f1_vinst');
    const v = isoWeek();
    if (!save.vinstVecka || save.vinstVecka.v !== v) save.vinstVecka = { v, n: 0 };
    save.vinstVecka.n++;
    gcScore('vinstvecka', save.vinstVecka.n);
    betygOgonblick('vinst', { ny: save.loppN < 8 });
    const u = uppdragVunnet(cfg.track);
    if (u) toast(`${HANDELSE.namn}: DAGENS UPPDRAG KLART! +${fmtKr(u.kr)} KR +${u.guld} GULD`, GRAD.gold, 4);
  }
  gcAchieve('lopp100', Math.min(100, save.loppN));
  if ((save.streak?.n || 0) >= 7) gcAchieve('streak7');
  if (Object.keys(save.garage || {}).length >= 10) gcAchieve('garaget');
  const bl = R && R.player && R.player.bestLap;
  if (bl && String(cfg.track || '').startsWith('olympus')) gcScore('olympus', Math.round(bl * 100));
}
function statsLopp(place) {
  st8en('lopp1_klar');
  if (G.coach && (save.coach || 0) >= 3) st8en('intro_klar');
  if (place === 1) st8en('forsta_vinst');
  malLopp(place);
}

const Q = new URLSearchParams(location.search);
const canvas = document.getElementById('game');
const sctx = canvas.getContext('2d');
const view = document.createElement('canvas');
const ctx = view.getContext('2d');
let S = 3, VW = 480, VH = 270, OXs = 0, OYs = 0, DPR = 1;

function resize() {
  DPR = window.devicePixelRatio || 1;
  const w = Math.round(innerWidth * DPR), h = Math.round(innerHeight * DPR);
  canvas.width = w; canvas.height = h;
  canvas.style.width = innerWidth + 'px'; canvas.style.height = innerHeight + 'px';
  // Grand Prix-loppen visar mer av banan (större banor, snabbare bilar)
  const [dw, dh] = G.wide ? (input.touch ? [460, 259] : [560, 315]) : [400, 225];
  S = Math.max(1, Math.floor(Math.min(w / dw, h / dh)));
  VW = Math.floor(w / S); VH = Math.floor(h / S);
  OXs = Math.floor((w - VW * S) / 2); OYs = Math.floor((h - VH * S) / 2);
  view.width = VW; view.height = VH;
  // säker zon (notch och hemindikator) i logiska pixlar – menyerna ritas innanför den
  const cs = getComputedStyle(safeEl), px = (v) => parseFloat(v) || 0;
  SAFE.l = Math.max(0, Math.ceil((px(cs.paddingLeft) * DPR - OXs) / S));
  SAFE.r = Math.max(0, Math.ceil((px(cs.paddingRight) * DPR - (w - OXs - VW * S)) / S));
  SAFE.t = Math.max(0, Math.ceil((px(cs.paddingTop) * DPR - OYs) / S));
  SAFE.b = Math.max(0, Math.ceil((px(cs.paddingBottom) * DPR - (h - OYs - VH * S)) / S));
  if (Q.has('safe')) { const v = +Q.get('safe') || 28; SAFE.l = SAFE.r = v; SAFE.b = Math.round(v / 2); }
  layoutTouch();
}
const safeEl = document.createElement('div');
safeEl.style.cssText = 'position:fixed;left:0;top:0;width:0;height:0;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)';
document.body.appendChild(safeEl);
setPointerMap((cx, cy) => [Math.floor((cx * DPR - OXs) / S), Math.floor((cy * DPR - OYs) / S)]);
addEventListener('resize', resize);

prof();
if (save.champ && !gpById(save.champ.cup)) { save.champ = null; persist(); }
const G = { state: 'boot', t: 0, world: null, race: null, hud: null, cam: { x: 0, y: 0, z: 0, shx: 0, shy: 0, shake: 0 }, menu: null, cfg: null, msg: '', loadP: 0, follow: null, followT: 0, results: null, stats: {} };
window.G = G;

// ---------- pekknappar ----------
// m7: bakvapnets knapp heter som vapnet (MINOR, OLJA, RÖK …) i stället för BAK
function rearLbl() { const w = G.race?.player?.rearW || save.weapons?.rear || 'minor'; return w === 'bakraket' ? 'RAKET' : REAR[w]?.short || 'MINOR'; }
function layoutTouch() {
  touchButtons.length = 0;
  if (!input.touch) return;
  // knapparna hålls innanför den säkra zonen (Dynamic Island, rundade hörn, hemlinjen)
  const RX = VW - SAFE.r, BY = VH - SAFE.b, LX = SAFE.l;
  const PAUS = { id: 'pause', x: RX - 16, y: 108, r: 14, label: 'PAUSA' };
  if (G.state === 'race' && input.touchMode !== 'knappar') {
    // peka/dra: hela skärmen är gas och ratt – bara vapen/nitro (DRS/depå/däck i F1) som knappar
    if (G.race && G.race.f1) touchButtons.push({ id: 'fire', x: RX - 34, y: BY - 36, r: 20, label: 'DRS' }, { id: 'box', x: RX - 34, y: BY - 86, r: 15, label: 'BOX' }, { id: 'tyre', x: RX - 82, y: BY - 30, r: 15, label: 'DÄCK' });
    else touchButtons.push({ id: 'fire', x: RX - 34, y: BY - 36, r: 20, label: 'SKJUT' }, { id: 'rear', x: RX - 34, y: BY - 86, r: 15, label: rearLbl() }, { id: 'nitro', x: RX - 82, y: BY - 30, r: 15, label: 'NITRO' });
    if (input.touchMode === 'dra') touchButtons.push({ id: 'back', x: RX - 82, y: BY - 74, r: 13, label: 'BACKA' });
    touchButtons.push(PAUS);
  } else if (G.state === 'race') {
    touchButtons.push({ id: 'left', x: LX + 30, y: BY - 34, r: 22, label: '<' }, { id: 'right', x: LX + 82, y: BY - 34, r: 22, label: '>' });
    touchButtons.push({ id: 'brake', x: RX - 32, y: BY - 32, r: 20, label: 'BROMS' });
    if (!input.autoGas) touchButtons.push({ id: 'gas', x: RX - 80, y: BY - 32, r: 20, label: 'GAS' });
    if (G.race && G.race.f1) touchButtons.push({ id: 'fire', x: RX - 30, y: BY - 82, r: 17, label: 'DRS' }, { id: 'box', x: RX - 72, y: BY - 78, r: 14, label: 'BOX' }, { id: 'tyre', x: RX - (input.autoGas ? 76 : 122), y: BY - 30, r: 14, label: 'DÄCK' });
    else touchButtons.push({ id: 'fire', x: RX - 30, y: BY - 82, r: 17, label: 'SKJUT' }, { id: 'rear', x: RX - 72, y: BY - 78, r: 14, label: rearLbl() }, { id: 'nitro', x: RX - (input.autoGas ? 76 : 122), y: BY - 30, r: 14, label: 'NITRO' });
    touchButtons.push(PAUS);
  }
}
// m5: spakens «hem» – där vänstertummen brukar landa (innanför den säkra zonen)
const spakHem = () => [SAFE.l + 64, VH - SAFE.b - 56];
// introduktion i de första loppen: pulserande ringar och etiketter vid knapparna
const COACH = { left: 'STYR' }, RING = new Set(['left', 'right', 'gas']), VAPEN = new Set(['fire', 'nitro', 'rear']);
const VAPEN_TIPS = { fire: 'TRYCK SKJUT NÄR EN BIL ÄR FRAMFÖR DIG', nitro: 'TRYCK NITRO PÅ RAKSTRÄCKAN – EXTRA FART', rear: 'TRYCK MINOR – BILARNA BAKOM DIG KÖR PÅ DEM' };
// m7: efter startrutan pulserar loppets vapen med en rad tills spelaren har tryckt på det (högst 40 s)
function drawVapenTips(t, rt) {
  const id = G.vapen; if (!id || G.vapenKlar || rt < 9 || rt > 40) return;
  const b = touchButtons.find((x) => x.id === id);
  const txt = VAPEN_TIPS[id], w = tw(txt) + 12, cy = VH - SAFE.b - 50;   // ovanför vapenlisten
  ctx.globalAlpha = Math.min(1, (rt - 9) * 2);
  card(ctx, Math.round(VW / 2 - w / 2), cy, w, 14, { fill: 'rgba(14,10,30,0.88)', border: '#f2c21c' });
  drawText(ctx, txt, VW / 2, cy + 3, { color: 0xfff2a0, align: 'c' });
  if (b) {
    const pulse = 3 + Math.round((Math.sin(t * 6) + 1) * 1.5);
    ctx.fillStyle = '#fff2a0';
    for (let k = 0; k < 64; k++) { const an = k / 64 * 6.283; ctx.fillRect(Math.round(b.x + Math.cos(an) * (b.r + pulse)), Math.round(b.y + Math.sin(an) * (b.r + pulse)), 1, 1); }
  }
  ctx.globalAlpha = 1;
}
function drawCoach(t, rt) {
  const a = rt > 8 ? 9 - rt : Math.min(1, rt * 2);
  ctx.globalAlpha = Math.max(0, a);
  const head = input.touch ? (input.touchMode === 'peka' ? 'DRA DIT DU VILL KÖRA · DRA BAKÅT = BACKA' : input.touchMode === 'dra' ? 'HÅLL = GAS · DRA = STYR · SLÄPP = BROMS' : input.autoGas ? 'BILEN GASAR SJÄLV – DU STYR' : 'HÅLL GAS FÖR ATT KÖRA') : 'PILAR = KÖR · MELLANSLAG = SKJUT · SHIFT = NITRO · Z = BAKVAPEN';
  const sub = 'KÖR ÖVER PAKETEN: AMMO, NITRO, PENGAR OCH REPARATION';
  const w = Math.max(tw(head, { big: true }), tw(sub)) + 20;
  // a1/m4: rutan ligger nere, under bilen – startlamporna och nedräkningen överst syns hela tiden
  const cy = VH - SAFE.b - 84;
  card(ctx, Math.round(VW / 2 - w / 2), cy, w, 28, { fill: 'rgba(14,10,30,0.88)', border: '#f2c21c' });
  drawText(ctx, head, VW / 2, cy + 5, { big: true, grad: GRAD.gold, align: 'c' });
  drawText(ctx, sub, VW / 2, cy + 17, { color: 0xd8d4e8, align: 'c' });
  // m5: ett finger som drar från spakens ring, före KÖR! och de första två sekunderna (SPAK-läget)
  if (input.touch && input.touchMode === 'peka' && !G.rort && rt < 5) {
    const [sx, sy] = spakHem(), ph = (rt * 0.9) % 1, e = ph < 0.7 ? ph / 0.7 : 1;
    const fx = Math.round(sx + 22 * e), fy = Math.round(sy - 26 * e);
    ctx.fillStyle = 'rgba(255,242,160,0.35)';
    for (let k = 0; k < 6; k++) { const q = e * k / 6; ctx.fillRect(Math.round(sx + 22 * q) - 1, Math.round(sy - 26 * q) - 1, 3, 3); }
    ctx.fillStyle = '#1a1426'; ctx.fillRect(fx - 4, fy - 4, 9, 9);
    ctx.fillStyle = '#fff8ec'; ctx.fillRect(fx - 3, fy - 3, 7, 7);
    ctx.fillStyle = '#f2c21c'; ctx.fillRect(fx - 1, fy - 1, 3, 3);
    drawText(ctx, 'DRA', sx, sy + STICK_R + 4, { color: 0xffffff, align: 'c' });
  }
  if (input.touch) {
    const pulse = 3 + Math.round((Math.sin(t * 6) + 1) * 1.5);
    for (const b of touchButtons) {
      const lbl = COACH[b.id]; if (VAPEN.has(b.id) ? b.id !== G.vapen : !RING.has(b.id)) continue;
      ctx.fillStyle = '#fff2a0';
      for (let k = 0; k < 64; k++) { const an = k / 64 * 6.283; ctx.fillRect(Math.round(b.x + Math.cos(an) * (b.r + pulse)), Math.round(b.y + Math.sin(an) * (b.r + pulse)), 1, 1); }
      if (!lbl) continue;
      const bx = b.id === 'left' ? b.x + 26 : b.x, by = b.y - b.r - pulse - 12;
      const lw = tw(lbl) + 8;
      rrect(ctx, bx - lw / 2, by - 2, lw, 10, '#f2c21c', 2);
      drawText(ctx, lbl, bx, by, { color: 0x1a1426, align: 'c', outline: null, shadow: false });
    }
  }
  ctx.globalAlpha = 1;
}
function drawTouch() {
  if (!input.touch || G.state !== 'race') return;
  const held = new Set([...heldTouches().values()].map((t) => t.b));
  // dra-styrning: en svag ratt-skena under fingret (ankare, fullt utslag åt båda håll, fingrets läge)
  const d = input.touchMode !== 'knappar' && driveTouch();
  if (d) G.rort = true;
  // m5: spakens ring syns svagt där tummen brukar vara, tills spelaren har rört skärmen (de första loppen)
  if (!d && !G.rort && G.coach && input.touchMode === 'peka') {
    const [ax, ay] = spakHem(), R0 = STICK_R;
    ctx.fillStyle = 'rgba(20,16,40,0.3)';
    for (let y = -R0; y <= R0; y++) { const w = Math.round(Math.sqrt(R0 * R0 - y * y)); ctx.fillRect(ax - w, ay + y, w * 2, 1); }
    ctx.fillStyle = 'rgba(255,242,160,0.75)';
    for (let k = 0; k < 56; k++) { const a = k / 56 * 6.283; ctx.fillRect(Math.round(ax + Math.cos(a) * R0), Math.round(ay + Math.sin(a) * R0), 1, 1); }
  }
  if (d && d.ax != null && input.touchMode === 'peka') {
    // spaken: en ring runt ankaret och en knopp där fingret är
    const ax = Math.round(d.ax), ay = Math.round(d.ay), R0 = STICK_R;
    ctx.fillStyle = 'rgba(20,16,40,0.35)';
    for (let y = -R0; y <= R0; y++) { const w = Math.round(Math.sqrt(R0 * R0 - y * y)); ctx.fillRect(ax - w, ay + y, w * 2, 1); }
    ctx.fillStyle = 'rgba(255,242,160,0.75)';
    for (let k = 0; k < 56; k++) { const a = k / 56 * 6.283; ctx.fillRect(Math.round(ax + Math.cos(a) * R0), Math.round(ay + Math.sin(a) * R0), 1, 1); }
    const fx = Math.round(d.x), fy = Math.round(d.y), kr = 6;
    ctx.fillStyle = d.rev ? '#ff9a6a' : '#fff2a0';
    for (let y = -kr; y <= kr; y++) { const w = Math.round(Math.sqrt(kr * kr - y * y)); ctx.fillRect(fx - w, fy + y, w * 2, 1); }
    ctx.fillStyle = d.rev ? '#d8282c' : '#f2c21c';
    for (let y = -kr + 2; y <= kr - 2; y++) { const w = Math.round(Math.sqrt((kr - 2) ** 2 - y * y)); ctx.fillRect(fx - w, fy + y, w * 2, 1); }
    if (d.rev) drawText(ctx, 'BACKA', ax, ay - R0 - 11, { color: 0xffffff, align: 'c' });
  } else if (d && d.ax != null) {
    const ax = Math.round(d.ax), y = Math.round(d.y0) - 2;
    ctx.fillStyle = 'rgba(20,16,40,0.45)'; ctx.fillRect(ax - DRAG_R - 2, y - 2, DRAG_R * 2 + 5, 5);
    ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(ax - DRAG_R, y, DRAG_R * 2 + 1, 1); ctx.fillRect(ax, y - 2, 1, 5);
    const fx = Math.round(Math.max(ax - DRAG_R, Math.min(ax + DRAG_R, d.x)));
    ctx.fillStyle = '#fff2a0'; ctx.fillRect(fx - 2, y - 2, 5, 5); ctx.fillStyle = '#f2c21c'; ctx.fillRect(fx - 1, y - 1, 3, 3);
  }
  for (const b of touchButtons) {
    const on = held.has(b.id);
    ctx.fillStyle = on ? 'rgba(255,240,160,0.45)' : 'rgba(20,16,40,0.35)';
    for (let y = -b.r; y <= b.r; y++) { const w = Math.round(Math.sqrt(b.r * b.r - y * y)); ctx.fillRect(b.x - w, b.y + y, w * 2, 1); }
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    for (let k = 0; k < 48; k++) { const a = k / 48 * 6.283; ctx.fillRect(Math.round(b.x + Math.cos(a) * b.r), Math.round(b.y + Math.sin(a) * b.r), 1, 1); }
    drawText(ctx, b.label, b.x, b.y - 2, { color: 0xffffff, align: 'c', big: b.label.length === 1 });
  }
}

// m8: första gången ett paket tas – en kort rad om vad det gör
const PAKET_INFO = { pengar: 'PENGAR – KÖP UPPGRADERINGAR I GARAGET', reparera: 'REPARATION – LAGAR SKADAN PÅ BILEN', ammo: 'AMMUNITION – FLER SKOTT OCH BAKVAPEN', nitro: 'NITRO – TRYCK NITRO FÖR EXTRA FART' };
function paketInfo(k) {
  const sett = save.paketSett || (save.paketSett = []);
  if (!PAKET_INFO[k] || sett.includes(k) || G.race?.mode === 'attract') return;
  sett.push(k); persist();
  G.hud?.say(PAKET_INFO[k], 3.5, GRAD.white, false);
}
// ---------- ljud kopplat till loppets händelser ----------
function camDist(o) { const c = G.cam; return Math.hypot((o.x ?? 0) - c.x, (o.y ?? 0) - c.y); }
const near = (o) => Math.max(0, 1 - camDist(o) / 420);
function onEvent(type, a, b, c) {
  const R = G.race, hud = G.hud, P = R && R.player;
  if (!R || R !== G.race) return;
  G.stats[type] = (G.stats[type] || 0) + 1;
  if (NET.role === 'host' && NET_EVENTS.has(type)) NET.host.broadcast({ t: 'e', k: type, a: ser(R, a), b: ser(R, b), c: ser(R, c), d: arguments[4] ?? null, e: arguments[5] ?? null });
  const att = R.mode === 'attract';
  const v = (o) => (att ? near(o) * 0.35 : near(o));
  switch (type) {
    case 'count': if (!att) sfx('count'); break;
    case 'go': if (!att) sfx('go'); break;
    case 'lap': if (a === P && G.spokeRec) spokeVarv(R, P); if (a === P) { if (b === R.laps - 1) { hud.say('SISTA VARVET!', 2, GRAD.fire); sfx('final'); } else { hud.say('VARV ' + (b + 1), 1.4, GRAD.white); sfx('lap'); } } break;
    case 'finish': if (a === P && G.spokeRec && R.mode === 'time') spokeVarv(R, P); if (a === P) { if (R.f1 && R.mode === 'time') hud.say('KVALET ÄR KLART', 3, GRAD.gold); else if (NET.role) hud.say('MÅL! ' + ordinal(b), 4, b === 1 ? GRAD.gold : GRAD.white); else hud.maal = { t: 0, place: b }; sfx('finish'); if (b === 1 && R.mode !== 'time') segerBild(R); } break;
    case 'light': if (!att) sfx('light'); break;
    case 'pitin': if (a === P) hud.say('DEPÅN – FARTBEGRÄNSAREN PÅ', 1.6, GRAD.gold, false); break;
    case 'pitstop': sfx('airgun', v(a) * (a === P ? 1 : 0.6)); break;
    case 'pitdone': if (a === P) { hud.say(`NYA ${COMPOUNDS[b || a.tyre.c].name} DÄCK – KÖR!`, 1.8, GRAD.green, false); sfx('go'); } break;
    case 'penalty': if (a === P) hud.say('+20 S: KÖRDE BARA EN DÄCKBLANDNING', 3.5, GRAD.red, false); break;
    case 'puncture':
      sfx('spike', v(a));
      if (a === P) { hud.say(b === 'blow' ? 'DÄCKET SMÄLLDE!' : 'PUNKA!', 2, GRAD.red); G.cam.shake = 0.2; }
      break;
    case 'wingoff':
      sfx('crash', v(a));
      if (a === P) { hud.say('FRAMVINGEN BORTA!', 2, GRAD.red); G.cam.shake = 0.25; }
      break;
    case 'wreck':
      sfx('boom', v(a));
      if (a === P) {
        // m9: vem som slog ut dig, och första gången tipset om reparation
        hud.say(b && b !== P ? `UTSLAGEN AV ${b.name.toUpperCase()}!` : 'UTSLAGEN!', 2, GRAD.red); G.cam.shake = 0.5;
        if (R.mode === 'arena') hud.say(a.ute ? 'DU ÄR UTE UR ARENAN!' : a.liv === 1 ? 'SISTA LIVET!' : `${a.liv} LIV KVAR`, 2.4, a.ute ? GRAD.red : GRAD.white, false);
        if (!save.utslagenTips && R.mode !== 'attract') { save.utslagenTips = true; persist(); hud.say('TIPS: KÖR ÖVER REPARATION NÄR SKADAN BLINKAR RÖTT', 4, GRAD.white, false); }
      }
      else if (b && b === P) { hud.say(`${a.name.toUpperCase()} UTSLAGEN  +150 KR`, 2, GRAD.green, false); }
      if (R.mode === 'arena' && a.ute && a !== P && !P?.ute) { const kvar = R.cars.filter((c) => !c.ute).length; hud.say(kvar > 1 ? `${a.name.toUpperCase()} ÄR UTE · ${kvar} BILAR KVAR` : `${a.name.toUpperCase()} ÄR UTE`, 2.4, GRAD.gold, false); }
      break;
    case 'storm': if (!att) { hud.say('STORMEN KOMMER!', 2.5, GRAD.fire); hud.say('ALLA BILAR TAPPAR HÄLSA – SLÅ UT DE ANDRA!', 3.5, GRAD.white, false); sfx('final'); } break;
    case 'splash': sfx('splash', v(a)); if (a === P) hud.say('PLASK!', 1.6, GRAD.blue); break;
    case 'crash': sfx('crash', Math.min(1, b / 200) * v(a)); if ((a === P || c === P) && b > 90) G.cam.shake = Math.min(0.35, b / 600); break;
    case 'bump': sfx('bump', Math.min(1, b / 150) * v(a)); if (a === P) G.cam.shake = 0.15; break;
    case 'pick': if (a === P) { sfx(b === 'pengar' ? 'cash' : b === 'reparera' ? 'repair' : 'pick'); hud.say({ pengar: 'PENGAR!', reparera: 'REPARERAD', ammo: 'AMMUNITION', nitro: '+1 NITRO' }[b], 1, GRAD.green, false); paketInfo(b); } break;
    case 'gun': sfx('gun', v(a) * (a === P ? 0.7 : 0.5)); break;
    case 'missile': sfx('missile', v(a)); break;
    case 'boom': sfx('boom', v(a) * 0.8); break;
    case 'rear': sfx('drop', v(a)); break;
    case 'nitro': sfx('nitro', v(a) * (a === P ? 1 : 0.5)); break;
    case 'oil': sfx('oil', v(a)); break;
    case 'cone': sfx('cone', v(a)); break;
    case 'hit': if (a === P) sfx('hit'); break;
    case 'rescue': hud.say('TILLBAKA PÅ BANAN', 1.4, GRAD.white, false); break;
    case 'cannon': sfx('cannon', v(a)); if (a === P) G.cam.shake = 0.12; break;
    case 'laser': sfx('laser', v(a) * 0.8); break;
    case 'flame': sfx('flame', v(a) * 0.8); break;
    case 'zap': sfx('zap', v(a)); if (b === P) hud.say('MOTORN SLÅR AV!', 1.4, GRAD.blue, false); break;
    case 'spike': sfx('spike', v(a)); if (a === P) { hud.say('PUNKA!', 1.4, GRAD.red, false); if (!save.punkaTips && R.mode !== 'attract') { save.punkaTips = true; persist(); hud.say('KÖR ÖVER REPARATION SÅ LAGAS PUNKAN', 3.5, GRAD.white, false); } } break;
    case 'glue': sfx('glue', v(a)); if (a === P) hud.say('FAST I LIMMET!', 1.2, GRAD.green, false); break;
    case 'splat': sfx('splat', v(a)); if (b === P) { G.cam.shake = 0.06; hud.say(['MOS!', 'PANNKAKA!', 'OJ!', 'PLATT!'][(Math.random() * 4) | 0], 0.9, GRAD.red, false); } break;
    case 'animal': sfx('animalhit', v(a)); if (b === P) hud.say('VÄÄÄ!', 0.9, GRAD.red, false); break;
    case 'moose': sfx('moose', v(a)); if (b === P) { G.cam.shake = 0.5; hud.say(a.type === 'alg' ? 'ÄLGKROCK!' : a.type === 'ko' ? 'KOKROCK!' : 'KROCK!', 1.6, GRAD.red); } break;
    case 'thud': sfx('thud', v(a) * 0.7); break;
    case 'fell': sfx('fell', v(a)); break;
    case 'lava': sfx('boom', v(a)); if (a === P) hud.say('I LAVAN!', 1.6, GRAD.fire); break;
    case 'land': if (a === P) sfx('land', Math.min(1, b / 200)); break;
    case 'done': if (!att) setTimeout(() => { if (G.race === R) showResults(); }, R.cars.filter((h) => h.isPlayer || h.human).length > 1 ? 1800 : 500); break;
  }
}

// ---------- start ----------
async function boot() {
  resize();
  G.state = 'boot'; G.msg = 'BYGGER VÄRLDEN';
  const startTrack = Q.get('race') || Q.get('gp') || 'sjoviken';
  const w = new World(startTrack);
  await w.load();
  G.world = w;
  if (Q.get('race')) {
    input.autoGas = false;
    await startRace({ track: startTrack, laps: +(Q.get('laps') || 3), mode: Q.get('mode') || 'race', opponents: makeOpponents(CUPS[0], 5), prizeMul: 0.5, autopilot: Q.has('auto') });
    return;
  }
  if (Q.get('gp')) {
    input.autoGas = false;
    const g = gpSave();
    await startGP({ track: Q.get('gp').replace(/_n$/, ''), night: /_n$/.test(Q.get('gp')), laps: +(Q.get('laps') || 5), quali: Q.get('quali') === '1', start: Q.get('tyre') || 'medium', team: Q.get('team') || g.team, seat: +(Q.get('seat') || 0), level: +(Q.get('level') ?? 1), autopilot: Q.has('auto') });
    return;
  }
  startAttract();
  G.state = 'title';
  startMusic('menu');
  startServices();
}

function startAttract() {
  if (G.wide) { G.wide = false; resize(); }
  G.world.resetDynamic();
  const cars = [];
  if (G.world.def.f1) {
    const ts = [...TEAMS].sort(() => Math.random() - 0.5);
    for (let k = 0; k < 10; k++) { const tm = ts[k % ts.length], d = tm.drivers[k >= ts.length ? 1 : 0]; cars.push({ f1: true, team: tm.id, seat: k >= ts.length ? 1 : 0, name: d[0], code: d[1], skill: d[2], compound: COMPOUND_ORDER[k % 3] }); }
    G.race = new Race(G.world, { mode: 'attract', cars, countdown: 0.01, events: onEvent, night: G.world.def.night, f1: true });
    G.hud = new Hud(G.race);
    G.follow = G.race.cars[0]; G.followT = 0;
    const c = G.follow; G.cam.x = c.x; G.cam.y = c.y; G.cam.z = c.z;
    return;
  }
  const models = [...CAR_ORDER].sort(() => Math.random() - 0.5).slice(0, 7);
  for (let k = 0; k < 7; k++) cars.push({ name: DRIVERS[k].name, carId: models[k], color: k === 0 ? 0xd8282c : DRIVERS[k].color, skill: 0.5 + k * 0.07, pattern: PATTERN_ORDER[(Math.random() * PATTERN_ORDER.length) | 0], frontW: FRONT_ORDER[k % FRONT_ORDER.length], rearW: REAR_ORDER[k % REAR_ORDER.length] });
  G.race = new Race(G.world, { mode: 'attract', cars, countdown: 0.01, events: onEvent, night: G.world.def.night });
  G.hud = new Hud(G.race);
  G.follow = G.race.cars[0]; G.followT = 0;
  const c = G.follow; G.cam.x = c.x; G.cam.y = c.y; G.cam.z = c.z;
}

function makeOpponents(cup, n) {
  const ds = [...DRIVERS].sort(() => Math.random() - 0.5).filter((d) => d.color !== (save.garage[save.car]?.color));
  const out = [];
  const fronts = FRONT_ORDER.slice(0, 2 + cup.upg * 2), rears = REAR_ORDER.slice(0, 3 + cup.upg * 2);
  for (let k = 0; k < n; k++) {
    const d = ds[k % ds.length];
    const skill = cup.skill[0] + (cup.skill[1] - cup.skill[0]) * (k / Math.max(1, n - 1));
    const up = cup.upg;
    out.push({
      name: d.name, color: d.color, carId: cup.models[k % cup.models.length], skill,
      upg: { motor: Math.min(4, up + (k > 2 ? 1 : 0)), dack: up, pansar: up, nitro: Math.min(4, up), ramm: Math.min(4, up + (k & 1)), ljus: 2 },
      acc: { spoiler: Math.random() < 0.3, neon: Math.random() < 0.4 },
      pattern: PATTERN_ORDER[(Math.random() * PATTERN_ORDER.length) | 0],
      frontW: fronts[(Math.random() * fronts.length) | 0], frontLvl: Math.min(3, up), rearW: rears[(Math.random() * rears.length) | 0], rearLvl: Math.min(3, up),
    });
  }
  return out;
}

export function gEntry(id) {
  const g = save.garage[id];
  if (g) {
    g.upg = { motor: 0, dack: 0, pansar: 0, nitro: 0, ramm: 0, ljus: 0, ...(g.upg || {}) };
    g.acc = g.acc || {}; g.patterns = g.patterns || ['rander', 'enfarg']; g.pattern = g.pattern || 'rander';
  }
  return g;
}
function playerCarCfg(lana = null) {
  const wpn = { frontW: save.weapons.front, frontLvl: save.weapons.owned[save.weapons.front] || 0, rearW: save.weapons.rear, rearLvl: save.weapons.owned[save.weapons.rear] || 0 };
  // dagens utmaning: en bil man kanske inte har än, lånad med halvvägs uppgraderingar
  if (lana && !save.garage[lana]) return { name: 'Du', isPlayer: true, carId: lana, color: CARS[lana].color, upg: { motor: 2, dack: 2, pansar: 2, nitro: 2, ramm: 1, ljus: 2 }, acc: {}, pattern: 'rander', ...wpn };
  const id = lana || save.car;
  const g = gEntry(id);
  return {
    name: 'Du', isPlayer: true, carId: id, color: g.color, upg: g.upg, acc: g.acc, pattern: g.pattern,
    frontW: save.weapons.front, frontLvl: save.weapons.owned[save.weapons.front] || 0,
    rearW: save.weapons.rear, rearLvl: save.weapons.owned[save.weapons.rear] || 0,
  };
}

async function startRace(cfg) {
  G.cfg = cfg;
  // de tre första loppen visar vilka knappar som gör vad
  G.coach = !cfg.f1 && (save.coach || 0) < 3;
  if (G.coach) { save.coach = (save.coach || 0) + 1; persist(); }
  // m7: ett vapen i taget – lopp 1 SKJUT, lopp 2 NITRO, lopp 3 MINOR
  G.vapen = G.coach ? ['fire', 'nitro', 'rear'][save.coach - 1] : null; G.vapenKlar = false;
  if (!!G.wide !== !!cfg.f1) { G.wide = !!cfg.f1; resize(); }
  G.state = 'loading'; G.loadP = 0; G.msg = trackName(cfg.track);
  stopEngines();
  let w = G.world;
  if (!w || w.id !== cfg.track) { w = new World(cfg.track); G.msg = trackName(cfg.track); await w.load(); }
  else w.resetDynamic();
  G.world = w;
  const cars = [];
  const pc = playerCarCfg(cfg.lana);
  if (cfg.gpGrid) cars.push(...cfg.gpGrid(w.T).map(({ q, ...c }) => c));
  else if (cfg.carsList) cars.push(...cfg.carsList.map((c, k) => (k === cfg.myIndex && NET.role !== 'guest' ? { ...pc, ...c, isPlayer: true, human: false } : { ...c })));
  else if (cfg.mode === 'time') cars.push(pc);
  else {
    // spelaren startar längst bak i mästerskapets första lopp, annars efter placering
    const opp = cfg.opponents;
    const order = cfg.grid || [...opp.map((o) => o.name), 'Du'];
    for (const name of order) cars.push(name === 'Du' ? pc : opp.find((o) => o.name === name));
  }
  G.stats = {};
  const R = new Race(w, { mode: cfg.mode, laps: cfg.laps, cars, events: onEvent, autopilot: cfg.autopilot, night: TRACKS[cfg.track].night, f1: cfg.f1, wearLaps: cfg.wearLaps });
  G.race = R; G.hud = new Hud(R);
  R.markera = G.coach ? 'pil' : 'ring';   // m6/a5: DU-pil de tre första loppen, sedan en tunn ring
  if (cfg.quali) R.poleRef = Math.min(...gpField(cfg.gp).filter((c) => !c.isPlayer).map((c) => lapEstimate(w.T, f1Stats(teamById(c.team).perf), c.skill)));
  if (NET.role === 'guest') { NET.mirror = new Mirror(R, cfg.myIndex); }
  spokeStart(R, cfg);
  const pl = R.player;
  G.cam.x = pl.x; G.cam.y = pl.y; G.cam.z = pl.z;
  // förrendera bilarna i bitar och vänta in rutorna runt start
  const it = prewarm(R.cars);
  let n = 0;
  await new Promise((res) => {
    const tick = () => {
      for (let k = 0; k < 6; k++) if (it.next().done) { n = -1; break; } else n++;
      const tiles = w.tilesReadyAround(isoXc(pl), isoYc(pl), VW + 128, VH + 128);
      G.loadP = Math.min(1, (n < 0 ? 0.5 : Math.min(0.5, n / (R.cars.length * 8 * 2))) + tiles * 0.5);
      w.request(isoXc(pl), isoYc(pl));
      if (n < 0 && tiles >= 0.99) res(); else setTimeout(tick, 16);
    };
    tick();
  });
  G.state = 'race'; G.rort = false; G.seger = null;
  st8(cfg.f1 ? 'lopp_start:f1' : cfg.online ? 'lopp_start:online' : 'lopp_start');   // p1
  if (NET.role === 'guest') NET.client.send({ t: 'ready' });
  layoutTouch();
  startMusic(TRACKS[cfg.track].night || Math.random() < 0.5 ? 'nattpatrull' : 'race');
  makeEngines(2);
}
const isoXc = (c) => c.x - c.y, isoYc = (c) => (c.x + c.y) / 2 - c.z;

// ---------- skärmar ----------
function go(state) {
  G.state = state;
  if (state === 'menu') G.menu = mainMenu();
  layoutTouch();
}
// ---------- startskärmen (hub): stort GP-kort, lägesbrickor, flikar och topplist ----------
function mainMenu() {
  const online = () => V.vanner.filter((v) => v.inne).length;
  const items = [
    { id: 'gp', ok: () => { sfx('ok'); openLadder(); }, draw: drawHeroGP },
    { id: 'play', ok: () => { sfx('ok'); playNext(); }, draw: drawPlayBtn },
    { id: 'daily', ok: () => { sfx('ok'); startChallenge(); }, draw: tile('star', 'DAGENS UTMANING', () => (challengeDone() ? 'KLAR' : '+1 000 KR'), () => (challengeDone() ? 0x7ae06a : 0xffe080), () => (challengeDone() ? null : 'dot')) },
    { id: 'friends', ok: () => { sfx('ok'); openFriends(); }, draw: tile('friends', 'SPELA MED KOMPISAR', () => (online() ? online() + ' INNE' : '+25 % IHOP'), () => (online() ? 0x7ae06a : 0x9a94b0), () => (online() ? ['' + online(), '#2f9a44'] : null)) },
    { id: 'quick', ok: () => { sfx('ok'); G.menu = quickMenu(); G.state = 'sub'; }, draw: tile('flag', 'SNABBT LOPP', () => 'LOPP ELLER ARENA', () => 0x9a94b0) },
    { id: 'time', ok: () => { sfx('ok'); G.menu = timeMenu(); G.state = 'sub'; }, draw: tile('watch', 'TIDSJAKT', () => 'ENSAM PÅ BANAN', () => 0x9a94b0) },
    { id: 'f1', ok: () => { sfx('ok'); G.menu = gpMenu(); G.state = 'gp'; }, draw: tile('f1', 'FORMEL 1', () => 'INGA VAPEN – DÄCK, DEPÅ OCH DRS', () => 0x9a94b0) },
    { id: 'garage', ok: () => { sfx('ok'); openGarage(() => go('menu')); }, draw: tab('car', 'GARAGET', () => `${Object.keys(save.garage).length}/${ALL_CARS.length}`) },
    { id: 'shop', ok: () => { sfx('ok'); openShop(backToMain, null, 'hub'); }, draw: (c, r, st) => { tab('bag', 'BUTIK', () => null)(c, r, st); if (erbjudandeNytt()) badge(c, r.x + r.w - Math.round(tw('ERBJUDANDE') / 2) - 8, r.y + 1, 'ERBJUDANDE', '#c8262e'); } },
    { id: 'pass', ok: () => { sfx('ok'); openPass(backToMain); }, draw: tab('crown', 'KUNGAPASSET', () => 'NIVÅ ' + passState().niva) },
    // u2: kugghjulet är en riktig knapp med texten MENY (44 pt att trycka på) – inte en dekoration
    { id: 'gear', ok: () => { sfx('ok'); G.menu = settingsMenu(); G.state = 'sub'; }, draw: (c, r, st) => { btn(c, r, 'dark', st); const d = st.pressed ? 1 : 0, lw = tw('MENY'), x = r.x + Math.round((r.w - 9 - 4 - lw) / 2); icon(c, 'gear', x, r.y + Math.round((r.h - 9) / 2) + d); drawText(c, 'MENY', x + 13, r.y + Math.round((r.h - 5) / 2) + d, { color: 0xffffff }); } },
    { id: 'guld', noFocus: true, ok: () => { sfx('ok'); openShop(backToMain, 'guld', 'guld'); } },
  ];
  return new Grid(items, { layout: hubLayout, back: () => { G.state = 'title'; }, sel: 1 });
}
function hubLayout(items, vw, vh) {
  const M = 6, y0 = 26, bot = vh - 5 - SAFE.b, tabH = 24, y1 = bot - tabH - 6;
  const R = (x, y, w, h) => ({ x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(h) });
  const by = Object.fromEntries(items.map((it) => [it.id, it]));
  const heroW = Math.round((vw - M * 2) * 0.42), gx = M + heroW + 6, gw = vw - M - gx, cw = (gw - 5) / 2, rh = (y1 - y0 - 10) / 3;
  by.gp.r = R(M, y0, heroW, y1 - y0 - 32); by.gp.card = R(M, y0, heroW, y1 - y0);
  by.play.r = R(M + 8, y1 - 29, heroW - 16, 22);
  by.daily.r = R(gx, y0, cw, rh); by.friends.r = R(gx + cw + 5, y0, cw, rh);
  by.quick.r = R(gx, y0 + rh + 5, cw, rh); by.time.r = R(gx + cw + 5, y0 + rh + 5, cw, rh);
  by.f1.r = R(gx, y0 + (rh + 5) * 2, gw, rh);
  const tw3 = (vw - M * 2 - 10) / 3;
  by.garage.r = R(M, bot - tabH, tw3, tabH); by.shop.r = R(M + tw3 + 5, bot - tabH, tw3, tabH); by.pass.r = R(M + (tw3 + 5) * 2, bot - tabH, tw3, tabH);
  const gw2 = Math.max(44, tw('MENY') + 26);
  by.gear.r = R(vw - M - gw2, 3, gw2, 19); by.gear.hit = R(vw - M - gw2 - 4, 0, gw2 + 4 + M, 27);
  by.guld.hit = hub.guld;
}
// topplisten: logga + streak till vänster, pengar och guld till höger
const hub = { guld: null };
function drawTopBar(right) {
  drawText(ctx, 'KURVKUNGEN', 7, 9, { big: true, grad: GRAD.fire });
  let x = 7 + tw('KURVKUNGEN', { big: true }) + 8;
  const st = save.streak;
  if (st && st.n > 0) { const s = String(st.n); rrect(ctx, x, 5, tw(s) + 18, 14, 'rgba(14,10,30,0.82)', 4); drawFlame(x + 4, 9); drawText(ctx, s, x + 12, 10, { color: 0xffb030 }); x += tw(s) + 22; }
  if (save.titel) drawText(ctx, titelTxt(save.titel), x, 10, { color: 0xffd040 });
  const g = pill(ctx, right, 6, 'gem', fmtKr(save.guld), 0xffcc33);
  pill(ctx, g.x - 4, 6, 'coin', fmtKr(save.money) + ' KR', 0xe8e4f0);
  hub.guld = { x: g.x - 2, y: 0, w: g.w + 4, h: 24 };
}
function drawHub(t) {
  dimBg(0.4);
  // mörkare toning upptill och nedtill så topplist och flikar syns mot banan
  ctx.fillStyle = 'rgba(14,10,30,0.45)'; ctx.fillRect(-60, 0, VW + 120, 24); ctx.fillRect(-60, VH - 34 - SAFE.b, VW + 120, 34 + SAFE.b);
  drawTopBar(VW - 10 - Math.max(44, tw('MENY') + 26));
  G.menu.draw(ctx, VW, VH, t);
}
// SPELA: fortsätter GP:t som pågår eller startar nästa – rakt in i loppet
function playNext() {
  if (!save.champ) startChamp(GPS[nextGP()], true);
  runChampRace();
}
function drawPlayBtn(c, b, st) {
  const cur = save.champ && gpById(save.champ.cup), d = st.pressed ? 1 : 0;
  btn(c, b, 'primary', st);
  const lbl = cur ? 'FORTSÄTT' : 'SPELA', lw = tw(lbl, { big: true }) + 12;
  icon(c, 'play', b.x + Math.round((b.w - lw) / 2), b.y + 7 + d);
  drawText(c, lbl, b.x + Math.round((b.w - lw) / 2) + 12, b.y + 7 + d, { big: true, grad: GRAD.white });
}
function drawHeroGP(c, r0, st) {
  const r = G.menu.items[0].card || r0;
  btn(c, r, 'tile', st);
  const d = st.pressed ? 1 : 0, cx = r.x + Math.round(r.w / 2), t = G.t;
  const cur = save.champ && gpById(save.champ.cup);
  const g = cur || GPS[nextGP()], i = gpIndex(g.id), won = GPS.filter((x, k) => gpWon(k)).length;
  // gyllene glöd bakom bilen
  const gy = r.y + Math.round(r.h * 0.5) + 2 + d;
  for (let k = 0; k < 5; k++) { c.fillStyle = `rgba(242,194,28,${0.035 + k * 0.012})`; c.beginPath(); c.ellipse(cx, gy, r.w * 0.42 - k * 9, 30 - k * 5, 0, 0, 7); c.fill(); }
  drawText(c, 'GRAND PRIX', r.x + 8, r.y + 7 + d, { big: true, grad: GRAD.gold });
  const aw = tw('ALLA GP');
  drawText(c, 'ALLA GP', r.x + r.w - 14 - aw, r.y + 8 + d, { color: 0xd8d4e8 });
  icon(c, 'chev', r.x + r.w - 10, r.y + 8 + d, 1, '#d8d4e8');
  drawText(c, cur ? `LOPP ${save.champ.race + 1} AV ${cur.tracks.length} · ${g.name}` : g.name, r.x + 8, r.y + 20 + d, { color: 0xffe080 });
  // E6: «NYTT» tills spelaren har öppnat GP-stegen efter uppdateringen, och Marsveckan medan den pågår
  if (!save.sagMars) badge(c, r.x + 8 + tw('GRAND PRIX', { big: true }) + 20, r.y + 11 + d, 'NYTT', '#d83a2a');
  // u2: Mars syns på kortet tills spelaren har kört där (i dag står bara ett litet NYTT)
  if (!handelseAktiv() && gpOpen(gpIndex('gp15')) && !save.cups?.gp15) { const vw = tw('NY VÄRLD: VINTER · GP 15–16') + 8; rrect(c, r.x + 6, r.y + 29 + d, Math.min(vw, r.w - 12), 10, '#1e3a6a', 3); drawText(c, 'NY VÄRLD: VINTER · GP 15–16', r.x + 10, r.y + 32 + d, { color: 0xa8d8ff }); }
  else if (!handelseAktiv() && !save.cups?.gp13 && !save.cups?.gp14) { const mw = tw('NY VÄRLD: MARS · GP 13–14') + 8; rrect(c, r.x + 6, r.y + 29 + d, Math.min(mw, r.w - 12), 10, '#5a1e14', 3); drawText(c, 'NY VÄRLD: MARS · GP 13–14', r.x + 10, r.y + 32 + d, { color: 0xff9a6a }); }
  if (handelseAktiv()) drawText(c, uppdragKlart() ? `${HANDELSE.namn} · DAGENS UPPDRAG KLART` : `${HANDELSE.namn} · VINN PÅ ${HANDELSE.varld}: +${fmtKr(HANDELSE.kr)} KR`, r.x + 8, r.y + 31 + d, { color: uppdragKlart() ? 0x7ae06a : 0xff8a5a });
  const car = g.car, own = !!save.garage[car];
  const py = r.y + Math.round(r.h * 0.5) - 18 + d;
  spinCar(car, cx, py, t, !own && !gpOpen(i));
  drawText(c, (own ? 'DIN: ' : 'VINN: ') + CARS[car].name.toUpperCase(), cx, py + 36, { color: own ? 0x7ae06a : 0xffffff, align: 'c' });
  bar(c, r.x + 10, r.y + r.h - 39 + d, r.w - 20, 5, won / GPS.length);
  drawText(c, `${won}/${GPS.length} VUNNA`, cx, r.y + r.h - 47 + d, { color: 0x9a94b0, align: 'c' });
}
// lägesbricka: ikon till vänster, namn (en eller två rader) och en rad under
function tile(ic, label, val, vcol, bdg = () => null) {
  return (c, r, st) => {
    btn(c, r, 'tile', st);
    const d = st.pressed ? 1 : 0;
    const [iw, ih] = iconSize(ic, 2);
    icon(c, ic, r.x + 7, r.y + Math.round((r.h - ih) / 2) + d, 2);
    const tx = r.x + 7 + iw + 7, maxW = r.x + r.w - 6 - tx;
    const lines = tw(label) > maxW ? wrap(label, maxW).slice(0, 2) : [label];
    const v = val(), vh = v ? 10 : 0, th = lines.length * 8 - 3 + vh;
    let y = r.y + Math.round((r.h - th) / 2) + d;
    for (const l of lines) { drawText(c, l, tx, y, { color: st.dis ? 0x6a6478 : 0xffffff }); y += 8; }
    if (v) {
      const lw = maxW;
      const vs = tw(v) > lw ? wrap(v, lw)[0] : v;
      if (v === 'KLAR') { icon(c, 'check', tx, y + 2); drawText(c, v, tx + 12, y + 2, { color: vcol() }); } else drawText(c, vs, tx, y + 2, { color: vcol() });
    }
    const b = bdg();
    if (b === 'dot') badge(c, r.x + r.w - 5, r.y + 4);
    else if (b) badge(c, r.x + r.w - 8, r.y + 5, b[0], b[1]);
    void iw; void ih;
  };
}
// flik längst ned: ikon + namn, liten bricka uppe till höger
function tab(ic, label, extra) {
  return (c, r, st) => {
    btn(c, r, 'dark', st);
    const d = st.pressed ? 1 : 0, [iw, ih] = iconSize(ic, 1), e = extra(), lw = tw(label), ew = e ? tw(e) + 8 : 0, w = iw + 6 + lw + ew;
    const x = r.x + Math.round((r.w - w) / 2), ty = r.y + Math.round((r.h - 5) / 2) + d;
    icon(c, ic, x, r.y + Math.round((r.h - ih) / 2) + d);
    drawText(c, label, x + iw + 6, ty, { color: 0xffffff });
    if (e) drawText(c, e, x + iw + 6 + lw + 8, ty, { color: 0xffe080 });
  };
}
// u2/p3: BUTIK får märket ERBJUDANDE när ett erbjudande gäller som spelaren inte har sett i dag
function erbjudandeNu() {
  if (startErbjudande()) return 'start';
  if (handelseAktiv() && HANDELSE.id === 'marsveckan' && !save.kop?.marspaket) return 'marspaket';
  return null;
}
// p3: Startpaketet som erbjudande – en gång efter ett lopp från tredje speltillfället, i 72 timmar. Priset är detsamma;
// efter 72 timmar försvinner Startpaketet ur butiken (det är «bara för nya spelare»), så nedräkningen är på riktigt.
const START_H = 72;
const startErbjudande = () => !!save.startErbj && !save.kop?.start && Date.now() < save.startErbj.t0 + START_H * 3600e3;
const startBorta = () => !!save.startErbj && !save.kop?.start && !startErbjudande();
function visaStartErbjudande() {
  if (NET.role || save.kop?.start || save.startErbj || (save.sessN || 0) < 3 || !canBuy()) return false;
  save.startErbj = { t0: Date.now() }; persist();
  st8('erbjudande_visat:start_pop');
  openShop(backToMain, null, 'erbjudande');
  return true;
}
function nedrakning(ms) { const s2 = Math.max(0, Math.floor(ms / 1000)), h = Math.floor(s2 / 3600), m = Math.floor(s2 / 60) % 60, x = s2 % 60; return `${h}:${String(m).padStart(2, '0')}:${String(x).padStart(2, '0')}`; }
const erbjudandeNytt = () => { const k = erbjudandeNu(); if (!k || save.butikSedd === dayKey()) return false; if (!erbjudandeNytt.sett?.[k]) { (erbjudandeNytt.sett ||= {})[k] = 1; st8('erbjudande_visat:' + k); } return true; };
const backToMain = () => { G.menu = mainMenu(); G.state = 'menu'; handelseGava(); nySasong(); };
// p6: en ny säsong i Kungapasset sägs en gång på startskärmen (inte för den som aldrig kört ett lopp)
function nySasong() {
  const i = seasonIndex();
  if (save.sagSasong == null) { save.sagSasong = i; persist(); return; }
  if (save.sagSasong === i || !save.loppN) return;
  save.sagSasong = i; persist();
  toast(`KUNGAPASSET SÄSONG ${i + 1}: ${CARS[passCar(i)].name.toUpperCase()}`, GRAD.gold, 4);
  st8('pass_ny_sasong:' + (i + 1));
}
// Marsveckan (js/handelse.js): dagens gåva när startskärmen visas
function handelseGava() { const n = taGava(); if (n) { sfx('buy'); toast(`${HANDELSE.namn} DAG ${dagNr()} AV ${handelseDagar()}: +${n} GULD`, GRAD.gold, 4); } }
// ---------- guiden (grundregel 1c): spelaren trycker på de riktiga knapparna för att komma vidare ----------
// Visas första gången startskärmen öppnas för en ny spelare (inte för den som redan kört lopp). Steg med `mal` går
// vidare först när spelaren trycker på just den knappen; resten av skärmen är nedtonad och tar inte emot tryck.
// «HOPPA ÖVER» finns alltid, och INSTÄLLNINGAR → VISA GUIDEN startar den igen.
const GUIDE = [
  { text: 'VÄLKOMMEN TILL KURVKUNGEN!', sub: 'VINN GRAND PRIX OCH VINN NYA BILAR. TRYCK VAR SOM HELST.' },
  { mal: 'garage', text: 'TRYCK PÅ GARAGET', sub: 'HÄR UPPGRADERAR OCH LACKAR DU BILARNA' },
  { mal: 'gear', text: 'TRYCK PÅ MENY', sub: 'LJUD, STYRNING OCH SPRÅK – OCH DEN HÄR GUIDEN' },
  { mal: 'play', text: 'TRYCK PÅ SPELA', sub: 'DITT FÖRSTA GRAND PRIX STARTAR DIREKT' },
];
if (save.guide == null) save.guide = (save.coach || 0) > 0 ? { steg: GUIDE.length } : { steg: 0 };
const guideSteg = () => (G.state === 'menu' && G.menu instanceof Grid && save.guide && save.guide.steg < GUIDE.length ? GUIDE[save.guide.steg] : null);
const guideHoppa = () => ({ x: Math.round(VW / 2 - 36), y: 4, w: 72, h: 16 });
function guideMal(g) { const it = g && g.mal && G.menu.items.find((x) => x.id === g.mal); return it ? it.hit || it.r : null; }
function guideNasta() { save.guide.steg++; persist(); if (save.guide.steg >= GUIDE.length) st8en('guide_klar'); }
function guideStart() { save.guide = { steg: 0 }; persist(); st8('guide_start'); backToMain(); }
// true = trycket hanterat av guiden (ska inte gå vidare till menyn)
function guideHandle(a) {
  const g = guideSteg(); if (!g) return false;
  const tap = a && a.tap;
  if (tap && inRect(tap, guideHoppa())) { sfx('back'); save.guide.steg = GUIDE.length; persist(); st8en('guide_hoppad'); return true; }
  if (!g.mal) { if (a === 'ok' || tap) { sfx('ok'); guideNasta(); } return true; }
  const r = guideMal(g);
  if (tap) { if (r && inRect(tap, r)) { guideNasta(); return false; } sfx('deny'); return true; }
  if (a === 'ok') { const i = G.menu.items.findIndex((x) => x.id === g.mal); if (i >= 0) G.menu.sel = i; guideNasta(); return false; }
  return true;   // pilar och bakåt gör inget medan guiden visar en knapp
}
const inRect = (p, r) => p[0] >= r.x && p[0] < r.x + r.w && p[1] >= r.y && p[1] < r.y + r.h;
function drawGuide(t) {
  const g = guideSteg(); if (!g) return;
  const r = guideMal(g);
  const i = G.menu.items.findIndex((x) => x.id === g.mal); if (i >= 0) G.menu.sel = i;
  // nedtonat runt den utpekade knappen
  ctx.fillStyle = 'rgba(8,6,20,0.72)';
  if (r) {
    const L = -60, Rr = VW + 60, B = VH + 10;
    ctx.fillRect(L, -10, Rr - L, r.y + 10); ctx.fillRect(L, r.y + r.h, Rr - L, B - r.y - r.h);
    ctx.fillRect(L, r.y, r.x - L, r.h); ctx.fillRect(r.x + r.w, r.y, Rr - r.x - r.w, r.h);
    const pulse = 2 + Math.round((Math.sin(t * 6) + 1) * 1.5);
    ctx.fillStyle = '#fff2a0';
    ctx.fillRect(r.x - pulse, r.y - pulse, r.w + pulse * 2, 1); ctx.fillRect(r.x - pulse, r.y + r.h + pulse - 1, r.w + pulse * 2, 1);
    ctx.fillRect(r.x - pulse, r.y - pulse, 1, r.h + pulse * 2); ctx.fillRect(r.x + r.w + pulse - 1, r.y - pulse, 1, r.h + pulse * 2);
  } else ctx.fillRect(-60, -10, VW + 120, VH + 20);
  // textkortet: ovanför knappen om den sitter långt ned, annars under; mitt på skärmen för förklarande steg
  const w = Math.min(VW - 16, Math.max(tw(g.text, { big: true }), tw(g.sub)) + 20), h = 30;
  const ned = r && r.y + r.h / 2 > VH / 2;
  const y = !r ? Math.round(VH / 2 - h / 2) : ned ? r.y - h - 16 : r.y + r.h + 16;
  const x = Math.max(8, Math.min(VW - 8 - w, Math.round((r ? r.x + r.w / 2 : VW / 2) - w / 2)));
  card(ctx, x, y, w, h, { fill: 'rgba(14,10,30,0.95)', border: '#f2c21c' });
  drawText(ctx, g.text, x + w / 2, y + 6, { big: true, grad: GRAD.gold, align: 'c' });
  drawText(ctx, tw(g.sub) > w - 8 ? wrap(g.sub, w - 8)[0] : g.sub, x + w / 2, y + 19, { color: 0xd8d4e8, align: 'c' });
  // pilen från kortet mot knappen (studsar)
  if (r) {
    const ax = Math.round(Math.max(r.x + 4, Math.min(r.x + r.w - 4, r.x + r.w / 2))), b = Math.round(Math.sin(t * 6) * 2);
    ctx.fillStyle = '#f2c21c';
    for (let k = 0; k < 5; k++) {
      const yy = ned ? r.y - 12 + k + b : r.y + r.h + 11 - k - b;
      ctx.fillRect(ax - (4 - k), yy, (4 - k) * 2 + 1, 1);
    }
  }
  // stegräknare och HOPPA ÖVER
  drawText(ctx, `${save.guide.steg + 1}/${GUIDE.length}`, x + w - 4, y + h + 3, { color: 0x9a94b0, align: 'r' });
  const hb = guideHoppa();
  btn(ctx, hb, 'dark', {});
  drawText(ctx, 'HOPPA ÖVER', hb.x + hb.w / 2, hb.y + 5, { color: 0xffffff, align: 'c' });
}

function startChamp(cup, quiet = false) {
  const opp = makeOpponents(cup, cup.cars || 5), rival = rivalGor(cup, opp);
  save.champ = { cup: cup.id, race: 0, opp, rival, pts: Object.fromEntries([...opp.map((o) => [o.name, 0]), ['Du', 0]]), grid: [...opp.map((o) => o.name), 'Du'] };
  persist();
  if (!quiet) preRace();
}
function runChampRace() {
  const ch = save.champ, cup = gpById(ch.cup), tr = cup.tracks[ch.race];
  startRace({ track: tr, laps: cup.laps, mode: 'race', opponents: ch.opp, grid: ch.grid, prizeMul: cup.prize, champ: true });
}
function preRace() {
  const ch = save.champ, cup = gpById(ch.cup);
  const tr = cup.tracks[ch.race];
  G.menu = new Menu(`${cup.name} – LOPP ${ch.race + 1}/${cup.tracks.length}`, [
    { label: 'KÖR!', value: () => trackName(tr), ok: () => { sfx('ok'); runChampRace(); }, info: () => (ch.rival ? [`RIVAL: ${ch.rival.toUpperCase()} – ${ch.pts[ch.rival] || 0} P MOT DINA ${ch.pts.Du || 0} P`, 'SLÅ RIVALEN I GP:T FÖR GULD'] : '') },
    { label: 'GARAGET', value: () => save.money + ' KR', ok: () => { sfx('ok'); openGarage(preRace); } },
    { label: 'STÄLLNING', ok: () => { sfx('ok'); G.results = { standings: true, back: preRace }; G.state = 'standings'; } },
    { label: 'AVBRYT GP:T', ok: () => { sfx('back'); save.champ = null; persist(); backToMain(); } },
  ], { w: 250, back: () => { openLadder(); } });
  G.state = 'sub';
}
let qTrack = 0, qLaps = 3, qLevel = 1, qRev = true, qNight = false, qCars = 6, qArena = false;
const LEVELS = ['LÄTT', 'MEDEL', 'SVÅR', 'GALET'];
const qId = () => BASE_TRACKS[qTrack] + (qRev ? '_r' : '') + (qNight ? '_n' : '');
const trackItems = () => [
  { label: 'BANA', value: () => TRACKS[BASE_TRACKS[qTrack]].name.toUpperCase(), left: () => { qTrack = (qTrack + BASE_TRACKS.length - 1) % BASE_TRACKS.length; }, right: () => { qTrack = (qTrack + 1) % BASE_TRACKS.length; }, info: () => THEMES[TRACKS[BASE_TRACKS[qTrack]].theme].name.toUpperCase() },
  { label: 'RIKTNING', value: () => (qRev ? 'BAKLÄNGES' : 'FRAMÅT'), left: () => { qRev = !qRev; }, right: () => { qRev = !qRev; }, ok: () => { qRev = !qRev; } },
  { label: 'TID', value: () => (qNight ? 'NATT' : 'DAG'), left: () => { qNight = !qNight; }, right: () => { qNight = !qNight; }, ok: () => { qNight = !qNight; }, info: () => (qNight ? 'MÖRKT! STRÅLKASTARNA LYSER UPP VÄGEN.' : '') },
];
function quickMenu() {
  return new Menu('SNABBT LOPP', [
    { label: 'LÄGE', value: () => (qArena ? 'ARENAN' : 'LOPP'), vcol: () => (qArena ? 0xff8a70 : 0xffe080), left: () => { qArena = !qArena; }, right: () => { qArena = !qArena; }, ok: () => { qArena = !qArena; }, info: () => (qArena ? ['ARENAN: 3 LIV VAR – SISTA BILEN KVAR VINNER', 'EFTER 60 S KOMMER STORMEN'] : 'VANLIGT LOPP MED VARV') },
    ...trackItems(),
    { label: 'VARV', dis: () => qArena, value: () => (qArena ? '–' : qLaps), left: () => { qLaps = Math.max(1, qLaps - 1); }, right: () => { qLaps = Math.min(9, qLaps + 1); } },
    { label: 'MOTSTÅNDARE', value: () => LEVELS[qLevel], left: () => { qLevel = (qLevel + 3) % 4; }, right: () => { qLevel = (qLevel + 1) % 4; } },
    { label: 'ANTAL BILAR', value: () => qCars + 1, left: () => { qCars = Math.max(1, qCars - 1); }, right: () => { qCars = Math.min(9, qCars + 1); } },
    { label: 'KÖR!', ok: () => { sfx('ok'); if (qArena) st8('arena_start'); startRace({ track: qId(), laps: qArena ? 99 : qLaps, mode: qArena ? 'arena' : 'race', opponents: makeOpponents(CUPS[Math.min(CUPS.length - 1, qLevel)], qCars), prizeMul: 0.4 }); }, info: () => { if (qArena) return ['ARENAN: 3 LIV VAR – SISTA BILEN KVAR VINNER', 'EFTER 60 S KOMMER STORMEN']; const m = stjMal(qId()); return m ? [`STJÄRNOR PÅ BANAN: ${stjAntal(stjHar(qId()))}/3`, stjTexter(m).map(tr).join(' · ')] : 'SNABBA LOPP GER LÄGRE PRISPENGAR.'; } },
    { label: 'TILLBAKA', ok: backToMain },
  ], { w: 280, back: backToMain, rowH: 14 });
}
function timeMenu() {
  return new Menu('TIDSJAKT', [
    ...trackItems(),
    { label: 'REKORD', value: () => fmtTime(save.records[qId()]) },
    { label: 'SPÖKE', value: () => (save.spokeAv ? 'AV' : 'PÅ'), left: () => { save.spokeAv = !save.spokeAv; persist(); }, right: () => { save.spokeAv = !save.spokeAv; persist(); }, ok: () => { save.spokeAv = !save.spokeAv; persist(); }, info: () => (save.spokeAv ? 'INGET SPÖKE PÅ BANAN' : ['EN GENOMSKINLIG BIL KÖR DITT BÄSTA VARV', 'I VECKANS GP: DEN SNABBASTE VÄNNENS']) },
    { label: 'VECKANS GP', value: () => trackName(weeklyTrack()), ok: () => { sfx('ok'); openWeekly(); }, info: () => 'BÄSTA TID PÅ VECKANS BANA BLAND DINA VÄNNER' },
    { label: 'KÖR!', ok: () => { sfx('ok'); startRace({ track: qId(), laps: 5, mode: 'time', opponents: [], prizeMul: 0 }); } },
    { label: 'TILLBAKA', ok: backToMain },
  ], { w: 280, back: backToMain });
}
function settingsMenu() {
  let confirm = false;
  const bytSprak = (d) => { sfx('ok'); setLang(nextLang(d)).then(() => { if (save.settings.notis?.vanner !== false) setFriendPush(true); }); };
  return new Menu('INSTÄLLNINGAR', [
    { label: 'SPRÅK', value: () => langName(), ok: () => bytSprak(1), left: () => bytSprak(-1), right: () => bytSprak(1) },
    { label: 'MUSIK', value: () => (audio.music ? 'PÅ' : 'AV'), ok: () => toggleMusic(), left: () => toggleMusic(), right: () => toggleMusic() },
    { label: 'LJUDEFFEKTER', value: () => (audio.sfx ? 'PÅ' : 'AV'), ok: () => { setSfx(!audio.sfx); save.settings.sfx = audio.sfx; persist(); }, left: () => { setSfx(!audio.sfx); save.settings.sfx = audio.sfx; persist(); }, right: () => { setSfx(!audio.sfx); save.settings.sfx = audio.sfx; persist(); } },
    { label: 'PEKSTYRNING', value: () => TOUCH_NAMES[touchKey()], ok: () => cycTouch(1), left: () => cycTouch(-1), right: () => cycTouch(1), info: () => TOUCH_INFO[touchKey()] },
    { label: 'NOTISER  >', ok: () => { sfx('ok'); G.menu = notisMenu(); }, info: () => 'VÄLJ VILKA PÅMINNELSER DU VILL HA' },
    ...(gcState().available ? [{ label: 'GAME CENTER', ok: () => { sfx('ok'); gcShow('dashboard'); }, info: () => 'TOPPLISTOR OCH PRESTATIONER' }] : []),
    { label: 'VISA GUIDEN', ok: () => { sfx('ok'); guideStart(); }, info: () => 'GÅ IGENOM STARTSKÄRMEN IGEN' },
    { label: 'BETYGSÄTT', ok: () => { sfx('ok'); betygsatt(); }, info: () => 'SKRIV ETT OMDÖME I APP STORE' },
    { label: 'FLER SPEL  >', ok: () => { sfx('ok'); openFlerspel(() => { G.menu = settingsMenu(); G.state = 'sub'; layoutTouch(); }); }, info: () => 'VÅRA ANDRA SPEL I APP STORE' },
    { label: 'ÅTERSTÄLL KÖP', ok: () => { sfx('ok'); doRestore(); }, info: () => 'HÄMTAR KÖP DU GJORT TIDIGARE FRÅN APP STORE' },
    { label: 'NOLLSTÄLL SPELET', value: () => (confirm ? 'SÄKER?' : ''), ok: () => { if (!confirm) { confirm = true; sfx('deny'); return; } resetSave(); location.reload(); }, info: () => 'RADERAR PENGAR, BILAR OCH REKORD.' },
    { label: 'TILLBAKA', ok: backToMain },
  ], { w: 380, back: backToMain, cols: 2 });   // u5: två spalter, så att allt syns utan rullning
}
// pekstyrning: DRA (håll = gas, dra = styr, släpp = broms), KNAPPAR, AUTOGAS (knappar, bilen gasar själv)
const TOUCH_KEYS = ['peka', 'dra', 'knappar', 'auto'], TOUCH_NAMES = { peka: 'SPAK', dra: 'DRA', knappar: 'KNAPPAR', auto: 'AUTOGAS' };
const TOUCH_INFO = { peka: 'DRA DIT DU VILL KÖRA · DRA BAKÅT = BACKA', dra: 'HÅLL FINGRET = GAS · DRA I SIDLED = STYR · SLÄPP = BROMS', knappar: 'STYRKNAPPAR, GAS OCH BROMS', auto: 'STYRKNAPPAR – BILEN GASAR SJÄLV' };
const touchKey = () => (input.touchMode === 'peka' ? 'peka' : input.touchMode === 'dra' ? 'dra' : input.autoGas ? 'auto' : 'knappar');
function setTouch(k) { input.touchMode = k === 'peka' || k === 'dra' ? k : 'knappar'; input.autoGas = k === 'auto'; save.settings.touch = k; persist(); }
function cycTouch(d) { const n = TOUCH_KEYS.length; setTouch(TOUCH_KEYS[(TOUCH_KEYS.indexOf(touchKey()) + d + n) % n]); }
function toggleMusic() { setMusic(!audio.music); save.settings.music = audio.music; persist(); }

// ---------- garaget ----------
let garage = null;
function openGarage(back) {
  let view = save.car;
  const g = () => gEntry(view);
  const owned = () => !!save.garage[view];
  let pat = owned() ? g().pattern : 'rander';
  const cycleCar = (d) => { const i = ALL_CARS.indexOf(view); view = ALL_CARS[(i + d + ALL_CARS.length) % ALL_CARS.length]; if (owned()) { save.car = view; pat = g().pattern; persist(); } else pat = 'rander'; };
  const colorList = CAR_COLORS;
  const pay = (p) => { if (save.money < p) { sfx('deny'); return false; } save.money -= p; sfx('buy'); persist(); return true; };
  const upItem = (k) => ({
    label: UPGRADES[k].name.toUpperCase(),
    value: () => { if (!owned()) return '-'; const l = g().upg[k]; return l < 4 ? UPGRADES[k].prices[l] + ' KR' : 'MAX'; },
    pips: () => (owned() ? [g().upg[k], 4] : null),
    dis: () => !owned() || g().upg[k] >= 4,
    ok: () => { const l = g().upg[k]; if (pay(UPGRADES[k].prices[l])) { g().upg[k]++; persist(); } },
    info: () => UPGRADES[k].desc.toUpperCase(),
  });
  const accItem = (k) => ({
    label: ACCESSORIES[k].name.toUpperCase(),
    value: () => (!owned() ? '-' : g().acc[k] ? 'MONTERAD' : ACCESSORIES[k].price + ' KR'),
    vcol: () => (owned() && g().acc[k] ? 0x7ae06a : 0xffe080),
    dis: () => !owned() || !!g().acc[k],
    ok: () => { if (pay(ACCESSORIES[k].price)) { g().acc[k] = true; persist(); } },
    info: () => ACCESSORIES[k].desc.toUpperCase(),
  });
  const weapItem = (slot, TAB, ORDER) => ({
    label: slot === 'front' ? 'FRAMVAPEN' : 'BAKVAPEN',
    value: () => { const w = save.weapons[slot], lvl = save.weapons.owned[w] ?? -1; return TAB[w].name.toUpperCase() + (lvl >= 0 ? '' : '  ' + TAB[w].price + ' KR'); },
    pips: () => { const lvl = save.weapons.owned[save.weapons[slot]]; return lvl === undefined ? null : [lvl, 3]; },
    left: () => { const i = ORDER.indexOf(save.weapons[slot]); save.weapons[slot] = ORDER[(i + ORDER.length - 1) % ORDER.length]; },
    right: () => { const i = ORDER.indexOf(save.weapons[slot]); save.weapons[slot] = ORDER[(i + 1) % ORDER.length]; },
    ok: () => {
      const w = save.weapons[slot], lvl = save.weapons.owned[w];
      if (lvl === undefined) { if (pay(TAB[w].price)) save.weapons.owned[w] = 0; }
      else if (lvl < 3) { if (pay(TAB[w].prices[lvl])) save.weapons.owned[w]++; }
      else sfx('deny');
      persist();
    },
    info: () => { const w = save.weapons[slot], lvl = save.weapons.owned[w]; return [TAB[w].desc.toUpperCase(), lvl === undefined ? `KÖP FÖR ${TAB[w].price} KR (ENTER)` : lvl < 3 ? `UPPGRADERA: ${TAB[w].prices[lvl]} KR (ENTER)` : 'FULLT UPPGRADERAD']; },
  });
  const finish = () => {
    for (const [slot, ORDER] of [['front', FRONT_ORDER], ['rear', REAR_ORDER]]) if (save.weapons.owned[save.weapons[slot]] === undefined) save.weapons[slot] = ORDER.find((k) => save.weapons.owned[k] !== undefined);
    if (!owned()) view = save.car;
    persist(); garage = null; back();
  };
  const toMain = () => { G.menu = main; };
  const harLack = (p) => g().patterns.includes(p) || ((PATTERNS[p].stj || PATTERNS[p].rival) && stjLackHar(p));
  const sub = (title, items) => new Menu(title, [...items, { label: 'TILLBAKA', ok: () => { sfx('back'); toMain(); } }], { w: 254, back: toMain, rowH: 14 });
  const main = new Menu('GARAGET', [
    {
      label: 'FORDON', left: () => cycleCar(-1), right: () => cycleCar(1),
      value: () => { const st = carState(view); return CARS[view].name.toUpperCase() + (st === 'owned' ? '' : st === 'buy' ? '  ' + fmtKr(CARS[view].price) + ' KR' : st === 'guld' ? '  ' + LEGENDS[view].guld + ' GULD' : '  LÅST'); },
      vcol: () => ({ owned: 0xffe080, buy: 0xffe080, guld: 0xffcc33 }[carState(view)] || 0x9a94b0),
      ok: () => {
        const st = carState(view);
        if (st === 'owned') return;
        if (st === 'buy') { if (save.money < CARS[view].price) { sfx('deny'); toast(`DU SAKNAR ${fmtKr(CARS[view].price - save.money)} KR`, GRAD.red); return; } if (pay(CARS[view].price)) { giveCar(view); save.car = view; pat = g().pattern; persist(); toast(CARS[view].name.toUpperCase() + ' ÄR DIN!', GRAD.green); } return; }
        if (st === 'guld') { if (buyLegend(view)) { sfx('buy'); save.car = view; pat = g().pattern; persist(); toast(CARS[view].name.toUpperCase() + ' ÄR DIN!', GRAD.green); } else { sfx('deny'); toast(`${LEGENDS[view].guld - save.guld} GULD FATTAS – SE BUTIKEN`, GRAD.red); } return; }
        sfx('deny'); toast(carLockText(view), GRAD.gold);
      },
      info: () => { const st = carState(view); if (st === 'owned') return CARS[view].desc.toUpperCase(); if (st === 'buy' && save.money < CARS[view].price) return [carLockText(view), `DU SAKNAR ${fmtKr(CARS[view].price - save.money)} KR`]; return [carLockText(view), st === 'buy' ? 'ENTER = KÖP' : st === 'guld' ? 'ENTER = KÖP MED GULD' : '']; },
    },
    { label: 'FÄRG', value: () => '', swatch: () => (owned() ? css(g().color) : null), dis: () => !owned(), left: () => { const i = colorList.indexOf(g().color); g().color = colorList[(i + colorList.length - 1 + (i < 0 ? 1 : 0)) % colorList.length]; persist(); }, right: () => { const i = colorList.indexOf(g().color); g().color = colorList[(i + 1) % colorList.length]; persist(); } },
    {
      label: 'LACK', dis: () => !owned(),
      value: () => PATTERNS[pat].name.toUpperCase() + (owned() && !harLack(pat) ? (PATTERNS[pat].rival ? '  RIVAL' : PATTERNS[pat].stj ? '  ' + tr(`${stjLackKrav(pat)} STJÄRNOR`) : '  ' + PATTERNS[pat].price + ' KR') : ''),
      left: () => { const i = PATTERN_ORDER.indexOf(pat); pat = PATTERN_ORDER[(i + PATTERN_ORDER.length - 1) % PATTERN_ORDER.length]; if (harLack(pat)) { g().pattern = pat; persist(); } },
      right: () => { const i = PATTERN_ORDER.indexOf(pat); pat = PATTERN_ORDER[(i + 1) % PATTERN_ORDER.length]; if (harLack(pat)) { g().pattern = pat; persist(); } },
      ok: () => { if (harLack(pat)) return; if (PATTERNS[pat].rival) { sfx('deny'); toast('SLÅ RIVALEN I ETT GP FÖR ATT LÅSA UPP', GRAD.gold); return; } if (PATTERNS[pat].stj) { sfx('deny'); toast(`LÅS UPP MED ${stjLackKrav(pat)} STJÄRNOR`, GRAD.gold); return; } if (pay(PATTERNS[pat].price)) { g().patterns.push(pat); g().pattern = pat; persist(); kollaMars(); } },
      info: () => {
        if (PATTERNS[pat].rival) return harLack(pat) ? 'UPPLÅST – PÅ ALLA BILAR' : 'SLÅ RIVALEN I ETT GP FÖR ATT LÅSA UPP';
        if (PATTERNS[pat].stj) return [harLack(pat) ? 'UPPLÅST MED STJÄRNOR – PÅ ALLA BILAR' : `LÅS UPP MED ${stjLackKrav(pat)} STJÄRNOR`, `STJÄRNOR ${stjTotalt()}/${STJ_MAX} · VINN, UPPDRAG OCH TID PÅ VARJE BANA`];
        const a = owned() && !harLack(pat) ? `KÖP LACKEN FÖR ${PATTERNS[pat].price} KR (ENTER)` : 'BLÄDDRA MED VÄNSTER/HÖGER'; return PATTERNS[pat].mars ? [a, save.marsSamling ? 'MARSSAMLINGEN KLAR' : `MARSSAMLINGEN ${marsHar().length}/${MARS_PATTERNS.length} · ALLA FYRA = ${MARS_BONUS} GULD`] : a;
      },
    },
    { label: 'UPPGRADERINGAR  >', dis: () => !owned(), ok: () => { sfx('ok'); G.menu = sub('UPPGRADERINGAR', UPG_ORDER.map(upItem)); }, info: () => 'MOTOR, DÄCK, PANSAR, NITRO, RAMBOCK, STRÅLKASTARE' },
    { label: 'TILLBEHÖR  >', dis: () => !owned(), ok: () => { sfx('ok'); G.menu = sub('TILLBEHÖR', ACC_ORDER.map(accItem)); }, info: () => 'SPOILER, SPIKDÄCK, SJÄLVLAGNING, NEON, TUTA, TURBO' },
    { label: 'VAPEN  >', ok: () => { sfx('ok'); G.menu = sub('VAPEN', [weapItem('front', FRONT, FRONT_ORDER), weapItem('rear', REAR, REAR_ORDER)]); }, info: () => `${FRONT_ORDER.length} FRAMVAPEN OCH ${REAR_ORDER.length} BAKVAPEN` },
    { label: 'BUTIKEN', value: () => save.guld + ' GULD', vcol: () => 0xffcc33, ok: () => { sfx('ok'); openShop(() => openGarage(back), null, 'garage'); }, info: () => 'GULD, LEGENDBILAR OCH ERBJUDANDEN' },
    { label: 'KLAR', ok: () => { sfx('ok'); finish(); } },
  ], { w: 254, back: finish, rowH: 13 });
  garage = { main, get view() { return view; }, get pat() { return pat; }, owned };
  G.menu = main; G.state = 'garage';
}
const bigCars = new Map();
function drawGarage(t) {
  const m = G.menu, view = garage.view;
  dimBg(0.55);
  const r = m.draw(ctx, VW, VH, t, VW - 262, 8, 254);
  const LW = Math.max(150, VW - 262 - 16), LX = 8, LH = Math.max(r.H, 168);
  panel(ctx, LX, 8, LW, LH, 'rgba(20,16,40,0.78)', '#6a6488');
  const px = LX + Math.round(LW / 2), py = 8 + Math.round(LH * 0.42);
  const ge = garage.owned() ? gEntry(view) : null;
  const lockd = !ge && carState(view) === 'locked';
  const col = ge ? ge.color : lockd ? 0x4a4658 : LEGENDS[view] ? LEGENDS[view].color : CARS[view].color;
  const look = { pal: palette(col), pattern: ge ? garage.pat : LEGENDS[view] ? LEGENDS[view].pattern : garage.pat, spoiler: !!(ge && ge.acc.spoiler), ramm: ge ? ge.upg.ramm : 0 };
  const ang = (t * 0.6) % (Math.PI * 2);
  const k = Math.round(ang / (Math.PI * 2) * 32) % 32;
  const key = view + lookKey(look) + ':' + k;
  if (!bigCars.has(key)) { if (bigCars.size > 160) bigCars.clear(); bigCars.set(key, renderCar(CARS[view].model, look, k / 32 * Math.PI * 2, 2)); }
  const spr = bigCars.get(key);
  ctx.fillStyle = '#2a2640'; for (let y = -10; y <= 10; y++) { const w = Math.round(Math.sqrt(100 - y * y) * 4.4); ctx.fillRect(px - w, py + 22 + Math.round(y / 2), w * 2, 1); }
  ctx.fillStyle = '#3c3858'; for (let y = -9; y <= 9; y++) { const w = Math.round(Math.sqrt(81 - y * y) * 4.4); ctx.fillRect(px - w, py + 21 + Math.round(y / 2), w * 2, 1); }
  if (ge && ge.acc.neon) { ctx.fillStyle = 'rgba(60,220,255,0.35)'; ctx.beginPath(); ctx.ellipse(px, py + 22, 30, 12, 0, 0, 7); ctx.fill(); }
  ctx.drawImage(spr, px - spr.ox, py + 22 - spr.oy);
  if (!ge) drawLock(px + 30, py - 8);
  drawText(ctx, CARS[view].name.toUpperCase(), px, 14, { big: true, grad: LEGENDS[view] ? GRAD.fire : GRAD.gold, align: 'c' });
  if (!ge) wrap(carLockText(view), LW - 12).slice(0, 2).forEach((l, k) => drawText(ctx, l, px, 30 + k * 9, { color: lockd ? 0x9a94b0 : 0xffe080, align: 'c' }));
  const st = ge ? carStats(view, ge.upg, ge.acc) : carStats(view);
  const rows = [['FART', st.vmax / 360], ['ACCELERATION', st.acc / 470], ['GREPP', st.grip / 1650], ['TÅLIGHET', (1.25 - st.armor) / 1.0], ['VIKT', st.mass / 3.6]];
  // staplarna börjar efter det längsta namnet (BESCHLEUNIGUNG på tyska är längre än ACCELERATION)
  const bx = LX + 8 + Math.max(60, ...rows.map(([n]) => tw(n))) + 6, bw = LX + LW - 8 - bx;
  rows.forEach(([n, v], i) => {
    const y = 8 + LH - 50 + i * 9;
    drawText(ctx, n, LX + 8, y, { color: 0xd8d4e8 });
    ctx.fillStyle = '#2a2640'; ctx.fillRect(bx, y - 1, bw, 6);
    ctx.fillStyle = '#f2c21c'; ctx.fillRect(bx, y - 1, Math.round(bw * Math.max(0.05, Math.min(1, v))), 6);
    ctx.fillStyle = '#fff2a0'; ctx.fillRect(bx, y - 1, Math.round(bw * Math.max(0.05, Math.min(1, v))), 1);
  });
  // u6: pengarna i menyns rubrikrad, så att de inte ligger över beskrivningen av bilen nere till höger
  const gp = pill(ctx, r.X + r.W - 5, r.Y + 4, 'gem', fmtKr(save.guld), 0xffcc33);
  pill(ctx, gp.x - 3, r.Y + 4, 'coin', fmtKr(save.money) + ' KR', 0xe8e4f0);
}

// ---------- resultat ----------
function showResults() {
  const R = G.race, cfg = G.cfg, P = R.player;
  stopEngines();
  NET.inRace = false;
  if (cfg.f1) { gpResults(); return; }
  if (NET.role === 'host') NET.host.broadcast({ t: 'res', order: R.finishOrder.map((c) => [R.cars.indexOf(c), c.finishTime, c.bestLap || 0, c.kills, c.roadkill, c.money]) });
  const res = { rows: [], money: 0, cfg };
  if (cfg.mode === 'time') {
    const best = P.bestLap;
    const old = save.records[cfg.track];
    res.record = best && (!old || best < old);
    if (res.record) { save.records[cfg.track] = best; rekord(cfg.track, trackName(cfg.track), best); }
    if (cfg.weekly && best) { veckotid(cfg.track, cfg.weekly, best).then((j) => { if (j && j.plats) res.weeklyPlace = j.plats; return turnering(cfg.track, cfg.weekly); }).then((j) => { if (j && j.div) res.div = j; }); gcScore('veckansgp', Math.round(best * 100)); }
    passXP(30);
    res.best = best; res.laps = P.lapTimes;
  } else {
    R.finishOrder.forEach((c, k) => {
      const prize = Math.round((PRIZES[k] || 0) * cfg.prizeMul);
      res.rows.push({ name: c.isPlayer ? 'DU' : c.name.toUpperCase(), time: c.finishTime, best: c.bestLap, prize, me: c.isPlayer, color: c.color, kills: c.kills });
      if (c.isPlayer) { res.place = k + 1; res.prize = prize; res.pickup = c.money; res.money = prize + c.money; res.roadkill = c.roadkill; res.kills = c.kills; }
    });
    const friends = cfg.online && NET.players.length > 1;
    const e = earn(res.money, { won: res.place === 1, friends, vanstreak: friends ? roomStreak() : 0 });
    res.money = e.total; res.bonus = e.rader;
    res.xp = raceXP(res.place); res.levels = passXP(res.xp);
    if (res.place === 1) notisVinst();
    if (cfg.challenge) res.challenge = challengeCheck(cfg.challenge, res);
    if (cfg.mode === 'arena') st8('arena_plats:' + res.place);
    if (stjGaller(cfg)) { res.stj = stjRakna(cfg.track, { place: res.place, kills: res.kills, pickup: res.pickup, wrecks: P.wrecks || 0, best: P.bestLap }); stjToast(res.stj); }
    if (cfg.online) afterOnline();
    if (P.bestLap && (!save.records[cfg.track] || P.bestLap < save.records[cfg.track])) save.records[cfg.track] = P.bestLap;
    if (cfg.champ && save.champ) {
      const ch = save.champ;
      if (ch.rival) { const rp = rivalPlats(R); res.rival = { namn: ch.rival, fore: rp < res.place, txt: RIVAL_HAN[(ch.race || 0) % RIVAL_HAN.length] }; }
      R.finishOrder.forEach((c, k) => { ch.pts[c.isPlayer ? 'Du' : c.name] += POINTS[k] || 0; });
      ch.grid = [...R.finishOrder].reverse().map((c) => (c.isPlayer ? 'Du' : c.name));
      ch.race++;
      const cup = gpById(ch.cup);
      if (ch.race >= cup.tracks.length) {
        const order = Object.entries(ch.pts).sort((a, b) => b[1] - a[1]);
        const place = order.findIndex(([n]) => n === 'Du') + 1;
        res.champEnd = { cup, order, place };
        if (cup.id === GPS[0].id) st8en('gp1_klar');
        res.champEnd.rival = rivalSlut(cup, order, place);
        const bonus = GP_BONUS[place - 1] || 0;
        res.champEnd.bonus = Math.round(bonus * cup.prize);
        save.money += res.champEnd.bonus;
        const gi = gpIndex(cup.id), oppnaFore = GPS.map((x, k) => gpOpen(k));
        const prev = save.cups[cup.id];
        save.cups[cup.id] = { best: prev ? Math.min(prev.best, place) : place };
        if (place === 1) {
          if (giveCar(cup.car)) res.champEnd.newCar = cup.car;
          else if (!prev || prev.best > 1) { res.champEnd.carCash = Math.round(CARS[cup.car].price / 2); save.money += res.champEnd.carCash; }
          if (!save.forstaGPsent) { save.forstaGPsent = true; forstaGP(); }
          passXP(100);
          if (cup.car === 'kronan') save.titel = 'KURVKUNGEN';
          gcScore('gpvinster', GPS.filter((x, k) => gpWon(k)).length);
          gcAchieve('gp_vunnen');
          const gpAch = { gp12: 'kungens_gp', gp13: 'mars_gp', gp14: 'roda_planeten' }[cup.id];
          if (gpAch) gcAchieve(gpAch);
        }
        const nyOppen = GPS.find((x, k) => !oppnaFore[k] && gpOpen(k));   // s6: vintern öppnar efter Fjällets GP
        if (nyOppen) res.champEnd.opened = nyOppen.name;
        save.champ = null;
      }
    }
  }
  statsLopp(res.place);
  persist();
  G.results = res;
  G.state = 'results';
  startMusic('menu');
}
function drawResults(t) {
  const res = G.results;
  RESB.list = [];
  dimBg(0.6);
  if (res.gpQuali) return drawGPQuali(t);
  if (res.gpRace) return drawGPResults(t);
  if (res.gpStand) return drawGPStandings(t);
  const W = Math.min(VW - 16, 360), X = Math.round(VW / 2 - W / 2);
  if (res.newCar) return drawNewCar(t);
  if (res.standings) return drawStandings(t, X, W);
  if (res.cfg.mode === 'time') {
    panel(ctx, X, 16, W, res.cfg.weekly ? 160 : 150);
    drawText(ctx, 'TIDSJAKT – ' + trackName(res.cfg.track), VW / 2, 24, { big: true, grad: GRAD.gold, align: 'c' });
    res.laps.forEach((lt, k) => drawText(ctx, `VARV ${k + 1}   ${fmtTime(lt)}`, VW / 2, 46 + k * 10, { color: lt === res.best ? 0xffe080 : 0xd8d4e8, align: 'c' }));
    drawText(ctx, 'BÄSTA VARV ' + fmtTime(res.best), VW / 2, 112, { big: true, grad: GRAD.white, align: 'c' });
    if (res.record && ((t * 3) | 0) % 2) drawText(ctx, 'NYTT REKORD!', VW / 2, 132, { big: true, scale: 2, grad: GRAD.fire, align: 'c' });
    if (res.cfg.weekly) drawText(ctx, res.weeklyPlace ? `VECKANS GP: ${ordinal(res.weeklyPlace)} BLAND DINA VÄNNER` : 'VECKANS GP: TIDEN SKICKAS…', VW / 2, 154, { color: 0xffe080, align: 'c' });
    if (res.cfg.weekly && res.div) drawText(ctx, `VÄRLDEN: ${ordinal(res.div.plats)} AV ${res.div.antal} · DIVISION ${DIV[res.div.div].namn}`, VW / 2, 164, { color: DIV[res.div.div].col, align: 'c' });
  } else {
    const tip = resTips(res), dub = resDubbla(res);
    const rh = res.rival ? 11 : 0, sh = (res.stj ? 11 : 0) + rh, extra = (res.bonus ? res.bonus.length : 0) * 9 + 10 + sh + (tip ? 11 : 0) + (dub ? 11 : 0);
    // u3: raderna krymper hellre än att panelen går in i knapparna längst ner
    const RH = Math.max(9, Math.min(12, Math.floor((resBtnTop() - 6 - 10 - 44 - 52 - extra) / Math.max(1, res.rows.length))));
    const H = 44 + res.rows.length * RH + 52 + extra;
    panel(ctx, X, 10, W, H);
    // a7: den egna raden glider in och pengarna räknas upp den första sekunden
    if (res.t0 == null) res.t0 = t;
    const rt = t - res.t0, ease = (x) => 1 - (1 - Math.max(0, Math.min(1, x))) ** 3;
    const glid = Math.round((1 - ease((rt - 0.15) / 0.45)) * (W + 20)), upp = ease((rt - 0.4) / 1.1);
    const arena = res.cfg.mode === 'arena';
    drawText(ctx, (arena ? 'ARENAN – ' : 'RESULTAT – ') + trackName(res.cfg.track), VW / 2, 18, { big: true, grad: GRAD.gold, align: 'c' });
    drawText(ctx, 'FÖRARE', X + 30, 34, { color: 0x9a94b0 }); drawText(ctx, arena ? 'HÖLL UT' : 'TID', X + W * 0.5, 34, { color: 0x9a94b0 }); drawText(ctx, arena ? 'SLOG UT' : 'BÄSTA VARV', X + W * 0.68, 34, { color: 0x9a94b0 }); drawText(ctx, 'PRIS', X + W - 10, 34, { color: 0x9a94b0, align: 'r' });
    res.rows.forEach((r, k) => {
      const y = 46 + k * RH;
      if (r.me && glid) { ctx.save(); ctx.beginPath(); ctx.rect(X + 2, y - 4, W - 4, RH + 2); ctx.clip(); ctx.translate(glid, 0); }
      if (r.me) { ctx.fillStyle = 'rgba(200,38,46,0.7)'; ctx.fillRect(X + 4, y - 3, W - 8, RH - 1); }
      drawText(ctx, ordinal(k + 1), X + 8, y, { color: k === 0 ? 0xffd040 : 0xffffff });
      ctx.fillStyle = '#1a1426'; ctx.fillRect(X + 22, y - 1, 6, 7); ctx.fillStyle = css(r.color); ctx.fillRect(X + 23, y, 4, 5);
      drawText(ctx, r.name, X + 32, y, { color: 0xffffff });
      drawText(ctx, fmtTime(r.time), X + W * 0.5, y, { color: 0xd8d4e8 });
      drawText(ctx, arena ? String(r.kills || 0) : fmtTime(r.best), X + W * 0.68, y, { color: 0xd8d4e8 });
      drawText(ctx, r.prize + ' KR', X + W - 10, y, { color: 0xffe080, align: 'r' });
      if (r.me && glid) ctx.restore();
    });
    const y = 46 + res.rows.length * RH + 6;
    drawText(ctx, `PRIS ${res.prize} KR  +  UPPLOCKAT ${res.pickup} KR`, VW / 2, y, { color: 0xffe080, align: 'c' });
    let yb = y + 10;
    for (const [txt, b] of res.bonus || []) { drawText(ctx, `${txt}  +${fmtKr(b)} KR`, VW / 2, yb, { color: 0x7ae06a, align: 'c' }); yb += 9; }
    const vis = Math.round(res.money * upp);
    const tk = (rt * 10) | 0; if (upp > 0 && upp < 1 && tk !== res.tk) { res.tk = tk; sfx('pick', 0.15); }
    drawText(ctx, `+${fmtKr(vis)} KR   ·   I KASSAN ${fmtKr(save.money - res.money + vis)} KR`, VW / 2, yb + 2, { big: true, grad: GRAD.gold, align: 'c' });
    drawText(ctx, `KUNGAPASSET +${res.xp || 0} XP${res.levels && res.levels.length ? '  ·  NIVÅ ' + res.levels[res.levels.length - 1] + '!' : ''}${res.challenge ? '  ·  DAGENS UTMANING KLAR! +1 000 KR +5 GULD' : ''}`, VW / 2, yb + 16, { color: res.challenge ? 0x7ae06a : 0xd8d4e8, align: 'c' });
    drawText(ctx, `UTSLAGNA BILAR: ${res.kills || 0}   ÖVERKÖRDA DJUR: ${res.roadkill || 0}`, VW / 2, yb + 26, { color: 0x9a94b0, align: 'c' });
    if (res.stj) drawStjRad(t, X, W, yb + 35);
    if (rh) { const yr = yb + 35 + (res.stj ? 11 : 0), r = res.rival; drawText(ctx, r.fore ? `${r.namn.toUpperCase()}: «${tr(r.txt)}»` : `DU LÅG FÖRE RIVALEN ${r.namn.toUpperCase()}!`, VW / 2, yr + 1, { color: r.fore ? 0xff8a70 : 0x7ae06a, align: 'c' }); }
    if (tip) { rrect(ctx, X + 10, yb + 35 + sh, W - 20, 10, '#2a2448', 3); drawText(ctx, tip, VW / 2, yb + 37 + sh, { color: 0xffe080, align: 'c' }); }
    if (dub) { const yd = yb + 35 + sh + (tip ? 11 : 0); rrect(ctx, X + 10, yd, W - 20, 10, '#5a3a08', 3); drawText(ctx, dub, VW / 2, yd + 2, { color: 0xffd040, align: 'c' }); }
  }
  drawResBtns(t, resKnappar(res));
}
function drawStandings(t, X, W) {
  const res = G.results;
  const ch = save.champ;
  const ce = res.champEnd;
  const order = ce ? ce.order : Object.entries(ch.pts).sort((a, b) => b[1] - a[1]);
  const cup = ce ? ce.cup : gpById(ch.cup);
  const rv = ce ? ce.rival : null, rivN = ce ? rv?.namn : ch?.rival, eh = (ce ? 56 : 10) + (rv ? 10 : 0);
  const RH = Math.max(9, Math.min(12, Math.floor((resBtnTop() - 6 - 14 - 40 - eh) / Math.max(1, order.length))));
  panel(ctx, X, 14, W, 40 + order.length * RH + eh);
  drawText(ctx, cup.name + (ce ? ' – SLUTSTÄLLNING' : ' – STÄLLNING'), VW / 2, 22, { big: true, grad: GRAD.gold, align: 'c' });
  order.forEach(([n, p], k) => {
    const y = 40 + k * RH, me = n === 'Du';
    if (me) { ctx.fillStyle = 'rgba(200,38,46,0.7)'; ctx.fillRect(X + 4, y - 3, W - 8, RH - 1); }
    drawText(ctx, ordinal(k + 1), X + 10, y, { color: k === 0 ? 0xffd040 : 0xffffff });
    const nw = drawText(ctx, me ? 'DU' : n.toUpperCase(), X + 34, y, { color: 0xffffff });
    if (!me && n === rivN) drawText(ctx, 'RIVAL', X + 40 + nw, y, { color: 0xff8a70 });
    drawText(ctx, p + ' P', X + W - 10, y, { color: 0xffe080, align: 'r' });
  });
  if (ce) {
    const y = 40 + order.length * RH + 8;
    if (ce.place === 1 && ((t * 3) | 0) % 2) drawText(ctx, 'DU ÄR KURVKUNGEN!', VW / 2, y, { big: true, scale: 2, grad: GRAD.fire, align: 'c' });
    else if (ce.place > 1) drawText(ctx, ordinal(ce.place) + ' I CUPEN', VW / 2, y, { big: true, grad: GRAD.white, align: 'c' });
    if (ce.bonus) drawText(ctx, `GP-BONUS +${fmtKr(ce.bonus)} KR`, VW / 2, y + 22, { color: 0xffe080, align: 'c' });
    if (ce.newCar) drawText(ctx, `DU VANN ${CARS[ce.newCar].name.toUpperCase()}!`, VW / 2, y + 32, { color: 0x7ae06a, align: 'c' });
    else if (ce.carCash) drawText(ctx, `DU HADE REDAN ${CARS[ce.cup.car].name.toUpperCase()}: +${fmtKr(ce.carCash)} KR`, VW / 2, y + 32, { color: 0x7ae06a, align: 'c' });
    else if (ce.place > 1 && !gpWon(gpIndex(ce.cup.id))) drawText(ctx, `VINN FÖR ATT FÅ ${CARS[ce.cup.car].name.toUpperCase()}`, VW / 2, y + 32, { color: 0xd8d4e8, align: 'c' });
    if (ce.opened) drawText(ctx, `${ce.opened} ÄR ÖPPET!`, VW / 2, y + 42, { color: 0xffe080, align: 'c' });
    if (rv) drawText(ctx, rv.slog ? [tr(`DU SLOG RIVALEN ${rv.namn.toUpperCase()}!`), rv.guld ? tr(`+${rv.guld} GULD`) : '', rv.lack ? tr('NY LACK: RACERRAND!') : ''].filter(Boolean).join(' · ') : `${rv.namn.toUpperCase()}: «${tr('JAG ÄR KUNGEN HÄR!')}»`, VW / 2, y + 52, { color: rv.slog ? 0x7ae06a : 0xff8a70, align: 'c' });
  }
  drawResBtns(t, resKnappar(res));
}
// ---------- u3: knappar på resultatskärmen i stället för «tryck för att fortsätta» ----------
// FORTSÄTT (som förut: nästa skärm), KÖR IGEN (snabbt lopp, tidsjakt, Veckans GP – inte i GP, dagens utmaning eller
// online) och GARAGET. Ett tryck utanför knapparna fortsätter som förut; Enter = FORTSÄTT.
const RESB = { list: [] };
const resBtnTop = () => VH - SAFE.b - 6 - 26;
function resKnappar(res) {
  const out = [];
  const cfg = res.cfg || {};
  if (!res.standings && !res.champEnd && !NET.role) {
    out.push({ id: 'garage', label: 'GARAGET', kind: 'dark', ok: () => { G.results = null; startAttract(); startMusic('menu'); openGarage(backToMain); } });
    if (!cfg.champ && !cfg.challenge && !cfg.online && !cfg.f1) out.push({ id: 'igen', label: 'KÖR IGEN', kind: 'tile', ok: () => { G.results = null; startRace({ ...cfg }); } });
  }
  if (res.place === 1 && G.seger) out.push({ id: 'dela', label: 'DELA SEGERN', kind: 'tile', ok: () => delaSeger(res) });   // s7
  if (resDubbla(res)) out.push({ id: 'dubbla', label: '×2 PENGAR', kind: 'gold', ok: () => { st8('erbjudande_visat:dubbla_res_tryck'); buyIAP('dubbla'); } });
  out.push({ id: 'fort', label: 'FORTSÄTT', kind: 'green', ok: resultsNext });
  return out;
}
function drawResBtns(t, list) {
  const gap = 8, bw = Math.min(92, Math.floor((VW - 16 - (list.length - 1) * gap) / list.length)), h = 26, y = resBtnTop(), tot = list.length * bw + (list.length - 1) * gap;
  let x = Math.round(VW / 2 - tot / 2);
  RESB.list = [];
  for (const b of list) {
    const r = { x, y, w: bw, h };
    btn(ctx, r, b.kind, { focus: !input.touch && b.id === 'fort', t });
    drawText(ctx, b.id === 'fort' ? b.label + ' >' : b.label, x + bw / 2, y + 10, { color: 0xffffff, align: 'c', big: b.id === 'fort' });
    RESB.list.push({ ...b, r: { x: x - 3, y: y - 4, w: bw + 6, h: h + 8 } });
    x += bw + gap;
  }
}
function resultsTap(a) {
  if (a && a.tap) { const b = RESB.list.find((k) => inRect(a.tap, k.r)); if (b) { if (b.id !== 'fort') sfx('ok'); b.ok(); return; } }
  resultsNext();
}
// ---------- s7: dela segern – målgångsbilden med banan, tiden och «SLÅ MIG!» ----------
// Bilden tas 0,6 s efter målgången (MÅL!-bandet syns). I appen delas bilden från 1.4 (GameCenter.delaBild i appens
// egen plugin), annars delas texten med vänkoden – kompisen lägger till koden och möter tiden i Veckans GP.
function segerBild(R) {
  const cfg = G.cfg || {}, tid = R.player?.finishTime;
  G.seger = null;
  setTimeout(() => {
    if (G.race !== R) return;
    const c = document.createElement('canvas'); c.width = VW; c.height = VH;
    const x = c.getContext('2d'); x.drawImage(view, 0, 0);
    const namn = trackName(cfg.track), tt = tid ? fmtTime(tid) : '', w = Math.max(tw(namn, { big: true }), tw(tt, { big: true }), tw('SLÅ MIG!', { big: true })) + 24;
    panel(x, Math.round(VW / 2 - w / 2), VH - 60, w, 52, 'rgba(14,10,30,0.92)', '#f2c21c');
    drawText(x, namn, VW / 2, VH - 54, { big: true, grad: GRAD.white, align: 'c' });
    drawText(x, tt, VW / 2, VH - 38, { big: true, grad: GRAD.white, align: 'c' });
    drawText(x, 'SLÅ MIG!', VW / 2, VH - 22, { big: true, grad: GRAD.gold, align: 'c' });
    drawText(x, 'KURVKUNGEN', 6, VH - 16, { big: true, grad: GRAD.fire });
    const k = 4, u = document.createElement('canvas'); u.width = VW * k; u.height = VH * k;
    const ux = u.getContext('2d'); ux.imageSmoothingEnabled = false; ux.drawImage(c, 0, 0, u.width, u.height);
    G.seger = { url: u.toDataURL('image/png'), bana: cfg.track, tid };
  }, 600);
}
async function delaSeger(res) {
  const sg = G.seger; if (!sg) return;
  st8('dela_seger');
  const text = V.kod ? `${tr('Jag vann i Kurvkungen! Slå mig – min kod:')} ${V.kod}` : tr('Jag vann i Kurvkungen! Slå mig!');
  const url = `https://apps.apple.com/app/id${APP_ID}`, b64 = sg.url.split(',')[1];
  const Pl = window.Capacitor?.Plugins || {};
  try {
    if (Pl.GameCenter?.delaBild) {   // från 1.4: delningsrutan med bilden (appens egen plugin)
      const r = await Pl.GameCenter.delaBild({ base64: b64, text, url });
      if (r?.ok) { st8(r.delad ? 'dela_seger:bild' : 'dela_seger:avbruten'); return; }
    }
    const blob = await (await fetch(sg.url)).blob(), fil = new File([blob], 'seger.png', { type: 'image/png' });
    if (navigator.canShare?.({ files: [fil] })) { await navigator.share({ files: [fil], text: `${text} ${url}` }); st8('dela_seger:bild'); return; }
  } catch (e) { if (/cancel|abort/i.test(String(e?.message || e?.name))) return; }
  const r = window.flerspel8 ? await window.flerspel8.dela({ id: APP_ID, text, titel: 'Kurvkungen' }) : 'avbruten';
  if (r === 'kopierad') toast('LÄNKEN ÄR KOPIERAD', GRAD.green);
  st8('dela_seger:text');
}
// ---------- s2: spöket i tidsjakten – ditt bästa varv, eller den snabbaste vännens i Veckans GP ----------
const bilNyckel = () => { const g = save.garage[save.car] || {}; return `${save.car}|${(g.color ?? 0xd8282c).toString(16)}|${g.pattern || 'rander'}`; };
function spokeBil(bil) {
  const [model, f, pat] = String(bil || bilNyckel()).split('|');
  const ok = CARS[model] ? model : save.car;
  return { model: CARS[ok]?.model || ok, look: { pal: palette(parseInt(f, 16) || 0xd8282c), pattern: PATTERNS[pat] ? pat : 'rander', spoiler: false, ramm: 0 } };
}
function spokeStart(R, cfg) {
  G.spokeRec = null; R.spoke = null;
  if (cfg.mode !== 'time' || cfg.f1 || NET.role || !R.player) return;
  G.spokeRec = []; G.spokeLast = -1;
  if (save.spokeAv) return;
  const eget = egetSpoke(cfg.track);
  if (eget && eget.s) R.spoke = { s: eget.s, tid: eget.tid, ...spokeBil(eget.bil), namn: null, eget: true };
  if (cfg.weekly && V.kod) spokeVan(cfg.track).then((v) => {
    const s = v && avkoda(v.d);
    if (!s || G.race !== R) return;
    R.spoke = { s, tid: v.tid / 1000, ...spokeBil(v.bil), namn: String(v.namn || '').toUpperCase().slice(0, 14), eget: false };
    st8('spoke_van');
    if (R.phase === 'countdown' || R.raceTime < 3) G.hud.say(`SPÖKE: ${R.spoke.namn} ${fmtTime(R.spoke.tid)}`, 2.6, GRAD.blue, false);
  });
}
function spokeTick(R, P) {
  const lapT = R.phase === 'race' ? R.raceTime - (P.lapStart || 0) : 0;
  if (R.phase === 'race' && !P.finished && lapT - G.spokeLast >= SPOKE_DT - 1e-6) { G.spokeRec.push(sampel(lapT, P)); G.spokeLast = lapT; }
  if (R.spoke) R.spoke.pos = spokeLage(R.spoke, lapT);
}
function spokeVarv(R, P) {
  const lt = P.lapTimes[P.lapTimes.length - 1], rec = G.spokeRec;
  G.spokeRec = []; G.spokeLast = -1;
  if (!lt || rec.length < 20) return;
  rec.push(sampel(lt, P));
  if (R.spoke && R.spoke.tid) { const d = lt - R.spoke.tid; G.hud.say(`MOT SPÖKET ${d < 0 ? '−' : '+'}${Math.abs(d).toFixed(2)} S`, 2.2, d < 0 ? GRAD.green : GRAD.red, false); }
  const eget = egetSpoke(G.cfg.track);
  if (!eget || lt < eget.tid) {
    sparaEget(G.cfg.track, lt, rec, bilNyckel());
    if (V.kod) spokeSpara(G.cfg.track, lt, koda(rec), bilNyckel());
    st8('spoke_nytt');
    if (!R.spoke || R.spoke.eget) R.spoke = { s: rec, tid: lt, ...spokeBil(), namn: null, eget: true };
  }
}
// ---------- s4: rivalen i varje GP – en namngiven förare med egen bil som utmanar och hånar dig ----------
// Rivalen är cupens skickligaste datorförare (lite vassare än förut). Slår du rivalen i GP:ts slutställning får du
// 10 guld första gången per GP, och första rivalen du slår låser upp lacken Racerrand på alla bilar.
const RIVALER = {
  gp1: ['Snabb-Sixten', 'komet', 0x2f8fe0, 'blixtar'], gp2: ['Grus-Greta', 'buffel', 0xe07a1c, 'kamo'],
  gp3: ['Kaktus-Kalle', 'buffel', 0x4aa83a, 'prickar'], gp4: ['Hamn-Hampus', 'muskel', 0x1c3a8a, 'rutor'],
  gp5: ['Palm-Petra', 'muskel', 0x1cb8a8, 'tiger'], gp6: ['Fjäll-Frida', 'monstret', 0xe8eef4, 'blixtar'],
  gp7: ['Lava-Lasse', 'svavaren', 0xe0401c, 'flammor'], gp8: ['Natt-Nora', 'raket', 0x5a2a9a, 'stjarnor'],
  gp9: ['Måne-Mats', 'formeln', 0xb8bcc8, 'kratrar'], gp10: ['Ring-Rut', 'formeln', 0xf2c21c, 'rutor'],
  gp11: ['Kaos-Kurt', 'pansarvagn', 0x6a7a3a, 'kamo'], gp12: ['Baron Kurva', 'formeln', 0x8a1c2a, 'flammor'],
  gp13: ['Mars-Maja', 'raket', 0xc85a2a, 'stoftstorm'], gp14: ['Röd-Rolf', 'formeln', 0xa81c1c, 'kretskort'],
  gp15: ['Is-Ingrid', 'buffel', 0x9ad0f0, 'pilar'], gp16: ['Polar-Pontus', 'formeln', 0x22c890, 'blixtar'],
};
const RIVAL_GULD = 10;
const RIVAL_START = ['DU HAR INGEN CHANS!', 'SES I MÅL – BAKOM MIG!', 'MIN BIL ÄR SNABBARE ÄN DIN!', 'NU AVGÖR VI DET!'];
const RIVAL_HAN = ['FÖR LÅNGSAMT!', 'VAR DET ALLT?', 'TRÄNA LITE TILL!', 'BÄTTRE LYCKA NÄSTA GÅNG!'];
function rivalGor(cup, opp) {
  const r = RIVALER[cup.id]; if (!r || !opp.length) return null;
  const o = opp[opp.length - 1];
  Object.assign(o, { name: r[0], carId: r[1], color: r[2], pattern: r[3], skill: Math.min(1, cup.skill[1] + 0.04), rival: true });
  o.upg = { ...o.upg, motor: Math.min(4, (o.upg?.motor || 0) + 1) };
  return r[0];
}
const rivalNamn = () => save.champ?.rival || null;
function rivalPlats(R) { const n = rivalNamn(); if (!n) return 0; const i = R.finishOrder.findIndex((c) => !c.isPlayer && c.name === n); return i < 0 ? 99 : i + 1; }
// GP:ts slut: slog du rivalen i ställningen?
function rivalSlut(cup, order, place) {
  const n = rivalNamn(); if (!n) return null;
  const rp = order.findIndex(([x]) => x === n) + 1, slog = place < rp;
  const out = { namn: n, slog, guld: 0, lack: null };
  if (slog) {
    st8('rival_slagen:' + cup.id);
    save.rivaler = save.rivaler || {};
    if (!save.rivaler[cup.id]) { save.rivaler[cup.id] = 1; out.guld = RIVAL_GULD; addGuld(RIVAL_GULD); }
    if (!stjLackHar('racerrand')) { save.stjLack = [...(save.stjLack || []), 'racerrand']; out.lack = 'racerrand'; }
  } else st8('rival_forlust:' + cup.id);
  return out;
}
// ---------- s1: tre stjärnor per bana – vinn, ett uppdrag och ett bästa varv under målet ----------
// Gäller snabba lopp, cuperna och dagens utmaning (inte tidsjakt, F1 eller online). Natt räknas som samma bana,
// baklänges är en egen bana. Varje ny stjärna ger 2 guld; vid 9, 24 och 45 stjärnor låses en lack upp på alla bilar.
const STJ_UPPDRAG = [
  { text: 'SLÅ UT 2 BILAR', ok: (r) => (r.kills || 0) >= 2 },
  { text: 'KOM I MÅL UTAN ATT SLÅS UT', ok: (r) => !r.wrecks },
  { text: 'PLOCKA UPP 500 KR', ok: (r) => (r.pickup || 0) >= 500 },
];
const STJ_LACK = [[9, 'pilar'], [24, 'guldstank'], [45, 'kungaguld']], STJ_GULD = 2, STJ_FART = 255;
const STJ_BANOR = BASE_TRACKS.flatMap((b) => [b, b + '_r']).filter((id) => TRACKS[id]);
const STJ_MAX = STJ_BANOR.length * 3, stjPar = {};
function stjMal(track) {
  const id = String(track || '').replace(/_n$/, ''), def = TRACKS[id];
  if (!def || def.f1 || !STJ_BANOR.includes(id)) return null;
  if (stjPar[id] == null) stjPar[id] = Math.ceil(buildTrack(def).L / STJ_FART * 10) / 10;
  const k = BASE_TRACKS.indexOf(id.replace(/_r$/, '')) + (id.endsWith('_r') ? 1 : 0);
  return { id, u: STJ_UPPDRAG[k % 3], par: stjPar[id] };
}
const stjGaller = (cfg) => cfg && cfg.mode === 'race' && !cfg.f1 && !cfg.online && !NET.role && stjMal(cfg.track);
const stjHar = (track) => { const m = stjMal(track); return m ? (save.stj?.[m.id] | 0) : 0; };
const stjAntal = (mask) => (mask & 1) + ((mask >> 1) & 1) + ((mask >> 2) & 1);
const stjTotalt = () => Object.values(save.stj || {}).reduce((a, m) => a + stjAntal(m | 0), 0);
const stjTexter = (m) => ['VINN LOPPET', m.u.text, `BÄSTA VARV UNDER ${fmtTime(m.par)}`];
const stjLackHar = (p) => (save.stjLack || []).includes(p);
const stjLackKrav = (p) => (STJ_LACK.find(([, q]) => q === p) || [0])[0];
function stjRakna(track, r) {
  const m = stjMal(track); if (!m) return null;
  const got = [r.place === 1, m.u.ok(r), !!r.best && r.best <= m.par];
  const old = save.stj?.[m.id] | 0, mask = got.reduce((a, g, k) => a | (g ? 1 << k : 0), 0);
  const fore = stjTotalt();
  save.stj = save.stj || {}; save.stj[m.id] = old | mask;
  const nya = [0, 1, 2].filter((k) => got[k] && !(old & (1 << k))), efter = fore + nya.length;
  const guld = nya.length * STJ_GULD;
  if (guld) addGuld(guld);
  const lack = [];
  for (const [n, p] of STJ_LACK) if (fore < n && efter >= n && !stjLackHar(p)) { save.stjLack = [...(save.stjLack || []), p]; lack.push(p); }
  for (const k of nya) st8('stjarna:' + ['vinst', 'uppdrag', 'tid'][k]);
  if (nya.length && stjAntal(old | mask) === 3) st8('stjarna:alla_tre');
  for (const p of lack) st8('stjarna_lack:' + p);
  return { m, got, nya, guld, lack, tot: efter, mask: old | mask };
}
// pixelstjärna 7×7 (på = guld med ljus överkant, av = mörk)
const STJ_RITA = ['...#...', '..###..', '#######', '.#####.', '..###..', '.##.##.', '##...##'];
function ritaStjarna(c, x, y, on, blink) {
  STJ_RITA.forEach((rad, j) => { for (let i = 0; i < 7; i++) if (rad[i] === '#') { c.fillStyle = on ? (blink ? '#fff8ec' : j < 2 ? '#fff2a0' : j < 4 ? '#ffd040' : '#d89a20') : '#4a4470'; c.fillRect(x + i, y + j, 1, 1); } });
}
// kortet under nedräkningen: banans tre mål, de man redan tagit lyser
function drawStjMal(t) {
  const R = G.race; if (!R || R.mode === 'attract' || !stjGaller(G.cfg)) return;
  if (!(R.phase === 'countdown' || (R.raceTime || 0) < 4)) return;
  const m = stjMal(G.cfg.track), har = save.stj?.[m.id] | 0, rader = stjTexter(m);
  const w = Math.max(...rader.map((x) => tw(x))) + 26, h = 12 + rader.length * 10, x = Math.round(VW / 2 - w / 2), y = Math.round(VH * 0.6);
  panel(ctx, x, y, w, h, 'rgba(14,10,30,0.86)', '#f2c21c');
  drawText(ctx, 'BANANS STJÄRNOR', VW / 2, y + 3, { color: 0xffe080, align: 'c' });
  rader.forEach((txt, k) => { const on = !!(har & (1 << k)); ritaStjarna(ctx, x + 6, y + 12 + k * 10, on); drawText(ctx, txt, x + 16, y + 13 + k * 10, { color: on ? 0xffe080 : 0xd8d4e8 }); });
}
// raden på resultatet: tre stjärnor med sina mål, nya blinkar
function drawStjRad(t, X, W, y) {
  const s = G.results.stj; if (!s) return;
  const rader = stjTexter(s.m), bl = ((t * 4) | 0) % 2 === 0;
  const del = rader.map((x) => tw(x) + 10), tot = del.reduce((a, b) => a + b, 0) + 12 * 2;
  let x = Math.round(VW / 2 - tot / 2);
  rader.forEach((txt, k) => {
    const on = !!(s.mask & (1 << k)), ny = s.nya.includes(k), denna = s.got[k];
    ritaStjarna(ctx, x, y, on, ny && bl);
    drawText(ctx, txt, x + 10, y + 1, { color: ny ? 0x7ae06a : denna ? 0xffe080 : on ? 0xb8a860 : 0x8a84a0 });
    x += del[k] + 12;
  });
}
function stjToast(s) {
  if (!s || !s.nya.length) return;
  toast(`+${s.nya.length} ${s.nya.length === 1 ? 'STJÄRNA' : 'STJÄRNOR'} · +${s.guld} GULD`, GRAD.gold, 3.5);
  for (const p of s.lack) toast(`NY LACK: ${PATTERNS[p].name.toUpperCase()}!`, GRAD.green, 4.5);
}
// p5: Dubbla pengar under vinsten, med en knapp till köpet (bara där köp finns och inte redan köpt)
function resDubbla(res) {
  if (!res.money || res.cfg?.online || NET.role || save.kop?.dubbla || !canBuy()) return null;
  if (!res.dubVisat) { res.dubVisat = true; st8('erbjudande_visat:dubbla_res'); }
  return `MED DUBBLA PENGAR: +${fmtKr(res.money)} KR TILL`;
}
// tips efter en placering utanför pallen: den billigaste viktiga uppgraderingen spelaren har råd med
function resTips(res) {
  if (!res.place || res.place <= 3 || res.cfg.online) return null;
  const g = save.garage[save.car];
  if (!g) return null;
  for (const k of ['motor', 'dack', 'pansar', 'nitro']) {
    const l = g.upg[k] || 0;
    if (l < 4 && UPGRADES[k].prices[l] <= save.money) return `TIPS: ${UPGRADES[k].name.toUpperCase()} NIVÅ ${l + 1} FÖR ${fmtKr(UPGRADES[k].prices[l])} KR GER SNABBARE VARV`;
  }
  return null;
}
function resultsNext() {
  const res = G.results;
  sfx('ok');
  // p4: påminnelsefrågan efter första loppet i mål (och en gång till efter första vinsten), sedan samma väg som förut
  if (!res.gpQuali && !res.newCar && visaNotisFraga(() => { G.results = res; G.state = res.standings || res.gpStand ? 'standings' : 'results'; resultsNext(); })) return;
  if (res.gpQuali) { startGPRace(res.cfg.gp, res.grid); return; }
  if (res.gpRace) { if (NET.role) { afterRace(); return; } if (res.cfg.gp.season) { G.results = { gpStand: true, final: res.seasonEnd, back: gpBack }; G.state = 'standings'; } else gpBack(); return; }
  if (res.gpStand) { res.back(); return; }
  if (res.newCar) { afterRace(); return; }
  if (res.standings) { if (res.champEnd && res.champEnd.newCar && !res.shownCar) { G.results = { newCar: res.champEnd.newCar, cup: res.champEnd.cup }; return; } if (res.back) res.back(); else afterRace(); return; }
  if (res.cfg.champ) { G.results = { standings: true, champEnd: res.champEnd, back: res.champEnd ? null : () => { startAttract(); preRace(); } }; if (!res.champEnd && !save.champ) { afterRace(); return; } return; }
  afterRace();
}
function afterRace() {
  if (NET.role) { G.results = null; startAttract(); openLobby(); startMusic('menu'); return; }
  // tillbaka till menyn med loppets bana som bakgrund
  G.results = null;
  startAttract();
  backToMain();
  startMusic('menu');
  if (!visaStartErbjudande() && save.loppN === 1 && !save.bonusEfterForsta) { save.bonusEfterForsta = true; persist(); openDaily(); }
}
// ---------- p4: påminnelsefrågan – efter första loppet i mål, med en egen ruta före iOS-rutan ----------
// INTE NU → frågan kommer en gång till, efter första vinsten. JA → iOS-rutan (askOnce) och push-registreringen.
function notisVinst() { if (!save.notisVinst) { save.notisVinst = true; persist(); } }
function notisKan() {
  if (NET.role || !(notisApp() || Q.has('notisprov')) || save.notisFragad) return false;
  return !(save.notisSenare && (!save.notisVinst || save.notisIgen));
}
function visaNotisFraga(sedan = backToMain) {
  if (!notisKan()) return false;
  if (save.notisSenare) save.notisIgen = true;
  persist();
  st8('notis_forfraga');
  const info = () => ['DAGENS BONUS ÄR KLAR · EN KOMPIS UTMANAR DIG', 'INGEN REKLAM – DU STÄNGER AV DEM I MENY'];
  G.menu = new Menu('PÅMINNELSER?', [
    { label: 'JA, PÅMINN MIG', primary: true, info, ok: () => { sfx('ok'); st8('notis_forfraga_ja'); save.notisSenare = true; save.notisIgen = true; persist(); sedan(); askOnce(); } },
    { label: 'INTE NU', info, ok: () => { sfx('back'); st8('notis_forfraga_nej'); save.notisSenare = true; persist(); sedan(); } },
  ], { w: 250, back: () => { save.notisSenare = true; persist(); sedan(); }, noBack: true });
  G.state = 'sub';
  return true;
}

// ---------- Grand Prix ----------
const GP_LEVELS = ['LÄTT', 'MEDEL', 'SVÅR'], GP_SKILL = [0.8, 0.9, 1.0];
const TYRE_INFO = { soft: 'SNABBAST MEN SLITS FORT', medium: 'BALANSERAT GREPP OCH SLITAGE', hard: 'LÅNGSAMMAST MEN HÅLLER LÄNGE' };
function gpSave() {
  if (!save.gp) save.gp = { team: 'dynamo', seat: 0, track: 0, night: false, laps: 5, quali: true, start: 'medium', level: 1, season: null };
  if (!teamOpen(save.gp.team)) save.gp.team = TEAM_ORDER[0];
  return save.gp;
}
// bläddra bland de öppna stallen
function cycTeam(g, d) { const open = TEAMS.filter((t) => teamOpen(t.id)); const i = open.findIndex((t) => t.id === g.team); g.team = open[(i + d + open.length) % open.length].id; }
// alla 22 förare; spelaren tar en av stallets platser
function gpField(o) {
  const out = [];
  TEAMS.forEach((tm) => tm.drivers.forEach(([name, code, skill], seat) => {
    if (tm.id === o.team && seat === o.seat) out.push({ f1: true, team: tm.id, seat, name: 'Du', code: 'DU', skill: 0.88 * GP_SKILL[o.level ?? 1], compound: o.start || 'medium', isPlayer: true });
    else out.push({ f1: true, team: tm.id, seat, name, code, skill: skill * GP_SKILL[o.level ?? 1], compound: 'medium' });
  }));
  return out;
}
// startordning ur kvaltider: datorförarnas uppskattas ur bil och förare, spelarens körs på riktigt
function gpGrid(T, o, myTime) {
  const field = gpField(o);
  for (const c of field) {
    if (c.isPlayer && myTime !== undefined) c.q = myTime || Infinity;
    else c.q = lapEstimate(T, f1Stats(teamById(c.team).perf), c.skill) * (1 + (Math.random() - 0.5) * 0.016);
  }
  return field.sort((a, b) => a.q - b.q);
}
function startGP(o) {
  const id = o.track + (o.night ? '_n' : '');
  if (o.quali) return startRace({ track: id, laps: 3, mode: 'time', f1: true, quali: true, gp: o, wearLaps: o.laps, autopilot: o.autopilot, carsList: gpField(o).filter((c) => c.isPlayer).map((c) => ({ ...c, compound: 'soft' })) });
  return startRace({ track: id, laps: o.laps, mode: 'race', f1: true, gp: o, wearLaps: o.laps, autopilot: o.autopilot, gpGrid: (T) => gpGrid(T, o) });
}
function startGPRace(o, grid) {
  return startRace({ track: o.track + (o.night ? '_n' : ''), laps: o.laps, mode: 'race', f1: true, gp: o, wearLaps: o.laps, autopilot: o.autopilot, carsList: grid.map(({ q, ...c }) => c) });
}
function gpBack() {
  G.results = null;
  stopEngines();
  startAttract();
  G.menu = gpSave().season ? seasonMenu() : gpMenu(); G.state = 'gp';
  startMusic('menu');
  layoutTouch();
}
const lapsItem = (o) => ({
  label: 'VARV', value: () => o.laps,
  left: () => { const i = LAP_OPTIONS.indexOf(o.laps); o.laps = LAP_OPTIONS[Math.max(0, (i < 0 ? 1 : i) - 1)]; persist(); },
  right: () => { const i = LAP_OPTIONS.indexOf(o.laps); o.laps = LAP_OPTIONS[Math.min(LAP_OPTIONS.length - 1, i + 1)]; persist(); },
  info: () => (o.laps < 3 ? 'UNDER 3 VARV: INGET DEPÅKRAV' : ['DÄCKEN SLITS SOM I ETT HELT LOPP –', 'MINST ETT DEPÅSTOPP OCH TVÅ BLANDNINGAR KRÄVS']),
});
const tyreItem = (g) => ({
  label: 'STARTDÄCK', value: () => COMPOUNDS[g.start].name, vcol: () => COMPOUNDS[g.start].color,
  left: () => { g.start = COMPOUND_ORDER[(COMPOUND_ORDER.indexOf(g.start) + 2) % 3]; persist(); },
  right: () => { g.start = COMPOUND_ORDER[(COMPOUND_ORDER.indexOf(g.start) + 1) % 3]; persist(); },
  info: () => TYRE_INFO[g.start],
});
const qualiItem = (o) => ({
  label: 'KVAL', value: () => (o.quali ? 'JA' : 'NEJ'), ok: () => { o.quali = !o.quali; persist(); }, left: () => { o.quali = !o.quali; persist(); }, right: () => { o.quali = !o.quali; persist(); },
  info: () => (o.quali ? 'TRE VARV ENSAM PÅ MJUKA DÄCK – BÄSTA VARVET GER STARTRUTAN' : 'STARTRUTA EFTER BILENS STYRKA'),
});
function gpMenu() {
  const g = gpSave();
  const ti = () => TEAMS.findIndex((t) => t.id === g.team);
  const cyc = (d) => { cycTeam(g, d); persist(); };
  const seat = () => { g.seat ^= 1; persist(); };
  const items = [
    { label: 'STALL', value: () => teamById(g.team).name.toUpperCase(), left: () => cyc(-1), right: () => cyc(1), ok: () => cyc(1), info: () => [`${TEAMS.filter((t) => teamOpen(t.id)).length} AV ${TEAMS.length} STALL ÖPPNA`, 'TOPP 5 I EN SÄSONG ÖPPNAR NÄSTA STALL'] },
    { label: 'DU ERSÄTTER', value: () => teamById(g.team).drivers[g.seat][0].toUpperCase(), left: seat, right: seat, ok: seat, info: () => 'STALLKAMRAT: ' + teamById(g.team).drivers[g.seat ^ 1][0].toUpperCase() },
    { label: 'MOTSTÅND', value: () => GP_LEVELS[g.level ?? 1], left: () => { g.level = Math.max(0, (g.level ?? 1) - 1); persist(); }, right: () => { g.level = Math.min(2, (g.level ?? 1) + 1); persist(); } },
  ];
  if (g.season) items.push({ label: 'FORTSÄTT SÄSONGEN', value: () => `${g.season.race + 1}/${GP_ORDER.length}`, ok: () => { sfx('ok'); G.menu = seasonMenu(); }, info: () => teamById(g.season.team).name.toUpperCase() + ' · ' + g.season.laps + ' VARV PER LOPP' });
  items.push(
    { label: 'NY SÄSONG', ok: () => { sfx('ok'); G.menu = newSeasonMenu(); }, info: () => [`${GP_ORDER.length} GRAND PRIX. POÄNG 25-18-15-12-10-8-6-4-2-1.`, 'FÖRAR- OCH KONSTRUKTÖRSMÄSTERSKAP.'] },
    { label: 'ENSTAKA GRAND PRIX', ok: () => { sfx('ok'); G.menu = gpQuickMenu(); }, info: () => 'VÄLJ BANA, VARV, KVAL OCH STARTDÄCK' },
    { label: 'TILLBAKA', ok: backToMain },
  );
  return new Menu('GRAND PRIX', items, { w: 250, back: backToMain, rowH: 14 });
}
function gpQuickMenu() {
  const g = gpSave();
  const back = () => { sfx('back'); G.menu = gpMenu(); };
  const tr = (d) => { g.track = (g.track + d + GP_ORDER.length) % GP_ORDER.length; persist(); };
  return new Menu('ENSTAKA GRAND PRIX', [
    { label: 'BANA', value: () => TRACKS[GP_ORDER[g.track]].name.toUpperCase(), left: () => tr(-1), right: () => tr(1), info: () => THEMES[TRACKS[GP_ORDER[g.track]].theme].name.toUpperCase() },
    { label: 'TID', value: () => (g.night ? 'NATT' : 'DAG'), ok: () => { g.night = !g.night; persist(); }, left: () => { g.night = !g.night; persist(); }, right: () => { g.night = !g.night; persist(); }, info: () => (g.night ? 'NATTLOPP UNDER STRÅLKASTARNA' : '') },
    lapsItem(g), qualiItem(g), tyreItem(g),
    { label: 'KÖR!', ok: () => { sfx('ok'); startGP({ track: GP_ORDER[g.track], night: g.night, laps: g.laps, quali: g.quali, start: g.start, team: g.team, seat: g.seat, level: g.level ?? 1 }); } },
    { label: 'TILLBAKA', ok: back },
  ], { w: 250, back, rowH: 14 });
}
function newSeasonMenu() {
  const g = gpSave();
  const back = () => { sfx('back'); G.menu = gpMenu(); };
  return new Menu('NY SÄSONG', [
    { label: 'STALL', value: () => teamById(g.team).name.toUpperCase() },
    lapsItem(g), qualiItem(g),
    {
      label: 'STARTA SÄSONGEN', ok: () => {
        sfx('ok');
        const s = { team: g.team, seat: g.seat, level: g.level ?? 1, laps: g.laps, quali: g.quali, race: 0, pts: {}, cpts: {}, res: [] };
        for (const c of gpField(s)) s.pts[c.code] = 0;
        for (const tm of TEAMS) s.cpts[tm.id] = 0;
        g.season = s; persist();
        G.menu = seasonMenu();
      },
      info: () => (g.season ? 'DIN PÅGÅENDE SÄSONG ERSÄTTS' : `${GP_ORDER.length} LOPP MED ${teamById(g.team).name.toUpperCase()}`),
    },
    { label: 'TILLBAKA', ok: back },
  ], { w: 250, back, rowH: 14 });
}
function seasonMenu() {
  const g = gpSave(), s = g.season;
  const tr = GP_ORDER[s.race], night = tr === 'hamnslingan';
  let confirm = false;
  const back = () => { sfx('back'); G.menu = gpMenu(); };
  const m = new Menu(`SÄSONG – LOPP ${s.race + 1} AV ${GP_ORDER.length}`, [
    { label: s.quali ? 'TILL KVALET!' : 'KÖR!', value: () => TRACKS[tr].name.toUpperCase() + (night ? ' (NATT)' : ''), ok: () => { sfx('ok'); startGP({ track: tr, night, laps: s.laps, quali: s.quali, start: g.start, team: s.team, seat: s.seat, level: s.level, season: true }); }, info: () => `${s.laps} VARV` + (night ? ' · NATTLOPP I HAMNEN' : '') },
    tyreItem(g),
    { label: 'STÄLLNING', ok: () => { sfx('ok'); G.results = { gpStand: true, back: () => { G.results = null; G.state = 'gp'; G.menu = seasonMenu(); } }; G.state = 'standings'; } },
    { label: 'AVBRYT SÄSONGEN', value: () => (confirm ? 'SÄKER?' : ''), ok: () => { if (!confirm) { confirm = true; sfx('deny'); return; } sfx('back'); g.season = null; persist(); G.menu = gpMenu(); } },
    { label: 'TILLBAKA', ok: back },
  ], { w: 250, back, rowH: 14 });
  m.gpTeam = s.team;
  return m;
}
const gpCars = new Map();
function drawGP(t) {
  const m = G.menu, g = gpSave();
  dimBg(0.55);
  const r = m.draw(ctx, VW, VH, t, VW - 258, 8, 250);
  const tm = teamById(m.gpTeam || g.team);
  const LW = Math.max(150, VW - 258 - 16), LX = 8, LH = Math.max(r.H, 188);
  panel(ctx, LX, 8, LW, LH, 'rgba(20,16,40,0.78)', '#6a6488');
  drawText(ctx, tm.name.toUpperCase(), LX + LW / 2, 14, { big: true, grad: GRAD.gold, align: 'c' });
  const sw = Math.min(LW - 40, 120), sx = Math.round(LX + LW / 2 - sw / 2);
  [tm.c1, tm.c2, tm.c3].forEach((c, k) => { ctx.fillStyle = css(c); ctx.fillRect(sx + Math.round(k * sw / 3), 30, Math.round(sw / 3), 3); });
  // bilen på en snurrande platta
  const px = LX + Math.round(LW / 2), py = 8 + Math.round(LH * 0.36);
  const look = { pal: { paint: tm.c1, paint2: tm.c2, stripe: tm.c3 }, tyre: COMPOUNDS[g.start].color };
  const k = Math.round(((t * 0.55) % (Math.PI * 2)) / (Math.PI * 2) * 32) % 32;
  const key = tm.id + g.start + ':' + k;
  if (!gpCars.has(key)) { if (gpCars.size > 200) gpCars.clear(); gpCars.set(key, renderCar('f1', look, k / 32 * Math.PI * 2, 2)); }
  const spr = gpCars.get(key);
  ctx.fillStyle = '#2a2640'; for (let y = -10; y <= 10; y++) { const w = Math.round(Math.sqrt(100 - y * y) * 4.4); ctx.fillRect(px - w, py + 22 + Math.round(y / 2), w * 2, 1); }
  ctx.fillStyle = '#3c3858'; for (let y = -9; y <= 9; y++) { const w = Math.round(Math.sqrt(81 - y * y) * 4.4); ctx.fillRect(px - w, py + 21 + Math.round(y / 2), w * 2, 1); }
  ctx.drawImage(spr, px - spr.ox, py + 22 - spr.oy);
  // förarna
  const seat = m.gpTeam ? g.season.seat : g.seat;
  let y = 8 + LH - 82;
  tm.drivers.forEach(([name, code], k) => {
    const me = k === seat;
    drawText(ctx, me ? 'DU' : name.toUpperCase(), LX + 10, y, { color: me ? 0xffe080 : 0xffffff });
    drawText(ctx, me ? '(ERSÄTTER ' + name.toUpperCase() + ')' : code, LX + LW - 10, y, { color: 0x9a94b0, align: 'r' });
    y += 9;
  });
  // bilens styrka och stallkamratens skicklighet jämfört med fältet
  const mate = tm.drivers[seat ^ 1];
  const rows = [['BILEN', (tm.perf - 0.72) / 0.26], ['STALLKAMRAT', (mate[2] - 0.66) / 0.32]];
  const bw = LW - 86;
  y += 3;
  rows.forEach(([n, v]) => {
    const f = Math.round(bw * Math.max(0.06, Math.min(1, v)));
    drawText(ctx, n, LX + 10, y, { color: 0xd8d4e8 });
    ctx.fillStyle = '#2a2640'; ctx.fillRect(LX + 78, y - 1, bw, 6);
    ctx.fillStyle = css(tm.c1 === 0x111114 ? tm.c3 : tm.c1); ctx.fillRect(LX + 78, y - 1, f, 6);
    ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(LX + 78, y - 1, f, 1);
    y += 9;
  });
  drawText(ctx, input.touch ? 'DRS · BOX · DÄCK = KNAPPARNA I LOPPET' : 'MELLANSLAG = DRS · B = BOXA · 1/2/3 = DÄCK', LX + LW / 2, 8 + LH - 12, { color: 0x9a94b0, align: 'c' });
}

// resultat: kval, lopp och mästerskap
function gpResults() {
  const R = G.race, cfg = G.cfg, P = R.player, o = cfg.gp;
  if (P.bestLap && (!save.records[cfg.track] || P.bestLap < save.records[cfg.track])) save.records[cfg.track] = P.bestLap;
  if (cfg.quali) {
    G.results = { gpQuali: true, cfg, grid: gpGrid(R.T, o, P.bestLap || Infinity), laps: P.lapTimes, best: P.bestLap };
    persist(); G.state = 'results'; startMusic('menu');
    return;
  }
  const order = R.finishOrder, lead = order[0], lapT = lead.finishTime / R.laps;
  let fastest = null;
  for (const c of order) if (c.bestLap && (!fastest || c.bestLap < fastest.bestLap)) fastest = c;
  const rows = order.map((c, k) => {
    const gap = c.finishTime - lead.finishTime;
    return { idx: R.cars.indexOf(c), nm: c.isPlayer ? myName() : c.name.toUpperCase(), name: c.isPlayer ? 'DU' : c.name.toUpperCase(), code: c.code, team: c.team, time: c.finishTime, gap, down: Math.max(0, Math.floor((R.laps * R.T.L - c.progress) / R.T.L)), best: c.bestLap, stops: c.stops, tyres: [...c.used], pts: F1_POINTS[k] || 0, me: c.isPlayer, pen: c.penalty || 0, fl: c === fastest };
  });
  if (NET.role === 'host') NET.host.broadcast({ t: 'gpres', rows });
  const me = rows.find((r) => r.me), place = rows.indexOf(me) + 1;
  const e = earn(100 + me.pts * 40, { won: place === 1, friends: cfg.online && NET.players.length > 1, vanstreak: cfg.online ? roomStreak() : 0 });
  const money = e.total;
  passXP(raceXP(Math.min(8, place)));
  if (place === 1) notisVinst();
  if (cfg.online) afterOnline();
  const res = { gpRace: true, cfg, rows, place, money };
  const g = gpSave(), s = g.season;
  if (o.season && s) {
    for (const r of rows) { s.pts[r.code] = (s.pts[r.code] || 0) + r.pts; s.cpts[r.team] = (s.cpts[r.team] || 0) + r.pts; }
    s.res.push(place);
    s.race++;
    if (s.race >= GP_ORDER.length) {
      const dOrder = Object.entries(s.pts).sort((a, b) => b[1] - a[1]), cOrder = Object.entries(s.cpts).sort((a, b) => b[1] - a[1]);
      res.seasonEnd = { ...s, place: dOrder.findIndex(([c]) => c === 'DU') + 1, cplace: cOrder.findIndex(([id]) => id === s.team) + 1 };
      res.seasonEnd.bonus = [5000, 3000, 2000][res.seasonEnd.place - 1] || 500;
      save.money += res.seasonEnd.bonus;
      g.titles = g.titles || [];
      if (res.seasonEnd.place === 1) g.titles.push(s.team);
      if (res.seasonEnd.place <= 5) res.seasonEnd.newTeam = unlockTeam();
      g.season = null;
    }
  }
  statsLopp(place);
  persist();
  G.results = res; G.state = 'results';
  startMusic('menu');
}
const N = { outline: null, shadow: false };
function gpRowBase(X, y, W, k, team, me) {
  if (me) { ctx.fillStyle = 'rgba(200,38,46,0.8)'; ctx.fillRect(X + 3, y - 1, W - 6, 8); }
  else if (k % 2) { ctx.fillStyle = 'rgba(255,255,255,0.05)'; ctx.fillRect(X + 3, y - 1, W - 6, 8); }
  drawText(ctx, String(k + 1), X + 18, y, { color: k === 0 ? 0xffd040 : 0xffffff, align: 'r', ...N });
  ctx.fillStyle = css(teamById(team).c1); ctx.fillRect(X + 22, y, 2, 6);
  ctx.fillStyle = css(teamById(team).c3); ctx.fillRect(X + 24, y, 1, 6);
}
function drawGPQuali(t) {
  const res = G.results, grid = res.grid;
  dimBg(0.62);
  const W = Math.min(VW - 16, 330), X = Math.round(VW / 2 - W / 2);
  const rh = Math.max(7, Math.min(9, Math.floor((VH - 70) / grid.length)));
  panel(ctx, X, 6, W, 34 + grid.length * rh + 8);
  drawText(ctx, 'KVAL – ' + trackName(res.cfg.track), VW / 2, 12, { big: true, grad: GRAD.gold, align: 'c' });
  drawText(ctx, 'FÖRARE', X + 28, 28, { color: 0x9a94b0, ...N }); drawText(ctx, 'STALL', X + W * 0.47, 28, { color: 0x9a94b0, ...N }); drawText(ctx, 'TID', X + W * 0.66, 28, { color: 0x9a94b0, ...N });
  const p0 = grid[0].q;
  grid.forEach((c, k) => {
    const y = 38 + k * rh;
    gpRowBase(X, y, W, k, c.team, c.isPlayer);
    drawText(ctx, c.isPlayer ? 'DU' : c.name.toUpperCase(), X + 28, y, { color: 0xffffff, ...N });
    drawText(ctx, teamById(c.team).short, X + W * 0.47, y, { color: 0xc8c0d8, ...N });
    drawText(ctx, isFinite(c.q) ? fmtTime(c.q) : 'INGEN TID', X + W * 0.66, y, { color: 0xffffff, ...N });
    if (k && isFinite(c.q)) drawText(ctx, '+' + (c.q - p0).toFixed(3), X + W - 8, y, { color: 0xd8d4e8, align: 'r', ...N });
  });
  const mine = grid.findIndex((c) => c.isPlayer) + 1;
  const msg = mine === 1 ? 'POLE POSITION!' : `DU STARTAR ${ordinal(mine)}`;
  if (mine > 1 || ((t * 3) | 0) % 2) drawText(ctx, msg, VW / 2, Math.min(VH - 30, 38 + grid.length * rh + 12), { big: true, grad: mine === 1 ? GRAD.fire : GRAD.white, align: 'c' });
  if (((t * 2) | 0) % 2) drawText(ctx, input.touch ? 'TRYCK FÖR ATT GÅ TILL STARTEN' : 'ENTER – TILL STARTEN', VW / 2, VH - 12, { color: 0xffffff, align: 'c' });
}
function drawGPResults(t) {
  const res = G.results, rows = res.rows;
  dimBg(0.62);
  const W = Math.min(VW - 12, 420), X = Math.round(VW / 2 - W / 2);
  const rh = Math.max(7, Math.min(9, Math.floor((VH - 76) / rows.length)));
  panel(ctx, X, 6, W, 34 + rows.length * rh + 22);
  drawText(ctx, 'RESULTAT – ' + trackName(res.cfg.track), VW / 2, 12, { big: true, grad: GRAD.gold, align: 'c' });
  const cx = [X + 28, X + W * 0.33, X + W * 0.47, X + W * 0.63, X + W * 0.79, X + W - 8];
  drawText(ctx, 'FÖRARE', cx[0], 28, { color: 0x9a94b0, ...N }); drawText(ctx, 'STALL', cx[1], 28, { color: 0x9a94b0, ...N }); drawText(ctx, 'TID', cx[2], 28, { color: 0x9a94b0, ...N });
  drawText(ctx, 'BÄSTA VARV', cx[3], 28, { color: 0x9a94b0, ...N }); drawText(ctx, 'DÄCK', cx[4], 28, { color: 0x9a94b0, ...N }); drawText(ctx, 'P', cx[5], 28, { color: 0x9a94b0, align: 'r', ...N });
  rows.forEach((r, k) => {
    const y = 38 + k * rh;
    gpRowBase(X, y, W, k, r.team, r.me);
    drawText(ctx, r.name, cx[0], y, { color: 0xffffff, ...N });
    drawText(ctx, teamById(r.team).short, cx[1], y, { color: 0xc8c0d8, ...N });
    drawText(ctx, k === 0 ? fmtTime(r.time) : r.down ? `+${r.down} V` : '+' + r.gap.toFixed(1) + (r.pen ? ' (S)' : ''), cx[2], y, { color: r.pen ? 0xffa060 : 0xffffff, ...N });
    drawText(ctx, fmtTime(r.best), cx[3], y, { color: r.fl ? 0xd070ff : 0xd8d4e8, ...N });
    r.tyres.forEach((c, i) => { ctx.fillStyle = css(COMPOUNDS[c].color); ctx.fillRect(cx[4] + i * 6, y + 1, 4, 4); });
    drawText(ctx, String(r.stops), cx[4] + 22, y, { color: 0x9a94b0, ...N });
    if (r.pts) drawText(ctx, String(r.pts), cx[5], y, { color: 0xffe080, align: 'r', ...N });
  });
  const y = 38 + rows.length * rh + 4;
  drawText(ctx, `LILA = SNABBASTE VARVET · SIFFRAN = ANTAL STOPP · (S) = STRAFF · +${res.money} KR`, VW / 2, y, { color: 0xd8d4e8, align: 'c', ...N });
  const msg = res.place === 1 ? 'SEGER!' : res.place <= 3 ? `PALLEN – ${ordinal(res.place)}!` : ordinal(res.place) + ' PLATS';
  if (res.place > 1 || ((t * 3) | 0) % 2) drawText(ctx, msg, VW / 2, Math.min(VH - 28, y + 12), { big: true, grad: res.place === 1 ? GRAD.fire : res.place <= 3 ? GRAD.gold : GRAD.white, align: 'c' });
  if (((t * 2) | 0) % 2) drawText(ctx, input.touch ? 'TRYCK FÖR ATT FORTSÄTTA' : 'TRYCK ENTER', VW / 2, VH - 12, { color: 0xffffff, align: 'c' });
}
function drawGPStandings(t) {
  const res = G.results, s = res.final || gpSave().season;
  dimBg(0.62);
  if (!s) return;
  const names = {};
  for (const c of gpField(s)) names[c.code] = c;
  const dOrder = Object.entries(s.pts).sort((a, b) => b[1] - a[1]), cOrder = Object.entries(s.cpts).sort((a, b) => b[1] - a[1]);
  const W1 = Math.min(230, Math.floor((VW - 24) * 0.55)), W2 = Math.min(190, VW - 24 - W1);
  const X1 = Math.round(VW / 2 - (W1 + W2 + 8) / 2), X2 = X1 + W1 + 8;
  const rh = Math.max(7, Math.min(9, Math.floor((VH - 70) / dOrder.length)));
  panel(ctx, X1, 6, W1, 30 + dOrder.length * rh + 6);
  panel(ctx, X2, 6, W2, 30 + cOrder.length * rh + 6);
  drawText(ctx, 'FÖRARE', X1 + W1 / 2, 12, { big: true, grad: GRAD.gold, align: 'c' });
  drawText(ctx, 'KONSTRUKTÖRER', X2 + W2 / 2, 12, { big: true, grad: GRAD.gold, align: 'c' });
  drawText(ctx, `EFTER ${s.race} AV ${GP_ORDER.length} LOPP`, X1 + W1 / 2, 26, { color: 0x9a94b0, align: 'c', ...N });
  dOrder.forEach(([code, p], k) => {
    const y = 36 + k * rh, c = names[code] || { team: 'tjur', name: code };
    gpRowBase(X1, y, W1, k, c.team, code === 'DU');
    drawText(ctx, code === 'DU' ? 'DU' : c.name.toUpperCase(), X1 + 28, y, { color: 0xffffff, ...N });
    drawText(ctx, String(p), X1 + W1 - 8, y, { color: 0xffe080, align: 'r', ...N });
  });
  cOrder.forEach(([id, p], k) => {
    const y = 36 + k * rh;
    gpRowBase(X2, y, W2, k, id, id === s.team);
    drawText(ctx, teamById(id).name.toUpperCase(), X2 + 28, y, { color: 0xffffff, ...N });
    drawText(ctx, String(p), X2 + W2 - 8, y, { color: 0xffe080, align: 'r', ...N });
  });
  const F = res.final;
  if (F) {
    const y = 36 + cOrder.length * rh + 14, cx = X2 + W2 / 2;
    if (F.place === 1) { if (((t * 3) | 0) % 2) drawText(ctx, 'VÄRLDSMÄSTARE!', cx, y, { big: true, grad: GRAD.fire, align: 'c' }); }
    else drawText(ctx, ordinal(F.place) + ' I VM', cx, y, { big: true, grad: GRAD.white, align: 'c' });
    if (F.cplace === 1) drawText(ctx, 'STALLET TOG KONSTRUKTÖRSTITELN!', cx, y + 18, { color: 0xffe080, align: 'c' });
    drawText(ctx, `SÄSONGSBONUS +${F.bonus} KR`, cx, y + 28, { color: 0xffe080, align: 'c' });
    drawText(ctx, F.newTeam ? `NYTT STALL: ${teamById(F.newTeam).name.toUpperCase()}!` : 'TOPP 5 ÖPPNAR NÄSTA STALL', cx, y + 38, { color: F.newTeam ? 0x7ae06a : 0x9a94b0, align: 'c' });
  }
  if (((t * 2) | 0) % 2) drawText(ctx, input.touch ? 'TRYCK FÖR ATT FORTSÄTTA' : 'TRYCK ENTER', VW / 2, VH - 12, { color: 0xffffff, align: 'c' });
}

// ---------- online ----------
const NET = { role: null, host: null, client: null, code: '', players: [], lobby: { mode: 'race', track: 0, rev: false, night: false, laps: 3, ai: 3, gpTrack: 0, gpLaps: 5, gpAi: 20 }, mirror: null, pidCar: {}, sendT: 0, snapT: 0, err: '', typed: '', ready: new Set(), inRace: false };
const NAMES = ['KURV-KALLE', 'SLADD-STINA', 'TURBO-TAGE', 'GAS-GRETA', 'PLÅT-PER', 'NITRO-NORA', 'DÄCK-DANNE', 'KROCK-KAJSA', 'VRÅL-VERA', 'BROMS-BOSSE', 'ÄLG-ELSA', 'MOS-MATTE'];
const myName = () => save.settings.name || (save.settings.name = NAMES[(Math.random() * NAMES.length) | 0]);
const NET_EVENTS = new Set(['count', 'go', 'lap', 'finish', 'wreck', 'splash', 'crash', 'bump', 'pick', 'gun', 'missile', 'boom', 'rear', 'nitro', 'oil', 'cone', 'hit', 'rescue', 'cannon', 'laser', 'flame', 'zap', 'spike', 'glue', 'splat', 'animal', 'moose', 'thud', 'fell', 'lava', 'land', 'light', 'pitin', 'pitstop', 'pitdone', 'penalty', 'puncture', 'wingoff']);
function ser(R, x) {
  if (x == null || typeof x !== 'object') return x ?? null;
  const ci = R.cars.indexOf(x);
  if (ci >= 0) return { c: ci };
  if ('x' in x) return { x: Math.round(x.x), y: Math.round(x.y), z: Math.round(x.z || 0), vx: x.vx ? Math.round(x.vx) : 0, vy: x.vy ? Math.round(x.vy) : 0, type: x.type };
  return null;
}
function deser(R, x) { if (x == null || typeof x !== 'object') return x; if ('c' in x) return R.cars[x.c]; return x; }
function onlineMenu() {
  return new Menu('SPELA ONLINE', [
    { label: 'SKAPA RUM', ok: () => { sfx('ok'); hostRoom(); }, info: () => 'DU BLIR VÄRD. KOMPISARNA SKRIVER IN KODEN.' },
    { label: 'GÅ MED I RUM', ok: () => { sfx('ok'); openCode('rum'); }, info: () => 'SKRIV IN KODEN DU FÅTT AV VÄRDEN.' },
    { label: 'DITT NAMN', value: () => myName(), left: () => { const i = NAMES.indexOf(myName()); save.settings.name = NAMES[(i + NAMES.length - 1) % NAMES.length]; persist(); }, right: () => { const i = NAMES.indexOf(myName()); save.settings.name = NAMES[(i + 1) % NAMES.length]; persist(); } },
    { label: 'TILLBAKA', ok: backToMain },
  ], { w: 240, back: backToMain });
}
function myCfg() { const c = playerCarCfg(), g = gpSave(); return { ...c, name: myName(), kod: V.kod || null, isPlayer: false, gp: { team: g.team, seat: g.seat, start: g.start } }; }
async function hostRoom() {
  G.state = 'loading'; G.msg = 'SKAPAR RUM'; G.loadP = 0.5;
  const H = new Host();
  try { await H.open(); } catch (e) { NET.err = 'KUNDE INTE SKAPA RUM: ' + String(e.message || e).toUpperCase(); openFriends(); toast(NET.err, GRAD.red); return false; }
  Object.assign(NET, { role: 'host', host: H, code: H.code, players: [{ pid: 0, name: myName(), cfg: myCfg() }], inRace: false, ready: new Set() });
  H.onJoin = () => {};
  H.onLeave = (pid) => {
    NET.players = NET.players.filter((p) => p.pid !== pid);
    const R = G.race;
    if (NET.inRace && R && NET.pidCar[pid] != null) { const c = R.cars[NET.pidCar[pid]]; c.human = false; c.ai = makeAI(0.5); G.hud.say(c.name.toUpperCase() + ' LÄMNADE', 2, GRAD.white, false); }
    lobbyBroadcast();
  };
  H.onMsg = (pid, m) => {
    if (m.t === 'hello') {
      if (NET.inRace) { H.send(pid, { t: 'busy' }); return; }
      const pl = { pid, name: String(m.name || 'GÄST').slice(0, 14).toUpperCase(), cfg: m.cfg };
      const ex = NET.players.findIndex((p) => p.pid === pid);
      if (ex >= 0) { NET.players[ex] = pl; lobbyBroadcast(); return; } // gästen bytte bil eller stall
      if (NET.players.length >= 8) { H.send(pid, { t: 'full' }); return; }
      NET.players.push(pl);
      sfx('pick'); lobbyBroadcast();
    } else if (m.t === 'i') {
      const R = G.race, k = NET.pidCar[pid];
      if (!R || k == null || !NET.inRace) return;
      const c = R.cars[k];
      if (!c || !c.human) return;
      c.inp.steer = Math.max(-1, Math.min(1, +m.s || 0)); c.inp.gas = m.g ? 1 : 0; c.inp.brake = m.b ? 1 : 0; c.inp.fire = !!m.f; c.inp.rear = !!m.r; c.inp.nitro = !!m.n;
    } else if (m.t === 'h') { const R = G.race, c = R && R.cars[NET.pidCar[pid]]; if (c && c.st.horn) R.animals.scare(c.x, c.y, 160); }
    else if (m.t === 'reset') { const R = G.race, c = R && R.cars[NET.pidCar[pid]]; if (c && R.phase === 'race' && c.wreckT <= 0) R.respawn(c); }
    else if (m.t === 'ready') NET.ready.add(pid);
    else if (m.t === 'box') { const R = G.race, c = R && R.f1 && R.cars[NET.pidCar[pid]]; if (c && c.human && !c.pitPhase && !c.finished) c.boxing = !c.boxing; }
    else if (m.t === 'tyre') { const R = G.race, c = R && R.f1 && R.cars[NET.pidCar[pid]]; if (c && c.human && COMPOUNDS[m.c]) c.nextTyre = m.c; }
  };
  openLobby();
}
const lobbyGP = () => NET.lobby.mode === 'gp';
const lobbyTrack = () => (lobbyGP() ? GP_ORDER[NET.lobby.gpTrack] + (NET.lobby.night ? '_n' : '') : BASE_TRACKS[NET.lobby.track] + (NET.lobby.rev ? '_r' : '') + (NET.lobby.night ? '_n' : ''));
const lobbyLaps = () => (lobbyGP() ? NET.lobby.gpLaps : NET.lobby.laps);
const lobbyAi = () => (lobbyGP() ? Math.max(0, Math.min(NET.lobby.gpAi, 22 - NET.players.length)) : NET.lobby.ai);
const lobbyPlayers = () => NET.players.map((p) => { const g = p.cfg.gp; const tm = g && TEAMS.find((x) => x.id === g.team); return { name: p.name, carId: NET.lobby.lika ? 'pirat' : p.cfg.carId, color: p.cfg.color, team: tm ? tm.id : null, kod: p.cfg.kod || null }; });
function lobbyBroadcast() {
  if (NET.role !== 'host') return;
  NET.host.broadcast({ t: 'lobby', code: NET.code, mode: NET.lobby.mode, players: lobbyPlayers(), track: lobbyTrack(), laps: lobbyLaps(), ai: lobbyAi() });
}
// stall och startdäck i rummet (värden uppdaterar sin egen post, gästen skickar till värden)
const lum = (c) => ((c >> 16 & 255) * 0.3 + (c >> 8 & 255) * 0.59 + (c & 255) * 0.11) / 255;
const teamLight = (tm) => [tm.c1, tm.c3, tm.c2].find((c) => lum(c) > 0.42) ?? 0xffffff;
function gpLobbyItems() {
  const g = gpSave();
  const sync = () => { persist(); if (NET.role === 'host') { NET.players[0].cfg = myCfg(); lobbyBroadcast(); } else if (NET.client) NET.client.send({ t: 'hello', name: myName(), cfg: myCfg() }); };
  const cyc = (d) => { cycTeam(g, d); sync(); };
  const tyre = (d) => { g.start = COMPOUND_ORDER[(COMPOUND_ORDER.indexOf(g.start) + d + 3) % 3]; sync(); };
  return [
    { label: 'DITT STALL', value: () => teamById(g.team).name.toUpperCase(), vcol: () => teamLight(teamById(g.team)), left: () => cyc(-1), right: () => cyc(1), ok: () => cyc(1), info: () => 'TVÅ SPELARE I SAMMA STALL BLIR STALLKAMRATER' },
    { label: 'STARTDÄCK', value: () => COMPOUNDS[g.start].name, vcol: () => COMPOUNDS[g.start].color, left: () => tyre(-1), right: () => tyre(1), info: () => TYRE_INFO[g.start] },
  ];
}
function openLobby() {
  G.state = 'lobby';
  if (NET.role === 'host' && lobbyGP()) {
    const L = NET.lobby, ch = () => { lobbyBroadcast(); };
    const tr = (d) => { L.gpTrack = (L.gpTrack + d + GP_ORDER.length) % GP_ORDER.length; ch(); };
    const laps = (d) => { const i = LAP_OPTIONS.indexOf(L.gpLaps); L.gpLaps = LAP_OPTIONS[Math.max(0, Math.min(LAP_OPTIONS.length - 1, (i < 0 ? 1 : i) + d))]; ch(); };
    G.menu = new Menu('RUM ' + NET.code, [
      { label: 'LÄGE', value: () => 'GRAND PRIX', left: () => { L.mode = 'race'; openLobby(); }, right: () => { L.mode = 'race'; openLobby(); }, ok: () => { L.mode = 'race'; openLobby(); }, info: () => 'FORMEL 1 – DÄCK, DEPÅ OCH SLIPSTREAM. INGA VAPEN.' },
      { label: 'BANA', value: () => TRACKS[GP_ORDER[L.gpTrack]].name.toUpperCase(), left: () => tr(-1), right: () => tr(1) },
      { label: 'TID', value: () => (L.night ? 'NATT' : 'DAG'), left: () => { L.night = !L.night; ch(); }, right: () => { L.night = !L.night; ch(); }, ok: () => { L.night = !L.night; ch(); } },
      { label: 'VARV', value: () => L.gpLaps, left: () => laps(-1), right: () => laps(1), info: () => (L.gpLaps >= 3 ? 'MINST ETT DEPÅSTOPP OCH TVÅ DÄCKBLANDNINGAR' : 'UNDER 3 VARV: INGET DEPÅKRAV') },
      { label: 'DATORBILAR', value: () => lobbyAi(), left: () => { L.gpAi = Math.max(0, lobbyAi() - 1); ch(); }, right: () => { L.gpAi = Math.min(22 - NET.players.length, lobbyAi() + 1); ch(); }, info: () => `${NET.players.length + lobbyAi()} BILAR PÅ STARTGRIDDEN` },
      ...gpLobbyItems(),
      ...inviteItems(),
      { label: 'STARTA LOPPET!', ok: () => { sfx('ok'); hostStart(); }, info: () => `${NET.players.length} SPELARE + ${lobbyAi()} DATORFÖRARE` },
      { label: 'STÄNG RUMMET', ok: () => { sfx('back'); leaveOnline(); } },
    ], { w: 230, back: () => leaveOnline(), rowH: 12 });
    lobbyBroadcast();
  } else if (NET.role === 'host') {
    const L = NET.lobby, ch = () => { lobbyBroadcast(); };
    G.menu = new Menu('RUM ' + NET.code, [
      { label: 'LÄGE', value: () => 'VAPENLOPP', left: () => { L.mode = 'gp'; openLobby(); }, right: () => { L.mode = 'gp'; openLobby(); }, ok: () => { L.mode = 'gp'; openLobby(); }, info: () => 'BYT TILL GRAND PRIX FÖR FORMEL 1' },
      { label: 'BANA', value: () => TRACKS[BASE_TRACKS[L.track]].name.toUpperCase(), left: () => { L.track = (L.track + BASE_TRACKS.length - 1) % BASE_TRACKS.length; ch(); }, right: () => { L.track = (L.track + 1) % BASE_TRACKS.length; ch(); } },
      { label: 'RIKTNING', value: () => (L.rev ? 'BAKLÄNGES' : 'FRAMÅT'), left: () => { L.rev = !L.rev; ch(); }, right: () => { L.rev = !L.rev; ch(); }, ok: () => { L.rev = !L.rev; ch(); } },
      { label: 'TID', value: () => (L.night ? 'NATT' : 'DAG'), left: () => { L.night = !L.night; ch(); }, right: () => { L.night = !L.night; ch(); }, ok: () => { L.night = !L.night; ch(); } },
      { label: 'VARV', value: () => L.laps, left: () => { L.laps = Math.max(1, L.laps - 1); ch(); }, right: () => { L.laps = Math.min(9, L.laps + 1); ch(); } },
      { label: 'DATORBILAR', value: () => L.ai, left: () => { L.ai = Math.max(0, L.ai - 1); ch(); }, right: () => { L.ai = Math.min(7, L.ai + 1); ch(); } },
      { label: 'LIKA BILAR', value: () => (L.lika ? 'JA' : 'NEJ'), ok: () => { L.lika = !L.lika; ch(); }, left: () => { L.lika = !L.lika; ch(); }, right: () => { L.lika = !L.lika; ch(); }, info: () => (L.lika ? 'ALLA KÖR PIRATEN MED SAMMA UPPGRADERINGAR' : 'ALLA KÖR SINA EGNA BILAR FRÅN GARAGET') },
      ...inviteItems(),
      { label: 'STARTA LOPPET!', ok: () => { sfx('ok'); hostStart(); }, info: () => `${NET.players.length} SPELARE + ${L.ai} DATORBILAR` },
      { label: 'STÄNG RUMMET', ok: () => { sfx('back'); leaveOnline(); } },
    ], { w: 230, back: () => leaveOnline(), rowH: 12 });
    lobbyBroadcast();
  } else if (NET.lobbyInfo && NET.lobbyInfo.mode === 'gp') {
    G.menu = new Menu('RUM ' + NET.code, [
      ...gpLobbyItems(),
      { label: 'LÄMNA RUMMET', ok: () => { sfx('back'); leaveOnline(); } },
    ], { w: 230, back: () => leaveOnline() });
  } else {
    G.menu = new Menu('RUM ' + NET.code, [
      { label: 'GARAGET', ok: () => { sfx('ok'); openGarage(() => { NET.client.send({ t: 'hello', name: myName(), cfg: myCfg() }); openLobby(); }); }, info: () => 'BYT FORDON INNAN VÄRDEN STARTAR' },
      { label: 'LÄMNA RUMMET', ok: () => { sfx('back'); leaveOnline(); } },
    ], { w: 230, back: () => leaveOnline() });
  }
  layoutTouch();
}
// vänta (högst 20 s) på att gästerna laddat klart innan nedräkningen går
function holdForGuests(f1) {
  const R = G.race; if (!f1) R.countdown = 3.6; R.hold = true;
  const t0 = performance.now();
  const wait = () => { if (G.race !== R) return; if (NET.players.every((p) => p.pid === 0 || NET.ready.has(p.pid)) || performance.now() - t0 > 20000) R.hold = false; else setTimeout(wait, 100); };
  wait();
}
// Grand Prix online: varje spelare tar en plats i sitt stall, datorförare fyller resten
function hostStartGP() {
  const L = NET.lobby, track = lobbyTrack(), laps = L.gpLaps;
  const taken = new Set(), humans = [];
  for (const p of NET.players) {
    const g = p.cfg.gp || { team: 'papaya', seat: 0, start: 'medium' };
    let team = TEAMS.some((t) => t.id === g.team) ? g.team : 'papaya', seat = g.seat ? 1 : 0;
    if (taken.has(team + seat)) seat ^= 1;
    if (taken.has(team + seat)) [team, seat] = TEAMS.flatMap((t) => [[t.id, 0], [t.id, 1]]).find(([id, s]) => !taken.has(id + s));
    taken.add(team + seat);
    humans.push({ pid: p.pid, name: p.name, team, seat, start: COMPOUNDS[g.start] ? g.start : 'medium' });
  }
  let field = [];
  TEAMS.forEach((tm) => tm.drivers.forEach(([name, code, skill], seat) => {
    const h = humans.find((x) => x.team === tm.id && x.seat === seat);
    if (h) field.push({ f1: true, team: tm.id, seat, name: h.name, code: h.name.replace(/[^A-ZÅÄÖ]/g, '').slice(0, 3) || 'SPE', skill: 0.8, compound: h.start, human: h.pid !== 0, isPlayer: false, pid: h.pid });
    else field.push({ f1: true, team: tm.id, seat, name, code, skill: skill * 0.9, compound: 'medium', isPlayer: false });
  }));
  const keep = new Set(field.filter((c) => c.pid == null).sort(() => Math.random() - 0.5).slice(0, lobbyAi()));
  field = field.filter((c) => c.pid != null || keep.has(c));
  // startordning: bilens styrka och förarens skicklighet, lite slump
  for (const c of field) c.q = teamById(c.team).perf * 0.7 + c.skill * 0.3 + Math.random() * 0.03;
  field.sort((a, b) => b.q - a.q);
  NET.pidCar = {};
  field.forEach((c, k) => { if (c.pid != null) NET.pidCar[c.pid] = k; });
  const clean = field.map(({ pid, q, ...c }) => c);
  const gp = { track: GP_ORDER[L.gpTrack], night: L.night, laps, online: true };
  NET.ready = new Set(); NET.inRace = true;
  for (const p of NET.players) if (p.pid !== 0) NET.host.send(p.pid, { t: 'start', track, laps, f1: true, gp, cars: clean, me: NET.pidCar[p.pid] });
  startRace({ track, laps, mode: 'race', f1: true, gp, wearLaps: laps, carsList: clean, myIndex: NET.pidCar[0], prizeMul: 1, online: true }).then(() => holdForGuests(true));
}
function hostStart() {
  if (lobbyGP()) { hostStartGP(); return; }
  const L = NET.lobby;
  const track = lobbyTrack();
  const LIKA = { carId: 'pirat', upg: { motor: 2, dack: 2, pansar: 2, nitro: 2, ramm: 2, ljus: 2 }, acc: {}, frontW: 'kulspruta', frontLvl: 1, rearW: 'minor', rearLvl: 1 };
  const humans = NET.players.map((p) => ({ ...p.cfg, ...(L.lika ? LIKA : {}), name: p.name, human: p.pid !== 0, isPlayer: false, pid: p.pid }));
  // samma färg på två spelare? ge den senare en ledig färg
  const used = new Set();
  for (const h of humans) { if (used.has(h.color)) h.color = CAR_COLORS.find((c) => !used.has(c)) ?? h.color; used.add(h.color); }
  const ai = (L.ai ? makeOpponents(CUPS[1], L.ai) : []).map((o) => (used.has(o.color) ? { ...o, color: CAR_COLORS.find((c) => !used.has(c) && (used.add(c), true)) ?? o.color } : (used.add(o.color), o)));
  const list = [...ai, ...humans.sort(() => Math.random() - 0.5)];
  NET.pidCar = {};
  list.forEach((c, k) => { if (c.pid != null) NET.pidCar[c.pid] = k; });
  const clean = list.map(({ pid, ...c }) => c);
  NET.ready = new Set(); NET.inRace = true;
  for (const p of NET.players) if (p.pid !== 0) NET.host.send(p.pid, { t: 'start', track, laps: L.laps, cars: clean.map((c) => ({ ...c, isPlayer: false })), me: NET.pidCar[p.pid] });
  startRace({ track, laps: L.laps, mode: 'race', carsList: clean, myIndex: NET.pidCar[0], prizeMul: 1, online: true }).then(() => holdForGuests(false));
}
async function joinRoom(code) {
  G.state = 'loading'; G.msg = 'ANSLUTER TILL ' + code; G.loadP = 0.5;
  const C = new Client();
  try { await C.join(code); } catch (e) { NET.err = String(e.message || e).toUpperCase(); NET.codeMode = 'rum'; G.state = 'code'; NET.typed = ''; return; }
  Object.assign(NET, { role: 'guest', client: C, code, players: [], inRace: false });
  C.onMsg = (m) => {
    if (m.t === 'lobby') { const was = NET.lobbyInfo && NET.lobbyInfo.mode; NET.players = m.players; NET.lobbyInfo = m; if (was !== m.mode && G.state === 'lobby') openLobby(); }
    else if (m.t === 'busy' || m.t === 'full') { NET.err = m.t === 'busy' ? 'LOPPET HAR REDAN BÖRJAT' : 'RUMMET ÄR FULLT'; leaveOnline(true); }
    else if (m.t === 'start') { NET.inRace = true; startRace({ track: m.track, laps: m.laps, mode: 'race', carsList: m.cars, myIndex: m.me, prizeMul: 1, online: true, f1: !!m.f1, gp: m.gp, wearLaps: m.laps }); }
    else if (m.t === 's') { if (NET.mirror && G.race && G.race.mirror) NET.mirror.push(m); }
    else if (m.t === 'e') {
      const R = G.race;
      if (!R || !R.mirror || !NET.mirror) return;
      const A = deser(R, m.a), B = deser(R, m.b), Cc = deser(R, m.c);
      NET.mirror.fxEvent(m.k, A, B, Cc, m.d, m.e);
      if (m.k !== 'done') onEvent(m.k, A, B, Cc, m.d, m.e);
    } else if (m.t === 'res') guestResults(m.order);
    else if (m.t === 'gpres') guestGPResults(m.rows);
  };
  C.onClose = () => { if (NET.role === 'guest') { NET.err = 'VÄRDEN LÄMNADE RUMMET'; leaveOnline(true); } };
  C.send({ t: 'hello', name: myName(), cfg: myCfg() });
  openLobby();
}
function guestResults(order) {
  const R = G.race;
  if (!R) return;
  NET.inRace = false;
  stopEngines();
  const me = NET.mirror ? NET.mirror.me : -1;
  const res = { rows: [], money: 0, cfg: G.cfg };
  order.forEach(([idx, time, best, kills, roadkill, money], k) => {
    const c = R.cars[idx], prize = Math.round((PRIZES[k] || 0) * 1);
    res.rows.push({ name: idx === me ? 'DU' : c.name.toUpperCase(), time, best, prize, me: idx === me, color: c.color, kills });
    if (idx === me) { res.place = k + 1; res.prize = prize; res.pickup = money; res.money = prize + money; res.roadkill = roadkill; res.kills = kills; }
  });
  const friends = NET.players.length > 1;
  const e = earn(res.money || 0, { won: res.place === 1, friends, vanstreak: friends ? roomStreak() : 0 });
  res.money = e.total; res.bonus = e.rader; res.xp = raceXP(res.place || 8); res.levels = passXP(res.xp);
  if (res.place === 1) notisVinst();
  afterOnline();
  statsLopp(res.place);
  G.results = res; G.state = 'results';
  NET.mirror = null;
  startMusic('menu');
}
function guestGPResults(rows) {
  const R = G.race;
  if (!R) return;
  NET.inRace = false;
  stopEngines();
  const me = NET.mirror ? NET.mirror.me : -1;
  const rr = rows.map((r) => ({ ...r, name: r.idx === me ? 'DU' : r.nm, me: r.idx === me }));
  const mine = rr.find((r) => r.me), place = mine ? rr.indexOf(mine) + 1 : rr.length;
  const money = earn(100 + (mine ? mine.pts : 0) * 40, { won: place === 1, friends: NET.players.length > 1, vanstreak: roomStreak() }).total;
  passXP(raceXP(Math.min(8, place)));
  afterOnline();
  statsLopp(place);
  G.results = { gpRace: true, cfg: G.cfg, rows: rr, place, money }; G.state = 'results';
  NET.mirror = null;
  startMusic('menu');
}
function leaveOnline(showErr = false) {
  const wasRole = NET.role;
  if (NET.host) { NET.host.broadcast({ t: 'bye' }); NET.host.close(); }
  if (NET.client) NET.client.close();
  Object.assign(NET, { role: null, host: null, client: null, mirror: null, inRace: false, players: [] });
  stopEngines();
  if (G.race && G.race.mode !== 'attract') startAttract();
  openFriends();
  if (showErr && NET.err) toast(NET.err, GRAD.red);
  startMusic('menu');
  layoutTouch();
  void wasRole;
}
const CODE = { rum: { len: 4, keys: 'ABCDEFGHJKLMNPQRSTUVWXYZ', title: 'GÅ MED I RUM', sub: 'SKRIV RUMSKODEN' }, van: { len: 6, keys: 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', title: 'LÄGG TILL VÄN', sub: 'SKRIV VÄNNENS KOD (FINNS UNDER SPELA MED KOMPISAR)' } };
function openCode(mode) { NET.codeMode = mode; NET.typed = ''; NET.err = ''; G.state = 'code'; layoutTouch(); }
function codeAction(a) {
  const C = CODE[NET.codeMode || 'rum'];
  if (a && a.ch && C.keys.includes(a.ch) && NET.typed.length < C.len) { NET.typed += a.ch; sfx('menu'); }
  else if (a === 'back' && NET.typed.length) NET.typed = NET.typed.slice(0, -1);
  else if (a === 'back' || a === 'exit') openFriends();
  else if (a === 'ok' && NET.typed.length === C.len) {
    sfx('ok');
    if (NET.codeMode === 'van') { const kod = NET.typed; NET.err = 'LÄGGER TILL…'; laggTill(kod).then((v) => { if (v) { toast(`${v.namn} ÄR NU DIN VÄN!`, GRAD.green); openFriends(); } else { NET.err = (V.status === 404 ? 'HITTADE INGEN MED KODEN ' + kod : V.status === 429 ? 'DU HAR FÖR MÅNGA VÄNNER' : V.fel).toUpperCase(); NET.typed = ''; } }); }
    else joinRoom(NET.typed);
  } else if (a && a.tap) {
    for (const b of codeKeys) if (a.tap[0] >= b.x && a.tap[0] < b.x + b.w && a.tap[1] >= b.y && a.tap[1] < b.y + b.h) {
      if (b.k === '<') codeAction('back'); else if (b.k === 'OK') codeAction('ok'); else if (b.k === 'X') codeAction('exit'); else codeAction({ ch: b.k });
      return;
    }
  }
}
let codeKeys = [];
function drawCode(t) {
  const C = CODE[NET.codeMode || 'rum'];
  dimBg(0.55);
  const W = Math.min(VW - 16, 340), X = Math.round(VW / 2 - W / 2);
  panel(ctx, X, 8, W, VH - 16);
  drawText(ctx, C.title, VW / 2, 14, { big: true, grad: GRAD.gold, align: 'c' });
  drawText(ctx, C.sub, VW / 2, 28, { color: 0xd8d4e8, align: 'c' });
  const bw = 22, gap = 5, x0 = Math.round(VW / 2 - (C.len * (bw + gap) - gap) / 2);
  for (let k = 0; k < C.len; k++) {
    const bx = x0 + k * (bw + gap);
    ctx.fillStyle = '#1a1426'; ctx.fillRect(bx, 38, bw, 26);
    ctx.fillStyle = k === NET.typed.length && ((t * 3) | 0) % 2 ? '#f2c21c' : '#3a3450'; ctx.fillRect(bx + 1, 62, bw - 2, 2);
    if (NET.typed[k]) drawText(ctx, NET.typed[k], bx + bw / 2, 43, { big: true, scale: 2, grad: GRAD.white, align: 'c' });
  }
  if (NET.err) drawText(ctx, NET.err, VW / 2, 70, { color: 0xff7060, align: 'c' });
  const keys = [...C.keys, '<', 'OK', 'X'];
  codeKeys = [];
  const kw = 22, kh = 15, cols = 9, kx0 = Math.round(VW / 2 - (cols * (kw + 3)) / 2);
  keys.forEach((k, i) => {
    const x = kx0 + (i % cols) * (kw + 3), y = 80 + Math.floor(i / cols) * (kh + 3);
    ctx.fillStyle = k === 'OK' ? '#2f8f46' : k === 'X' ? '#9e1b22' : '#2a2640'; ctx.fillRect(x, y, kw, kh);
    ctx.fillStyle = 'rgba(255,255,255,0.15)'; ctx.fillRect(x, y, kw, 1);
    drawText(ctx, k, x + kw / 2, y + 4, { color: 0xffffff, align: 'c' });
    codeKeys.push({ k, x, y, w: kw, h: kh });
  });
  drawText(ctx, input.touch ? 'TRYCK PÅ TECKNEN' : 'SKRIV MED TANGENTBORDET · ENTER = KLAR · ESC = TILLBAKA', VW / 2, VH - 20, { color: 0x9a94b0, align: 'c' });
}
function drawLobby(t) {
  dimBg(0.5);
  const r = G.menu.draw(ctx, VW, VH, t, VW - 240, 10, 232);
  const LW = Math.max(150, VW - 240 - 18), LX = 8;
  panel(ctx, LX, 10, LW, Math.max(r.H, 150), 'rgba(20,16,40,0.8)', '#6a6488');
  drawText(ctx, 'RUMSKOD', LX + LW / 2, 18, { color: 0xd8d4e8, align: 'c' });
  drawText(ctx, NET.code, LX + LW / 2, 28, { big: true, scale: 3, grad: GRAD.gold, align: 'c' });
  const info = NET.role === 'host' ? { mode: NET.lobby.mode, track: lobbyTrack(), laps: lobbyLaps(), ai: lobbyAi() } : NET.lobbyInfo;
  const gpMode = info && info.mode === 'gp';
  if (info) drawText(ctx, `${gpMode ? 'GRAND PRIX · ' : ''}${trackName(info.track)} · ${info.laps} VARV · ${info.ai} ${gpMode ? 'DATORFÖRARE' : 'DATORBILAR'}`, LX + LW / 2, 56, { color: 0xffe080, align: 'c' });
  const list = NET.role === 'host' ? lobbyPlayers() : NET.players;
  drawText(ctx, `SPELARE (${list.length})`, LX + 8, 70, { color: 0x9a94b0 });
  list.forEach((p, k) => {
    const y = 80 + k * 10;
    const tm = gpMode && p.team ? teamById(p.team) : null;
    ctx.fillStyle = '#1a1426'; ctx.fillRect(LX + 8, y - 1, 7, 7); ctx.fillStyle = css(tm ? tm.c1 : p.color); ctx.fillRect(LX + 9, y, 5, 5);
    drawText(ctx, `${p.name}${k === 0 ? ' (VÄRD)' : ''}`, LX + 20, y, { color: 0xffffff });
    drawText(ctx, (tm ? tm.name : CARS[p.carId] ? CARS[p.carId].name : '').toUpperCase(), LX + LW - 8, y, { color: 0xc8c0a0, align: 'r' });
  });
  if (NET.role === 'guest' && ((t * 2) | 0) % 2) drawText(ctx, 'VÄNTAR PÅ ATT VÄRDEN STARTAR...', LX + LW / 2, 80 + list.length * 10 + 8, { color: 0xd8d4e8, align: 'c' });
  if (NET.role === 'host' && list.length < 2) drawText(ctx, 'BE KOMPISARNA VÄLJA "GÅ MED I RUM"', LX + LW / 2, 80 + list.length * 10 + 8, { color: 0xd8d4e8, align: 'c' });
}

// ---------- hjälp för de nya skärmarna ----------
const fmtKr = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
const MANAD = ['JAN', 'FEB', 'MARS', 'APR', 'MAJ', 'JUNI', 'JULI', 'AUG', 'SEP', 'OKT', 'NOV', 'DEC'];
const dateText = (d) => `${d.getDate()} ${MANAD[d.getMonth()]}`;
const MENU_STATES = new Set(['menu', 'sub', 'garage', 'pause', 'gp', 'ladder', 'shop', 'pass', 'vanner', 'daily', 'weekly', 'flerspel']);
const toasts = [];
// Marssamlingen klar? → toast + prestation (efter köp av lack och köp i butiken, och vid start)
function kollaMars() { const b = marsSamling(); if (b) { sfx('buy'); toast(`MARSSAMLINGEN KLAR! +${b} GULD`, GRAD.gold, 4); gcAchieve('marssamling'); } }
function toast(text, grad = GRAD.gold, dur = 2.8) { toasts.push({ text: String(text).toUpperCase(), grad, t: dur }); if (toasts.length > 3) toasts.shift(); }
function drawToasts(dt) {
  // a8: på startskärmen ligger notiserna längst ner, inte över GP-kortet
  let y = (G.state === 'menu' ? VH - SAFE.b - 21 : 30 + (toasts.length - 1) * 18);
  for (let k = toasts.length - 1; k >= 0; k--) {
    const m = toasts[k]; m.t -= dt;
    if (m.t <= 0) { toasts.splice(k, 1); continue; }
    const w = Math.min(VW - 8, tw(m.text) + 16);
    panel(ctx, Math.round(VW / 2 - w / 2), y - 4, w, 14, 'rgba(20,16,40,0.94)', '#f2c21c');
    drawText(ctx, m.text, VW / 2, y, { grad: m.grad, align: 'c' });
    y -= 18;
  }
}
// pengar, guld och streak i hörnen på menyerna
function drawWallet() {
  drawText(ctx, `${fmtKr(save.money)} KR  ·  ${save.guld} GULD`, VW - 6, VH - 11, { color: 0xffe080, align: 'r' });
  const st = save.streak;
  if (st && st.n > 0) { drawFlame(8, VH - 16); drawText(ctx, `STREAK ${st.n} ${st.n === 1 ? 'DAG' : 'DAGAR'}`, 18, VH - 11, { color: 0xffb030 }); }
  if (save.titel) drawText(ctx, titelTxt(save.titel), 6, 6, { color: 0xffd040 });
}
function drawFlame(x, y) {
  const F = ['..1..', '.121.', '.121.', '12321', '12321', '.121.'], C = { 1: '#e8441c', 2: '#ffb030', 3: '#fff2a0' };
  F.forEach((r, j) => [...r].forEach((c, i) => { if (C[c]) { ctx.fillStyle = C[c]; ctx.fillRect(x + i, y + j, 1, 1); } }));
}
function drawLock(x, y) {
  ctx.fillStyle = '#1a1426'; ctx.fillRect(x - 1, y + 3, 9, 8);
  ctx.fillStyle = '#c8c0d8'; ctx.fillRect(x, y + 4, 7, 6); ctx.fillRect(x + 1, y, 1, 4); ctx.fillRect(x + 5, y, 1, 4); ctx.fillRect(x + 2, y - 1, 3, 1);
  ctx.fillStyle = '#4a4458'; ctx.fillRect(x + 3, y + 6, 1, 2);
}
function drawCoin(x, y, r = 9) {
  for (let j = -r; j <= r; j++) { const w = Math.round(Math.sqrt(r * r - j * j)); ctx.fillStyle = j < -r / 3 ? '#fff2a0' : j < r / 3 ? '#ffcc33' : '#d89a18'; ctx.fillRect(x - w, y + j, w * 2, 1); }
  ctx.fillStyle = '#b8780c'; for (let k = 0; k < 40; k++) { const a = k / 40 * 6.283; ctx.fillRect(Math.round(x + Math.cos(a) * (r - 3)), Math.round(y + Math.sin(a) * (r - 3)), 1, 1); }
}
// snurrande bil på en platta (legend: dess eget utseende, dark: låst)
const spinCache = new Map();
function spinCar(id, px, py, t, dark = false) {
  const ge = save.garage[id] ? gEntry(id) : null, L = LEGENDS[id];
  const col = dark ? 0x4a4658 : ge ? ge.color : L ? L.color : CARS[id].color;
  const look = { pal: palette(col), pattern: dark ? 'enfarg' : ge ? ge.pattern : L ? L.pattern : 'rander', spoiler: !!(ge && ge.acc.spoiler), ramm: ge ? ge.upg.ramm : 0 };
  const k = Math.round(((t * 0.6) % (Math.PI * 2)) / (Math.PI * 2) * 32) % 32;
  const key = id + lookKey(look) + ':' + k;
  if (!spinCache.has(key)) { if (spinCache.size > 200) spinCache.clear(); spinCache.set(key, renderCar(CARS[id].model, look, k / 32 * Math.PI * 2, 2)); }
  const spr = spinCache.get(key);
  ctx.fillStyle = '#2a2640'; for (let y = -10; y <= 10; y++) { const w = Math.round(Math.sqrt(100 - y * y) * 4.4); ctx.fillRect(px - w, py + 22 + Math.round(y / 2), w * 2, 1); }
  ctx.fillStyle = '#3c3858'; for (let y = -9; y <= 9; y++) { const w = Math.round(Math.sqrt(81 - y * y) * 4.4); ctx.fillRect(px - w, py + 21 + Math.round(y / 2), w * 2, 1); }
  if (!dark && ((ge && ge.acc.neon) || (!ge && L && L.neon))) { ctx.fillStyle = 'rgba(60,220,255,0.35)'; ctx.beginPath(); ctx.ellipse(px, py + 22, 30, 12, 0, 0, 7); ctx.fill(); }
  ctx.drawImage(spr, px - spr.ox, py + 22 - spr.oy);
}
// radbrytning i spelpixlar
function wrap(text, maxW) {
  const out = []; let line = '';
  for (const w of String(tr(text)).split(' ')) { const tryL = line ? line + ' ' + w : w; if (tw(tryL) > maxW && line) { out.push(line); line = w; } else line = tryL; }
  if (line) out.push(line);
  return out;
}
const leftPanel = (r, minH = 168) => { const LW = Math.max(150, VW - r.W - 24), LH = Math.max(r.H, minH); panel(ctx, 8, 8, LW, LH, 'rgba(20,16,40,0.8)', '#6a6488'); return { LX: 8, LW, LH, cx: 8 + Math.round(LW / 2) }; };

// ---------- Grand Prix-stegen ----------
function openLadder() {
  if (!save.sagMars) { save.sagMars = true; persist(); }
  const items = GPS.map((g, i) => ({
    label: `${i + 1}. ${g.name}`, gi: i,
    value: () => (gpWon(i) ? 'VUNNEN' : save.cups[g.id] ? ordinal(save.cups[g.id].best) : gpOpen(i) ? 'ÖPPEN' : 'LÅST'),
    vcol: () => (gpWon(i) ? 0x7ae06a : gpOpen(i) ? 0xffe080 : 0x7a7488),
    ok: () => {
      if (!gpOpen(i)) { sfx('deny'); toast(`TOPP 3 I ${GPS[i - 1].name} ÖPPNAR DET HÄR`, GRAD.gold); return; }
      sfx('ok'); startChamp(g);
    },
  }));
  const cur = save.champ && gpById(save.champ.cup);
  if (cur) items.unshift({ label: 'FORTSÄTT ' + cur.name, cont: true, ok: () => { sfx('ok'); preRace(); } });
  items.push({ label: 'TILLBAKA', ok: () => { sfx('back'); backToMain(); } });
  const m = new Menu('GRAND PRIX', items, { w: 260, back: backToMain, rowH: 12, cols: 2, minH: 20 });   // u5: alla 14 GP (Mars 13–14) utan rullning
  m.sel = cur ? 0 : Math.max(0, items.findIndex((it) => it.gi === nextGP()));
  G.menu = m; G.state = 'ladder';
}
function drawLadder(t) {
  dimBg(0.55);
  const m = G.menu, r = m.draw(ctx, VW, VH, t, VW - 268, 6, 260);
  const { LX, LW, LH, cx } = leftPanel(r);
  const it = m.items[m.sel] || {};
  const g = it.cont ? gpById(save.champ.cup) : GPS[it.gi ?? nextGP()];
  const i = gpIndex(g.id), open = gpOpen(i), won = gpWon(i), car = g.car;
  drawText(ctx, g.name, cx, 14, { big: true, grad: open ? GRAD.gold : GRAD.gray, align: 'c' });
  drawText(ctx, `${g.tracks.length} LOPP · ${g.laps} VARV · ${g.cars + 1} BILAR`, cx, 28, { color: 0xd8d4e8, align: 'c' });
  wrap(g.tracks.map(trackName).join(', '), LW - 16).slice(0, 3).forEach((l, k) => drawText(ctx, l, cx, 38 + k * 8, { color: 0x9a94b0, align: 'c' }));
  const py = 8 + Math.round(LH * 0.45);
  spinCar(car, cx, py, t, !open && !save.garage[car]);
  if (!save.garage[car]) drawLock(cx + 30, py - 8);
  drawText(ctx, (won ? 'VUNNEN: ' : 'VINN: ') + CARS[car].name.toUpperCase(), cx, py + 38, { big: true, grad: won ? GRAD.green : GRAD.white, align: 'c' });
  const yy = 8 + LH - 30;
  drawText(ctx, `ETTA I ETT LOPP ${fmtKr(PRIZES[0] * g.prize)} KR · GP-BONUS ${fmtKr(GP_BONUS[0] * g.prize)} KR`, cx, yy, { color: 0xffe080, align: 'c' });
  const st = carState(car);
  drawText(ctx, it.cont ? `LOPP ${save.champ.race + 1} AV ${g.tracks.length} · DU HAR ${save.champ.pts.Du} P` : st === 'owned' ? 'BILEN STÅR I DITT GARAGE' : !open ? `TOPP 3 I ${GPS[i - 1].name} ÖPPNAR` : car === 'kronan' ? 'KRONAN GÅR INTE ATT KÖPA' : LEGENDS[car] ? 'BILEN GÅR INTE ATT KÖPA' : `ELLER KÖP DEN FÖR ${fmtKr(CARS[car].price)} KR I GARAGET`, cx, yy + 10, { color: 0xd8d4e8, align: 'c' });
  drawText(ctx, `${GPS.filter((x, k) => gpWon(k)).length} AV ${GPS.length} VUNNA`, cx, yy + 20, { color: 0x9a94b0, align: 'c' });
  void LX;
}

// ---------- dagens utmaning ----------
function startChallenge() {
  const ch = dailyChallenge();
  startRace({ track: ch.track, laps: ch.laps, mode: 'race', opponents: makeOpponents(GPS[ch.level], 5), prizeMul: 0.6, challenge: ch, lana: ch.car });
}

// ---------- dagbonus och streak ----------
const DAY_SHORT = ['500 KR', '750 KR', '20 GULD', '1000 KR', '2× KR', '1500 KR', '60 GULD'];
function openDaily() {
  // m2: en ny spelare kör sitt första lopp innan dagens bonus visas
  if (!save.loppN && !Object.keys(save.cups || {}).length) return false;
  const r = checkDaily();
  if (!r) return false;
  if (r.tillbaka && !r.dag && !r.hot) { toast('VÄLKOMMEN TILLBAKA! +2 000 KR', GRAD.green); return false; }
  G.daily = r;
  const done = () => { G.daily = null; backToMain(); };
  if (r.hot) {
    G.menu = new Menu(null, [
      { label: `RÄDDA STREAKEN – ${FRYS_PRIS} GULD`, value: () => `${save.guld} GULD`, ok: () => { const x = saveStreak(true); if (!x) { sfx('deny'); toast('FÖR LITE GULD – SE BUTIKEN', GRAD.red); return; } sfx('buy'); G.daily = x; G.menu = new Menu(null, [{ label: 'HÄMTA', ok: () => { sfx('ok'); done(); } }], { w: 200 }); } },
      { label: 'BUTIKEN', ok: () => { sfx('ok'); openShop(() => { G.state = 'daily'; G.menu = dailyMenuHot(); }, 'guld', 'streak'); } },
      { label: 'BÖRJA OM PÅ DAG 1', ok: () => { sfx('back'); G.daily = saveStreak(false); G.menu = new Menu(null, [{ label: 'HÄMTA', ok: () => { sfx('ok'); done(); } }], { w: 200 }); } },
    ], { w: 240 });
  } else G.menu = new Menu(null, [{ label: 'HÄMTA', ok: () => { sfx('buy'); done(); } }], { w: 200, back: done });
  G.state = 'daily';
  return true;
}
function dailyMenuHot() { G.daily = { hot: true, n: save.streak.n }; openDaily.hotMenu = true; const x = G.menu; void x; return new Menu(null, [
  { label: `RÄDDA STREAKEN – ${FRYS_PRIS} GULD`, value: () => `${save.guld} GULD`, ok: () => { const r = saveStreak(true); if (!r) { sfx('deny'); toast('FÖR LITE GULD', GRAD.red); return; } sfx('buy'); G.daily = r; G.menu = new Menu(null, [{ label: 'HÄMTA', ok: () => { sfx('ok'); G.daily = null; backToMain(); } }], { w: 200 }); } },
  { label: 'BÖRJA OM PÅ DAG 1', ok: () => { sfx('back'); G.daily = saveStreak(false); G.menu = new Menu(null, [{ label: 'HÄMTA', ok: () => { sfx('ok'); G.daily = null; backToMain(); } }], { w: 200 }); } },
], { w: 240 }); }
function drawDaily(t) {
  dimBg(0.6);
  const d = G.daily || {}, W = Math.min(VW - 16, 400), X = Math.round(VW / 2 - W / 2);
  panel(ctx, X, 8, W, VH - 16);
  if (d.hot) {
    drawText(ctx, 'STREAKEN BRINNER!', VW / 2, 16, { big: true, scale: 2, grad: GRAD.fire, align: 'c' });
    drawText(ctx, `DU MISSADE I GÅR. DIN STREAK PÅ ${d.n} DAGAR KAN RÄDDAS.`, VW / 2, 44, { color: 0xffffff, align: 'c' });
    drawText(ctx, 'EN FRYSNING PER VECKA ÄR GRATIS – DEN ÄR REDAN ANVÄND.', VW / 2, 56, { color: 0x9a94b0, align: 'c' });
    drawFlame(VW / 2 - 2, 70);
  } else {
    drawText(ctx, 'DAGENS BONUS', VW / 2, 14, { big: true, grad: GRAD.gold, align: 'c' });
    drawFlame(VW / 2 - tw(`STREAK ${d.n} DAGAR`) / 2 - 10, 28);
    drawText(ctx, `STREAK ${d.n} ${d.n === 1 ? 'DAG' : 'DAGAR'}`, VW / 2, 30, { color: 0xffb030, align: 'c' });
    const bw = Math.floor((W - 24) / 7), bx0 = X + 12;
    for (let k = 0; k < 7; k++) {
      const x = bx0 + k * bw, on = k + 1 === d.dag, past = k + 1 < d.dag;
      const bt = on ? 40 : 42, bh = on ? 38 : 34;
      btn(ctx, { x: x + 1, y: bt, w: bw - 2, h: bh }, on ? 'gold' : past ? 'green' : 'tile', {});
      drawText(ctx, 'DAG ' + (k + 1), x + bw / 2, 46, { color: on ? 0xffffff : past ? 0xe0ffd0 : 0x9a94b0, align: 'c' });
      if (past) icon(ctx, 'check', x + bw / 2 - 4, 59);
      else drawText(ctx, DAY_SHORT[k], x + bw / 2, 60, { color: on ? 0xffffff : 0xd8d4e8, align: 'c' });
    }
    const R = DAILY[(d.dag || 1) - 1];
    if (((t * 3) | 0) % 2 || true) drawText(ctx, '+' + R.txt, VW / 2, 88, { big: true, scale: 2, grad: GRAD.gold, align: 'c' });
    let y = 114;
    if (d.milstolpe) { drawText(ctx, `MILSTOLPE ${d.milstolpe.n} DAGAR: ${d.milstolpe.txt}!`, VW / 2, y, { color: 0x7ae06a, align: 'c' }); y += 10; }
    if (d.tillbaka) { drawText(ctx, 'VÄLKOMMEN TILLBAKA! +2 000 KR', VW / 2, y, { color: 0x7ae06a, align: 'c' }); y += 10; }
    const nm = MILESTONES.find((m) => m.n > d.n);
    if (nm) drawText(ctx, `${nm.n - d.n} DAGAR KVAR TILL: ${nm.txt}`, VW / 2, y, { color: 0x9a94b0, align: 'c' });
    drawText(ctx, `FRYSNINGAR: ${freeFrysLeft()} GRATIS DEN HÄR VECKAN + ${save.streak.frys || 0} KÖPTA`, VW / 2, y + 10, { color: 0x9a94b0, align: 'c' });
  }
  G.menu.draw(ctx, VW, VH, t, null, -14, null);
}

// ---------- butiken ----------
let shopBack = backToMain;
// p1: fran = varifrån spelaren öppnade butiken (händelsen butik_oppnad:<fran> i statistiken)
function openShop(back = backToMain, tab = null, fran = 'annat') {
  shopBack = back;
  if (fran) st8('butik_oppnad:' + fran);
  if (erbjudandeNytt()) { save.butikSedd = dayKey(); persist(); }
  const done = () => { sfx('back'); G.state = 'menu'; shopBack(); };
  const sub = (title, items) => { G.menu = new Menu(title, [...items, { label: 'TILLBAKA', ok: () => { sfx('back'); G.menu = root; } }], { w: 250, back: () => { G.menu = root; }, rowH: 13 }); };
  const iap = (k) => ({
    label: PRODUCTS[k].name, shop: { kind: 'iap', k },
    value: () => (PRODUCTS[k].once && save.kop[k] ? 'KÖPT' : PRODUCTS[k].pass && passState().agd ? 'AKTIVT' : canBuy() ? priceText(k) : 'I APPEN'),
    vcol: () => (PRODUCTS[k].once && save.kop[k] ? 0x7ae06a : 0xffe080),
    ok: () => buyIAP(k),
  });
  const offers = () => sub('ERBJUDANDEN', ['marspaket', 'start', 'dubbla', 'allabilar', 'pass'].filter((k) => saljs(k)).map(iap));
  const gold = () => sub('GULD', ['guld120', 'guld650', 'guld1400', 'guld3000'].map(iap));
  const legends = () => sub('LEGENDBILAR', SHOP_LEGENDS.map((id) => ({
    label: CARS[id].name.toUpperCase(), shop: { kind: 'legend', id },
    value: () => (save.garage[id] ? 'DIN' : LEGENDS[id].guld + ' GULD'), vcol: () => (save.garage[id] ? 0x7ae06a : 0xffcc33),
    ok: () => { if (save.garage[id]) { sfx('deny'); return; } if (buyLegend(id)) { sfx('buy'); toast(CARS[id].name + ' STÅR I GARAGET!', GRAD.green); } else { sfx('deny'); toast(`${LEGENDS[id].guld - save.guld} GULD FATTAS`, GRAD.red); } },
  })));
  const swap = () => sub('VÄXLA GULD', [
    ...EXCHANGE.map((e, i) => ({ label: `${fmtKr(e.kr)} KR`, shop: { kind: 'exchange', i }, value: () => e.guld + ' GULD', vcol: () => 0xffcc33, ok: () => { if (exchange(i)) { sfx('buy'); toast(`+${fmtKr(e.kr)} KR`, GRAD.gold); } else { sfx('deny'); toast('FÖR LITE GULD', GRAD.red); } } })),
    { label: 'STREAKFRYSNING', shop: { kind: 'frys' }, value: () => FRYS_PRIS + ' GULD', vcol: () => 0xffcc33, ok: () => { if (buyFrys()) { sfx('buy'); toast(`FRYSNING KÖPT (${save.streak.frys} ST)`, GRAD.green); } else { sfx('deny'); toast('FÖR LITE GULD', GRAD.red); } } },
  ]);
  // u4: första nivån visar de tre bästa köpen med pris (Startpaketet först för nya, Marspaketet, Dubbla pengar;
  // det som redan är köpt ersätts av Hela garaget), sedan kategorierna. Priserna och köpen är oförändrade.
  const saljs = (k) => !(k === 'start' && startBorta());
  const topp = ['start', 'marspaket', 'dubbla', 'allabilar'].filter((k) => !save.kop?.[k] && saljs(k)).slice(0, 3);
  for (const k of ['start', 'marspaket', 'dubbla']) if (topp.length < 3 && !topp.includes(k) && saljs(k)) topp.push(k);
  const root = new Menu('BUTIK', [
    ...topp.map(iap),
    { label: 'GULD  >', shop: { kind: 'cat', k: 'gold' }, ok: () => { sfx('ok'); gold(); } },
    { label: 'LEGENDBILAR  >', shop: { kind: 'cat', k: 'legends' }, ok: () => { sfx('ok'); legends(); } },
    { label: 'VÄXLA GULD  >', shop: { kind: 'cat', k: 'swap' }, ok: () => { sfx('ok'); swap(); } },
    { label: 'KUNGAPASSET  >', shop: { kind: 'iap', k: 'pass' }, ok: () => { sfx('ok'); openPass(() => openShop(shopBack, null, null)); } },
    ...(topp.includes('allabilar') ? [] : [iap('allabilar')]),
    { label: 'ALLA ERBJUDANDEN  >', shop: { kind: 'cat', k: 'offers' }, ok: () => { sfx('ok'); offers(); } },
    { label: 'ÅTERSTÄLL KÖP', shop: { kind: 'restore' }, ok: () => { sfx('ok'); doRestore(); } },
    { label: 'KLAR', ok: done },
  ], { w: 250, back: done, rowH: 13, cols: 2 });   // u4/u5: köpen och kategorierna i två spalter med 44 pt-rader
  G.menu = root; G.state = 'shop';
  if (tab === 'guld') gold(); else if (tab === 'offers') offers();
}
let shopBusy = false;
async function buyIAP(k) {
  if (shopBusy) return;
  if (!canBuy()) { sfx('deny'); toast('KÖPEN FINNS I IPHONE-APPEN', GRAD.gold); return; }
  shopBusy = true;
  const r = await buy(k);
  shopBusy = false;
  if (r === 'ok') { sfx('buy'); toast(PRODUCTS[k].guld ? `+${PRODUCTS[k].guld} GULD!` : PRODUCTS[k].name + ' ÄR DITT!', GRAD.green); kollaMars(); }
  else if (r === 'har') toast('DET HAR DU REDAN', GRAD.gold);
  else if (r === 'vantar') toast('KÖPET VÄNTAR PÅ GODKÄNNANDE', GRAD.gold);
  else if (r !== 'avbrutet') { sfx('deny'); toast('KÖPET GICK INTE IGENOM', GRAD.red); }
}
async function doRestore() {
  const r = await restore(false);
  if (r === 'webb') toast('KÖPEN FINNS I IPHONE-APPEN', GRAD.gold);
  else if (r === 'fel') toast('KUNDE INTE NÅ APP STORE', GRAD.red);
  else toast(r ? `${r} KÖP ÅTERSTÄLLDA` : 'INGA KÖP ATT ÅTERSTÄLLA', GRAD.green);
}
const SHOP_DESC = {
  offers: 'MARSPAKETET, STARTPAKETET, DUBBLA PENGAR, HELA GARAGET OCH KUNGAPASSET.',
  gold: 'GULD KÖPER LEGENDBILAR, STREAKFRYSNINGAR OCH KAN VÄXLAS TILL KRONOR.',
  legends: 'LEGENDBILAR HAR SAMMA VÄRDEN SOM SIN VANLIGA MODELL – BARA ETT EGET UTSEENDE.',
  swap: 'VÄXLA GULD TILL KRONOR, ELLER KÖP EN FRYSNING SOM RÄDDAR STREAKEN.',
};
function drawShop(t) {
  dimBg(0.55);
  const m = G.menu, r = m.draw(ctx, VW, VH, t, VW - 258, 6, 250);
  const { LW, LH, cx } = leftPanel(r, 170);
  const it = m.items[m.sel] || {}, sh = it.shop || { kind: 'none' };
  let title = 'BUTIK', desc = 'EN GUL KNAPP – ALLT PÅ ETT STÄLLE.', py = 8 + Math.round(LH * 0.42);
  if (sh.kind === 'iap') {
    const P2 = PRODUCTS[sh.k]; title = P2.name; desc = P2.desc;
    if (sh.k === 'marspaket') spinCar('stjarnbussen', cx, py, t);
    else if (sh.k === 'start') {
      spinCar('komet', cx, py, t);
      if (startErbjudande()) { const tx = 'BARA FÖR NYA SPELARE', w2 = tw(tx) + 10; rrect(ctx, cx - w2 / 2, 38, w2, 10, '#c8262e', 3); drawText(ctx, tx, cx, 40, { color: 0xffffff, align: 'c' }); drawText(ctx, nedrakning(save.startErbj.t0 + START_H * 3600e3 - Date.now()), cx, 52, { big: true, grad: GRAD.gold, align: 'c' }); }
    }
    else if (sh.k === 'allabilar') spinCar('formeln', cx, py, t);
    else if (sh.k === 'pass') spinCar(passCar(), cx, py, t);
    else if (sh.k === 'dubbla') drawText(ctx, '×2', cx, py, { big: true, scale: 4, grad: GRAD.gold, align: 'c' });
    else { drawCoin(cx, py + 8, 14); drawText(ctx, String(P2.guld), cx, py + 30, { big: true, grad: GRAD.gold, align: 'c' }); }
  } else if (sh.kind === 'legend') { title = CARS[sh.id].name.toUpperCase(); desc = CARS[sh.id].desc.toUpperCase() + ' SAMMA VÄRDEN SOM ' + CARS[LEGENDS[sh.id].base].name.toUpperCase() + '.'; spinCar(sh.id, cx, py, t); }
  else if (sh.kind === 'exchange') { const e = EXCHANGE[sh.i]; title = 'VÄXLA'; desc = `${e.guld} GULD BLIR ${fmtKr(e.kr)} KR.`; drawCoin(cx - 24, py + 8, 10); drawText(ctx, '>', cx, py + 4, { big: true, grad: GRAD.white, align: 'c' }); drawText(ctx, 'KR', cx + 26, py + 4, { big: true, grad: GRAD.gold, align: 'c' }); }
  else if (sh.kind === 'frys') { title = 'STREAKFRYSNING'; desc = 'MISSAR DU EN DAG RÄDDAR FRYSNINGEN DIN STREAK. EN ÄR GRATIS VARJE VECKA.'; drawFlame(cx - 2, py); }
  else if (sh.kind === 'restore') { title = 'ÅTERSTÄLL KÖP'; desc = 'HÄMTAR ENGÅNGSKÖP OCH PASS FRÅN DITT APPLE-KONTO, T.EX. PÅ EN NY TELEFON.'; }
  else if (sh.kind === 'cat') { title = it.label.replace(/\s+>$/, ''); desc = SHOP_DESC[sh.k]; if (sh.k === 'legends') spinCar('neonsvavaren', cx, py, t); else if (sh.k === 'offers') spinCar('komet', cx, py, t); else drawCoin(cx, py + 8, 14); }
  else drawCoin(cx, py + 8, 14);
  drawText(ctx, title, cx, 14, { big: true, grad: GRAD.gold, align: 'c' });
  wrap(desc, LW - 16).slice(0, 4).forEach((l, k) => drawText(ctx, l, cx, 8 + LH - 44 + k * 9, { color: 0xd8d4e8, align: 'c' }));
  drawText(ctx, `${fmtKr(save.money)} KR · ${save.guld} GULD`, cx, 28, { color: 0xffe080, align: 'c' });
  if (shopBusy) drawText(ctx, 'VÄNTAR PÅ APP STORE…', VW / 2, VH - 14, { color: 0xffffff, align: 'c' });
}

// ---------- Kungapasset ----------
function openPass(back) {
  const done = () => { sfx('back'); back(); };
  G.menu = new Menu(null, [
    { label: 'KÖP KUNGAPASSET', value: () => (passState().agd ? 'AKTIVT' : canBuy() ? priceText('pass') : 'I APPEN'), vcol: () => (passState().agd ? 0x7ae06a : 0xffe080), ok: () => { if (passState().agd) { sfx('deny'); return; } buyIAP('pass'); } },
    { label: 'TILLBAKA', ok: done },
  ], { w: 230, back: done });
  G.state = 'pass';
}
function drawPass(t) {
  dimBg(0.6);
  const p = passState(), W = Math.min(VW - 12, 420), X = Math.round(VW / 2 - W / 2);
  panel(ctx, X, 6, W, VH - 12);
  drawText(ctx, `KUNGAPASSET · SÄSONG ${seasonIndex() + 1}`, VW / 2, 12, { big: true, grad: GRAD.gold, align: 'c' });
  drawText(ctx, `SLUTAR ${dateText(seasonEnds())} · NIVÅ ${p.niva} AV ${PASS_LEVELS} · ${p.xp % XP_PER_LEVEL}/${XP_PER_LEVEL} XP TILL NÄSTA`, VW / 2, 26, { color: 0xd8d4e8, align: 'c' });
  // trettio rutor
  const bw = Math.floor((W - 20) / 15), x0 = Math.round(VW / 2 - bw * 7.5);
  for (let l = 1; l <= PASS_LEVELS; l++) {
    const row = l > 15 ? 1 : 0, x = x0 + ((l - 1) % 15) * bw, y = 38 + row * 22, got = l <= p.niva;
    ctx.fillStyle = got ? '#2f6b38' : '#2a2640'; ctx.fillRect(x + 1, y, bw - 2, 18);
    if (l === p.niva + 1) { ctx.fillStyle = '#ffcc33'; ctx.fillRect(x + 1, y + 17, Math.round((bw - 2) * (p.xp % XP_PER_LEVEL) / XP_PER_LEVEL), 1); }
    const r = passReward(l).pass;
    drawText(ctx, String(l), x + bw / 2, y + 2, { color: got ? 0xffffff : 0x9a94b0, align: 'c' });
    drawText(ctx, r.car ? 'BIL' : r.guld ? r.guld + 'G' : '5K', x + bw / 2, y + 10, { color: r.car ? 0xff9a40 : r.guld ? 0xffcc33 : 0xffe080, align: 'c' });
  }
  const py = 98;
  spinCar(passCar(), X + 60, py, t, false);
  drawText(ctx, CARS[passCar()].name.toUpperCase(), X + 60, py + 38, { color: 0xff9a40, align: 'c' });
  const tx = X + 120, lines = [
    'ALLA FÅR 300 KR PER NIVÅ.',
    'MED PASSET: 20 GULD PER NIVÅ (500 TOTALT),',
    '5 000 KR PÅ NIVÅ 26–29 OCH SÄSONGENS BIL PÅ NIVÅ 30.',
    'XP: LOPP 40–70, VUNNET GP +100, DAGBONUS +30, TIDSJAKT +30.',
    'KÖPER DU SENT FÅR DU ALLT DU REDAN NÅTT.',
  ];
  lines.forEach((l, k) => drawText(ctx, l, tx, py - 8 + k * 10, { color: k === 0 ? 0xd8d4e8 : 0xffe080 }));
  // p6: sista veckan visas nästa säsong och dess bil
  if (seasonEnds() - Date.now() < 7 * 86400000) {
    const nb = passCar(seasonIndex() + 1), txt = `NÄSTA SÄSONG ${dateText(seasonEnds())}: ${CARS[nb].name.toUpperCase()}`, w = tw(txt) + 12;
    rrect(ctx, Math.round(VW / 2 - w / 2), py + 50, w, 11, '#3a2410', 3);
    drawText(ctx, txt, VW / 2, py + 52, { color: 0xff9a40, align: 'c' });
  }
  G.menu.draw(ctx, VW, VH, t, null, VH - 54, null);
}

// ---------- kompisar ----------
let friendsRoot = null;
function openFriends() {
  const items = [
    { label: 'DIN VÄNKOD', value: () => V.kod || (V.online ? '…' : 'OFFLINE'), vcol: () => 0xffcc33, info: () => 'GE KODEN TILL EN KOMPIS – ELLER DELA INBJUDAN' },
    { label: 'DELA INBJUDAN', ok: () => { sfx('ok'); shareInvite(); }, info: () => 'KOMPISEN FÅR APP STORE-LÄNKEN OCH DIN KOD' },
    { label: 'LÄGG TILL VÄN', ok: () => { sfx('ok'); openCode('van'); } },
    { label: 'SKAPA RUM', ok: () => { sfx('ok'); hostRoom(); }, info: () => 'DU BLIR VÄRD OCH KAN BJUDA IN VÄNNER' },
    { label: 'GÅ MED I RUM', ok: () => { sfx('ok'); openCode('rum'); }, info: () => 'SKRIV KODEN DU FÅTT AV VÄRDEN' },
    { label: 'DITT NAMN', value: () => myName(), left: () => cycName(-1), right: () => cycName(1) },
  ];
  const vs = [...V.vanner].sort((a, b) => (b.rum ? 2 : b.inne ? 1 : 0) - (a.rum ? 2 : a.inne ? 1 : 0)).slice(0, 7);
  for (const v of vs) items.push({
    label: String(v.namn || '?').toUpperCase().slice(0, 14), van: v,
    value: () => (v.rum ? 'RUM ' + v.rum : v.inne ? 'INNE' : v.vanstreak ? v.vanstreak + ' D' : ''),
    vcol: () => (v.rum ? 0xffcc33 : v.inne ? 0x7ae06a : 0xff9a40),
    ok: () => { sfx('ok'); friendMenu(v); },
  });
  items.push({ label: 'TILLBAKA', ok: () => { sfx('back'); backToMain(); } });
  const keep = friendsRoot && G.menu === friendsRoot ? friendsRoot.sel : 0;
  friendsRoot = new Menu('KOMPISAR', items, { w: 230, back: backToMain, rowH: 12 });
  friendsRoot.sel = Math.min(keep, items.length - 1);
  G.menu = friendsRoot; G.state = 'vanner';
  layoutTouch();
}
function cycName(d) { const i = NAMES.indexOf(myName()); save.settings.name = NAMES[(i + d + NAMES.length) % NAMES.length]; persist(); bytNamn(); }
function friendMenu(v) {
  let confirm = false;
  const back = () => openFriends();
  G.menu = new Menu(String(v.namn).toUpperCase(), [
    ...(v.rum ? [{ label: 'GÅ MED I RUMMET', value: () => v.rum, ok: () => { sfx('ok'); joinRoom(v.rum); } }] : []),
    { label: 'BJUD IN TILL LOPP', ok: async () => { sfx('ok'); if (NET.role !== 'host' && !(await hostRoom())) return; if (NET.role === 'host') { const j = await bjud([v.kod], NET.code, trackName(lobbyTrack())); toast(j ? `INBJUDAN SKICKAD TILL ${v.namn}` : 'INBJUDAN GICK INTE FRAM', j ? GRAD.green : GRAD.red); } }, info: () => 'SKAPAR ETT RUM OCH SKICKAR EN NOTIS' },
    { label: 'SKICKA 300 KR', ok: async () => { const j = await present(v.kod); if (j) { sfx('buy'); toast(`300 KR SKICKADE TILL ${v.namn}`, GRAD.green); } else { sfx('deny'); toast(V.status === 429 ? 'DU HAR REDAN SKICKAT I DAG' : 'GICK INTE ATT SKICKA', GRAD.red); } }, info: () => 'EN PRESENT PER VÄN OCH DAG · DET KOSTAR DIG INGET' },
    { label: 'TA BORT VÄN', value: () => (confirm ? 'SÄKER?' : ''), ok: async () => { if (!confirm) { confirm = true; sfx('deny'); return; } await taBort(v.kod); toast(`${v.namn} ÄR BORTTAGEN`, GRAD.gold); back(); } },
    { label: 'TILLBAKA', ok: () => { sfx('back'); back(); } },
  ], { w: 230, back });
  G.menu.van = v;
}
// delar appens App Store-länk (js/flerspel8.js) med vänkoden eller rumskoden i texten – aldrig en webbadress
const APP_ID = '6845627013';
async function shareInvite() {
  const host = NET.role === 'host' && NET.code;
  const text = host ? `${tr('Kör mot mig i Kurvkungen! Rumskod:')} ${NET.code}${V.kod ? ` · ${tr('Min kod:')} ${V.kod}` : ''}`
    : V.kod ? `${tr('Bli min vän i Kurvkungen! Min kod:')} ${V.kod}` : tr('Kör mot mig i Kurvkungen!');
  const r = window.flerspel8 ? await window.flerspel8.dela({ id: APP_ID, text, titel: 'Kurvkungen' }) : 'avbruten';
  if (r === 'kopierad') toast('LÄNKEN ÄR KOPIERAD', GRAD.green);
  else if (r === 'avbruten' && !navigator.share && !window.Capacitor?.Plugins?.Share) toast(`APPS.APPLE.COM/APP/ID${APP_ID}`, GRAD.white, 6);
}

// ---------- fler spel från 8bitcat ----------
// listan från appar.8bitcat.io (App Store direkt, bara spel som är ute, utan Kurvkungen); utan nät den sparade eller reservlistan
const FS = { appar: null, ikoner: new Map() };
function hamtaFlerspel() {
  if (!window.flerspel8) { FS.appar = FLERSPEL_RESERV; return Promise.resolve(FS.appar); }
  return window.flerspel8.hamta({ app: 'kurvkungen', bundle: 'io.eightbitcat.kurvkungen', reserv: FLERSPEL_RESERV })
    .then((a) => { FS.appar = a && a.length ? a : FLERSPEL_RESERV; return FS.appar; })
    .catch(() => { FS.appar = FLERSPEL_RESERV; return FS.appar; });
}
// Apples ikon nedskalad en gång per storlek, med avfasade pixelhörn; null tills den laddats (eller utan nät)
function fsIkon(a, s) {
  if (!a || !a.ikon) return null;
  let e = FS.ikoner.get(a.ikon);
  if (!e) {
    e = { img: null, dukar: {} }; FS.ikoner.set(a.ikon, e);
    const im = new Image();
    im.onload = () => { e.img = im; };
    im.src = a.ikon;
  }
  if (!e.img) return null;
  if (!e.dukar[s]) {
    const c = document.createElement('canvas'); c.width = c.height = s;
    const x = c.getContext('2d'); x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high';
    x.drawImage(e.img, 0, 0, s, s);
    const k = s >= 32 ? [3, 2, 1] : s >= 16 ? [2, 1] : [1];
    k.forEach((w, y) => { x.clearRect(0, y, w, 1); x.clearRect(s - w, y, w, 1); x.clearRect(0, s - 1 - y, w, 1); x.clearRect(s - w, s - 1 - y, w, 1); });
    e.dukar[s] = c;
  }
  return e.dukar[s];
}
// typsnittet har bara versaler, siffror och några tecken
const fsNamn = (n) => String(n || '').toUpperCase().replace(/&/g, '+').normalize('NFD').replace(/([AO])̈/g, (m, b) => (b === 'A' ? 'Ä' : 'Ö')).replace(/Å/g, 'Å').replace(/É/g, 'É').replace(/[̀-ͯ]/g, '').replace(/[^A-Z0-9ÅÄÖÉ \-+!.:,?/%'()]/g, '');
const oppnaApp = (a) => { sfx('ok'); st8('flerspel_oppna'); try { window.open(a.url, '_blank'); } catch { location.href = a.url; } };
let fsBack = null;
function openFlerspel(back) {
  fsBack = back || fsBack;
  const bygg = () => {
    const appar = FS.appar || FLERSPEL_RESERV;
    const keep = G.state === 'flerspel' && G.menu ? G.menu.sel : 0;
    const items = appar.map((a) => ({ label: fsNamn(a.namn).slice(0, 34), app: a, img: (s) => fsIkon(a, s), ok: () => oppnaApp(a) }));
    items.push({ label: 'TILLBAKA', ok: () => { sfx('back'); fsBack(); } });
    G.menu = new Menu('FLER SPEL', items, { w: 230, back: () => fsBack(), rowH: 18 });
    G.menu.sel = Math.min(keep, items.length - 1); G.menu.fix();
    G.state = 'flerspel';
    layoutTouch();
  };
  bygg();
  hamtaFlerspel().then(() => { if (G.state === 'flerspel') bygg(); });
}
function drawFlerspel(t) {
  dimBg(0.55);
  const m = G.menu, r = m.draw(ctx, VW, VH, t, VW - 238, 6, 230);
  const { LW, LH, cx } = leftPanel(r, 170);
  drawText(ctx, 'FLER SPEL', cx, 14, { big: true, grad: GRAD.gold, align: 'c' });
  drawText(ctx, 'FRÅN 8BITCAT', cx, 26, { color: 0xd8d4e8, align: 'c' });
  const a = m.items[m.sel] && m.items[m.sel].app;
  if (!a) return;
  const s = 48, im = fsIkon(a, s), ix = cx - s / 2, iy = 40;
  rrect(ctx, ix - 2, iy - 2, s + 4, s + 4, 'rgba(6,4,14,0.6)', 4);
  if (im) ctx.drawImage(im, ix, iy);
  else { rrect(ctx, ix, iy, s, s, 'rgba(255,255,255,0.08)', 4); drawText(ctx, fsNamn(a.namn).slice(0, 1), cx, iy + 20, { big: true, scale: 1, grad: GRAD.gold, align: 'c' }); }
  let y = iy + s + 8;
  for (const l of wrap(fsNamn(a.namn), LW - 16).slice(0, 2)) { drawText(ctx, l, cx, y, { color: 0xffe080, align: 'c' }); y += 9; }
  if (a.genre) drawText(ctx, fsNamn(a.genre), cx, y + 1, { color: 0x9a94b0, align: 'c' });
  drawText(ctx, 'TRYCK FÖR ATT ÖPPNA APP STORE', cx, 8 + LH - 14, { color: 0x7ae06a, align: 'c' });
}
// rummets inbjudningsrader (värden)
function inviteItems() {
  return [
    { label: 'BJUD IN VÄNNER', value: () => (V.vanner.length ? V.vanner.length + ' ST' : 'INGA ÄN'), ok: async () => { if (!V.vanner.length) { sfx('deny'); toast('LÄGG TILL VÄNNER UNDER SPELA MED KOMPISAR', GRAD.gold); return; } sfx('ok'); const j = await bjud(V.vanner.map((v) => v.kod), NET.code, trackName(lobbyTrack())); toast(j ? `INBJUDAN SKICKAD TILL ${j.skickade ?? V.vanner.length} VÄNNER` : 'INBJUDAN GICK INTE FRAM', j ? GRAD.green : GRAD.red); }, info: () => 'ALLA DINA VÄNNER FÅR EN NOTIS' },
    { label: 'DELA LÄNK', ok: () => { sfx('ok'); shareInvite(); }, info: () => 'KOMPISEN FÅR APP STORE-LÄNKEN OCH RUMSKODEN' },
  ];
}
function drawFriends(t) {
  dimBg(0.55);
  const m = G.menu, r = m.draw(ctx, VW, VH, t, VW - 238, 6, 230);
  const { LW, LH, cx } = leftPanel(r, 170);
  const v = m.van || (m.items[m.sel] && m.items[m.sel].van);
  if (v) {
    drawText(ctx, String(v.namn).toUpperCase(), cx, 14, { big: true, grad: GRAD.gold, align: 'c' });
    drawText(ctx, v.rum ? `ÄR I RUM ${v.rum}` : v.inne ? 'SPELAR JUST NU' : 'INTE INNE', cx, 30, { color: v.inne ? 0x7ae06a : 0x9a94b0, align: 'c' });
    if (v.titel) drawText(ctx, titelTxt(v.titel), cx, 40, { color: 0xffd040, align: 'c' });
    drawFlame(cx - 2, 56);
    drawText(ctx, `VÄNSTREAK ${v.vanstreak || 0} DAGAR`, cx, 66, { big: true, grad: GRAD.fire, align: 'c' });
    wrap('KÖR ETT LOPP IHOP VARJE DAG. FRÅN DAG 3 FÅR NI BÅDA +10 % PENGAR PER DAG, UPP TILL +50 %.', LW - 16).forEach((l, k) => drawText(ctx, l, cx, 86 + k * 9, { color: 0xd8d4e8, align: 'c' }));
    return;
  }
  drawText(ctx, 'DIN VÄNKOD', cx, 14, { color: 0xd8d4e8, align: 'c' });
  drawText(ctx, V.kod || '------', cx, 24, { big: true, scale: 2, grad: GRAD.gold, align: 'c' });
  const inne = V.vanner.filter((x) => x.inne).length;
  drawText(ctx, V.online ? `${V.vanner.length} VÄNNER · ${inne} INNE NU` : 'INGEN KONTAKT MED SERVERN', cx, 50, { color: V.online ? 0x7ae06a : 0xff7060, align: 'c' });
  const tips = ['+25 % PENGAR NÄR EN KOMPIS ÄR I RUMMET.', 'SKICKA 300 KR TILL VARJE VÄN VARJE DAG.', 'VÄRVA EN VÄN: NÄR HEN VINNER SITT FÖRSTA GP FÅR NI BÅDA 100 GULD.', 'VECKANS GP: BÄSTA TID BLAND VÄNNERNA (TIDSJAKT).'];
  let y = 66;
  for (const tip of tips) for (const l of wrap(tip, LW - 16)) { drawText(ctx, l, cx, y, { color: 0xd8d4e8, align: 'c' }); y += 9; }
  if (!V.vanner.length) drawText(ctx, 'INGA VÄNNER ÄN – DELA INBJUDAN!', cx, 8 + LH - 14, { color: 0xffe080, align: 'c' });
}
// vänstreaken med vännerna i rummet (högst)
function roomStreak() {
  const codes = new Set((NET.role === 'host' ? NET.players.map((p) => p.cfg && p.cfg.kod) : NET.players.map((p) => p.kod)).filter(Boolean));
  return Math.max(0, ...V.vanner.filter((v) => codes.has(v.kod)).map((v) => v.vanstreak || 0));
}
// efter ett onlinelopp: berätta för servern vilka vänner man körde med (vänstreak)
function afterOnline() {
  const codes = (NET.role === 'host' ? NET.players.map((p) => p.cfg && p.cfg.kod) : NET.players.map((p) => p.kod)).filter((k) => k && k !== V.kod && V.vanner.some((v) => v.kod === k));
  if (codes.length) lopp(codes).then(() => lista());
}

// ---------- veckans GP ----------
const WEEK = { bana: null, vecka: null, rader: null, turn: null };
// ---------- s5: veckoturneringen – divisionerna Brons, Silver, Guld och Kung över alla spelare ----------
const DIV = { kung: { namn: 'KUNG', col: 0xffd040, guld: 40 }, guld: { namn: 'GULD', col: 0xf2c21c, guld: 20 }, silver: { namn: 'SILVER', col: 0xd0d8e8, guld: 10 }, brons: { namn: 'BRONS', col: 0xd08850, guld: 5 } };
const DIV_ORDER = ['brons', 'silver', 'guld', 'kung'];
const forraVeckan = () => isoWeek(new Date(Date.now() - 7 * 86400000));
// förra veckans division ger guld en gång (hämtas när Veckans GP öppnas och vid start)
async function turnBelon() {
  const v = forraVeckan();
  if (!V.kod || save.turnBelon?.[v]) return;
  const j = await turnering(weeklyTrack(v), v);
  if (!j) return;
  save.turnBelon = { ...(save.turnBelon || {}), [v]: j.div || '-' };
  if (j.div && DIV[j.div]) {
    addGuld(DIV[j.div].guld);
    toast(`VECKOTURNERINGEN: DIVISION ${DIV[j.div].namn} +${DIV[j.div].guld} GULD`, GRAD.gold, 5);
    st8('turnering_belon:' + j.div);
  }
  persist();
}
function drawTurn(LW, y0) {
  const T = WEEK.turn, cx = 8 + Math.round(LW / 2);
  ctx.fillStyle = 'rgba(106,100,136,0.5)'; ctx.fillRect(14, y0 - 4, LW - 12, 1);
  if (!T) { drawText(ctx, V.kod ? 'VÄRLDEN: HÄMTAR…' : 'VÄRLDEN: INGEN KONTAKT', cx, y0, { color: 0x9a94b0, align: 'c' }); return; }
  if (!T.plats) drawText(ctx, `VÄRLDEN: ${T.antal} FÖRARE · KÖR FÖR ATT FÅ EN DIVISION`, cx, y0, { color: 0xd8d4e8, align: 'c' });
  else {
    const d = DIV[T.div], txt = `VÄRLDEN: ${ordinal(T.plats)} AV ${T.antal} · DIVISION ${d.namn}`;
    drawText(ctx, txt, cx, y0, { color: d.col, align: 'c' });
    const nasta = DIV_ORDER[DIV_ORDER.indexOf(T.div) + 1];
    if (nasta && T.gransar?.[nasta]) drawText(ctx, `${DIV[nasta].namn} KRÄVER ${fmtTime(T.gransar[nasta] / 1000)}`, cx, y0 + 10, { color: 0xd8d4e8, align: 'c' });
    else drawText(ctx, 'DU ÄR BÄST I VÄRLDEN DEN HÄR VECKAN!', cx, y0 + 10, { color: 0xffe080, align: 'c' });
  }
  drawText(ctx, 'BELÖNING PÅ MÅNDAG: BRONS 5 · SILVER 10 · GULD 20 · KUNG 40 GULD', cx, y0 + 20, { color: 0x9a94b0, align: 'c' });
}
function openWeekly() {
  WEEK.bana = weeklyTrack(); WEEK.vecka = isoWeek(); WEEK.rader = null; WEEK.turn = null;
  topplista(WEEK.bana, WEEK.vecka).then((r) => { WEEK.rader = r || []; });
  turnering(WEEK.bana, WEEK.vecka).then((j) => { WEEK.turn = j; });
  turnBelon();
  st8('turnering_oppnad');
  const back = () => { sfx('back'); G.menu = timeMenu(); G.state = 'sub'; };
  G.menu = new Menu('VECKANS GP', [
    { label: 'KÖR!', value: () => trackName(WEEK.bana), ok: () => { sfx('ok'); startRace({ track: WEEK.bana, laps: 5, mode: 'time', opponents: [], prizeMul: 0, weekly: WEEK.vecka }); } },
    { label: 'TILLBAKA', ok: back },
  ], { w: 220, back });
  G.state = 'weekly';
}
function drawWeekly(t) {
  dimBg(0.55);
  const r = G.menu.draw(ctx, VW, VH, t, VW - 228, 6, 220);
  const { LW, LH, cx } = leftPanel(r, 196);
  const y0 = 8 + LH - 32;
  drawTurn(LW, y0);
  drawText(ctx, trackName(WEEK.bana), cx, 14, { big: true, grad: GRAD.gold, align: 'c' });
  drawText(ctx, `VECKA ${WEEK.vecka.split('W')[1]} · NOLLAS PÅ MÅNDAG · DITT REKORD ${fmtTime(save.records[WEEK.bana])}`, cx, 28, { color: 0xd8d4e8, align: 'c' });
  if (!WEEK.rader) { drawText(ctx, 'HÄMTAR TOPPLISTAN…', cx, 60, { color: 0x9a94b0, align: 'c' }); return; }
  // s5: har ingen vän kört visas världens bästa i stället
  const lista = WEEK.rader.length ? WEEK.rader : (WEEK.turn?.topp || []);
  if (!lista.length) { drawText(ctx, 'INGEN HAR KÖRT ÄN – BLI FÖRST!', cx, 60, { color: 0xffe080, align: 'c' }); return; }
  if (!WEEK.rader.length) drawText(ctx, 'VÄRLDENS BÄSTA DEN HÄR VECKAN', cx, 36, { color: 0x9a94b0, align: 'c' });
  const best = lista[0].tid;
  lista.slice(0, Math.max(3, Math.floor((y0 - 8 - 44) / 12))).forEach((x, k) => {
    const y = 44 + k * 12, bw = Math.round((LW - 90) * Math.max(0.2, best / x.tid));
    if (x.du) { ctx.fillStyle = 'rgba(200,38,46,0.6)'; ctx.fillRect(14, y - 2, LW - 12, 10); }
    drawText(ctx, String(k + 1), 22, y, { color: k === 0 ? 0xffd040 : 0xffffff, align: 'r' });
    ctx.fillStyle = x.du ? '#ffcc33' : '#4fb6e8'; ctx.fillRect(28, y, bw, 5);
    drawText(ctx, (x.du ? 'DU' : String(x.namn)).toUpperCase().slice(0, 12), 30, y - 1, { color: 0xffffff });
    drawText(ctx, fmtTime(x.tid / 1000), 8 + LW - 6, y, { color: 0xffe080, align: 'r' });
  });
}

// ---------- ny bil ----------
function drawNewCar(t) {
  const id = G.results.newCar;
  dimBg(0.7);
  const W = Math.min(VW - 16, 360), X = Math.round(VW / 2 - W / 2);
  panel(ctx, X, 10, W, VH - 20);
  if (((t * 3) | 0) % 2) drawText(ctx, 'NY BIL!', VW / 2, 18, { big: true, scale: 3, grad: GRAD.fire, align: 'c' });
  drawText(ctx, `DU VANN ${G.results.cup.name}`, VW / 2, 50, { color: 0xffffff, align: 'c' });
  spinCar(id, VW / 2, Math.round(VH * 0.45), t);
  drawText(ctx, CARS[id].name.toUpperCase(), VW / 2, Math.round(VH * 0.45) + 40, { big: true, scale: 2, grad: GRAD.gold, align: 'c' });
  drawText(ctx, CARS[id].desc.toUpperCase(), VW / 2, Math.round(VH * 0.45) + 62, { color: 0xd8d4e8, align: 'c' });
  const nx = GPS[gpIndex(G.results.cup.id) + 1];
  if (nx) drawText(ctx, `NÄSTA: ${nx.name} – ${CARS[nx.car].name.toUpperCase()}`, VW / 2, VH - 34, { color: 0xffe080, align: 'c' });
  if (((t * 2) | 0) % 2) drawText(ctx, input.touch ? 'TRYCK FÖR ATT FORTSÄTTA' : 'TRYCK ENTER', VW / 2, VH - 20, { color: 0xffffff, align: 'c' });
}

// ---------- notiser i inställningarna ----------
function notisMenu() {
  const N = save.settings.notis;
  const tog = (k, after) => ({ value: () => (N[k] ? 'PÅ' : 'AV'), ok: () => { N[k] = !N[k]; persist(); if (after) after(N[k]); }, left: () => { N[k] = !N[k]; persist(); if (after) after(N[k]); }, right: () => { N[k] = !N[k]; persist(); if (after) after(N[k]); } });
  const back = () => { G.menu = settingsMenu(); };
  return new Menu('NOTISER', [
    { label: 'STREAK OCH DAGBONUS', ...tog('streak'), info: () => 'PÅMINNER INNAN STREAKEN BRINNER UT' },
    { label: 'GRAND PRIX OCH GARAGE', ...tog('gp'), info: () => 'HALVKÖRDA GP, BILAR DU HAR RÅD MED, PASSET' },
    { label: 'KOM TILLBAKA', ...tog('tillbaka'), info: () => 'EFTER 3, 7 OCH 14 DAGAR – SEN INTE MER' },
    { label: 'VÄNNER', ...tog('vanner', setFriendPush), info: () => 'INBJUDNINGAR, PRESENTER OCH SLAGNA REKORD' },
    { label: 'TILLBAKA', ok: back },
  ], { w: 250, back, rowH: 14 });
}

// ---------- tjänster: vänner, butik, notiser och länkar ----------
let pendingOpen = null;
function startServices() {
  const q = parseLink(location.href);
  if (q.van && !save.vanKod) { save.vervadAv = q.van; persist(); }
  startVanner({ namn: myName, rum: () => (NET.role === 'host' ? NET.code : null) }).then(() => { setTimeout(() => turnBelon().catch(() => {}), 4000); if (q.van && q.van !== V.kod) laggTill(q.van).then((v) => v && toast(`${v.namn} ÄR NU DIN VÄN!`, GRAD.green)); }).catch(() => {});
  startShop((k) => { toast(k ? PRODUCTS[k].name + ' ÄR KLART!' : 'KÖPEN ÄR ÅTERSTÄLLDA', GRAD.green); });
  startNotiser(openFromNotis);
  try { window.Capacitor?.Plugins?.App?.addListener?.('appUrlOpen', (e) => { const l = parseLink(e && e.url); if (l.van && l.van !== V.kod) laggTill(l.van); if (l.rum) openFromNotis({ typ: 'bjud', rum: l.rum }); else if (l.mars) openFromNotis({ open: 'gp' }); }); } catch { /* webben */ }
  if (q.rum) openFromNotis({ typ: 'bjud', rum: q.rum });
  try { window.Capacitor?.Plugins?.App?.getLaunchUrl?.().then((r) => { const l = parseLink(r && r.url); if (l.van && l.van !== V.kod) laggTill(l.van); if (l.rum) openFromNotis({ typ: 'bjud', rum: l.rum }); }).catch(() => {}); } catch { /* webben */ }
  if (pendingOpen) { const p = pendingOpen; pendingOpen = null; openFromNotis(p); }
  document.addEventListener('visibilitychange', () => { if (!document.hidden && (G.state === 'menu' || G.state === 'title')) { if (openDaily()) G.state = 'daily'; } });
}
function parseLink(url) {
  const s = String(url || '');
  const rum = (s.match(/[?&/]rum[=/]([A-Za-z]{4})\b/) || [])[1], van = (s.match(/[?&]van=([A-Za-z0-9]{6})\b/) || [])[1];
  return { rum: rum && rum.toUpperCase(), van: van && van.toUpperCase(), mars: /^kurvkungen:\/\/(mars|gp)\b/i.test(s) };
}
// ett tryck på en notis eller en länk
function openFromNotis(d) {
  if (!d) return;
  if (G.state === 'boot' || G.state === 'loading' || !G.world) { pendingOpen = d; return; }
  if (G.state === 'race' || NET.inRace) return;
  if (d.typ === 'bjud' && d.rum) { if (NET.role) leaveOnline(); joinRoom(String(d.rum).toUpperCase()); return; }
  if (d.typ === 'rekord' && d.bana) { const base = String(d.bana).replace(/_r|_n/g, ''); qTrack = Math.max(0, BASE_TRACKS.indexOf(base)); qRev = /_r/.test(d.bana); qNight = /_n/.test(d.bana); G.menu = timeMenu(); G.state = 'sub'; toast('SLÅ TIDEN PÅ ' + trackName(d.bana), GRAD.gold); return; }
  if (d.typ === 'vecka') { openWeekly(); return; }
  if (d.typ && !d.open) { openFriends(); return; }
  const o = d.open;
  if (o === 'snabb') { G.menu = quickMenu(); G.state = 'sub'; }
  else if (o === 'gp') openLadder();
  else if (o === 'garage') openGarage(() => go('menu'));
  else if (o === 'pass') openPass(backToMain);
  else if (o === 'bonus' || o === 'meny') { if (!openDaily()) backToMain(); }
}
// presenter och värvningsguld från brevlådan
let mailT = 0;
function pumpMail() {
  if (G.state === 'race' || (mailT += 1) % 30) return;
  for (const b of taBrev()) {
    if (b.typ === 'guld') { addGuld(b.belopp); toast(b.varfor === 'vervning' ? `VÄRVNINGSBONUS +${b.belopp} GULD!` : `${b.namn || 'EN VÄN'} GAV DIG ${b.belopp} GULD`, GRAD.gold); }
    else { save.money += b.belopp; persist(); toast(`${b.namn || 'EN VÄN'} SKICKADE ${b.belopp} KR`, GRAD.green); }
  }
}

// ---------- paus ----------
// u7: FORTSÄTT, STARTA OM, PEKSTYRNING (byt styrning mitt i loppet) och AVSLUTA – utan den dubbla TILLBAKA-knappen
function pauseMenu() {
  const back = () => { G.state = 'race'; layoutTouch(); };
  const styr = input.touch ? [{ label: 'PEKSTYRNING', value: () => TOUCH_NAMES[touchKey()], ok: () => cycTouch(1), left: () => cycTouch(-1), right: () => cycTouch(1), info: () => TOUCH_INFO[touchKey()] }] : [];
  if (G.cfg && G.cfg.f1 && !NET.role) return new Menu('PAUS', [
    { label: 'FORTSÄTT', ok: () => { sfx('ok'); back(); } },
    { label: G.cfg.quali ? 'GÖR OM KVALET' : 'STARTA OM', ok: () => { sfx('ok'); startRace(G.cfg); } },
    G.cfg.quali ? { label: 'AVSLUTA KVALET', ok: () => { sfx('ok'); showResults(); }, info: () => 'BÄSTA VARVET HITTILLS RÄKNAS' }
      : { label: 'AVSLUTA LOPPET', ok: () => { sfx('back'); st8('lopp_avbrutet:f1'); gpBack(); }, info: () => (G.cfg.gp.season ? 'LOPPET RÄKNAS INTE – DU KÖR DET IGEN' : '') },
    ...styr,
  ], { w: 230, back, noBack: true });
  if (NET.role) return new Menu('ONLINE', [
    { label: 'FORTSÄTT', ok: () => { sfx('ok'); G.state = 'race'; layoutTouch(); } },
    { label: 'LÄMNA LOPPET', ok: () => { sfx('back'); leaveOnline(); } },
  ], { w: 170, back: () => { G.state = 'race'; layoutTouch(); }, noBack: true });
  return new Menu('PAUS', [
    { label: 'FORTSÄTT', ok: () => { sfx('ok'); G.state = 'race'; layoutTouch(); } },
    { label: 'STARTA OM', ok: () => { sfx('ok'); startRace(G.cfg); } },
    ...styr,
    { label: 'AVSLUTA LOPPET', ok: () => { sfx('back'); st8(`lopp_avbrutet:${save.loppN ? 'lopp' : 'forsta'}`); stopEngines(); if (G.cfg.champ) { preRaceAfterQuit(); } else afterRace(); } },
  ], { w: 230, back: () => { G.state = 'race'; layoutTouch(); }, noBack: true });
}
function preRaceAfterQuit() { startAttract(); preRace(); startMusic('menu'); }

// ---------- titel ----------
// titeln KURVKUNGEN (vunnen i Kungens GP) heter KURVORNAS KUNG på andra språk – spelets namn KURVKUNGEN översätts där till PIXEL KART
const titelTxt = (x) => (x === 'KURVKUNGEN' && LANG !== 'sv' ? 'KURVORNAS KUNG' : x);
function drawTitle(t) {
  dimBg(0.25);
  const y = Math.round(VH * 0.24);
  const wob = Math.round(Math.sin(t * 2) * 2);
  drawText(ctx, 'KURVKUNGEN', VW / 2, y + wob, { big: true, scale: 5, grad: GRAD.fire, align: 'c' });
  drawText(ctx, 'ISOMETRISK PIXELRACING MED VAPEN', VW / 2, y + 44, { color: 0xfff2c0, align: 'c' });
  // m1: raden syns alltid och skiftar mellan vitt och guld, så att ingen väntar på att något ska hända
  drawText(ctx, input.touch ? 'TRYCK FÖR ATT STARTA' : 'TRYCK ENTER', VW / 2, VH * 0.62 + (((t * 2) | 0) % 2 ? 0 : 1), { big: true, grad: ((t * 2) | 0) % 2 ? GRAD.white : GRAD.gold, align: 'c' });
  const help = input.touch ? (input.touchMode === 'peka' ? 'DRA DIT DU VILL KÖRA · DRA BAKÅT = BACKA' : input.touchMode === 'dra' ? 'HÅLL FINGRET = GAS · DRA I SIDLED = STYR · SLÄPP = BROMS' : 'STYR MED KNAPPARNA · BILEN GASAR SJÄLV (AUTOGAS)') : 'PILAR = KÖR · MELLANSLAG = SKJUT · Z = BAKVAPEN · SHIFT = NITRO · T = TUTA · R = TILLBAKA';
  drawText(ctx, help, VW / 2, VH - 26, { color: 0xd8d4e8, align: 'c' });
  drawText(ctx, 'V' + VERSION, VW - 4, VH - 10, { color: 0x9a94b0, align: 'r' });
}
function dimBg(a) { ctx.fillStyle = `rgba(14,10,30,${a})`; ctx.fillRect(-SAFE.l, 0, VW + SAFE.l + SAFE.r, VH); }

// ---------- kamera ----------
function updateCam(dt, car) {
  const c = G.cam;
  const look = 0.34, tx = car.x + car.vx * look, ty = car.y + car.vy * look;
  const k = 1 - Math.exp(-dt * 4.5);
  c.x += (tx - c.x) * k; c.y += (ty - c.y) * k; c.z += (car.z - c.z) * (1 - Math.exp(-dt * 3));
  if (c.shake > 0) { c.shake -= dt; c.shx = Math.round((Math.random() - 0.5) * 4 * Math.min(1, c.shake * 4)); c.shy = Math.round((Math.random() - 0.5) * 3 * Math.min(1, c.shake * 4)); }
  else c.shx = c.shy = 0;
}

// ---------- loopen ----------
let last = performance.now();
const FAST = +(Q.get('fast') || 1);
function frame(now) {
  requestAnimationFrame(frame);
  const f0 = performance.now();
  frameBody(now);
  const ms = performance.now() - f0;
  G.ms = G.ms ? G.ms * 0.95 + ms * 0.05 : ms; G.msMax = Math.max((G.msMax || 0) * 0.995, ms);
  if (Q.has('fps')) { sctx.fillStyle = '#000'; sctx.fillRect(0, 0, 160, 22); sctx.fillStyle = '#0f0'; sctx.font = '14px monospace'; sctx.fillText(`${G.ms.toFixed(1)} ms (max ${G.msMax.toFixed(0)})`, 4, 16); }
}
function frameBody(now) {
  let dt = Math.min(0.05, (now - last) / 1000); last = now;
  G.t += dt;
  const t = G.t;
  const acts = pollActions();
  if (acts.length) initAudio();
  for (const a of acts) handle(a);
  ctx.imageSmoothingEnabled = false;
  const R = G.race;
  if (G.state === 'boot' || G.state === 'loading') {
    if (R && G.state === 'loading' && G.world && G.world.ready && R.world === G.world) { /* laddar */ }
    ctx.fillStyle = '#100c1e'; ctx.fillRect(0, 0, VW, VH);
    drawText(ctx, 'KURVKUNGEN', VW / 2, VH * 0.3, { big: true, scale: 3, grad: GRAD.fire, align: 'c' });
    drawText(ctx, G.msg, VW / 2, VH * 0.55, { big: true, grad: GRAD.gold, align: 'c' });
    const bw = 160; ctx.fillStyle = '#2a2640'; ctx.fillRect(VW / 2 - bw / 2, VH * 0.66, bw, 4);
    const p = G.state === 'boot' ? (G.world ? 1 : (t * 0.6) % 1) : G.loadP;
    ctx.fillStyle = '#f2c21c'; ctx.fillRect(VW / 2 - bw / 2, VH * 0.66, Math.round(bw * p), 4);
  } else if (R) {
    const racing = G.state === 'race' || (G.state === 'pause' && NET.role && R.mode !== 'attract');
    const steps = racing || R.mode === 'attract' ? (Q.has('fast') ? FAST : 1) : 0;
    if (G.state === 'race' && R.player && !R.player.ai) driveInput(R.player.inp, R.player, R.phase === 'race');
    if (R.player && R.mode !== 'attract') {   // m10: pil mot vägen när bilen varit utanför banan en stund
      const Pl = R.player, ute = G.state === 'race' && R.phase === 'race' && !Pl.finished && Pl.wreckT <= 0 && !['road', 'shoulder', 'hover'].includes(Pl.surf) && Math.abs(Pl.d) > Pl.hw + 4;
      G.uteT = ute ? (G.uteT || 0) + dt : 0; R.vagPil = G.uteT > 1.2;
      if (G.spokeRec) spokeTick(R, Pl);
      // s4: rivalen hånar dig när GO! har slocknat
      if (!R.rivalSagt && R.raceTime > 1.5 && G.cfg?.champ && rivalNamn()) { R.rivalSagt = true; G.hud.say(`${rivalNamn().toUpperCase()}: «${tr(RIVAL_START[(save.champ.race || 0) % RIVAL_START.length])}»`, 3.5, GRAD.fire, false); }
    }
    if (G.vapen && R.player && R.player.inp[G.vapen] && R.phase === 'race' && !G.vapenKlar) { G.vapenKlar = true; st8en('vapen_lart:' + G.vapen); }
    if (R.mirror && NET.mirror) {
      NET.mirror.update(dt); NET.mirror.tickProps(dt);
      NET.sendT -= dt;
      if (NET.sendT <= 0 && G.state === 'race') { const i = R.player.inp; NET.client.send({ t: 'i', s: +i.steer.toFixed(2), g: i.gas, b: i.brake, f: i.fire ? 1 : 0, r: i.rear ? 1 : 0, n: i.nitro ? 1 : 0 }); NET.sendT = 0.033; }
    } else for (let k = 0; k < steps; k++) R.update(dt);
    if (NET.role === 'host' && R.mode !== 'attract' && (G.state === 'race' || G.state === 'pause' || G.state === 'results')) { NET.snapT -= dt; if (NET.snapT <= 0) { NET.host.broadcast(snapshot(R)); NET.snapT = 0.05; } }
    // kamera
    let target = R.player;
    if (R.mode === 'attract') {
      G.followT += dt;
      if (!G.follow || G.followT > 14 || G.follow.wreckT > 0) { const cs = R.cars.filter((c) => c.wreckT <= 0); G.follow = G.followT > 14 ? cs[(Math.random() * cs.length) | 0] : R.leader; G.followT = 0; }
      target = G.follow;
    }
    // a3: kameran stannar en halv sekund vid målgången
    if (target && !(target === R.player && R.player.finished && R.raceTime - R.player.finishTime < 0.5)) updateCam(dt, target);
    G.world.request(G.cam.x - G.cam.y, (G.cam.x + G.cam.y) / 2 - G.cam.z);
    drawRace(ctx, R, G.cam, VW, VH, t);
    G.hud.update(dt);
    if (G.state === 'race' || G.state === 'pause') {
      // HUD:en innanför den säkra zonen, så att placering, skada och fart inte hamnar i hörnen eller under ön
      ctx.save(); ctx.translate(SAFE.l, 0);
      try { G.hud.draw(ctx, VW - SAFE.l - SAFE.r, VH - SAFE.b, t, R.player); } finally { ctx.restore(); }
    }
    // motorljud
    if (racing && R.player && audio.ready) {
      const P = R.player;
      engineSet(0, P.speed / P.st.vmax, P.inp.gas > 0 && R.phase !== 'countdown' ? 1 : R.phase === 'countdown' && P.inp.gas > 0 ? 1 : 0, P.air ? 0 : P.slip, P.nitroT > 0, P.wreckT > 0 || P.sinkT > 0 ? 0 : 1, !!R.f1);
      let best = null, bd = 1e9;
      for (const c of R.cars) if (c !== P) { const d = Math.hypot(c.x - P.x, c.y - P.y); if (d < bd) { bd = d; best = c; } }
      if (best) engineSet(1, best.speed / best.st.vmax, best.inp.gas > 0, best.slip, best.nitroT > 0, Math.max(0, 1 - bd / 260), !!R.f1);
    }
    // menyerna ritas innanför den säkra zonen (notch/hemindikator); loppet och pekknapparna utanför
    const fullVW = VW, inset = G.state !== 'race';
    if (inset) { ctx.save(); ctx.translate(SAFE.l, 0); SAFE.ox = SAFE.l; VW = fullVW - SAFE.l - SAFE.r; }
    try { drawUI(t, dt); drawFade(dt); } finally { if (inset) { VW = fullVW; ctx.restore(); SAFE.ox = 0; } }
    drawTouch();
    if (G.state === 'race' && G.coach && R.time < 9 && R.mode !== 'attract') drawCoach(t, R.time);
    if (G.state === 'race' && G.coach && R.mode !== 'attract' && !R.player?.finished) drawVapenTips(t, R.time);
    if (G.state === 'race' && !G.coach) drawStjMal(t);
    pumpMail();
  }
  sctx.imageSmoothingEnabled = false;
  sctx.fillStyle = '#000'; if (OXs || OYs) sctx.fillRect(0, 0, canvas.width, canvas.height);
  sctx.drawImage(view, OXs, OYs, VW * S, VH * S);
}
// kort toning när man byter skärm eller meny (inte i loppet)
const fade = { key: null, a: 0 };
function drawFade(dt) {
  const key = G.state === 'race' ? null : G.state + '|' + (G.menu ? G.menu.title || G.menu.hub || '' : '') + '|' + (G.menu && G.menu.items ? G.menu.items.length : 0);
  if (key !== fade.key) { if (fade.key && key) fade.a = 1; fade.key = key; }
  if (fade.a <= 0) return;
  ctx.fillStyle = `rgba(14,10,30,${(fade.a * 0.55).toFixed(3)})`; ctx.fillRect(-SAFE.l, 0, VW + SAFE.l + SAFE.r, VH);
  fade.a -= dt * 8;
}
function drawUI(t, dt) {
  {
    if (G.state === 'title') drawTitle(t);
    else if (G.state === 'menu' && G.menu instanceof Grid) { drawHub(t); drawGuide(t); }
    else if (G.state === 'menu' || G.state === 'sub') { dimBg(0.5); ctx.fillStyle = 'rgba(14,10,30,0.45)'; ctx.fillRect(-60, 0, VW + 120, 24); drawTopBar(VW - 6); G.menu.draw(ctx, VW, VH, t, null, null, null, 26); }
    else if (G.state === 'ladder') drawLadder(t);
    else if (G.state === 'daily') drawDaily(t);
    else if (G.state === 'shop') drawShop(t);
    else if (G.state === 'pass') drawPass(t);
    else if (G.state === 'vanner') drawFriends(t);
    else if (G.state === 'flerspel') drawFlerspel(t);
    else if (G.state === 'weekly') drawWeekly(t);
    else if (G.state === 'garage') drawGarage(t);
    else if (G.state === 'gp') drawGP(t);
    else if (G.state === 'pause') { dimBg(0.5); G.menu.draw(ctx, VW, VH, t); }
    else if (G.state === 'results' || G.state === 'standings') drawResults(t);
    else if (G.state === 'lobby') drawLobby(t);
    else if (G.state === 'code') drawCode(t);
    if (G.state !== 'race') drawToasts(dt);
  }
}

function handle(a) {
  // tryck i menyerna räknas i den säkra zonens koordinater
  if (a && a.tap && G.state !== 'race' && SAFE.l) a = { tap: [a.tap[0] - SAFE.l, a.tap[1]] };
  if (G.state === 'race' && a === 'back') a = 'pause'; // Esc pausar loppet
  if (G.state === 'code') { codeAction(a); return; }
  if (a === 'music') { toggleMusic(); return; }
  const st = G.state;
  if (st === 'title') { if (a === 'ok' || (a && a.tap)) { sfx('ok'); if (!openDaily()) { backToMain(); } } return; }
  if (st === 'code') { codeAction(a); return; }
  if (st === 'lobby') { if (a !== 'pause') G.menu.action(a); return; }
  if (guideHandle(a)) return;
  if (MENU_STATES.has(st)) { if (a === 'pause' && st === 'pause') { G.state = 'race'; layoutTouch(); return; } if (a !== 'pause') G.menu.action(a); return; }
  if (st === 'race' && G.race.f1) {
    const tr2 = G.hud?.tabR;   // m18: tryck på tidtabellen växlar mellan fem förare och alla
    if (a && a.tap && tr2) { const x = a.tap[0] - SAFE.l, y = a.tap[1]; if (x >= tr2.x - 4 && x <= tr2.x + tr2.w + 4 && y >= tr2.y - 4 && y <= tr2.y + tr2.h + 4) { G.hud.f1Full = !G.hud.f1Full; sfx('ok'); return; } }
    const P = G.race.player;
    if (P && !P.ai && G.race.mode === 'time' && (a === 'box' || a === 'tyre' || /^tyre[123]$/.test(a))) { sfx('deny'); G.hud.say('KVAL – DEPÅN ÖPPNAR FÖRST I LOPPET', 2, GRAD.gold, false); return; }
    if (!P || P.ai || G.race.mode === 'time') { if (a !== 'pause' && a !== 'reset') return; }
    else if (a === 'box') { if (!P.pitPhase && !P.finished) { if (NET.role === 'guest') NET.client.send({ t: 'box' }); P.boxing = !P.boxing; sfx(P.boxing ? 'ok' : 'back'); G.hud.say(P.boxing ? 'BOXA, BOXA!' : 'STANNA UTE', 1.4, P.boxing ? GRAD.gold : GRAD.white, false); } return; }
    else if (a === 'tyre' || /^tyre[123]$/.test(a)) {
      P.nextTyre = a === 'tyre' ? COMPOUND_ORDER[(COMPOUND_ORDER.indexOf(P.nextTyre) + 1) % 3] : COMPOUND_ORDER[+a[4] - 1];
      if (NET.role === 'guest') NET.client.send({ t: 'tyre', c: P.nextTyre });
      sfx('menu'); G.hud.say('NÄSTA DÄCK: ' + COMPOUNDS[P.nextTyre].name, 1.2, GRAD.white, false); return;
    }
  }
  if (st === 'race' && a === 'horn') { const P = G.race.player; if (P && P.st.horn) { sfx('horn'); if (NET.role === 'guest') NET.client.send({ t: 'h' }); else G.race.animals.scare(P.x, P.y, 160); } return; }
  if (st === 'race' && NET.role === 'guest' && a === 'reset') { NET.client.send({ t: 'reset' }); return; }
  if (st === 'race') { if (a === 'reset' && G.race.player && G.race.phase === 'race' && G.race.player.wreckT <= 0) { G.race.respawn(G.race.player); return; } if (a === 'pause') { G.menu = pauseMenu(); G.state = 'pause'; layoutTouch(); stopEnginesQuiet(); } return; }
  if (st === 'results' || st === 'standings') { if (a === 'ok' || (a && a.tap)) resultsTap(a); }
}
function stopEnginesQuiet() { engineSet(0, 0, 0, 0, false, 0); engineSet(1, 0, 0, 0, false, 0); }

// inställningar
if (save.settings.music === false) setMusic(false);
if (save.settings.sfx === false) setSfx(false);
// spaken är nytt standardval (2026-12-17); den som själv valt DRA eller KNAPPAR behåller sitt val
{ const k = save.settings.touch || 'peka'; input.touchMode = k === 'peka' || k === 'dra' ? k : 'knappar'; input.autoGas = k === 'auto'; }
if ('ontouchstart' in window && navigator.maxTouchPoints > 0) { input.touch = true; input.lastDevice = 'touch'; }

// ---------- resultat-tillstånd i ritningen ----------
G.go = go;
boot().catch((e) => { console.error(e); G.msg = 'FEL: ' + e.message; });
requestAnimationFrame(frame);

// testkrokar
window.KK = { G, handle, openFlerspel, shareInvite, FS, startRace, CUPS, save, NET, hostRoom, joinRoom, hostStart, startGP, gpGrid, gpField, lapEstimate, f1Stats, teamById, openLadder, openShop, openPass, openFriends, openWeekly, openDaily, openCode, openGarage, startChamp, preRace, makeOpponents, backToMain, V, GPS, toast, notisMenu, settingsMenu, quickMenu, SAFE, setTouch, segerBild, stjRakna, stjMal, rivalSlut };
void onlineMenu; void SHOP_LEGENDS; void dayKey; void payGuld; void carGP; void notisApp; void CAR_ORDER;
void THEMES; void TRACKS; void carSprite; void tw; void stopMusic; void REAR;
