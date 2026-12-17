// Lägger in nya texter i alla 15 språken på en gång (svensk nyckel → översättning), sist i T i lang-en.js och
// js/lang/<id>.js. Finns nyckeln redan byts översättningen.
//   node tools/nyord.mjs ord.json      ord.json = { "SVENSK TEXT": { "en": "…", "de": "…", … }, … }
// Kör sedan node tools/langkoll.mjs.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ord = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const IDS = ['en', 'de', 'fr', 'es', 'it', 'pt', 'nl', 'nb', 'da', 'fi', 'pl', 'tr', 'id', 'cs'];
const q = (s) => JSON.stringify(s);
let fel = 0;
for (const id of IDS) {
  const fil = id === 'en' ? path.join(ROT, 'js/lang-en.js') : path.join(ROT, 'js/lang', id + '.js');
  let s = fs.readFileSync(fil, 'utf8');
  const start = s.indexOf(id === 'en' ? 'export const EN = {' : 'export const T = {');
  const slut = s.indexOf('\n};', start);
  if (start < 0 || slut < 0) { console.log('✗ hittar inte T i', fil); fel++; continue; }
  let kropp = s.slice(start, slut), nya = '';
  for (const [k, per] of Object.entries(ord)) {
    const v = per[id];
    if (v == null) { console.log(`✗ ${id}: saknar ${k}`); fel++; continue; }
    const rad = new RegExp('^' + q(k).replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ':.*$', 'm');
    if (rad.test(kropp)) kropp = kropp.replace(rad, `${q(k)}: ${q(v)},`);
    else nya += `\n${q(k)}: ${q(v)},`;
  }
  if (!/,\s*$/.test(kropp)) kropp = kropp.replace(/\s*$/, ',');
  s = s.slice(0, start) + kropp + nya + s.slice(slut);
  fs.writeFileSync(fil, s);
}
console.log(fel ? `${fel} fel` : `OK: ${Object.keys(ord).length} texter i ${IDS.length} språk`);
