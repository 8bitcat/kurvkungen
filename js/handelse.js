// Händelsen i spelet (bonus 11, E5): MARSVECKAN lanserar utbyggnaden Mars i 1.2. Samma datum som In-App Event i
// App Store (app/tools/asc-event.mjs, app/event.json). Under händelsen:
//   - en gåva per dag: 30 guld första gången startskärmen visas den dagen
//   - dagens uppdrag: vinn ett lopp på en Marsbana → 1 500 KR och 15 guld (en gång per dag)
// Datumen är svensk lokal tid (från och med start, till och med slut). Nästa händelse: byt HANDELSE och släpp som
// självuppdatering (tools/slapp.mjs).
import { save, persist } from './save.js?v=7';

// s6: VINTERVECKAN i februari lanserar vintervärlden (GP 15–16). Händelsen som gäller är den första som inte är slut.
export const MARS_BANOR = ['marsbasen', 'rodakanjonen', 'olympus'];
export const VINTER_BANOR = ['snoby', 'isjon', 'norrsken'];
const HANDELSER = [
  { id: 'marsveckan', namn: 'MARSVECKAN', varld: 'MARS', banor: MARS_BANOR, start: '2026-12-22', slut: '2027-01-05', gava: 30, kr: 1500, guld: 15 },
  { id: 'vinterveckan', namn: 'VINTERVECKAN', varld: 'VINTERN', banor: VINTER_BANOR, start: '2027-02-01', slut: '2027-02-14', gava: 30, kr: 1500, guld: 15 },
];
const dag = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const testDag = () => { try { return new URLSearchParams(location.search).get('handelsedag'); } catch { return null; } };
export const idag = () => testDag() || dag();
export const HANDELSE = HANDELSER.find((h) => idag() <= h.slut) || HANDELSER[HANDELSER.length - 1];
export const aktiv = () => { const d = idag(); return d >= HANDELSE.start && d <= HANDELSE.slut; };
export const dagNr = () => Math.floor((Date.parse(idag()) - Date.parse(HANDELSE.start)) / 864e5) + 1;
export const dagar = () => Math.floor((Date.parse(HANDELSE.slut) - Date.parse(HANDELSE.start)) / 864e5) + 1;
const st = () => { save.handelse = save.handelse && save.handelse.id === HANDELSE.id ? save.handelse : { id: HANDELSE.id, gava: '', uppdrag: '' }; return save.handelse; };
export const uppdragKlart = () => st().uppdrag === idag();
// dagens gåva: ger guldet en gång per dag och svarar med antalet, annars 0
export function taGava() {
  if (!aktiv()) return 0;
  const s = st();
  if (s.gava === idag()) return 0;
  s.gava = idag(); save.guld += HANDELSE.gava; persist();
  return HANDELSE.gava;
}
// efter ett vunnet lopp: dagens uppdrag klart? → { kr, guld } eller null
export function uppdragVunnet(track) {
  if (!aktiv() || !HANDELSE.banor.some((b) => String(track || '').startsWith(b))) return null;
  const s = st();
  if (s.uppdrag === idag()) return null;
  s.uppdrag = idag(); save.money += HANDELSE.kr; save.guld += HANDELSE.guld; persist();
  return { kr: HANDELSE.kr, guld: HANDELSE.guld };
}
export const isMars = (track) => MARS_BANOR.some((b) => String(track || '').startsWith(b));
