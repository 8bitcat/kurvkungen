// node tools/langtest.mjs "STRÄNG" ...  → visar engelska översättningen (utan argument: tools/out/langmiss.txt)
import fs from 'fs';
globalThis.location = { search: '?lang=en' }; globalThis.localStorage = { getItem: () => null, setItem() {} }; Object.defineProperty(globalThis, 'navigator', { value: { language: 'en' }, configurable: true });
globalThis.document = { documentElement: {} }; globalThis.window = globalThis;
const { t } = await import('../js/lang.js');
const list = process.argv.slice(2).length ? process.argv.slice(2) : fs.readFileSync('tools/out/langmiss.txt', 'utf8').split('\n').filter(Boolean);
let kvar = 0;
for (const s of list) { const e = t(s); const sv = e === s && /[ÅÄÖ]|\b(OCH|DU|ATT|FÖR|MED|ÄR|PÅ|AV|TILL|BIL|BILAR|VARV|KÖP|TILLBAKA)\b/.test(s); if (sv) kvar++; if (process.env.ALLA || sv || process.argv.length > 2) console.log((sv ? '✗ ' : '  ') + s + '  →  ' + e); }
console.log(`${list.length} strängar, ${kvar} oöversatta`);
