// Testar Kurvkungens server (API.md) med tre påhittade spelare «test-…» och reläet. Node 22, inget ramverk.
//   node test.mjs                       # mot https://kurvkungen.8bitcat.io
//   node test.mjs http://127.0.0.1:8798 # mot `npm run dev`
// Testspelarna tas bort på slutet med /test/stada (nyckeln i C:\Users\palss\.secrets\kurvkungen-test.txt).
// Push-tokens är påhittade: Apple svarar BadDeviceToken (400), och servern glömmer dem.
import { readFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';

const BAS = (process.argv[2] || 'https://kurvkungen.8bitcat.io').replace(/\/$/, '');
const WSBAS = BAS.replace(/^http/, 'ws');
let NYCKEL = '';
try { NYCKEL = readFileSync('C:/Users/palss/.secrets/kurvkungen-test.txt', 'utf8').trim(); } catch { /* ingen städning */ }

let antalOk = 0, antalFel = 0;
const ok = (v, text) => { console.log((v ? '✓ ' : '✗ ') + text); if (v) antalOk++; else antalFel++; };
async function api(vag, body) {
  const r = await fetch(BAS + vag, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  return { status: r.status, j: await r.json().catch(() => ({})) };
}
const hemlig = () => randomBytes(16).toString('hex');
const token = () => randomBytes(32).toString('hex');
// Apple svarar BadDeviceToken på påhittade token och servern glömmer dem – ge B en ny före varje push-test
const nyToken = (p) => api('/token', { hemlig: p.h, token: token(), lang: 'sv' });
const pushText = (p) => (p || []).map((x) => `${x.typ}→${x.status}${x.reason ? ' ' + x.reason : ''}`).join(', ') || 'ingen push';
// ISO-veckan som «2026-W50»
function isoVecka(t = Date.now()) {
  const d = new Date(t), dag = (d.getUTCDay() + 6) % 7;
  const tor = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - dag + 3));
  const forsta = new Date(Date.UTC(tor.getUTCFullYear(), 0, 4));
  return `${tor.getUTCFullYear()}-W${String(1 + Math.round(((tor - forsta) / 864e5 - 3 + ((forsta.getUTCDay() + 6) % 7)) / 7)).padStart(2, '0')}`;
}
const timme = +new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Stockholm', hour: '2-digit', hourCycle: 'h23' }).format(new Date());
const natt = timme >= 21 || timme < 8;
if (natt) console.log(`(klockan är ${timme} i Sverige – nattspärr: inga push för inne/present/rekord)`);

const koder = [];
try {
  // ---------- identitet ----------
  console.log('\n— Identitet');
  const A = { h: hemlig() }, B = { h: hemlig() }, C = { h: hemlig() };
  ok((await fetch(BAS + '/')).status === 200, 'GET / svarar');
  let r = await api('/registrera', { hemlig: A.h, namn: 'test-Anna' });
  ok(r.status === 200 && r.j.ok && /^[A-HJ-NP-Z2-9]{6}$/.test(r.j.kod), `A registrerad, kod ${r.j.kod}`);
  A.kod = r.j.kod; koder.push(A.kod);
  r = await api('/registrera', { hemlig: B.h, namn: 'test-Bo\u0007<b>', vervadAv: A.kod.toLowerCase() });
  B.kod = r.j.kod; koder.push(B.kod);
  ok(r.status === 200 && B.kod && B.kod !== A.kod, `B registrerad (värvad av A), kod ${B.kod}`);
  r = await api('/registrera', { hemlig: C.h, namn: 'test-Cia med ett mycket långt namn' });
  C.kod = r.j.kod; koder.push(C.kod);
  ok(r.status === 200 && C.kod, `C registrerad, kod ${C.kod}`);
  r = await api('/registrera', { hemlig: A.h, namn: 'test-Anna2' });
  ok(r.j.kod === A.kod, 'A byter namn – samma kod');
  ok((await api('/van/lista', { hemlig: 'nej' })).status === 400, 'trasig hemlig → 400');
  ok((await api('/van/lista', { hemlig: hemlig() })).status === 403, 'okänd hemlig → 403');
  ok((await api('/finns-inte', { hemlig: A.h })).status === 404, 'okänd adress → 404');
  for (const [p, lang] of [[A, 'sv'], [B, 'sv'], [C, 'en']]) {
    r = await api('/token', { hemlig: p.h, token: token(), lang });
    ok(r.status === 200 && r.j.ok, `token sparad (${lang})`);
  }
  ok((await api('/token', { hemlig: A.h, token: 'xyz', lang: 'sv' })).status === 400, 'ogiltig token → 400');

  // ---------- vänner ----------
  console.log('\n— Vänner');
  r = await api('/van/lagg-till', { hemlig: A.h, kod: B.kod, vanta: true });
  ok(r.status === 200 && r.j.van?.kod === B.kod && r.j.van?.namn === 'test-Bob', `A lägger till B → ${JSON.stringify(r.j.van)} (namnet tvättat), push: ${pushText(r.j.push)}`);
  r = await api('/van/lagg-till', { hemlig: A.h, kod: C.kod.toLowerCase() });
  ok(r.status === 200 && r.j.van?.namn === 'test-Cia med e', `A lägger till C → namn kortat till 14 tecken «${r.j.van?.namn}»`);
  ok((await api('/van/lagg-till', { hemlig: A.h, kod: A.kod })).status === 400, 'lägga till sig själv → 400');
  ok((await api('/van/lagg-till', { hemlig: A.h, kod: 'ZZZZZZ' })).status === 404, 'okänd kod → 404');
  r = await api('/inne', { hemlig: B.h, rum: 'TEST', titel: 'Kurvkung' });
  ok(r.status === 200 && r.j.ok, 'B hjärtslag med rum TEST');
  r = await api('/van/lista', { hemlig: A.h });
  const lb = r.j.vanner?.find((v) => v.kod === B.kod), lc = r.j.vanner?.find((v) => v.kod === C.kod);
  ok(r.j.vanner?.length === 2 && lb?.inne === true && lb?.rum === 'TEST' && lb?.titel === 'Kurvkung' && lb?.vanstreak === 0,
    `A:s lista: B inne, rum ${lb?.rum}, titel ${lb?.titel}, vanstreak ${lb?.vanstreak}`);
  ok(lc && lc.inne === false && lc.rum === null, `A:s lista: C inte inne (rum ${lc?.rum})`);
  ok((await api('/van/lista', { hemlig: B.h })).j.vanner?.[0]?.kod === A.kod, 'vänskapen gäller åt båda hållen (B ser A)');

  // ---------- bjud ----------
  console.log('\n— Bjud');
  await nyToken(B);
  r = await api('/bjud', { hemlig: A.h, till: [B.kod, C.kod, 'ZZZZZZ'], rum: 'TEST', bana: 'Testbanan', vanta: true });
  ok(r.status === 200 && r.j.skickade === 2 && r.j.push?.length === 2, `A bjuder B och C (och en okänd) → skickade ${r.j.skickade}, push: ${pushText(r.j.push)}`);
  ok((await api('/bjud', { hemlig: A.h, till: [B.kod], rum: '!', bana: 'x' })).status === 400, 'ogiltigt rum → 400');

  // ---------- lopp → vänstreak ----------
  console.log('\n— Lopp och vänstreak');
  r = await api('/lopp', { hemlig: A.h, med: [B.kod, 'ZZZZZZ'] });
  ok(r.status === 200 && r.j.vanstreak?.[B.kod] === 1 && Object.keys(r.j.vanstreak).length === 1, `A kör lopp med B → ${JSON.stringify(r.j.vanstreak)}`);
  r = await api('/lopp', { hemlig: B.h, med: [A.kod] });
  ok(r.j.vanstreak?.[A.kod] === 1, `B rapporterar samma lopp → fortfarande 1 (${JSON.stringify(r.j.vanstreak)})`);
  r = await api('/van/lista', { hemlig: A.h });
  ok(r.j.vanner?.find((v) => v.kod === B.kod)?.vanstreak === 1, 'A:s lista visar vanstreak 1 med B');
  await nyToken(B);
  r = await api('/inne', { hemlig: A.h, vanta: true });
  ok(r.status === 200, `A:s första hjärtslag → push «kör Kurvkungen» till B (som A kört med): ${pushText(r.j.push)}${natt ? ' (natt)' : ''}`);
  ok(natt ? !r.j.push : r.j.push?.length === 1 && r.j.push[0].typ === 'inne', natt ? 'nattspärr: ingen inne-push' : 'inne-push bara till B, inte C');
  r = await api('/inne', { hemlig: A.h, vanta: true });
  ok(!r.j.push, 'andra hjärtslaget → ingen push');

  // ---------- present → brevlåda ----------
  console.log('\n— Present och brevlåda');
  await nyToken(B);
  r = await api('/present', { hemlig: A.h, till: B.kod, vanta: true });
  ok(r.status === 200 && r.j.ok, `A skickar present till B, push: ${pushText(r.j.push)}`);
  ok((await api('/present', { hemlig: A.h, till: B.kod })).status === 429, 'andra presenten samma dag → 429');
  ok((await api('/present', { hemlig: B.h, till: C.kod })).status === 403, 'present till icke-vän → 403');
  r = await api('/brevlada', { hemlig: B.h });
  const s0 = r.j.saker?.[0];
  ok(r.j.saker?.length === 1 && s0.typ === 'kr' && s0.belopp === 300 && s0.fran === A.kod && s0.namn === 'test-Anna2' && s0.varfor === 'present' && s0.id,
    `B:s brevlåda: ${JSON.stringify(r.j.saker)}`);
  ok((await api('/brevlada', { hemlig: B.h })).j.saker?.length === 0, 'brevlådan tömd');

  // ---------- första GP med värvning ----------
  console.log('\n— Första GP och värvning');
  r = await api('/forsta-gp', { hemlig: B.h });
  ok(r.status === 200 && r.j.ok, 'B vinner sitt första GP');
  const ga = (await api('/brevlada', { hemlig: A.h })).j.saker, gb = (await api('/brevlada', { hemlig: B.h })).j.saker;
  ok(ga?.length === 1 && ga[0].typ === 'guld' && ga[0].belopp === 100 && ga[0].varfor === 'vervning' && ga[0].fran === B.kod, `A (värvaren) fick ${JSON.stringify(ga)}`);
  ok(gb?.length === 1 && gb[0].typ === 'guld' && gb[0].belopp === 100 && gb[0].varfor === 'vervning' && gb[0].fran === A.kod, `B (värvad) fick ${JSON.stringify(gb)}`);
  await api('/forsta-gp', { hemlig: B.h });
  await api('/forsta-gp', { hemlig: C.h });
  ok((await api('/brevlada', { hemlig: A.h })).j.saker?.length === 0 && (await api('/brevlada', { hemlig: B.h })).j.saker?.length === 0,
    'en gång: andra /forsta-gp och en ovärvad spelare ger inget');

  // ---------- rekord ----------
  console.log('\n— Rekord');
  r = await api('/rekord', { hemlig: B.h, bana: 'test-bana', banaNamn: 'Testbanan', tid: 102300 });
  ok(r.status === 200 && r.j.slog?.length === 0, 'B sätter 1:42,3 → slog []');
  await nyToken(B);
  r = await api('/rekord', { hemlig: A.h, bana: 'test-bana', banaNamn: 'Testbanan', tid: 101800, vanta: true });
  ok(r.j.slog?.length === 1 && r.j.slog[0] === B.kod, `A kör 1:41,8 → slog [B], push: ${pushText(r.j.push)}`);
  r = await api('/rekord', { hemlig: A.h, bana: 'test-bana', banaNamn: 'Testbanan', tid: 101700 });
  ok(r.j.slog?.length === 0, 'A förbättrar sig till 1:41,7 → slog [] (B var redan slagen)');
  r = await api('/rekord', { hemlig: A.h, bana: 'test-bana', banaNamn: 'Testbanan', tid: 105000 });
  ok(r.j.slog?.length === 0, 'sämre tid → slog []');
  ok((await api('/rekord', { hemlig: A.h, bana: 'test-bana', tid: -5 })).status === 400, 'ogiltig tid → 400');

  // ---------- veckotid + topplista ----------
  console.log('\n— Veckans GP och topplista');
  const vecka = isoVecka();
  r = await api('/veckotid', { hemlig: A.h, bana: 'test-bana', vecka, tid: 101800 });
  ok(r.j.plats === 1, `A ${vecka} 1:41,8 → plats ${r.j.plats}`);
  r = await api('/veckotid', { hemlig: B.h, bana: 'test-bana', vecka, tid: 102300 });
  ok(r.j.plats === 2, `B 1:42,3 → plats ${r.j.plats}`);
  r = await api('/veckotid', { hemlig: C.h, bana: 'test-bana', vecka, tid: 99000 });
  ok(r.j.plats === 1, `C 1:39,0 → plats ${r.j.plats} (C ser bara sig själv och A)`);
  r = await api('/veckotid', { hemlig: A.h, bana: 'test-bana', vecka, tid: 103000 });
  ok(r.j.plats === 2, `A kör sämre (1:43,0) → bästa tiden står kvar, plats ${r.j.plats} efter C`);
  r = await api('/topplista', { hemlig: A.h, bana: 'test-bana', vecka });
  ok(r.j.rader?.map((x) => x.kod).join() === [C.kod, A.kod, B.kod].join() && r.j.rader[1].du === true && r.j.rader[1].tid === 101800 && r.j.rader[0].namn,
    `A:s topplista: ${r.j.rader?.map((x) => `${x.namn} ${x.tid}${x.du ? ' (du)' : ''}`).join(' · ')}`);
  r = await api('/topplista', { hemlig: B.h, bana: 'test-bana', vecka });
  ok(r.j.rader?.map((x) => x.kod).join() === [A.kod, B.kod].join(), `B:s topplista (C är inte B:s vän): ${r.j.rader?.length} rader`);
  ok((await api('/topplista', { hemlig: A.h, bana: 'test-bana', vecka: '2026-50' })).status === 400, 'ogiltig vecka → 400');
  // s5: veckoturneringen (alla spelare, inte bara vänner)
  r = await api('/turnering', { hemlig: B.h, bana: 'test-bana', vecka });
  ok(r.status === 200 && r.j.antal === 3 && r.j.plats === 3 && r.j.div === 'brons' && r.j.topp?.[0]?.tid === 99000 && r.j.gransar?.kung === 99000,
    `turneringen för B: plats ${r.j.plats} av ${r.j.antal}, division ${r.j.div}, kung kräver ${r.j.gransar?.kung}`);
  r = await api('/turnering', { hemlig: C.h, bana: 'test-bana', vecka });
  ok(r.j.plats === 1 && r.j.div === 'kung', `turneringen för C: ${r.j.div}`);

  // ---------- s2: spöket ----------
  console.log('\n— Spöket i tidsjakten');
  const spd = Array.from({ length: 30 }, (_, k) => `${k * 10},${100 + k},${200 - k},0,${k}`).join(';');
  r = await api('/spoke/spara', { hemlig: B.h, bana: 'test-bana', tid: 30000, d: spd, bil: 'pirat|d8282c|rander' });
  ok(r.status === 200 && r.j.sparad === true, 'B sparar spöke 30,0 s');
  r = await api('/spoke/spara', { hemlig: C.h, bana: 'test-bana', tid: 29000, d: spd, bil: 'komet|2a5ad8|flammor' });
  ok(r.status === 200 && r.j.sparad === true, 'C sparar spöke 29,0 s');
  r = await api('/spoke/spara', { hemlig: B.h, bana: 'test-bana', tid: 31000, d: spd });
  ok(r.status === 200 && r.j.sparad === false, 'B:s sämre varv sparas inte');
  r = await api('/spoke/van', { hemlig: A.h, bana: 'test-bana' });
  ok(r.status === 200 && r.j.spoke?.kod === C.kod && r.j.spoke.tid === 29000 && r.j.spoke.d === spd && r.j.spoke.bil === 'komet|2a5ad8|flammor', `A får den snabbaste vännens spöke (${r.j.spoke?.namn} ${r.j.spoke?.tid})`);
  r = await api('/spoke/van', { hemlig: A.h, bana: 'annan-bana' });
  ok(r.status === 200 && r.j.spoke === null, 'ingen vän har spöke på banan → null');
  ok((await api('/spoke/spara', { hemlig: A.h, bana: 'test-bana', tid: 1000, d: 'x<script>' })).status === 400, 'trasigt spöke → 400');

  // ---------- ta bort vän ----------
  console.log('\n— Ta bort vän');
  r = await api('/van/ta-bort', { hemlig: A.h, kod: C.kod });
  ok(r.status === 200 && (await api('/van/lista', { hemlig: A.h })).j.vanner?.length === 1 && (await api('/van/lista', { hemlig: C.h })).j.vanner?.length === 0,
    'A tar bort C → borta åt båda hållen');
} catch (e) {
  ok(false, 'undantag: ' + (e.stack || e));
}

// ---------- reläet ----------
console.log('\n— Relä');
function oppna(kod, roll) {
  const ws = new WebSocket(`${WSBAS}/rum/${kod}?roll=${roll}`);
  const k = { ws, in: [], vantare: [] };
  ws.onmessage = (e) => { const m = JSON.parse(e.data); const v = k.vantare.shift(); if (v) v(m); else k.in.push(m); };
  k.oppen = new Promise((res, rej) => { ws.onopen = res; ws.onerror = () => rej(new Error('ws-fel')); });
  k.oppen.catch(() => { /* nekade anslutningar */ });
  k.stangd = new Promise((res) => { ws.onclose = (e) => res(e.code); });
  k.nasta = (ms = 4000) => k.in.length ? Promise.resolve(k.in.shift()) : new Promise((res) => { k.vantare.push(res); setTimeout(() => res(null), ms); });
  k.tyst = async (ms = 800) => { await new Promise((r) => setTimeout(r, ms)); return k.in.length === 0; };
  k.skicka = (o) => ws.send(JSON.stringify(o));
  return k;
}
const medTid = (p, ms = 6000) => Promise.race([p, new Promise((r) => setTimeout(() => r('timeout'), ms))]);
try {
  const rum = 'T' + randomBytes(4).toString('hex').toUpperCase().slice(0, 5);
  let kod = await medTid(oppna(rum, 'gast').stangd);
  ok(kod === 4004, `gäst utan värd → ${kod} (rum ${rum})`);
  const v = oppna(rum, 'vard'); await v.oppen;
  kod = await medTid(oppna(rum, 'vard').stangd);
  ok(kod === 4009, `andra värden → ${kod}`);
  const g1 = oppna(rum, 'gast'); await g1.oppen;
  let m = await v.nasta();
  ok(m?.t === 'join' && m.id != null, `värden: ${JSON.stringify(m)}`);
  const id1 = m.id;
  const g2 = oppna(rum, 'gast'); await g2.oppen;
  m = await v.nasta();
  ok(m?.t === 'join' && m.id !== id1, `värden: ${JSON.stringify(m)}`);
  const id2 = m.id;
  g1.skicka({ k: 'styr', x: 1 });
  m = await v.nasta();
  ok(m?.t === 'm' && m.id === id1 && m.d?.k === 'styr' && m.d.x === 1, `gäst 1 → värden: ${JSON.stringify(m)}`);
  g2.skicka([1, 2, 3]);
  m = await v.nasta();
  ok(m?.t === 'm' && m.id === id2 && JSON.stringify(m.d) === '[1,2,3]', `gäst 2 → värden: ${JSON.stringify(m)}`);
  v.skicka({ to: '*', d: { t: 'start', bana: 3 } });
  const [a1, a2] = await Promise.all([g1.nasta(), g2.nasta()]);
  ok(a1?.t === 'start' && a2?.t === 'start' && a1.bana === 3, `värden → alla: båda fick ${JSON.stringify(a1)}`);
  v.skicka({ to: id2, d: { bara: 'du' } });
  ok((await g2.nasta())?.bara === 'du' && await g1.tyst(), 'värden → gäst 2: bara gäst 2 fick det');
  g2.ws.close(1000);
  m = await v.nasta();
  ok(m?.t === 'leave' && m.id === id2, `gäst 2 går → värden: ${JSON.stringify(m)}`);
  v.ws.close(1000);
  kod = await medTid(g1.stangd);
  ok(kod === 4001, `värden går → gästen stängs med ${kod}`);
  kod = await medTid(oppna(rum, 'gast').stangd);
  ok(kod === 4004, `rummet är borta → ny gäst får ${kod}`);
} catch (e) {
  ok(false, 'relä-undantag: ' + (e.stack || e));
}

// ---------- nyhetsnotisen (bara torrkörning, och bara testspelarna) ----------
console.log('\n— Nyhetsnotis');
ok((await api('/test/nyhet', { nyckel: 'fel', typ: 'nyvarld' })).status === 403, '/test/nyhet med fel nyckel → 403');
if (NYCKEL) {
  ok((await api('/test/nyhet', { nyckel: NYCKEL, typ: 'van' })).status === 400, '/test/nyhet med en vanlig notistyp → 400');
  const r = await api('/test/nyhet', { nyckel: NYCKEL, typ: 'nyvarld', koder, torr: true });
  ok(r.status === 200 && r.j.torr === true && typeof r.j.antal === 'number', `nyvarld torrkörd för testspelarna: ${JSON.stringify(r.j)}`);
}

// ---------- städa ----------
console.log('\n— Städning');
if (NYCKEL && koder.length) {
  const r = await api('/test/stada', { nyckel: NYCKEL, koder });
  ok(r.status === 200 && r.j.borttagna === koder.length, `testspelarna borttagna: ${r.j.borttagna}`);
} else console.log('(ingen testnyckel – testspelarna «test-…» ligger kvar)');
ok((await api('/test/stada', { nyckel: 'fel', koder })).status === 403, '/test/stada med fel nyckel → 403');

console.log(`\n${antalOk} ok, ${antalFel} fel`);
process.exit(antalFel ? 1 : 0);
