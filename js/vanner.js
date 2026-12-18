// Vänner, inbjudningar, presenter, rekord och veckans topplista mot kurvkungen.8bitcat.io (kontraktet: server/API.md).
// Spelaren identifieras av en hemlig nyckel som bara finns i telefonen/webbläsaren; servern ger en vänkod på 6 tecken.
// Allt här tål att servern inte svarar: spelet fungerar som vanligt offline.
import { save, persist } from './save.js?v=7';

export const SERVER = 'https://kurvkungen.8bitcat.io';
export const V = { kod: null, vanner: [], online: false, fel: '', status: 0, brev: [], hamtad: 0 };
let namnFn = () => 'FÖRARE', hjartaT = null, rumFn = () => null;

function hemlig() {
  if (!save.vanHemlig) {
    const b = new Uint8Array(16);
    (crypto?.getRandomValues ? crypto.getRandomValues(b) : b.forEach((_, i) => { b[i] = (Math.random() * 256) | 0; }));
    save.vanHemlig = [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
    persist();
  }
  return save.vanHemlig;
}
async function api(path, body = {}, timeout = 8000) {
  const ac = new AbortController(), to = setTimeout(() => ac.abort(), timeout);
  try {
    const r = await fetch(SERVER + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ hemlig: hemlig(), ...body }), signal: ac.signal });
    const j = await r.json().catch(() => ({}));
    V.online = true; V.status = r.status;
    if (!r.ok || j.ok === false) { V.fel = String(j.fel || r.status); return null; }
    return j;
  } catch (e) { V.online = false; V.status = 0; V.fel = 'INGEN KONTAKT MED SERVERN'; return null; } finally { clearTimeout(to); }
}

// start: registrera (namnet följer spelets namn), hämta vänner och brevlåda, hjärtslag var 60:e s
export async function startVanner(opts) {
  namnFn = opts.namn; rumFn = opts.rum || rumFn;
  V.kod = save.vanKod || null;
  const j = await api('/registrera', { namn: namnFn(), vervadAv: save.vervadAv && !save.vanKod ? save.vervadAv : undefined });
  if (j?.kod) { V.kod = save.vanKod = j.kod; persist(); }
  await Promise.all([lista(), brevlada()]);
  hjarta();
  clearInterval(hjartaT);
  hjartaT = setInterval(() => { if (!document.hidden) hjarta(); }, 60000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { hjarta(); lista(); brevlada(); } });
  return V.kod;
}
export const bytNamn = () => api('/registrera', { namn: namnFn() });
export const hjarta = () => api('/inne', { rum: rumFn() || undefined, titel: save.titel || undefined });
export async function lista() { const j = await api('/van/lista'); if (j) V.vanner = j.vanner || []; return V.vanner; }
export async function laggTill(kod) {
  kod = String(kod || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (kod === V.kod) { V.fel = 'DET ÄR DIN EGEN KOD'; return null; }
  const j = await api('/van/lagg-till', { kod });
  if (j) await lista();
  return j?.van || null;
}
export async function taBort(kod) { const j = await api('/van/ta-bort', { kod }); if (j) await lista(); return !!j; }
export const bjud = (till, rum, bana) => api('/bjud', { till, rum, bana });
export const lopp = (med) => (med.length ? api('/lopp', { med }) : Promise.resolve(null));
export const present = (till) => api('/present', { till });
// brevlådan: presenter och värvningsguld. Anroparen ger dem till spelaren.
export async function brevlada() { const j = await api('/brevlada'); if (j?.saker?.length) V.brev.push(...j.saker); V.hamtad = Date.now(); return V.brev; }
export const taBrev = () => V.brev.splice(0);
export const forstaGP = () => api('/forsta-gp');
export const rekord = (bana, banaNamn, tid) => api('/rekord', { bana, banaNamn, tid: Math.round(tid * 1000) });
export const veckotid = (bana, vecka, tid) => api('/veckotid', { bana, vecka, tid: Math.round(tid * 1000) });
export async function topplista(bana, vecka) { const j = await api('/topplista', { bana, vecka }); return j?.rader || null; }
// s2: spöket i tidsjakten
export const spokeSpara = (bana, tid, d, bil) => api('/spoke/spara', { bana, tid: Math.round(tid * 1000), d, bil }, 12000);
export async function spokeVan(bana) { const j = await api('/spoke/van', { bana }); return j?.spoke || null; }
// s5: veckoturneringen (alla spelare, i divisioner)
export const turnering = (bana, vecka) => api('/turnering', { bana, vecka });
export const pushToken = (token, lang = 'sv') => api('/token', { token, lang });
export const vanMed = (kod) => V.vanner.find((v) => v.kod === kod);
