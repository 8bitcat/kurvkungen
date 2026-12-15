// Kollar en språkfil js/lang/<id>.js mot engelskan (js/lang-en.js): samma nycklar, samma mönster, $n kvar,
// bara tecken som pixeltypsnittet kan rita (js/pix.js), och inga översättningar som är mycket längre än engelskan.
//   node tools/langkoll.mjs de fr …      (utan argument: alla filer i js/lang/)
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';

const ROT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { EN, PAT } = await import(pathToFileURL(path.join(ROT, 'js/lang-en.js')).href);
const ids = process.argv.slice(2).length ? process.argv.slice(2) : fs.readdirSync(path.join(ROT, 'js/lang')).filter((f) => f.endsWith('.js')).map((f) => f.slice(0, -3));
// det typsnittet kan rita: A–Z, siffror, vanlig interpunktion och bokstäver med accenter som bryts ned (NFD) till A–Z +
// tecken i U+0300–U+036F, plus Ł Ø Æ Đ Œ ß ı. Gemener blir versaler i spelet.
const OK_TECKEN = /^[A-Z0-9 .,:;!?'\-–+/()%·=*#<>→←↑↓…_"&×\[\]\ǹ-ͯŁØÆĐŒẞI]$/u;
const ritbar = (s) => [...String(s).toUpperCase().normalize('NFD')].every((c) => OK_TECKEN.test(c));
// notistexter och delningstexter (blandade gemener) går till iOS, inte till typsnittet
const FRI = (k) => /[a-zåäö]/.test(k);

let fel = 0;
const say = (id, text) => { fel++; if (fel < 400) console.log(`✗ ${id}: ${text}`); };
for (const id of ids) {
  const fil = path.join(ROT, 'js/lang', id + '.js');
  if (!fs.existsSync(fil)) { say(id, 'filen saknas'); continue; }
  let m;
  try { m = await import(pathToFileURL(fil).href + '?t=' + Date.now()); } catch (e) { say(id, 'laddar inte: ' + e.message); continue; }
  const T = m.T || {}, P = m.PAT || [];
  const saknas = Object.keys(EN).filter((k) => !(k in T)), extra = Object.keys(T).filter((k) => !(k in EN));
  if (saknas.length) say(id, `${saknas.length} nycklar saknas, t.ex. ${JSON.stringify(saknas.slice(0, 5))}`);
  if (extra.length) say(id, `${extra.length} okända nycklar, t.ex. ${JSON.stringify(extra.slice(0, 5))}`);
  let langa = 0;
  for (const [k, v] of Object.entries(T)) {
    if (typeof v !== 'string' || !v.trim()) { say(id, `tom översättning: ${JSON.stringify(k)}`); continue; }
    if (!FRI(k) && !ritbar(v)) say(id, `tecken typsnittet inte kan rita: ${JSON.stringify(v)}`);
    const en = EN[k];
    if (en && en.length >= 8 && v.length > en.length * 1.6 + 4) langa++;
  }
  const enRe = new Map(PAT.map(([re, out]) => [re, out]));
  for (const [re, out] of P) {
    if (!enRe.has(re) && !FRI(re)) say(id, `mönstret finns inte i engelskan: ${JSON.stringify(re)}`);
    try { new RegExp('^' + re + '$'); } catch (e) { say(id, `trasigt mönster ${JSON.stringify(re)}: ${e.message}`); }
    const behov = [...new Set((enRe.get(re) || '').match(/\$\d/g) || [])].sort().join(), har = [...new Set(out.match(/\$\d/g) || [])].sort().join();
    if (enRe.has(re) && behov !== har) say(id, `mönstret ${JSON.stringify(re)}: engelskan har ${behov}, översättningen ${har}`);
    if (!FRI(re) && !ritbar(out.replace(/\$\d/g, ''))) say(id, `tecken typsnittet inte kan rita: ${JSON.stringify(out)}`);
  }
  const saknasP = PAT.filter(([re]) => !P.some(([r]) => r === re));
  if (saknasP.length) say(id, `${saknasP.length} mönster saknas, t.ex. ${JSON.stringify(saknasP.slice(0, 3).map((x) => x[0]))}`);
  console.log(`${id}: ${Object.keys(T).length}/${Object.keys(EN).length} texter, ${P.length}/${PAT.length}+ mönster, ${langa} mycket längre än engelskan`);
}
console.log(fel ? `${fel} fel` : 'ALLT OK');
process.exit(fel ? 1 : 0);
