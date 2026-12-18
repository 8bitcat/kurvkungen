// Progressionen (Carl 2026-12-10: «vinner ny bil efter att man har vunnit ett grandprix … lås ner bilarna … drivet av
// pengar och vinster … streaks»). Plan: https://claude.ai/artifact/5CaHdLSN3mpdpaimzM8UB2
//   • Grand Prix-stegen: 14 GP (13–14 på Mars sedan 1.2). Etta totalt vinner GP:ts bil, topp 3 öppnar nästa GP. Bilen kan köpas för KR när GP:t är öppet.
//   • Två valutor: KR (lopp) och guld (köp, streak, vänner). Guld växlas till KR, aldrig tvärtom.
//   • Legendbilar: samma värden som sin modell, bara utseende (man betalar aldrig för att vinna mot kompisar).
//   • Dagbonus + streak med frysning, Kungapasset (säsong om 4 veckor), dubbla pengar, dagens första vinst ×2.
import { save, persist } from './save.js?v=7';
import { CARS, CAR_ORDER, MARS_PATTERNS, MARS_BONUS } from './cars.js?v=7';
import { trackName } from './tracks.js?v=7';

// ---------- Grand Prix-stegen ----------
// samma form som de gamla cuperna (ui.js CUPS) så att mästerskapskoden i main.js kan köra dem
// Carl 17 dec: «för svårt att svänga … kan vi vända på första banan». Sjöviken framlänges startar med bilen på väg
// nedåt mot kameran (hela första sjättedelen), där styrningen känns spegelvänd. Baklänges kör man uppåt, bort från kameran.
// Samma för Höstgården och Palmön. Första GP:t kör därför alla tre baklänges, och framlänges-varianterna flyttade till GP 2 och 3.
export const GPS = [
  { id: 'gp1', name: 'SJÖVIKENS GP', tracks: ['sjoviken_r', 'hostgarden_r', 'palmon_r'], car: 'traktorn', prize: 1, skill: [0.15, 0.45], laps: 3, cars: 5, models: ['bubblan', 'pirat', 'komet', 'traktorn', 'pirat'], upg: 0 },
  { id: 'gp2', name: 'HÖSTGÅRDENS GP', tracks: ['hostgarden', 'kanjonen', 'sjoviken'], car: 'komet', prize: 1.25, skill: [0.22, 0.52], laps: 3, cars: 5, models: ['pirat', 'traktorn', 'komet', 'bubblan', 'buffel'], upg: 0 },
  { id: 'gp3', name: 'KANJONENS GP', tracks: ['kanjonen_r', 'fjallet', 'palmon'], car: 'buffel', prize: 1.5, skill: [0.3, 0.6], laps: 3, cars: 6, models: ['komet', 'buffel', 'pirat', 'traktorn', 'komet'], upg: 1 },
  { id: 'gp4', name: 'HAMNSTADENS GP', tracks: ['hamnstaden', 'hamnstaden_r', 'sjoviken_n'], car: 'polisen', prize: 1.8, skill: [0.36, 0.66], laps: 3, cars: 6, models: ['komet', 'buffel', 'polisen', 'muskel', 'skolbussen'], upg: 1 },
  { id: 'gp5', name: 'PALMÖNS GP', tracks: ['palmon', 'hostgarden_n', 'kanjonen_n'], car: 'skolbussen', prize: 2.1, skill: [0.42, 0.72], laps: 3, cars: 6, models: ['polisen', 'skolbussen', 'buffel', 'muskel', 'komet'], upg: 1 },
  { id: 'gp6', name: 'FJÄLLETS GP', tracks: ['fjallet', 'fjallet_r', 'hamnstaden_n'], car: 'muskel', prize: 2.4, skill: [0.48, 0.78], laps: 3, cars: 6, models: ['muskel', 'polisen', 'skolbussen', 'monstret', 'buffel'], upg: 2 },
  { id: 'gp7', name: 'VULKANENS GP', tracks: ['vulkanen', 'vulkanen_r', 'palmon_n'], car: 'monstret', prize: 2.8, skill: [0.54, 0.84], laps: 3, cars: 6, models: ['muskel', 'monstret', 'raket', 'svavaren', 'polisen'], upg: 2 },
  { id: 'gp8', name: 'NATTENS GP', tracks: ['sjoviken_r_n', 'fjallet_n', 'vulkanen_n'], car: 'svavaren', prize: 3.2, skill: [0.6, 0.88], laps: 3, cars: 7, models: ['monstret', 'svavaren', 'raket', 'muskel', 'polisen'], upg: 2 },
  { id: 'gp9', name: 'MÅNENS GP', tracks: ['manbasen', 'manbasen_r', 'kanjonen_r_n'], car: 'raket', prize: 3.6, skill: [0.66, 0.92], laps: 3, cars: 7, models: ['raket', 'svavaren', 'monstret', 'muskel', 'formeln'], upg: 3 },
  { id: 'gp10', name: 'KUNGSRINGENS GP', tracks: ['hamnstaden_r_n', 'sjoviken_r', 'fjallet_r_n'], car: 'formeln', prize: 4, skill: [0.7, 0.96], laps: 4, cars: 7, models: ['raket', 'formeln', 'svavaren', 'muskel', 'monstret'], upg: 3 },
  { id: 'gp11', name: 'KAOS-GP', tracks: ['hostgarden_n', 'manbasen_n', 'vulkanen_r', 'palmon_r_n'], car: 'pansarvagn', prize: 4.5, skill: [0.72, 0.98], laps: 3, cars: 8, models: ['pansarvagn', 'skolbussen', 'traktorn', 'monstret', 'formeln'], upg: 3 },
  { id: 'gp12', name: 'KUNGENS GP', tracks: ['sjoviken_n', 'kanjonen_r', 'fjallet_r_n', 'hamnstaden_r', 'vulkanen_r_n', 'hostgarden_r_n', 'palmon_n', 'manbasen_r_n'], car: 'kronan', prize: 5, skill: [0.78, 1.0], laps: 4, cars: 8, models: ['formeln', 'raket', 'pansarvagn', 'svavaren', 'monstret'], upg: 3 },
  // Mars (1.2): två GP efter Kungens GP, svårast i stegen
  { id: 'gp13', name: 'MARS GP', tracks: ['marsbasen', 'rodakanjonen', 'olympus'], car: 'marsrovern', prize: 5.5, skill: [0.8, 1.0], laps: 3, cars: 8, models: ['raket', 'formeln', 'monstret', 'svavaren', 'pansarvagn'], upg: 3 },
  { id: 'gp14', name: 'RÖDA PLANETENS GP', tracks: ['marsbasen_r_n', 'rodakanjonen_r', 'olympus_n', 'olympus_r'], car: 'rodaraketen', prize: 6, skill: [0.82, 1.0], laps: 4, cars: 8, models: ['formeln', 'raket', 'pansarvagn', 'svavaren', 'monstret'], upg: 3 },
  // Vinter (s6): öppnar redan efter Fjällets GP (oppnas), så att vintern nås mitt i stegen och inte först efter Mars
  { id: 'gp15', name: 'VINTERNS GP', tracks: ['snoby', 'isjon', 'norrsken'], car: 'isbjornen', prize: 2.6, skill: [0.5, 0.8], laps: 3, cars: 6, models: ['buffel', 'monstret', 'muskel', 'polisen', 'skolbussen'], upg: 2, oppnas: 'gp6' },
  { id: 'gp16', name: 'NORRSKENETS GP', tracks: ['snoby_r_n', 'isjon_r', 'norrsken_n', 'norrsken_r'], car: 'norrskenet', prize: 3.4, skill: [0.6, 0.9], laps: 3, cars: 7, models: ['raket', 'monstret', 'svavaren', 'muskel', 'buffel'], upg: 2, oppnas: 'gp15' },
];
export const gpById = (id) => GPS.find((g) => g.id === id);
export const gpIndex = (id) => GPS.findIndex((g) => g.id === id);
export const gpDone = (i) => !!save.cups[GPS[i].id];
export const gpWon = (i) => save.cups[GPS[i].id]?.best === 1;
export const gpOpen = (i) => i === 0 || (save.cups[GPS[i].oppnas || GPS[i - 1].id]?.best ?? 99) <= 3;
export const nextGP = () => { const i = GPS.findIndex((g, k) => gpOpen(k) && !gpWon(k)); return i < 0 ? GPS.length - 1 : i; };
export const GP_BONUS = [2000, 1000, 500];

// ---------- legendbilar: samma värden som modellen, eget utseende ----------
// look-fält: color (lack), pattern (mönster), neon. Läggs in i CARS så att race/online/garage hittar dem.
export const LEGENDS = {
  kronan: { base: 'raket', name: 'Kronan', color: 0xffcc33, pattern: 'blixtar', neon: true, how: 'gp', desc: 'Kurvkungens guldbil. Bara för den som vinner Kungens GP.' },
  marsrovern: { base: 'monstret', name: 'Marsrovern', color: 0xb8482a, pattern: 'rutor', neon: false, how: 'gp', desc: 'Roströd rover med stora hjul. Bara för den som vinner Mars GP.' },
  rodaraketen: { base: 'raket', name: 'Röda raketen', color: 0xc01e26, pattern: 'blixtar', neon: true, how: 'gp', desc: 'Raketen från den röda planeten. Bara för den som vinner Röda planetens GP.' },
  // s6: vinterns bilar
  isbjornen: { base: 'buffel', name: 'Isbjörnen', color: 0xeef4fa, pattern: 'pilar', neon: false, how: 'gp', desc: 'Vit pickup som biter i isen. Bara för den som vinner Vinterns GP.' },
  norrskenet: { base: 'komet', name: 'Norrskenet', color: 0x22c890, pattern: 'blixtar', neon: true, how: 'gp', desc: 'Kupén som lyser som norrskenet. Bara för den som vinner Norrskenets GP.' },
  // 1.2 (E2): Stjärnbussen ingår i Marspaketet (butiken), Dammstormen köps för guld
  stjarnbussen: { base: 'skolbussen', name: 'Stjärnbussen', color: 0x23306e, pattern: 'stjarnor', neon: true, how: 'kop', desc: 'Skolbussen under stjärnhimlen. Ingår i Marspaketet.' },
  dammstormen: { base: 'buffel', name: 'Dammstormen', color: 0xc8662a, pattern: 'stoftstorm', neon: false, guld: 750, desc: 'Bufflen som kör rakt genom stoftstormen.' },
  guldbubblan: { base: 'bubblan', name: 'Guldbubblan', color: 0xf2c21c, pattern: 'prickar', neon: true, guld: 400, desc: 'Bubblan i guld med prickar och neon.' },
  spokbussen: { base: 'skolbussen', name: 'Spökbussen', color: 0xe8e8ee, pattern: 'rander', neon: true, guld: 600, desc: 'Skolbussen som lyser i mörkret.' },
  neonsvavaren: { base: 'svavaren', name: 'Neonsvävaren', color: 0xe2609e, pattern: 'blixtar', neon: true, guld: 700, desc: 'Svävaren i rosa neon. Lyser på mörkerbanorna.' },
  lavamonstret: { base: 'monstret', name: 'Lavamonstret', color: 0xf27a18, pattern: 'flammor', neon: true, guld: 800, desc: 'Monstret med lavaflammor.' },
  kromraketen: { base: 'raket', name: 'Kromraketen', color: 0xc0c4cc, pattern: 'rutor', neon: true, guld: 900, desc: 'Raketen i krom med rutflagga.' },
  streakkometen: { base: 'komet', name: 'Streakkometen', color: 0x1eb4c8, pattern: 'flammor', neon: true, how: 'streak', desc: 'Får den som spelar 30 dagar i rad.' },
  snoplogen: { base: 'traktorn', name: 'Snöplogen', color: 0xe8e8ee, pattern: 'rutor', neon: true, how: 'pass', desc: 'Kungapassets bil, säsong 1.' },
  glidaren: { base: 'svavaren', name: 'Glidaren', color: 0x2a5ad8, pattern: 'tiger', neon: true, how: 'pass', desc: 'Kungapassets bil, säsong 2.' },
  tigerbussen: { base: 'skolbussen', name: 'Tigerbussen', color: 0xf27a18, pattern: 'tiger', neon: true, how: 'pass', desc: 'Kungapassets bil, säsong 3.' },
  natthoken: { base: 'formeln', name: 'Natthöken', color: 0x2c2a36, pattern: 'blixtar', neon: true, how: 'pass', desc: 'Kungapassets bil, säsong 4.' },
};
export const LEGEND_ORDER = Object.keys(LEGENDS);
export const SHOP_LEGENDS = LEGEND_ORDER.filter((k) => LEGENDS[k].guld);
for (const [id, L] of Object.entries(LEGENDS)) CARS[id] = { ...CARS[L.base], name: L.name, model: CARS[L.base].model, price: 0, color: L.color, desc: L.desc, legend: true };
export const ALL_CARS = [...CAR_ORDER, ...LEGEND_ORDER];
export const PASS_CARS = ['snoplogen', 'glidaren', 'tigerbussen', 'natthoken'];

export function giveCar(id) {
  if (save.garage[id]) return false;
  const L = LEGENDS[id];
  const mars = save.kop && save.kop.marspaket ? MARS_PATTERNS : [];
  save.garage[id] = { color: L ? L.color : CARS[id].color, upg: { motor: 0, dack: 0, pansar: 0, nitro: 0, ramm: 0, ljus: 0 }, acc: L && L.neon ? { neon: true } : {}, patterns: [...new Set(['rander', 'enfarg', ...(L ? [L.pattern] : []), ...mars])], pattern: L ? L.pattern : 'rander' };
  persist();
  return true;
}
// vilken GP vinner bilen (−1 = startbil eller legend)
export const carGP = (id) => GPS.findIndex((g) => g.car === id);
// → 'owned' | 'buy' (GP:t öppet, köp för KR) | 'locked' (vinn/öppna GP:t) | 'guld' | 'special'
export function carState(id) {
  if (save.garage[id]) return 'owned';
  const L = LEGENDS[id];
  if (L) return L.guld ? 'guld' : 'special';
  const i = carGP(id);
  if (i < 0) return 'buy';
  return gpOpen(i) ? 'buy' : 'locked';
}
export function carLockText(id) {
  const L = LEGENDS[id], i = carGP(id);
  if (L) return L.how === 'gp' ? `VINN ${GPS[i]?.name || 'KUNGENS GP'}` : L.how === 'streak' ? 'SPELA 30 DAGAR I RAD' : L.how === 'pass' ? 'KUNGAPASSET, NIVÅ 30' : L.how === 'kop' ? 'INGÅR I MARSPAKETET' : `${L.guld} GULD I BUTIKEN`;
  if (i < 0) return '';
  return gpOpen(i) ? `VINN ${GPS[i].name} ELLER KÖP FÖR ${CARS[id].price} KR` : `TOPP 3 I ${GPS[i - 1].name} ÖPPNAR ${GPS[i].name}`;
}

// ---------- datum (svensk lokal tid på telefonen) ----------
export const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const dayNum = (k) => { const [y, m, d] = k.split('-').map(Number); return Math.round(new Date(y, m - 1, d, 12).getTime() / 86400000); };
export const daysBetween = (a, b) => dayNum(b) - dayNum(a);
export function isoWeek(d = new Date()) {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const day = t.getUTCDay() || 7; t.setUTCDate(t.getUTCDate() + 4 - day);
  const y0 = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
  return `${t.getUTCFullYear()}-W${String(Math.ceil(((t - y0) / 86400000 + 1) / 7)).padStart(2, '0')}`;
}

// ---------- profilen ----------
export function P() {
  const s = save;
  if (s.guld == null) s.guld = 0;
  s.streak = s.streak || { n: 0, last: null, best: 0, frys: 0, frysVecka: null, hamtad: null, milstolpar: [], hot: null };
  s.kop = s.kop || {};               // engångsköp: start, dubbla, allabilar
  s.boost = s.boost || 0;            // lopp kvar med dubbla pengar (dagbonusen dag 5)
  s.forstaVinst = s.forstaVinst || null;
  s.pass = s.pass || { sasong: -1, agd: false, xp: 0, niva: 0 };
  s.utmaning = s.utmaning || { dag: null, klar: false };
  s.sessions = s.sessions || [];     // timmar man brukar spela (för dagbonusnotisen)
  s.lastSeen = s.lastSeen || null;
  s.settings.notis = { streak: true, gp: true, tillbaka: true, vanner: true, ...(s.settings.notis || {}) };
  return s;
}
P();

// ---------- pengar ----------
// tjänar KR i ett lopp → { total, rader: [[text, belopp]] }. ctx: { won, online, friends, vanstreak }
export function earn(base, ctx = {}) {
  const s = P(), rader = [];
  let total = base;
  const today = dayKey();
  if (ctx.won && s.forstaVinst !== today && base > 0) { s.forstaVinst = today; rader.push(['DAGENS FÖRSTA VINST ×2', base]); total += base; }
  if (s.boost > 0 && base > 0) { s.boost--; rader.push([`DUBBLA PENGAR (${s.boost} LOPP KVAR)`, base]); total += base; }
  if (ctx.friends && base > 0) { const b = Math.round(base * 0.25); rader.push(['KOMPISBONUS +25 %', b]); total += b; }
  if (ctx.vanstreak >= 3 && base > 0) { const p = Math.min(50, (ctx.vanstreak - 2) * 10), b = Math.round(base * p / 100); rader.push([`VÄNSTREAK ${ctx.vanstreak} DAGAR +${p} %`, b]); total += b; }
  if (s.kop.dubbla && base > 0) { rader.push(['DUBBLA PENGAR (KÖPT)', total]); total *= 2; }
  s.money += total;
  persist();
  return { total, rader };
}
export function addGuld(n) { P().guld += n; persist(); }
export function payGuld(n) { if (P().guld < n) return false; save.guld -= n; persist(); return true; }

// ---------- dagbonus och streak ----------
export const DAILY = [
  { kr: 500, txt: '500 KR' }, { kr: 750, txt: '750 KR' }, { guld: 20, txt: '20 GULD' }, { kr: 1000, txt: '1 000 KR' },
  { boost: 3, txt: '2× PENGAR, 3 LOPP' }, { kr: 1500, txt: '1 500 KR' }, { guld: 60, txt: '60 GULD' },
];
export const MILESTONES = [
  { n: 7, txt: 'LACKEN TIGER PÅ ALLA BILAR', give: () => allPattern('tiger') },
  { n: 14, txt: 'LACKEN FLAMMOR PÅ ALLA BILAR', give: () => allPattern('flammor') },
  { n: 30, txt: 'LEGENDBILEN STREAKKOMETEN', give: () => giveCar('streakkometen') },
  { n: 60, txt: 'NEON PÅ ALLA BILAR', give: () => { for (const id in save.garage) { save.garage[id].acc = save.garage[id].acc || {}; save.garage[id].acc.neon = true; } } },
  { n: 100, txt: 'TITELN STÄNDIG KUNG + 500 GULD', give: () => { save.guld += 500; save.titel = 'STÄNDIG KUNG'; } },
];
function allPattern(p) { for (const id in save.garage) { const g = save.garage[id]; g.patterns = g.patterns || ['rander', 'enfarg']; if (!g.patterns.includes(p)) g.patterns.push(p); } }
const FRYS_PRIS = 30;
export { FRYS_PRIS };
const freeFrys = () => save.streak.frysVecka !== isoWeek();
// anropas när appen öppnas: → null (redan hämtad i dag) | { dag (1–7), n, belöning, milstolpe?, hot? }
export function checkDaily() {
  const s = P(), st = s.streak, today = dayKey();
  // välkommen tillbaka efter 7–9 dagar: notisen lovade 2 000 KR
  let tillbaka = 0;
  if (s.lastSeen) { const gap = daysBetween(s.lastSeen, today); if (gap >= 7 && gap <= 9) { tillbaka = 2000; s.money += 2000; } }
  s.lastSeen = today;
  const h = new Date().getHours(); s.sessions = [...s.sessions.slice(-6), h];
  if (st.hamtad === today) { persist(); return tillbaka ? { tillbaka } : null; }
  const gap = st.last ? daysBetween(st.last, today) : 99;
  if (gap === 2 && st.n >= 2) {
    // en dag missad: gratis frysning en gång i veckan, annars köpt frysning, annars erbjud att rädda för guld
    if (freeFrys()) { st.frysVecka = isoWeek(); st.frys_anvand = today; window.stats8?.h('streak_frys_anvand'); }
    else if (st.frys > 0) { st.frys--; st.frys_anvand = today; window.stats8?.h('streak_frys_anvand'); }
    else { st.hot = { n: st.n, dag: today }; persist(); return { hot: true, n: st.n, tillbaka }; }
  } else if (gap > 1) st.n = 0;
  return claimDaily(tillbaka);
}
function claimDaily(tillbaka = 0) {
  const s = save, st = s.streak, today = dayKey();
  st.n = (st.n || 0) + 1; st.last = today; st.hamtad = today; st.hot = null;
  st.best = Math.max(st.best || 0, st.n);
  const dag = ((st.n - 1) % 7) + 1, R = DAILY[dag - 1];
  if (R.kr) s.money += R.kr;
  if (R.guld) s.guld += R.guld;
  if (R.boost) s.boost = (s.boost || 0) + R.boost;
  let milstolpe = null;
  for (const m of MILESTONES) if (st.n >= m.n && !st.milstolpar.includes(m.n)) { st.milstolpar.push(m.n); m.give(); milstolpe = m; }
  passXP(30);
  persist();
  return { dag, n: st.n, belöning: R, milstolpe, tillbaka };
}
// räddningen: betala guld och behåll streaken, eller börja om
export function saveStreak(pay) {
  const st = P().streak;
  if (pay) { if (!payGuld(FRYS_PRIS)) return null; }
  else st.n = 0;
  return claimDaily();
}
export function buyFrys() { if (!payGuld(FRYS_PRIS)) return false; save.streak.frys++; persist(); return true; }
export const freeFrysLeft = () => (freeFrys() ? 1 : 0);

// ---------- Kungapasset: säsonger om 28 dagar från måndag 14 dec 2026 ----------
const EPOCH = new Date(2026, 11, 14).getTime(), SEASON = 28 * 86400000;
export const seasonIndex = (t = Date.now()) => Math.max(0, Math.floor((t - EPOCH) / SEASON));
export const seasonEnds = () => new Date(EPOCH + (seasonIndex() + 1) * SEASON);
export const passCar = (i = seasonIndex()) => PASS_CARS[i % PASS_CARS.length];
export const PASS_LEVELS = 30, XP_PER_LEVEL = 100;
// belöning per nivå: gratisspåret (alla) och passpåret (köpt)
export const passReward = (lvl) => ({ fri: { kr: 300 }, pass: lvl === 30 ? { car: passCar() } : lvl > 25 ? { kr: 5000 } : { guld: 20 } });
function passSeason() { const p = P().pass, i = seasonIndex(); if (p.sasong !== i) { save.pass = { sasong: i, agd: false, xp: 0, niva: 0 }; } return save.pass; }
export function passState() { return passSeason(); }
// XP för ett lopp (plats 1–8) → lista med nya nivåer och belöningar
export function passXP(xp) {
  const p = passSeason(), out = [];
  p.xp += xp;
  while (p.niva < PASS_LEVELS && p.xp >= (p.niva + 1) * XP_PER_LEVEL) {
    p.niva++;
    const r = passReward(p.niva);
    save.money += r.fri.kr;
    if (p.agd) grantPassLevel(r.pass);
    out.push(p.niva);
  }
  persist();
  return out;
}
function grantPassLevel(r) { if (r.guld) save.guld += r.guld; if (r.kr) save.money += r.kr; if (r.car) giveCar(r.car); }
// köpet av passet ger också alla nivåer man redan nått
export function activatePass() {
  const p = passSeason();
  if (p.agd) return false;
  p.agd = true;
  for (let l = 1; l <= p.niva; l++) grantPassLevel(passReward(l).pass);
  persist();
  return true;
}
export const raceXP = (place) => 40 + Math.max(0, 7 - place) * 5;

// ---------- dagens utmaning: samma för alla, slumpad ur datumet ----------
const BASE = ['sjoviken', 'kanjonen', 'fjallet', 'hamnstaden', 'vulkanen', 'hostgarden', 'palmon', 'manbasen', 'marsbasen', 'rodakanjonen', 'olympus'];
// Marsbanorna kommer med i dagens utmaning och veckans GP först från MARS_FRAN, så att alla som spelar samma
// vecka (veckans topplista är per bana) får samma bana medan uppdateringen rullar ut. Före det: de 8 gamla.
const MARS_FRAN = '2026-12-22', MARS_VECKA = '2026-W53';   // Marsveckan (js/handelse.js) / första hela veckan
const baseFor = (dag) => (dag >= MARS_FRAN ? BASE : BASE.slice(0, 8));
const KIND = [
  { id: 'vinn', txt: (c) => `VINN MED ${c}` },
  { id: 'topp3', txt: (c) => `KOM TOPP 3 MED ${c}` },
  { id: 'kills', txt: (c) => `SLÅ UT 3 BILAR MED ${c}` },
];
function rng(seed) { let s = seed % 2147483647 || 1; return () => (s = s * 16807 % 2147483647) / 2147483647; }
export function dailyChallenge(day = dayKey()) {
  const r = rng(dayNum(day) * 7919);
  const B = baseFor(day), track = B[(r() * B.length) | 0] + (r() < 0.4 ? '_r' : '') + (r() < 0.3 ? '_n' : '');
  const car = CAR_ORDER[2 + ((r() * (CAR_ORDER.length - 2)) | 0)];
  const kind = KIND[(r() * KIND.length) | 0];
  return { day, track, car, kind: kind.id, text: kind.txt(CARS[car].name.toUpperCase()), trackName: trackName(track), laps: 3, level: Math.min(GPS.length - 1, 2 + ((r() * 5) | 0)) };
}
export const challengeDone = () => P().utmaning.dag === dayKey() && save.utmaning.klar;
export function challengeCheck(ch, res) {
  const ok = ch.kind === 'vinn' ? res.place === 1 : ch.kind === 'topp3' ? res.place <= 3 : (res.kills || 0) >= 3;
  if (!ok || challengeDone()) return false;
  save.utmaning = { dag: ch.day, klar: true };
  save.money += 1000; save.guld += 5;
  persist();
  return true;
}

// ---------- veckans GP: tidsjakt på veckans bana bland vännerna ----------
export function weeklyTrack(week = isoWeek()) {
  const n = parseInt(week.replace(/\D/g, ''), 10), B = week >= MARS_VECKA ? BASE : BASE.slice(0, 8);
  return B[n % B.length] + (n % 3 === 1 ? '_r' : '') + (n % 4 === 2 ? '_n' : '');
}

// ---------- Marssamlingen (E3): alla fyra Marslacker, på vilka bilar som helst → MARS_BONUS guld en gång ----------
export const marsHar = () => MARS_PATTERNS.filter((m) => Object.values(save.garage).some((g) => g.patterns.includes(m)));
// → guldet om samlingen just blev komplett, annars 0
export function marsSamling() {
  if (save.marsSamling || marsHar().length < MARS_PATTERNS.length) return 0;
  save.marsSamling = true; save.guld += MARS_BONUS; persist();
  return MARS_BONUS;
}

// ---------- köpen (butik.js anropar) ----------
export function grantProduct(id) {
  const s = P();
  switch (id) {
    case 'start': if (s.kop.start) return false; s.kop.start = true; giveCar('komet'); s.money += 5000; s.guld += 150; if (save.garage.komet) { const g = save.garage.komet; if (!g.patterns.includes('flammor')) g.patterns.push('flammor'); } break;
    case 'dubbla': if (s.kop.dubbla) return false; s.kop.dubbla = true; break;
    case 'allabilar': if (s.kop.allabilar) return false; s.kop.allabilar = true; for (const g of GPS) if (!LEGENDS[g.car]) giveCar(g.car); break;
    case 'marspaket':
      if (s.kop.marspaket) return false;
      s.kop.marspaket = true; giveCar('stjarnbussen'); s.guld += 200;
      for (const g of Object.values(save.garage)) for (const m of MARS_PATTERNS) if (!g.patterns.includes(m)) g.patterns.push(m);
      break;
    case 'guld120': s.guld += 120; break;
    case 'guld650': s.guld += 650; break;
    case 'guld1400': s.guld += 1400; break;
    case 'guld3000': s.guld += 3000; break;
    case 'pass': return activatePass();
    default: return false;
  }
  persist();
  return true;
}
// guld → KR
export const EXCHANGE = [{ guld: 50, kr: 5000 }, { guld: 200, kr: 25000 }, { guld: 450, kr: 60000 }];
export function exchange(i) { const e = EXCHANGE[i]; if (!payGuld(e.guld)) return false; save.money += e.kr; persist(); return true; }
export function buyLegend(id) { const L = LEGENDS[id]; if (!L || !L.guld || save.garage[id]) return false; if (!payGuld(L.guld)) return false; giveCar(id); return true; }

// ---------- formel 1: stallen låses upp ett i taget (svagast först) ----------
// tre öppna från start; varje säsong med topp 5 i förarmästerskapet öppnar nästa
export const TEAM_ORDER = ['dynamo', 'alpin', 'hasse', 'ringen', 'kalv', 'grona', 'wille', 'stallone', 'tjur', 'papaya', 'silver'];
export const teamOpen = (id) => TEAM_ORDER.indexOf(id) < 3 + (save.stallOppna || 0);
export function unlockTeam() {
  if (3 + (save.stallOppna || 0) >= TEAM_ORDER.length) return null;
  save.stallOppna = (save.stallOppna || 0) + 1; persist();
  return TEAM_ORDER[2 + save.stallOppna];
}
