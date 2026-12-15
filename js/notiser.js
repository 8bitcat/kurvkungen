// Notiserna (Carl 2026-12-10: «notiser … som ska främja att man loggar in igen och att man kommer tillbaka med streaks»).
// Lokala notiser schemaläggs i telefonen när appen går i bakgrunden (inget konto behövs). Kompisnotiserna (inbjudan,
// vän spelar, rekord, present, vänstreak, veckans GP) skickas som push från servern – här registreras bara token och
// tas emot vad ett tryck på notisen ska öppna.
// Regler: högst 2 lokala per dag, inga 21–08, lov frågas efter första vunna loppet, varje slag kan stängas av,
// efter 14 dagar utan att appen öppnats kommer inget mer.
import { save, persist } from './save.js?v=7';
import { P, DAILY, GPS, gpById, carState, carGP, seasonEnds, passState } from './prog.js?v=7';
import { CARS } from './cars.js?v=7';
import { LANG, t } from './lang.js?v=7';
import { pushToken } from './vanner.js?v=7';

const plugins = () => { try { return window.Capacitor?.isNativePlatform?.() ? window.Capacitor.Plugins || {} : {}; } catch { return {}; } };
const LN = () => plugins().LocalNotifications || null;
const PN = () => plugins().PushNotifications || null;
export const notisApp = () => !!LN();
const H = 3600000, DAY = 24 * H;
const IDS = { streak: 101, bonus: 102, gp: 103, garage: 104, tillbaka3: 105, tillbaka7: 106, tillbaka14: 107, pass: 108 };
let onOpen = () => {};

// flytta in i 08–21
function allowed(t) {
  const d = new Date(t);
  if (d.getHours() >= 21) { d.setDate(d.getDate() + 1); d.setHours(8, 30, 0, 0); }
  else if (d.getHours() < 8) d.setHours(8, 30, 0, 0);
  return d.getTime();
}
const at = (daysAhead, hour, min = 0) => { const d = new Date(); d.setDate(d.getDate() + daysAhead); d.setHours(hour, min, 0, 0); return d.getTime(); };
const usualHour = () => { const s = P().sessions.filter((h) => h >= 8 && h < 21); if (!s.length) return 16; const a = [...s].sort((x, y) => x - y); return a[a.length >> 1]; };

// alla notiser som borde ligga i kö just nu: [{ id, kat, t, title, body, data, prio }]
export function plan(now = Date.now()) {
  const s = P(), st = s.streak, out = [], N = s.settings.notis;
  const title = 'Kurvkungen';
  if (N.streak && st.n >= 2) out.push({ id: IDS.streak, kat: 'streak', prio: 1, t: at(1, 19), body: tx(`Din streak på ${st.n} dagar tar slut vid midnatt. Ett lopp räcker.`, `Your ${st.n}-day streak ends at midnight. One race is enough.`), data: { open: 'snabb' } });
  if (N.streak) { const dag = (st.n % 7) + 1, R = DAILY[dag - 1]; out.push({ id: IDS.bonus, kat: 'streak', prio: 2, t: at(1, usualHour()), body: tx(`Dagens bonus väntar: ${R.txt.toLowerCase().replace('kr', 'KR')} och dag ${dag} av 7.`, `Today's bonus is waiting: ${t(R.txt).toLowerCase().replace(/\bcr\b/, 'CR')} and day ${dag} of 7.`), data: { open: 'bonus' } }); }
  if (N.gp && s.champ) { const g = gpById(s.champ.cup); if (g) { const pts = Object.entries(s.champ.pts).sort((a, b) => b[1] - a[1]), me = s.champ.pts.Du, lead = pts[0][1]; out.push({ id: IDS.gp, kat: 'gp', prio: 3, t: now + DAY, body: tx(`${CARS[g.car].name} väntar i ${cap(g.name)}. ${me >= lead ? 'Du leder.' : `Du är ${lead - me} poäng från ledningen.`}`, `The ${nm(g.car)} awaits in the ${tc(t(g.name))}. ${me >= lead ? 'You lead.' : `You are ${lead - me} points off the lead.`}`), data: { open: 'gp' } }); } }
  if (N.gp) {
    const car = GPS.map((g) => g.car).find((id) => carState(id) === 'buy' && carGP(id) >= 0 && CARS[id].price <= s.money);
    if (car) out.push({ id: IDS.garage, kat: 'gp', prio: 4, t: now + 20 * H, body: tx(`Du har råd med ${CARS[car].name} nu. ${fmt(s.money)} KR i garaget.`, `You can afford the ${nm(car)} now. ${fmt(s.money)} CR in the garage.`), data: { open: 'garage' } });
  }
  if (N.tillbaka) {
    out.push({ id: IDS.tillbaka3, kat: 'tillbaka', prio: 5, t: at(3, 17), body: tx('Gas-Gunnar har tagit Sjöviken. Visa vem som är kung.', "Gas-Gunnar has taken Lake Bay. Show who's king."), data: { open: 'snabb' } });
    out.push({ id: IDS.tillbaka7, kat: 'tillbaka', prio: 5, t: at(7, 17), body: tx('Vi har sparat 2 000 KR åt dig. De finns kvar i 48 timmar.', "We've saved 2 000 CR for you. It's here for 48 hours."), data: { open: 'bonus' } });
    out.push({ id: IDS.tillbaka14, kat: 'tillbaka', prio: 6, t: at(14, 17), body: tx('Ny värld öppen: Mars! Tre nya banor väntar på dig.', 'New world open: Mars! Three new tracks are waiting for you.'), data: { open: 'gp' } });
  }
  const p = passState(), end = seasonEnds().getTime();
  if (N.gp && p.agd && p.niva < 30 && end - 2 * DAY > now) out.push({ id: IDS.pass, kat: 'gp', prio: 3, t: end - 2 * DAY, body: tx(`Kungapasset slutar om 2 dagar – ${30 - p.niva} nivåer kvar till ${CARS[passCarName()]?.name || 'säsongsbilen'}.`, `The King's Pass ends in 2 days – ${30 - p.niva} levels left to the ${CARS[passCarName()] ? nm(passCarName()) : 'season car'}.`), data: { open: 'pass' } });
  for (const n of out) { n.t = allowed(n.t); n.title = title; }
  // högst 2 per dag: viktigast först
  const perDay = new Map(), keep = [];
  for (const n of out.sort((a, b) => a.prio - b.prio)) { const d = new Date(n.t).toDateString(), c = perDay.get(d) || 0; if (c < 2) { perDay.set(d, c + 1); keep.push(n); } }
  return keep.filter((n) => n.t > now).sort((a, b) => a.t - b.t);
}
// svenska och engelska står här; övriga språk översätter den svenska texten (mönster i js/lang/<id>.js), annars engelska
const tx = (svText, enText) => (LANG === 'sv' ? svText : LANG === 'en' ? enText : ((r) => (r === svText ? enText : r))(t(svText)));
function passCarName() { const id = ['snoplogen', 'glidaren', 'tigerbussen', 'natthoken'][passState().sasong % 4]; return id; }
const nm = (id) => t(CARS[id].name.toUpperCase()).toLowerCase(); // engelskt bilnamn i löptext: «police car»
const tc = (s) => s.toLowerCase().replace(/(^|\s)\S/g, (c) => c.toUpperCase()).replace(/\bGp\b/, 'GP');
const cap = (s) => s.charAt(0) + s.slice(1).toLowerCase().replace(/gp$/, 'GP');
const fmt = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');

async function granted() { const ln = LN(); if (!ln) return false; try { return (await ln.checkPermissions())?.display === 'granted'; } catch { return false; } }
export async function schedule() {
  const ln = LN(); if (!ln || !(await granted())) return;
  try {
    await ln.cancel({ notifications: Object.values(IDS).map((id) => ({ id })) }).catch(() => {});
    const list = plan();
    if (list.length) await ln.schedule({ notifications: list.map((n) => ({ id: n.id, title: n.title, body: n.body, extra: n.data, schedule: { at: new Date(n.t), allowWhileIdle: true } })) });
  } catch (e) { console.warn('notiser:', e?.message || e); }
}
async function clearLocal() { const ln = LN(); if (!ln) return; try { await ln.cancel({ notifications: Object.values(IDS).map((id) => ({ id })) }); } catch { /* ok */ } }

// efter första vunna loppet: iOS-rutan en gång, sedan push-registrering
export async function askOnce() {
  const ln = LN(); if (!ln) return;
  P();
  if (save.notisFragad) return;
  save.notisFragad = true; persist();
  try {
    if ((await ln.checkPermissions())?.display === 'prompt') {
      const r = await ln.requestPermissions();
      window.stats8?.h(r?.display === 'granted' ? 'notis_ja' : 'notis_nej'); // statistik: svaret på iOS-frågan
    }
  } catch { /* ok */ }
  registerPush();
}
async function registerPush() {
  const pn = PN(); if (!pn) return;
  try {
    const p = await pn.checkPermissions();
    if (p?.receive === 'prompt') await pn.requestPermissions();
    if ((await pn.checkPermissions())?.receive === 'granted') await pn.register();
  } catch { /* ok */ }
}

// vid start: lyssna på tryck (lokala + push), token till servern, schemalägg när appen göms
export function startNotiser(open) {
  onOpen = open;
  const ln = LN(), pn = PN();
  const opened = () => { try { window.stats8?.h('notis_oppnad'); } catch { /* ok */ } }; // statistik
  if (ln) ln.addListener?.('localNotificationActionPerformed', (e) => { opened(); onOpen(e?.notification?.extra || {}); });
  if (pn) {
    pn.addListener?.('registration', (t) => { if (t?.value) { save.pushToken = t.value; persist(); if (save.settings.notis?.vanner !== false) pushToken(t.value, LANG); } });
    pn.addListener?.('pushNotificationActionPerformed', (e) => { opened(); onOpen(e?.notification?.data || {}); });
    if (save.notisFragad) registerPush();
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden) schedule(); else clearLocal(); });
  clearLocal();
}
// vännernas push av/på: tom token till servern = inga push
export function setFriendPush(on) { if (on && save.pushToken) pushToken(save.pushToken, LANG); else if (!on) pushToken(''); }
