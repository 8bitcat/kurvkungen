// Språk: spelet är skrivet på svenska i koden, men engelska är originalspråket i appen (Carl 2026-12-10:
// «gör spelet på engelska som originalspråk»). All text går genom drawText/tw i text.js, och där översätts den här:
//   1. exakt uppslag i EN (svensk sträng → engelsk)
//   2. mönster i PAT för ihopbyggd text («VINN: POLISEN», «3 AV 12 VUNNA»); fångade delar översätts i sin tur
// Svenska används när telefonen står på svenska eller när spelaren väljer det i INSTÄLLNINGAR → SPRÅK.
// ?langmiss loggar text som saknar översättning i window.__miss (tools/langmiss.mjs samlar dem).
import { EN, PAT } from './lang-en.js?v=6';

const KEY = 'kurvkungen.lang';
const Q = new URLSearchParams(location.search);
function startLang() {
  const q = Q.get('lang');
  if (q === 'sv' || q === 'en') return q;
  try { const s = localStorage.getItem(KEY); if (s === 'sv' || s === 'en') return s; } catch { /* ok */ }
  const nav = (navigator.languages && navigator.languages[0]) || navigator.language || 'en';
  return /^sv/i.test(nav) ? 'sv' : 'en';
}
export let LANG = startLang();
export function setLang(l) { LANG = l === 'sv' ? 'sv' : 'en'; memo.clear(); try { localStorage.setItem(KEY, LANG); } catch { /* ok */ } try { document.documentElement.lang = LANG; } catch { /* ok */ } }
try { document.documentElement.lang = LANG; } catch { /* ok */ }

const RX = PAT.map(([re, en]) => [new RegExp('^' + re + '$'), en]);
const memo = new Map();
const MISS = Q.has('langmiss') || (() => { try { return !!localStorage.getItem('kurvkungen.langmiss'); } catch { return false; } })();
if (MISS) window.__miss = window.__miss || new Set();
const SV = /[ÅÄÖ]|\b(OCH|DU|DIN|DITT|ATT|FÖR|MED|SOM|INTE|ÄR|PÅ|AV|TILL|LOPP|BIL|BILAR|VARV|KÖP|VÄNNER|TILLBAKA)\b/;

function look(s) {
  const d = EN[s];
  if (d != null) return d;
  for (const [re, en] of RX) {
    const m = re.exec(s);
    if (m) return en.replace(/\$(\d)/g, (_, i) => (m[+i] == null ? '' : look(m[+i])));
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
