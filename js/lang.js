// Språk (15): spelet är skrivet på svenska i koden, engelska är originalspråket i appen (Carl 2026-12-10).
// All text går genom drawText/tw i text.js, och där översätts den här:
//   1. exakt uppslag i språkets T (svensk sträng → översättning)
//   2. mönster i språkets PAT för ihopbyggd text («VINN: POLISEN», «3 AV 12 VUNNA»); fångade delar översätts i sin tur
//   3. saknas texten på språket visas engelskan (EN/PAT i lang-en.js), och annars svenskan
// Engelskan ligger i lang-en.js, övriga språk i js/lang/<id>.js:
//   export const T = { 'SVENSK TEXT': 'ÖVERSÄTTNING', … };   samma nycklar som EN
//   export const PAT = [['<samma regex som i lang-en.js>', 'översättning med $1 $2'], …];
// Språket: ?lang=de, annars det sparade valet (INSTÄLLNINGAR → SPRÅK), annars telefonens språk, annars engelska.
// ?langmiss loggar text som saknar översättning i window.__miss (tools/langmiss.mjs samlar dem).
import { EN, PAT } from './lang-en.js?v=7';

export const LANGS = [
  ['en', 'ENGLISH'], ['sv', 'SVENSKA'], ['de', 'DEUTSCH'], ['fr', 'FRANÇAIS'], ['es', 'ESPAÑOL'], ['it', 'ITALIANO'],
  ['pt', 'PORTUGUÊS'], ['nl', 'NEDERLANDS'], ['nb', 'NORSK'], ['da', 'DANSK'], ['fi', 'SUOMI'], ['pl', 'POLSKI'],
  ['tr', 'TÜRKÇE'], ['id', 'BAHASA INDONESIA'], ['cs', 'ČEŠTINA'],
];
const IDS = LANGS.map((l) => l[0]);
const KEY = 'kurvkungen.lang';
const Q = new URLSearchParams(location.search);
const norm = (l) => { const b = String(l || '').toLowerCase().split(/[-_]/)[0]; return b === 'no' || b === 'nn' ? 'nb' : b === 'in' ? 'id' : b; };
function startLang() {
  const q = norm(Q.get('lang'));
  if (IDS.includes(q)) return q;
  try { const s = localStorage.getItem(KEY); if (IDS.includes(s)) return s; } catch { /* ok */ }
  const navs = (navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language]) || [];
  for (const l of navs) { const id = norm(l); if (IDS.includes(id)) return id; }
  return 'en';
}
// mönster med gemener (notis- och delningstexter) provas först: de träffar bara text med gemener, och annars kan ett
// allmänt mönster som «(.+?), (.+)» ta notisen först
const gemen = (re) => /[a-zåäö]/.test(re.replace(/\\./g, ''));
const toRx = (list) => [...list.filter(([re]) => gemen(re)), ...list.filter(([re]) => !gemen(re))].map(([re, out]) => [new RegExp('^' + re + '$'), out]);
const EN_RX = toRx(PAT);
const DICT = { en: { T: EN, RX: EN_RX } };
async function load(id) {
  if (DICT[id] || id === 'sv') return;
  try {
    const m = await import(`./lang/${id}.js?v=7`);
    DICT[id] = { T: m.T || {}, RX: toRx(m.PAT || []) };
  } catch (e) { console.warn('språket saknas:', id, e && e.message); DICT[id] = { T: {}, RX: [] }; }
}

export let LANG = startLang();
await load(LANG);
const memo = new Map();
// byter språk (laddar språkfilen först). Texterna ritas om direkt, eftersom text.js cachar per översatt sträng.
export async function setLang(l) {
  const id = IDS.includes(l) ? l : 'en';
  await load(id);
  LANG = id; memo.clear();
  try { localStorage.setItem(KEY, LANG); } catch { /* ok */ }
  try { document.documentElement.lang = LANG; } catch { /* ok */ }
}
// nästa/förra språket i listan (INSTÄLLNINGAR → SPRÅK)
export const nextLang = (d) => IDS[(IDS.indexOf(LANG) + d + IDS.length) % IDS.length];
export const langName = (id = LANG) => (LANGS.find((l) => l[0] === id) || LANGS[0])[1];
try { document.documentElement.lang = LANG; } catch { /* ok */ }

const MISS = Q.has('langmiss') || (() => { try { return !!localStorage.getItem('kurvkungen.langmiss'); } catch { return false; } })();
if (MISS) window.__miss = window.__miss || new Set();
const SV = /[ÅÄÖ]|\b(OCH|DU|DIN|DITT|ATT|FÖR|MED|SOM|INTE|ÄR|PÅ|AV|TILL|LOPP|BIL|BILAR|VARV|KÖP|VÄNNER|TILLBAKA)\b/i;

function lookIn(D, s) {
  const d = D.T[s];
  if (d != null) return d;
  for (const [re, out] of D.RX) {
    const m = re.exec(s);
    if (m) return out.replace(/\$(\d)/g, (_, i) => (m[+i] == null ? '' : look(m[+i])));
  }
  return null;
}
function look(s) {
  const D = DICT[LANG];
  let r = D && D !== DICT.en ? lookIn(D, s) : null;
  if (r == null) r = lookIn(DICT.en, s);
  if (r != null) return r;
  // namn i blandade gemener (bilar och GP i notistexterna: «Traktorn», «Sjövikens GP») slås upp i versaler och
  // skrivs tillbaka med stor bokstav först i varje ord
  if (/[a-zåäö]/.test(s) && s.length < 40) {
    const u = s.toUpperCase();
    let v = D && D !== DICT.en ? lookIn(D, u) : null;
    if (v == null) v = lookIn(DICT.en, u);
    if (v != null) return v.toLowerCase().replace(/(^|[\s\-'(])(\p{L})/gu, (m, a, b) => a + b.toUpperCase()).replace(/\b(Gp|F1|Kr|Cr)\b/g, (x) => x.toUpperCase());
  }
  if (MISS && SV.test(s) && !window.__miss.has(s)) { window.__miss.add(s); console.log('LANGMISS:' + s); }
  return s;
}
// t('TILLBAKA') → 'BACK' på engelska. Siffror och tomma strängar går rakt igenom.
export function t(str) {
  if (LANG === 'sv') return str;
  const s = String(str);
  if (!s || !/[A-ZÅÄÖa-zåäö]/.test(s)) return s;
  let r = memo.get(s);
  if (r == null) { r = look(s); if (memo.size > 4000) memo.clear(); memo.set(s, r); }
  return r;
}
