// Kurvkungen – servern (Cloudflare Worker + SQLite-Durable Objects på gratisnivån). Kontraktet står i ../API.md.
//
//   POST /registrera, /token, /van/lagg-till, /van/ta-bort, /van/lista, /inne, /bjud, /lopp, /present, /brevlada,
//        /forsta-gp, /rekord, /topplista, /veckotid      → Durable Objecten «Hub» (en enda, SQLite)
//   wss  /rum/<KOD>?roll=vard|gast                        → en Durable Object «Rum» per rumskod (reläet)
//   POST /test/stada {nyckel, koder:[kod]}                 → tar bort testspelare (bara med hemligheten TEST_NYCKEL)
//   GET  /                                                 → «ok» (för curl och övervakning)
//
// Identitet: spelet skapar `hemlig` (32 hex). Servern sparar bara sha256(hemlig) och ger spelaren en vänkod.
// Push: Hubben räknar ut vilka notiser som ska gå och lämnar dem till Workern, som skickar dem till Apple efter
// svaret (ctx.waitUntil). Token som Apple inte känner igen tas bort ur Hubben. Med `vanta: true` i kroppen väntar
// Workern in Apples svar och lägger dem i svaret som `push` (för testet).
// Hemligheter: APNS_KEY (Apples .p8), TEST_NYCKEL. Variabler: TEAM_ID, APNS_KEY_ID, TOPIC, APNS_HOST (bara test).
import { DurableObject } from 'cloudflare:workers';

import { TEXT, tidText } from './text.js';
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET, POST, OPTIONS', 'access-control-allow-headers': 'content-type' };
const svar = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', ...CORS } });

const KODTECKEN = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';   // 32 tecken → byte % 32 ger jämn fördelning
const HEM_RE = /^[0-9a-f]{32}$/i, KOD_RE = /^[A-Z2-9]{6}$/, TOKEN_RE = /^[0-9a-f]{64,200}$/i;
const RUM_RE = /^[A-Z0-9]{3,8}$/, BANA_RE = /^[A-Za-z0-9_-]{1,40}$/, VECKA_RE = /^\d{4}-W\d{2}$/;
const MAX_VANNER = 100, MAX_BJUD_TIMME = 20, MAX_TOKENS = 5, MAX_LADA = 100;
const INNE_S = 120, TYST_S = 30 * 60;

const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
const sha = async (s) => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
// namn: inga styrtecken, högst `n` tecken (räknat i tecken, inte UTF-16)
const ren = (v, n) => [...String(v ?? '').normalize('NFC').replace(/[\u0000-\u001f\u007f-\u009f<>]/g, '').trim()].slice(0, n).join('').trim();
const kodRen = (v) => String(v ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');

// ---------- Svensk tid ----------
const fmtDag = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Stockholm', year: 'numeric', month: '2-digit', day: '2-digit' });
const fmtTim = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Stockholm', hour: '2-digit', hourCycle: 'h23' });
const dagSv = (t = Date.now()) => fmtDag.format(new Date(t));
const igar = (dag) => new Date(Date.parse(dag + 'T12:00:00Z') - 864e5).toISOString().slice(0, 10);
const natt = (t = Date.now()) => { const h = +fmtTim.format(new Date(t)); return h >= 21 || h < 8; };   // ingen push 21–08 (utom bjud/vän)

export { tidText };

// Notistexterna ligger i text.js (15 språk; saknas språket blir det engelska)
const text = (typ, lang, ...a) => (TEXT[typ][lang] || TEXT[typ].en)(...a);

// ---------- APNs (samma upplägg som Earn Your Time och Pixelcity) ----------
let jwt = null, jwtT = 0;
const b64u = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
async function apnsJwt(env) {
  const s = Math.floor(Date.now() / 1000);
  if (jwt && s - jwtT < 50 * 60) return jwt;
  const pem = String(env.APNS_KEY || '').replace(/-----[^-]+-----/g, '').replace(/\s+/g, '');
  const der = Uint8Array.from(atob(pem), (c) => c.charCodeAt(0));
  const key = await crypto.subtle.importKey('pkcs8', der, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const enc = (o) => b64u(new TextEncoder().encode(JSON.stringify(o)));
  const h = enc({ alg: 'ES256', kid: env.APNS_KEY_ID }), k = enc({ iss: env.TEAM_ID, iat: s });
  const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, new TextEncoder().encode(`${h}.${k}`));
  jwt = `${h}.${k}.${b64u(sig)}`; jwtT = s;
  return jwt;
}
// p = {token, body, collapse, data}
async function skickaPush(env, p) {
  if (!env.APNS_KEY) return { status: 0, reason: 'ingen APNS_KEY' };
  const host = env.APNS_HOST || 'https://api.push.apple.com';
  const r = await fetch(`${host}/3/device/${p.token}`, {
    method: 'POST',
    headers: {
      authorization: `bearer ${await apnsJwt(env)}`, 'apns-topic': env.TOPIC, 'apns-push-type': 'alert', 'apns-priority': '10',
      'apns-expiration': String(Math.floor(Date.now() / 1000) + 3600), 'apns-collapse-id': p.collapse, 'content-type': 'application/json',
    },
    body: JSON.stringify({ aps: { alert: { title: 'Kurvkungen', body: p.body }, sound: 'default' }, ...p.data }),
  });
  if (r.status === 200) return { status: 200 };
  const f = await r.json().catch(() => ({}));
  return { status: r.status, reason: f.reason || '' };
}
async function skickaAlla(env, hub, lista) {
  const res = await Promise.all(lista.map((p) => skickaPush(env, p).catch((e) => ({ status: 0, reason: String(e) }))));
  const borta = lista.filter((p, i) => res[i].status === 410 || /BadDeviceToken|DeviceTokenNotForTopic|Unregistered/.test(res[i].reason || '')).map((p) => p.token);
  if (borta.length) await hub.glom(borta);
  return res.map((r, i) => ({ till: lista[i].till, typ: lista[i].data.typ, ...r }));
}

// ---------- Workern ----------
export default {
  async fetch(req, env, ctx) {
    if (req.method === 'OPTIONS') return new Response(null, { headers: CORS });
    const url = new URL(req.url);
    const rum = url.pathname.match(/^\/rum\/([A-Za-z0-9]{3,8})$/);
    if (rum) {
      if (req.headers.get('Upgrade') !== 'websocket') return svar({ ok: false, fel: 'bara websocket' }, 426);
      return env.RUM.get(env.RUM.idFromName(rum[1].toUpperCase())).fetch(req);
    }
    if (req.method === 'GET' && url.pathname === '/') return svar({ ok: true, tjanst: 'Kurvkungen' });
    if (req.method !== 'POST') return svar({ ok: false, fel: 'bara POST' }, 405);
    let d;
    try { d = await req.json(); } catch { return svar({ ok: false, fel: 'trasig JSON' }, 400); }
    if (!d || typeof d !== 'object' || Array.isArray(d)) return svar({ ok: false, fel: 'trasig JSON' }, 400);
    const hub = env.HUB.get(env.HUB.idFromName('hub'));

    if (url.pathname === '/test/stada') {
      if (!env.TEST_NYCKEL || String(d.nyckel || '') !== env.TEST_NYCKEL) return svar({ ok: false, fel: 'fel nyckel' }, 403);
      return svar({ ok: true, ...(await hub.stada((Array.isArray(d.koder) ? d.koder : []).map(kodRen).filter((k) => KOD_RE.test(k)))) });
    }
    // engångsnotis till spelare som inte varit inne på `dagar` dagar (t.ex. «Ny värld öppen»). torr: true = bara räkna.
    if (url.pathname === '/test/nyhet') {
      if (!env.TEST_NYCKEL || String(d.nyckel || '') !== env.TEST_NYCKEL) return svar({ ok: false, fel: 'fel nyckel' }, 403);
      const typ = String(d.typ || '');
      if (!TEXT[typ] || TEXT[typ].nyhet !== true) return svar({ ok: false, fel: 'okänd nyhet' }, 400);
      const lista = await hub.nyhet(typ, Math.max(0, Number(d.dagar ?? 7)), Date.now(), Array.isArray(d.koder) ? d.koder.map(kodRen) : null);
      const sprak = {};
      for (const p of lista) sprak[p.lang] = (sprak[p.lang] || 0) + 1;
      if (d.torr !== false) return svar({ ok: true, torr: true, antal: lista.length, sprak });
      const res = [];
      for (let i = 0; i < lista.length; i += 50) res.push(...(await skickaAlla(env, hub, lista.slice(i, i + 50))));
      return svar({ ok: true, antal: lista.length, sprak, ok200: res.filter((r) => r.status === 200).length, fel: res.filter((r) => r.status !== 200).slice(0, 20) });
    }
    if (!VAGAR.has(url.pathname)) return svar({ ok: false, fel: 'okänd adress' }, 404);
    const r = await hub.anrop(url.pathname, d, Date.now());
    const push = r.push || [];
    if (push.length && d.vanta === true) r.body.push = await skickaAlla(env, hub, push);
    else if (push.length) ctx.waitUntil(skickaAlla(env, hub, push));
    return svar(r.body, r.status || 200);
  },
};
const VAGAR = new Set(['/registrera', '/token', '/van/lagg-till', '/van/ta-bort', '/van/lista', '/inne', '/bjud', '/lopp', '/present',
  '/brevlada', '/forsta-gp', '/rekord', '/topplista', '/veckotid', '/spoke/spara', '/spoke/van', '/turnering']);

// ---------- Hubben: allt som sparas, i SQLite ----------
// spelare  kod (vänkod), h = sha256(hemlig), namn, vervad_av, belonade (värvningar som gett guld), gp (första GP klart),
//          inne_t (senaste hjärtslaget, ms), rum, titel
// tokens   token → kod, lang          vanner  (a, b) åt båda hållen
// par      (a < b): sist = senaste dagen med lopp ihop (svensk tid), streak = dagar i rad
// sparr    (typ, fran, till) → v: present = dagen, inne = senaste pushen (ms)
// brevlada id, kod, typ ('kr'|'guld'), belopp, fran, namn, varfor
// rekord   (kod, bana) → bästa tid        veckotid (vecka, bana, kod) → bästa tid        bjudlogg (kod, t, n)
const fel = (text, status = 400) => ({ status, body: { ok: false, fel: text } });
const ok = (data = {}, push = []) => ({ status: 200, body: { ok: true, ...data }, push });

export class Hub extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec(`
      CREATE TABLE IF NOT EXISTS spelare (kod TEXT PRIMARY KEY, h TEXT NOT NULL UNIQUE, namn TEXT NOT NULL, vervad_av TEXT,
        belonade INTEGER NOT NULL DEFAULT 0, gp INTEGER NOT NULL DEFAULT 0, inne_t INTEGER, rum TEXT, titel TEXT, skapad INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS tokens (token TEXT PRIMARY KEY, kod TEXT NOT NULL, lang TEXT, t INTEGER NOT NULL);
      CREATE INDEX IF NOT EXISTS tokens_kod ON tokens (kod);
      CREATE TABLE IF NOT EXISTS vanner (a TEXT NOT NULL, b TEXT NOT NULL, t INTEGER NOT NULL, PRIMARY KEY (a, b));
      CREATE TABLE IF NOT EXISTS par (a TEXT NOT NULL, b TEXT NOT NULL, sist TEXT, streak INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (a, b));
      CREATE TABLE IF NOT EXISTS sparr (typ TEXT NOT NULL, fran TEXT NOT NULL, till TEXT NOT NULL, v TEXT NOT NULL, PRIMARY KEY (typ, fran, till));
      CREATE TABLE IF NOT EXISTS brevlada (id INTEGER PRIMARY KEY AUTOINCREMENT, kod TEXT NOT NULL, typ TEXT NOT NULL, belopp INTEGER NOT NULL,
        fran TEXT, namn TEXT, varfor TEXT, t INTEGER NOT NULL);
      CREATE INDEX IF NOT EXISTS brevlada_kod ON brevlada (kod);
      CREATE TABLE IF NOT EXISTS rekord (kod TEXT NOT NULL, bana TEXT NOT NULL, tid INTEGER NOT NULL, t INTEGER NOT NULL, PRIMARY KEY (kod, bana));
      CREATE INDEX IF NOT EXISTS rekord_bana ON rekord (bana);
      CREATE TABLE IF NOT EXISTS veckotid (vecka TEXT NOT NULL, bana TEXT NOT NULL, kod TEXT NOT NULL, tid INTEGER NOT NULL, t INTEGER NOT NULL,
        PRIMARY KEY (vecka, bana, kod));
      CREATE TABLE IF NOT EXISTS bjudlogg (kod TEXT NOT NULL, t INTEGER NOT NULL, n INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS spoke (kod TEXT NOT NULL, bana TEXT NOT NULL, tid INTEGER NOT NULL, d TEXT NOT NULL, bil TEXT, t INTEGER NOT NULL,
        PRIMARY KEY (kod, bana));
      CREATE INDEX IF NOT EXISTS bjudlogg_kod ON bjudlogg (kod, t);
    `);
  }

  rader(q, ...b) { return this.sql.exec(q, ...b).toArray(); }
  rad(q, ...b) { return this.rader(q, ...b)[0] || null; }
  vanKoder(kod) { return this.rader('SELECT b FROM vanner WHERE a = ?', kod).map((r) => r.b); }
  arVanner(a, b) { return !!this.rad('SELECT 1 AS x FROM vanner WHERE a = ? AND b = ?', a, b); }
  // push-poster till alla telefoner för `till`
  push(till, typ, fran, data, bygg) {
    return this.rader('SELECT token, lang FROM tokens WHERE kod = ?', till)
      .map((t) => ({ till, token: t.token, body: bygg(t.lang || 'sv'), collapse: `${typ}-${fran}`, data: { typ, ...data } }));
  }
  // streak som gäller i dag: räknas bara om senaste loppet var i dag eller i går
  streak(p, idag) { return p && (p.sist === idag || p.sist === igar(idag)) ? p.streak : 0; }
  parRad(a, b) { const [x, y] = a < b ? [a, b] : [b, a]; return this.rad('SELECT * FROM par WHERE a = ? AND b = ?', x, y); }

  nyKod() {
    for (;;) {
      const k = [...crypto.getRandomValues(new Uint8Array(6))].map((x) => KODTECKEN[x % 32]).join('');
      if (!this.rad('SELECT 1 AS x FROM spelare WHERE kod = ?', k)) return k;
    }
  }

  // anrop från Workern: (vägen, kroppen, tiden) → {status, body, push}
  async anrop(vag, d, nu) {
    const hem = String(d.hemlig || '').toLowerCase();
    if (!HEM_RE.test(hem)) return fel('hemlig saknas', 400);
    const h = await sha(hem);
    let jag = this.rad('SELECT * FROM spelare WHERE h = ?', h);

    if (vag === '/registrera') {
      const namn = ren(d.namn, 14) || jag?.namn || 'Förare';
      if (jag) {
        if (jag.namn !== namn) this.sql.exec('UPDATE spelare SET namn = ? WHERE kod = ?', namn, jag.kod);
        return ok({ kod: jag.kod });
      }
      const kod = this.nyKod(), vk = kodRen(d.vervadAv);
      const vervad = KOD_RE.test(vk) && this.rad('SELECT 1 AS x FROM spelare WHERE kod = ?', vk) ? vk : null;
      this.sql.exec('INSERT INTO spelare (kod, h, namn, vervad_av, skapad) VALUES (?, ?, ?, ?, ?)', kod, h, namn, vervad, nu);
      return ok({ kod });
    }
    if (!jag) return fel('okänd spelare – registrera först', 403);
    const mig = jag.kod;

    switch (vag) {
      case '/token': {
        const token = String(d.token || '').toLowerCase();
        if (!TOKEN_RE.test(token)) return fel('ogiltig token');
        const lang = /^[a-z]{2}(-[A-Za-z]{2,4})?$/.test(String(d.lang || '')) ? String(d.lang).slice(0, 2) : 'sv';
        this.sql.exec('INSERT OR REPLACE INTO tokens (token, kod, lang, t) VALUES (?, ?, ?, ?)', token, mig, lang, nu);
        // högst fem telefoner per spelare: de äldsta får gå
        this.sql.exec('DELETE FROM tokens WHERE kod = ? AND token NOT IN (SELECT token FROM tokens WHERE kod = ? ORDER BY t DESC LIMIT ?)', mig, mig, MAX_TOKENS);
        return ok();
      }

      case '/van/lagg-till': {
        const kod = kodRen(d.kod);
        const van = KOD_RE.test(kod) ? this.rad('SELECT kod, namn FROM spelare WHERE kod = ?', kod) : null;
        if (!van) return fel('hittade ingen spelare med den koden', 404);
        if (kod === mig) return fel('du kan inte lägga till dig själv');
        if (this.arVanner(mig, kod)) return ok({ van: { kod, namn: van.namn } });
        const antal = (k) => this.rad('SELECT COUNT(*) AS n FROM vanner WHERE a = ?', k).n;
        if (antal(mig) >= MAX_VANNER) return fel('du har redan 100 vänner', 429);
        if (antal(kod) >= MAX_VANNER) return fel('din vän har redan 100 vänner', 429);
        this.sql.exec('INSERT OR IGNORE INTO vanner (a, b, t) VALUES (?, ?, ?), (?, ?, ?)', mig, kod, nu, kod, mig, nu);
        // vänförfrågan får skickas även på natten
        return ok({ van: { kod, namn: van.namn } }, this.push(kod, 'van', mig, { kod: mig }, (l) => text('van', l, jag.namn)));
      }

      case '/van/ta-bort': {
        const kod = kodRen(d.kod);
        this.sql.exec('DELETE FROM vanner WHERE (a = ? AND b = ?) OR (a = ? AND b = ?)', mig, kod, kod, mig);
        return ok();
      }

      case '/van/lista': {
        const idag = dagSv(nu);
        const vanner = this.rader(`SELECT s.kod, s.namn, s.inne_t, s.rum, s.titel FROM vanner v JOIN spelare s ON s.kod = v.b WHERE v.a = ?`, mig)
          .map((s) => {
            const inne = !!s.inne_t && nu - s.inne_t < INNE_S * 1000;
            return { kod: s.kod, namn: s.namn, inne, rum: inne ? s.rum || null : null, titel: s.titel || null, vanstreak: this.streak(this.parRad(mig, s.kod), idag) };
          })
          .sort((a, b) => (b.inne - a.inne) || a.namn.localeCompare(b.namn, 'sv'));
        return ok({ vanner });
      }

      case '/inne': {
        const rum = kodRen(d.rum), titel = ren(d.titel, 30);
        const tyst = !jag.inne_t || nu - jag.inne_t > TYST_S * 1000;
        this.sql.exec('UPDATE spelare SET inne_t = ?, rum = ?, titel = ? WHERE kod = ?', nu, RUM_RE.test(rum) ? rum : null, titel || null, mig);
        if (!tyst || natt(nu)) return ok();
        // vänner man kört lopp med, högst en gång per dygn och vänpar
        const push = [];
        for (const v of this.vanKoder(mig)) {
          const p = this.parRad(mig, v);
          if (!p || !p.sist) continue;
          const s = this.rad("SELECT v FROM sparr WHERE typ = 'inne' AND fran = ? AND till = ?", mig, v);
          if (s && nu - +s.v < 864e5) continue;
          const ut = this.push(v, 'inne', mig, RUM_RE.test(rum) ? { rum } : {}, (l) => text('inne', l, jag.namn));
          if (!ut.length) continue;
          this.sql.exec("INSERT OR REPLACE INTO sparr (typ, fran, till, v) VALUES ('inne', ?, ?, ?)", mig, v, String(nu));
          push.push(...ut);
        }
        return ok({}, push);
      }

      case '/bjud': {
        const rum = kodRen(d.rum), bana = ren(d.bana, 30) || '?';
        if (!RUM_RE.test(rum)) return fel('ogiltigt rum');
        const till = [...new Set((Array.isArray(d.till) ? d.till : []).map(kodRen))].filter((k) => k !== mig && this.arVanner(mig, k));
        this.sql.exec('DELETE FROM bjudlogg WHERE t < ?', nu - 3600e3);
        const senaste = this.rad('SELECT COALESCE(SUM(n), 0) AS n FROM bjudlogg WHERE kod = ? AND t >= ?', mig, nu - 3600e3).n;
        if (senaste + till.length > MAX_BJUD_TIMME) return fel('högst 20 inbjudningar i timmen', 429);
        if (!till.length) return ok({ skickade: 0 });
        this.sql.exec('INSERT INTO bjudlogg (kod, t, n) VALUES (?, ?, ?)', mig, nu, till.length);
        const push = till.flatMap((k) => this.push(k, 'bjud', mig, { rum }, (l) => text('bjud', l, jag.namn, bana, rum)));
        return ok({ skickade: till.length }, push);
      }

      case '/lopp': {
        const idag = dagSv(nu), vanstreak = {};
        for (const k of new Set((Array.isArray(d.med) ? d.med : []).map(kodRen))) {
          if (k === mig || !this.arVanner(mig, k)) continue;
          const [a, b] = mig < k ? [mig, k] : [k, mig], p = this.parRad(a, b);
          let streak = 1;
          if (p && p.sist === idag) streak = p.streak;
          else if (p && p.sist === igar(idag)) streak = p.streak + 1;
          if (!p || p.sist !== idag) this.sql.exec('INSERT OR REPLACE INTO par (a, b, sist, streak) VALUES (?, ?, ?, ?)', a, b, idag, streak);
          vanstreak[k] = streak;
        }
        return ok({ vanstreak });
      }

      case '/present': {
        const till = kodRen(d.till);
        if (!this.arVanner(mig, till)) return fel('inte vänner', 403);
        const idag = dagSv(nu), s = this.rad("SELECT v FROM sparr WHERE typ = 'present' AND fran = ? AND till = ?", mig, till);
        if (s && s.v === idag) return fel('du har redan skickat en present till den vännen i dag', 429);
        if (this.rad('SELECT COUNT(*) AS n FROM brevlada WHERE kod = ?', till).n >= MAX_LADA) return fel('vännens brevlåda är full', 429);
        this.sql.exec("INSERT OR REPLACE INTO sparr (typ, fran, till, v) VALUES ('present', ?, ?, ?)", mig, till, idag);
        this.sql.exec("INSERT INTO brevlada (kod, typ, belopp, fran, namn, varfor, t) VALUES (?, 'kr', 300, ?, ?, 'present', ?)", till, mig, jag.namn, nu);
        return ok({}, natt(nu) ? [] : this.push(till, 'present', mig, {}, (l) => text('present', l, jag.namn)));
      }

      case '/brevlada': {
        const saker = this.rader('SELECT id, typ, belopp, fran, namn, varfor FROM brevlada WHERE kod = ? ORDER BY id', mig);
        if (saker.length) this.sql.exec('DELETE FROM brevlada WHERE kod = ? AND id <= ?', mig, saker[saker.length - 1].id);
        return ok({ saker });
      }

      case '/forsta-gp': {
        if (jag.gp) return ok();
        this.sql.exec('UPDATE spelare SET gp = 1 WHERE kod = ?', mig);
        const v = jag.vervad_av && this.rad('SELECT kod, namn, belonade FROM spelare WHERE kod = ?', jag.vervad_av);
        if (!v || v.belonade >= 10) return ok();
        this.sql.exec('UPDATE spelare SET belonade = belonade + 1 WHERE kod = ?', v.kod);
        this.sql.exec("INSERT INTO brevlada (kod, typ, belopp, fran, namn, varfor, t) VALUES (?, 'guld', 100, ?, ?, 'vervning', ?), (?, 'guld', 100, ?, ?, 'vervning', ?)",
          mig, v.kod, v.namn, nu, v.kod, mig, jag.namn, nu);
        return ok();
      }

      case '/rekord': {
        const bana = String(d.bana || ''), tid = Math.round(+d.tid), banaNamn = ren(d.banaNamn, 30) || bana;
        if (!BANA_RE.test(bana) || !(tid > 0 && tid < 36e5)) return fel('ogiltig bana eller tid');
        const forr = this.rad('SELECT tid FROM rekord WHERE kod = ? AND bana = ?', mig, bana);
        if (forr && forr.tid <= tid) return ok({ slog: [] });
        this.sql.exec('INSERT OR REPLACE INTO rekord (kod, bana, tid, t) VALUES (?, ?, ?, ?)', mig, bana, tid, nu);
        // vänner vars bästa tid jag slog nu (och inte redan hade slagit)
        const slagna = this.rader(`SELECT r.kod, r.tid FROM vanner v JOIN rekord r ON r.kod = v.b AND r.bana = ? WHERE v.a = ? AND r.tid > ?`, bana, mig, tid)
          .filter((r) => !forr || forr.tid >= r.tid);
        const push = natt(nu) ? [] : slagna.flatMap((r) => this.push(r.kod, 'rekord', mig, { bana }, (l) => text('rekord', l, jag.namn, banaNamn, tid, r.tid)));
        return ok({ slog: slagna.map((r) => r.kod) }, push);
      }

      case '/veckotid': {
        const bana = String(d.bana || ''), vecka = String(d.vecka || ''), tid = Math.round(+d.tid);
        if (!BANA_RE.test(bana) || !VECKA_RE.test(vecka) || !(tid > 0 && tid < 36e5)) return fel('ogiltig bana, vecka eller tid');
        const forr = this.rad('SELECT tid FROM veckotid WHERE vecka = ? AND bana = ? AND kod = ?', vecka, bana, mig);
        if (!forr || tid < forr.tid) this.sql.exec('INSERT OR REPLACE INTO veckotid (vecka, bana, kod, tid, t) VALUES (?, ?, ?, ?, ?)', vecka, bana, mig, tid, nu);
        return ok({ plats: this.topplista(mig, bana, vecka).findIndex((r) => r.du) + 1 });
      }

      // s2: spöket i tidsjakten – bästa varvet per spelare och bana (positionerna som «t,x,y,z,a;…», högst 60 000 tecken)
      case '/spoke/spara': {
        const bana = String(d.bana || ''), tid = Math.round(+d.tid), data = String(d.d || ''), bil = ren(d.bil, 40) || null;
        if (!BANA_RE.test(bana) || !(tid > 0 && tid < 36e5) || data.length < 20 || data.length > 60000 || !/^[-0-9,;]+$/.test(data)) return fel('ogiltigt spöke');
        const forr = this.rad('SELECT tid FROM spoke WHERE kod = ? AND bana = ?', mig, bana);
        if (forr && forr.tid <= tid) return ok({ sparad: false });
        this.sql.exec('INSERT OR REPLACE INTO spoke (kod, bana, tid, d, bil, t) VALUES (?, ?, ?, ?, ?, ?)', mig, bana, tid, data, bil, nu);
        return ok({ sparad: true });
      }
      case '/spoke/van': {   // den snabbaste vännens spöke på banan
        const bana = String(d.bana || '');
        if (!BANA_RE.test(bana)) return fel('ogiltig bana');
        const r = this.rad(`SELECT s.kod, p.namn, s.tid, s.d, s.bil FROM spoke s JOIN vanner v ON v.b = s.kod AND v.a = ? JOIN spelare p ON p.kod = s.kod
            WHERE s.bana = ? ORDER BY s.tid, s.t LIMIT 1`, mig, bana);
        return ok({ spoke: r ? { kod: r.kod, namn: r.namn, tid: r.tid, d: r.d, bil: r.bil } : null });
      }

      // s5: veckoturneringen – alla spelares tider på veckans bana, i divisioner (Kung topp 2 %, Guld 12 %, Silver 40 %, resten Brons)
      case '/turnering': {
        const bana = String(d.bana || ''), vecka = String(d.vecka || '');
        if (!BANA_RE.test(bana) || !VECKA_RE.test(vecka)) return fel('ogiltig bana eller vecka');
        const alla = this.rader(`SELECT w.kod, s.namn, w.tid FROM veckotid w JOIN spelare s ON s.kod = w.kod
            WHERE w.vecka = ? AND w.bana = ? ORDER BY w.tid, w.t`, vecka, bana);
        const n = alla.length, plats = alla.findIndex((r) => r.kod === mig) + 1;
        const grans = (andel) => Math.max(1, Math.ceil(n * andel));
        const G = { kung: grans(0.02), guld: grans(0.12), silver: grans(0.4) };
        const div = !plats ? null : plats <= G.kung ? 'kung' : plats <= G.guld ? 'guld' : plats <= G.silver ? 'silver' : 'brons';
        const tidVid = (k) => (n ? alla[Math.min(n, k) - 1].tid : null);
        return ok({ antal: n, plats, div, tid: plats ? alla[plats - 1].tid : null,
          gransar: { kung: tidVid(G.kung), guld: tidVid(G.guld), silver: tidVid(G.silver) },
          topp: alla.slice(0, 5).map((r) => ({ namn: r.namn, tid: r.tid, du: r.kod === mig })) });
      }

      case '/topplista': {
        const bana = String(d.bana || ''), vecka = String(d.vecka || '');
        if (!BANA_RE.test(bana) || !VECKA_RE.test(vecka)) return fel('ogiltig bana eller vecka');
        return ok({ rader: this.topplista(mig, bana, vecka) });
      }
    }
    return fel('okänd adress', 404);
  }

  // veckans bästa tider på banan för spelaren och vännerna (bäst först; lika tid → den som körde först)
  topplista(mig, bana, vecka) {
    return this.rader(`SELECT w.kod, s.namn, w.tid FROM veckotid w JOIN spelare s ON s.kod = w.kod
        WHERE w.vecka = ? AND w.bana = ? AND (w.kod = ? OR w.kod IN (SELECT b FROM vanner WHERE a = ?)) ORDER BY w.tid, w.t LIMIT 101`, vecka, bana, mig, mig)
      .map((r) => ({ kod: r.kod, namn: r.namn, tid: r.tid, du: r.kod === mig }));
  }

  // token som Apple inte känner igen
  glom(tokens) {
    for (const t of tokens) this.sql.exec('DELETE FROM tokens WHERE token = ?', t);
  }

  // telefoner för en nyhetsnotis: spelare som inte varit inne på `dagar` dagar (eller bara `koder`, för prov)
  nyhet(typ, dagar, nu, koder) {
    const rader = koder
      ? this.rader(`SELECT t.token, t.lang, t.kod FROM tokens t WHERE t.kod IN (${koder.map(() => '?').join(', ') || "''"})`, ...koder)
      : this.rader('SELECT t.token, t.lang, t.kod FROM tokens t JOIN spelare s ON s.kod = t.kod WHERE s.inne_t IS NULL OR s.inne_t < ?', nu - dagar * 86400000);
    return rader.map((r) => ({ till: r.kod, token: r.token, lang: r.lang || 'en', body: (TEXT[typ][r.lang] || TEXT[typ].en)(), collapse: typ, data: { typ, open: 'gp' } }));
  }

  // testspelare bort (bara via /test/stada med TEST_NYCKEL)
  stada(koder) {
    if (!koder.length) return { borttagna: 0 };
    const q = koder.map(() => '?').join(', ');
    const n = this.rad(`SELECT COUNT(*) AS n FROM spelare WHERE kod IN (${q})`, ...koder).n;
    for (const [tab, villkor] of [['tokens', 'kod'], ['brevlada', 'kod'], ['rekord', 'kod'], ['veckotid', 'kod'], ['bjudlogg', 'kod'], ['spoke', 'kod'], ['spelare', 'kod']])
      this.sql.exec(`DELETE FROM ${tab} WHERE ${villkor} IN (${q})`, ...koder);
    this.sql.exec(`DELETE FROM brevlada WHERE fran IN (${q})`, ...koder);
    for (const tab of ['vanner', 'par']) this.sql.exec(`DELETE FROM ${tab} WHERE a IN (${q}) OR b IN (${q})`, ...koder, ...koder);
    this.sql.exec(`DELETE FROM sparr WHERE fran IN (${q}) OR till IN (${q})`, ...koder, ...koder);
    this.sql.exec(`UPDATE spelare SET vervad_av = NULL WHERE vervad_av IN (${q})`, ...koder);
    return { borttagna: n };
  }
}

// ---------- Reläet: en Durable Object per rumskod ----------
// Värden har taggen 'vard', gästerna 'gast' + 'g<id>'. En anslutning som nekas (4009/4004/4008) får taggen 'nekad'
// och stängs direkt, så att klienten ser stängningskoden. Hibernation-API:t: rummet kostar inget när det är tyst.
const MAX_GASTER = 8, MAX_MEDD = 64 * 1024;

export class Rum extends DurableObject {
  oppna(tagg) { return this.ctx.getWebSockets(tagg).filter((w) => w.readyState === 1); }
  skicka(ws, s) { try { ws.send(s); } catch { /* på väg ut */ } }
  stang(ws, kod, orsak) { try { ws.close(kod, orsak); } catch { /* redan stängd */ } }

  async fetch(req) {
    const roll = new URL(req.url).searchParams.get('roll');
    if (roll !== 'vard' && roll !== 'gast') return new Response('roll=vard eller roll=gast\n', { status: 400 });
    const [klient, server] = Object.values(new WebSocketPair());
    const vard = this.oppna('vard');
    // (en nekad anslutning tas emot utan hibernation och stängs direkt – annars dröjer stängningen ~10 s hos klienten)
    const neka = (kod, orsak) => { server.accept(); this.stang(server, kod, orsak); };
    if (roll === 'vard') {
      if (vard.length) neka(4009, 'rummet har redan en värd');
      else { await this.ctx.storage.put('nr', 0); this.ctx.acceptWebSocket(server, ['vard']); }
    } else if (!vard.length) neka(4004, 'ingen värd i rummet');
    else if (this.oppna('gast').length >= MAX_GASTER) neka(4008, 'rummet är fullt');
    else {
      const id = ((await this.ctx.storage.get('nr')) || 0) + 1;
      await this.ctx.storage.put('nr', id);
      this.ctx.acceptWebSocket(server, ['gast', 'g' + id]);
      server.serializeAttachment({ id });
      for (const v of vard) this.skicka(v, JSON.stringify({ t: 'join', id }));
    }
    return new Response(null, { status: 101, webSocket: klient });
  }

  webSocketMessage(ws, msg) {
    if (typeof msg !== 'string' || msg.length > MAX_MEDD) return;
    const taggar = this.ctx.getTags(ws);
    if (taggar.includes('vard')) {
      let m; try { m = JSON.parse(msg); } catch { return; }
      if (!m || typeof m !== 'object' || m.d === undefined) return;
      const ut = JSON.stringify(m.d);
      const mot = m.to === '*' ? this.oppna('gast') : this.oppna('g' + m.to);
      for (const g of mot) this.skicka(g, ut);
    } else if (taggar.includes('gast')) {
      try { JSON.parse(msg); } catch { return; }
      const id = ws.deserializeAttachment()?.id;
      for (const v of this.oppna('vard')) this.skicka(v, `{"t":"m","id":${id},"d":${msg}}`);
    }
  }

  async borta(ws) {
    const taggar = this.ctx.getTags(ws);
    if (taggar.includes('vard')) {
      for (const g of this.ctx.getWebSockets('gast')) this.stang(g, 4001, 'värden gick');
      await this.ctx.storage.deleteAll();   // rummet försvinner
    } else if (taggar.includes('gast')) {
      const id = ws.deserializeAttachment()?.id;
      for (const v of this.oppna('vard')) this.skicka(v, JSON.stringify({ t: 'leave', id }));
    }
  }
  async webSocketClose(ws, kod) {
    this.stang(ws, kod === 1005 || kod === 1006 ? 1000 : kod, '');
    await this.borta(ws);
  }
  async webSocketError(ws) { await this.borta(ws); }
}
