// Renderar spelets låtar offline (samma synt som js/audio.js) till WAV, för att lyssna utan spelet.
//   node tools/musikprov.mjs  → tools/out/musik/<låt>.wav
import fs from 'fs';
import { createRequire } from 'module';
const require = createRequire('D:/Qisy/QISYFrontend/QISYFrontend-1/package.json');
const { chromium } = require('playwright');
const src = fs.readFileSync(new URL('../js/audio.js', import.meta.url), 'utf8');
const cut = (a, b) => src.slice(src.indexOf(a), src.indexOf(b));
const code = [cut('function noise(', 'const last = {};'), cut('const NOTE =', 'let pendingSong')].join('\n');
const browser = await chromium.launch();
const page = await browser.newPage();
await page.goto('about:blank');
for (const name of ['menu', 'race', 'nattpatrull']) {
  const b64 = await page.evaluate(async ([code, name]) => {
    const tmp = new Function(code + '; return SONGS;')();
    const S = tmp[name], dt = 60 / S.bpm / 4, laps = 2, T = S.lead.length * dt * laps + 1.5, SR = 44100;
    const ac = new OfflineAudioContext(1, Math.ceil(T * SR), SR);
    const run = new Function('ac', 'S', 'dt', 'laps', code + `
      const master = ac.createGain(); master.gain.value = 0.8; master.connect(ac.destination);
      const musicBus = ac.createGain(); musicBus.gain.value = 0.9; musicBus.connect(master);
      const sfxBus = musicBus;
      const leadBus = ac.createGain(); leadBus.connect(musicBus);
      const echo = ac.createDelay(1), fb = ac.createGain(), wet = ac.createGain(); fb.gain.value = 0.3; wet.gain.value = 0.32;
      leadBus.connect(echo); echo.connect(fb); fb.connect(echo); echo.connect(wet); wet.connect(musicBus); echo.delayTime.value = dt * 3;
      noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      const song = { duty: S.duty || 0.25, len: S.lead.length, lead: events(S.lead), arp: events(S.arp), bass: events(S.bass), drum: S.drum };
      let t = 0.2;
      for (let step = 0; step < song.len * laps; step++, t += dt) {
        const i = step % song.len;
        const L = song.lead[i]; if (L) tone(t, L.len * dt * 0.92, freq(L.n), { g: 0.15, bus: leadBus, attack: 0.006, duty: song.duty, vib: 0.012 });
        const A = song.arp[i]; if (A) tone(t, dt * 0.7, freq(A.n), { g: 0.06, bus: musicBus, duty: 0.125 });
        const B = song.bass[i]; if (B) tone(t, B.len * dt * 0.9, freq(B.n), { type: 'triangle', g: 0.42, bus: musicBus });
        const D2 = song.drum[i];
        if (D2 === 'K') tone(t, 0.14, 150, { type: 'sine', g: 0.7, f2: 40, bus: musicBus });
        else if (D2 === 'S') { noise(t, 0.12, { f: 2500, type: 'highpass', g: 0.32, bus: musicBus }); tone(t, 0.08, 190, { type: 'triangle', g: 0.25, bus: musicBus }); }
        else if (D2 === 'H') noise(t, 0.03, { f: 8000, type: 'highpass', g: 0.12, bus: musicBus });
      }`.replace(/^/, 'let noiseBuf;\n'));
    run(ac, S, dt, laps);
    const buf = await ac.startRendering(), ch = buf.getChannelData(0);
    let peak = 0; for (const v of ch) peak = Math.max(peak, Math.abs(v));
    const k = 0.89 / (peak || 1), n = ch.length, out = new DataView(new ArrayBuffer(44 + n * 2));
    const w = (o, s) => [...s].forEach((c, i) => out.setUint8(o + i, c.charCodeAt(0)));
    w(0, 'RIFF'); out.setUint32(4, 36 + n * 2, true); w(8, 'WAVEfmt '); out.setUint32(16, 16, true); out.setUint16(20, 1, true); out.setUint16(22, 1, true);
    out.setUint32(24, SR, true); out.setUint32(28, SR * 2, true); out.setUint16(32, 2, true); out.setUint16(34, 16, true); w(36, 'data'); out.setUint32(40, n * 2, true);
    for (let i = 0; i < n; i++) out.setInt16(44 + i * 2, Math.max(-1, Math.min(1, ch[i] * k)) * 32767, true);
    const u = new Uint8Array(out.buffer); let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000));
    return btoa(s);
  }, [code, name]);
  fs.writeFileSync(`tools/out/musik/${name}.wav`, Buffer.from(b64, 'base64'));
  console.log('skrev', name);
}
await browser.close();
