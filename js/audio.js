// Ljud med WebAudio: surrande chipmotor med växlar, däckskrik, effekter och chiptune-musik.
let ac = null, master, sfxBus, musicBus, leadBus, echo, noiseBuf = null;
export const audio = { music: true, sfx: true, ready: false };

// iPhone: Web Audio följer annars ljudlöst-knappen, och då hörs ingenting alls (samma lösning som Jupiter Incident).
// 'playback' = som en video- eller musikapp. Äldre iOS utan audioSession: ett tyst <audio>-element i loop.
let tystEl = null;
function ljudlage() {
  try { if (navigator.audioSession) { navigator.audioSession.type = 'playback'; return; } } catch { /* ok */ }
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Macintosh/.test(navigator.userAgent));
  if (!ios || tystEl) return;
  try {
    const n = 2000, b = new Uint8Array(44 + n), v = new DataView(b.buffer), w = (o, str) => [...str].forEach((c, i) => (b[o + i] = c.charCodeAt(0)));
    w(0, 'RIFF'); v.setUint32(4, 36 + n, true); w(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
    v.setUint32(24, 8000, true); v.setUint32(28, 8000, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true); w(36, 'data'); v.setUint32(40, n, true); b.fill(128, 44);
    tystEl = new Audio(URL.createObjectURL(new Blob([b], { type: 'audio/wav' }))); tystEl.loop = true; tystEl.setAttribute('playsinline', '');
    tystEl.play().catch(() => { tystEl = null; });
  } catch { tystEl = null; }
}
// iOS vill att ljudet startas inne i själva trycket, inte senare i spelloopen – första trycket var som helst räcker
for (const ev of ['pointerdown', 'touchend', 'keydown']) document.addEventListener(ev, () => initAudio(), true);
// Starta direkt när spelet öppnas: i appen tillåter webbvyn ljud utan tryck (Capacitor sätter
// mediaTypesRequiringUserActionForPlayback = []), så menymusiken kommer på en gång. I en webbläsare som
// spärrar blir ljudet vilande tills första trycket väcker det (lyssnarna ovan).
queueMicrotask(() => initAudio());

export function initAudio() {
  ljudlage();
  if (ac) { if (ac.state !== 'running') ac.resume().catch(() => {}); if (filEl && filEl.paused) spelaFil(); return; }
  try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch { return; }
  master = ac.createGain(); master.gain.value = 0.8; master.connect(ac.destination);
  sfxBus = ac.createGain(); sfxBus.gain.value = audio.sfx ? 0.55 : 0; sfxBus.connect(master);
  musicBus = ac.createGain(); musicBus.gain.value = audio.music ? 0.2 : 0; musicBus.connect(master);
  // melodin får ett eko (en punkterad åttondel bakåt, sätts per låt) – rymd utan att grumla
  leadBus = ac.createGain(); leadBus.connect(musicBus);
  echo = ac.createDelay(1); const fb = ac.createGain(), wet = ac.createGain();
  fb.gain.value = 0.3; wet.gain.value = 0.32;
  leadBus.connect(echo); echo.connect(fb); fb.connect(echo); echo.connect(wet); wet.connect(musicBus);
  noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  audio.ready = true;
  laddaSfx();
  if (pendingSong) startMusic(pendingSong);
  document.addEventListener('visibilitychange', () => { if (!ac) return; if (document.hidden) ac.suspend(); else ac.resume().catch(() => {}); });
}
export function setMusic(on) {
  audio.music = on; if (musicBus) musicBus.gain.setTargetAtTime(on ? 0.2 : 0, ac.currentTime, 0.05);
  if (filEl) { if (on) spelaFil(); else filEl.pause(); }
}
export function setSfx(on) { audio.sfx = on; if (sfxBus) sfxBus.gain.setTargetAtTime(on ? 0.55 : 0, ac.currentTime, 0.05); }

function noise(t, dur, { f = 2000, q = 1, type = 'bandpass', g = 0.4, f2 = null, bus = sfxBus } = {}) {
  const s = ac.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
  const fl = ac.createBiquadFilter(); fl.type = type; fl.frequency.setValueAtTime(f, t); fl.Q.value = q;
  if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t + dur);
  const gn = ac.createGain(); gn.gain.setValueAtTime(g, t); gn.gain.exponentialRampToValueAtTime(0.001, t + dur);
  s.connect(fl); fl.connect(gn); gn.connect(bus);
  s.start(t, Math.random()); s.stop(t + dur + 0.05);
}
// pulsvåg med valfri pulsbredd (0.125 / 0.25 / 0.5) som i gamla tiders ljudchip
const pulses = {};
function pulse(d) {
  if (pulses[d]) return pulses[d];
  const N = 48, re = new Float32Array(N), im = new Float32Array(N);
  for (let n = 1; n < N; n++) re[n] = (2 / (n * Math.PI)) * Math.sin(n * Math.PI * d);
  return (pulses[d] = ac.createPeriodicWave(re, im));
}
function tone(t, dur, f, { type = 'square', g = 0.2, f2 = null, bus = sfxBus, attack = 0.005, duty = 0, vib = 0 } = {}) {
  const o = ac.createOscillator(); if (duty) o.setPeriodicWave(pulse(duty)); else o.type = type; o.frequency.setValueAtTime(f, t);
  if (vib && dur > 0.22) {
    // vibrato som kommer in en bit in i den långa tonen
    const l = ac.createOscillator(), lg = ac.createGain(); l.frequency.value = 6.2;
    lg.gain.setValueAtTime(0, t); lg.gain.setValueAtTime(0, t + 0.12); lg.gain.linearRampToValueAtTime(f * vib, t + 0.26);
    l.connect(lg); lg.connect(o.frequency); l.start(t); l.stop(t + dur + 0.05);
  }
  if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
  const gn = ac.createGain(); gn.gain.setValueAtTime(0.0001, t); gn.gain.linearRampToValueAtTime(g, t + attack); gn.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(gn); gn.connect(bus); o.start(t); o.stop(t + dur + 0.02);
}

// AI-ljudeffekter (Stable Audio Open, tools/aisfx.py → tools/sfx_valj.py → audio/sfx/<namn>.m4a, val i val.json).
// Talet är nivån (filerna är toppnormerade). UI-pipen (count, go, lap, menu …) är kvar som synt. Saknas eller
// avkodas inte en fil spelas syntljudet nedan.
const AI_SFX = {
  crash: 0.5, bump: 0.35, scrape: 0.25, nitro: 0.45, boom: 0.75, land: 0.4, airgun: 0.35, horn: 0.35, splash: 0.55,
  fell: 0.5, gun: 0.22, missile: 0.4, cannon: 0.7, laser: 0.2, flame: 0.25, zap: 0.45, spike: 0.45, glue: 0.5,
  oil: 0.35, drop: 0.35, cone: 0.4, hit: 0.25, splat: 0.5, animalhit: 0.5, moose: 0.7, thud: 0.45,
  finish: 0.5, buy: 0.4, cash: 0.35, repair: 0.4, pick: 0.35,
};
const sfxBuf = {};
let sfxLaddad = false;
function laddaSfx() {
  if (sfxLaddad || !ac) return; sfxLaddad = true;
  for (const n of Object.keys(AI_SFX)) {
    // iPhone: Capacitors filserver svarar utan HTTP-status (status 0, ok=false) fast filen kom – släpp igenom status 0.
    fetch(`audio/sfx/${n}.m4a`).then((r) => ((r.ok || r.status === 0) ? r.arrayBuffer() : Promise.reject(r.status)))
      .then((b) => new Promise((ok, fel) => ac.decodeAudioData(b, ok, fel))).then((buf) => { sfxBuf[n] = buf; }).catch(() => {});
  }
}
function spelaBuf(buf, g) {
  const s = ac.createBufferSource(), gn = ac.createGain();
  s.buffer = buf; gn.gain.value = g; s.connect(gn); gn.connect(sfxBus); s.start();
}

const last = {};
export function sfx(name, vol = 1) {
  if (!ac || !audio.sfx) return;
  const t = ac.currentTime;
  if (last[name] && t - last[name] < 0.03) return;
  last[name] = t;
  const v = vol;
  if (sfxBuf[name]) { spelaBuf(sfxBuf[name], AI_SFX[name] * v); return; }
  switch (name) {
    case 'count': tone(t, 0.22, 523, { g: 0.22 * v }); break;
    case 'go': tone(t, 0.55, 1046, { g: 0.24 * v }); tone(t, 0.55, 523, { g: 0.14 * v }); break;
    case 'gun': noise(t, 0.05, { f: 2400, q: 0.8, g: 0.3 * v }); tone(t, 0.04, 220, { g: 0.08 * v, f2: 90 }); break;
    case 'missile': noise(t, 0.5, { f: 600, f2: 3000, q: 2, g: 0.35 * v }); break;
    case 'boom': noise(t, 0.8, { f: 900, f2: 80, type: 'lowpass', q: 0.7, g: 0.9 * v }); tone(t, 0.4, 90, { type: 'sine', g: 0.6 * v, f2: 35 }); break;
    case 'crash': noise(t, 0.2, { f: 1400, f2: 300, q: 0.9, g: 0.55 * v }); tone(t, 0.16, 120, { type: 'triangle', g: 0.35 * v, f2: 50 }); break;
    case 'bump': noise(t, 0.12, { f: 700, f2: 200, q: 1, g: 0.35 * v }); break;
    case 'scrape': noise(t, 0.12, { f: 3200, q: 3, g: 0.18 * v }); break;
    case 'pick': [784, 988, 1319].forEach((f, k) => tone(t + k * 0.05, 0.09, f, { g: 0.13 * v })); break;
    case 'cash': tone(t, 0.07, 988, { g: 0.13 * v }); tone(t + 0.07, 0.25, 1319, { g: 0.13 * v }); break;
    case 'repair': tone(t, 0.3, 300, { g: 0.14 * v, f2: 1200 }); break;
    case 'nitro': noise(t, 1.2, { f: 400, f2: 2400, q: 1.2, g: 0.4 * v }); tone(t, 1.0, 70, { type: 'sawtooth', g: 0.12 * v, f2: 140 }); break;
    case 'splash': noise(t, 0.9, { f: 3000, f2: 300, type: 'lowpass', q: 0.5, g: 0.7 * v }); break;
    case 'lap': tone(t, 0.12, 659, { g: 0.16 * v }); tone(t + 0.12, 0.2, 988, { g: 0.16 * v }); break;
    case 'final': [659, 784, 988, 1319].forEach((f, k) => tone(t + k * 0.09, 0.14, f, { g: 0.16 * v })); break;
    case 'finish': [523, 659, 784, 1046, 784, 1046].forEach((f, k) => tone(t + k * 0.11, k === 5 ? 0.6 : 0.14, f, { g: 0.18 * v })); break;
    case 'menu': tone(t, 0.05, 880, { g: 0.08 * v }); break;
    case 'ok': tone(t, 0.06, 660, { g: 0.1 * v }); tone(t + 0.06, 0.1, 1320, { g: 0.1 * v }); break;
    case 'back': tone(t, 0.1, 440, { g: 0.1 * v, f2: 220 }); break;
    case 'buy': [523, 784, 1046, 1568].forEach((f, k) => tone(t + k * 0.06, 0.12, f, { g: 0.12 * v })); break;
    case 'deny': tone(t, 0.18, 160, { g: 0.14 * v, type: 'sawtooth' }); break;
    case 'cone': tone(t, 0.07, 340, { type: 'triangle', g: 0.25 * v, f2: 180 }); break;
    case 'drop': tone(t, 0.06, 200, { g: 0.12 * v, f2: 100 }); noise(t, 0.05, { f: 1500, g: 0.12 * v }); break;
    case 'oil': noise(t, 0.4, { f: 800, f2: 2000, q: 4, g: 0.25 * v }); break;
    case 'hit': noise(t, 0.04, { f: 4000, q: 2, g: 0.2 * v }); break;
    case 'land': noise(t, 0.15, { f: 300, type: 'lowpass', g: 0.5 * v }); break;
    case 'cannon': tone(t, 0.45, 90, { type: 'sine', g: 0.8 * v, f2: 30 }); noise(t, 0.5, { f: 1200, f2: 120, type: 'lowpass', g: 0.7 * v }); break;
    case 'laser': tone(t, 0.06, 1300 + Math.random() * 200, { type: 'square', g: 0.06 * v, f2: 900 }); break;
    case 'flame': noise(t, 0.09, { f: 500 + Math.random() * 300, q: 0.8, g: 0.22 * v }); break;
    case 'zap': noise(t, 0.35, { f: 5000, type: 'highpass', g: 0.35 * v }); tone(t, 0.3, 2200, { type: 'square', g: 0.12 * v, f2: 120 }); break;
    case 'spike': tone(t, 0.08, 1800, { type: 'triangle', g: 0.2 * v }); noise(t, 0.3, { f: 2500, f2: 600, q: 2, g: 0.3 * v }); break;
    case 'glue': tone(t, 0.25, 220, { type: 'sine', g: 0.3 * v, f2: 70 }); noise(t, 0.2, { f: 400, type: 'lowpass', g: 0.25 * v }); break;
    case 'splat': noise(t, 0.14, { f: 500, f2: 150, type: 'lowpass', g: 0.6 * v }); tone(t, 0.1, 160, { type: 'sine', g: 0.4 * v, f2: 55 }); break;
    case 'animalhit': tone(t, 0.1, 120, { type: 'sine', g: 0.5 * v, f2: 50 }); tone(t + 0.02, 0.16, 620, { type: 'square', g: 0.08 * v, f2: 380 }); break;
    case 'moose': tone(t, 0.35, 75, { type: 'sine', g: 0.9 * v, f2: 28 }); noise(t, 0.35, { f: 900, f2: 120, type: 'lowpass', g: 0.8 * v }); noise(t + 0.03, 0.2, { f: 1600, q: 0.8, g: 0.4 * v }); break;
    case 'thud': noise(t, 0.12, { f: 260, type: 'lowpass', g: 0.5 * v }); break;
    case 'fell': noise(t, 0.06, { f: 3000, type: 'highpass', g: 0.4 * v }); tone(t, 0.2, 260, { type: 'triangle', g: 0.3 * v, f2: 80 }); noise(t + 0.05, 0.5, { f: 2200, q: 0.5, g: 0.15 * v }); break;
    case 'airgun': for (let k = 0; k < 4; k++) noise(t + k * 0.11 + Math.random() * 0.03, 0.08, { f: 3500, q: 1.5, g: 0.35 * v }); break;
    case 'light': tone(t, 0.12, 330, { type: 'square', g: 0.14 * v }); break;
    case 'horn': tone(t, 0.38, 440, { type: 'square', g: 0.14 * v }); tone(t, 0.38, 554, { type: 'square', g: 0.11 * v }); break;
  }
}

// ---------- motorn ----------
class Engine {
  constructor(vol) {
    this.o1 = ac.createOscillator(); this.o1.type = 'sawtooth';
    this.o2 = ac.createOscillator(); this.o2.type = 'square';
    this.f = ac.createBiquadFilter(); this.f.type = 'lowpass'; this.f.Q.value = 3;
    this.g = ac.createGain(); this.g.gain.value = 0;
    this.o1.connect(this.f); this.o2.connect(this.f); this.f.connect(this.g); this.g.connect(sfxBus);
    this.o1.start(); this.o2.start();
    this.vol = vol;
    // däckskrik
    this.ns = ac.createBufferSource(); this.ns.buffer = noiseBuf; this.ns.loop = true;
    this.nf = ac.createBiquadFilter(); this.nf.type = 'bandpass'; this.nf.frequency.value = 1500; this.nf.Q.value = 6;
    this.ng = ac.createGain(); this.ng.gain.value = 0;
    this.ns.connect(this.nf); this.nf.connect(this.ng); this.ng.connect(sfxBus); this.ns.start();
  }
  set(speedFrac, throttle, slip, nitro, vol = 1, f1 = false) {
    const t = ac.currentTime;
    speedFrac = Number.isFinite(speedFrac) ? Math.min(1.99, Math.max(0, speedFrac)) : 0; slip = Number.isFinite(slip) ? slip : 0; vol = Number.isFinite(vol) ? vol : 0;
    const gears = f1 ? [0, 0.16, 0.28, 0.4, 0.52, 0.64, 0.76, 0.88, 2] : [0, 0.2, 0.38, 0.56, 0.74, 0.92, 2];
    let gI = 0; while (speedFrac > gears[gI + 1]) gI++;
    const within = (speedFrac - gears[gI]) / (gears[gI + 1] - gears[gI]);
    const rpm = Math.min(1.15, 0.22 + within * 0.8 + (throttle ? 0.08 : 0));
    const f = f1 ? 90 + rpm * 300 + gI * 8 : 42 + rpm * 120 + gI * 6 + (nitro ? 25 : 0);
    this.o1.frequency.setTargetAtTime(f, t, 0.04);
    this.o2.frequency.setTargetAtTime(f * 0.501, t, 0.04);
    this.f.frequency.setTargetAtTime(500 + rpm * 1600 + (throttle ? 600 : 0), t, 0.05);
    this.g.gain.setTargetAtTime((0.05 + (throttle ? 0.07 : 0.03)) * this.vol * vol, t, 0.05);
    this.ng.gain.setTargetAtTime(Math.min(0.16, Math.max(0, slip - 40) * 0.0016) * vol, t, 0.04);
  }
  stop() { try { this.g.gain.setTargetAtTime(0, ac.currentTime, 0.05); this.ng.gain.setTargetAtTime(0, ac.currentTime, 0.05); const s = [this.o1, this.o2, this.ns]; setTimeout(() => s.forEach((o) => o.stop()), 300); } catch { /* */ } }
}
let engines = [];
export function makeEngines(n) {
  stopEngines();
  if (!ac) return [];
  engines = Array.from({ length: n }, (_, k) => new Engine(k === 0 ? 1 : 0.45));
  return engines;
}
export function stopEngines() { engines.forEach((e) => e.stop()); engines = []; }
export function engineSet(k, ...a) { if (engines[k]) engines[k].set(...a); }

// ---------- musik ----------
const NOTE = { C: -9, D: -7, E: -5, F: -4, G: -2, A: 0, B: 2 };
const freq = (n) => { const m = /^([A-G])(#?)(\d)$/.exec(n); return 440 * 2 ** ((NOTE[m[1]] + (m[2] ? 1 : 0) + (+m[3] - 4) * 12) / 12); };
const bars = (...b) => b.join(' ').split(/\s+/).filter(Boolean);
const arp = (a, b, c, d, n = 4) => Array(n).fill(`${a} ${b} ${c} ${b}`).join(' ');
// Kurvkungens egna låtar (2026-12-11): snabb arkad-chiptune – pulsvågslead med eko och vibrato, tunn 12,5 %-arpeggio,
// galopperande trianglebas och brustrummor. Molltonarter med höjd sjunde ton (harmonisk moll) för det dramatiska.
const gallop = (r) => { const lo = r, hi = r.replace(/\d$/, (o) => +o + 1); return `${lo} . ${lo} ${hi} ${lo} . ${lo} ${hi} ${lo} . ${lo} ${hi} ${lo} . ${hi} ${lo}`; };
const octs = (r) => { const hi = r.replace(/\d$/, (o) => +o + 1); return Array(8).fill(`${r} ${hi}`).join(' '); };
const CH = {
  Em: ['E4', 'G4', 'B4'], C: ['C4', 'E4', 'G4'], D: ['D4', 'F#4', 'A4'], B: ['B3', 'D#4', 'F#4'], Am: ['A3', 'C4', 'E4'], G: ['G4', 'B4', 'D5'],
  Dm: ['D4', 'F4', 'A4'], Bb: ['A#3', 'D4', 'F4'], A: ['A3', 'C#4', 'E4'], Gm: ['G3', 'A#3', 'D4'], F: ['F3', 'A3', 'C4'],
  Cm: ['C4', 'D#4', 'G4'], Ab: ['G#3', 'C4', 'D#4'], G3: ['G3', 'B3', 'D4'], Fm: ['F3', 'G#3', 'C4'],
};
const arps = (...ch) => bars(...ch.map((c) => arp(...CH[c])));
const SONGS = {
  // «Kurvkungen Turbo» – E-moll, 168 slag
  race: {
    bpm: 168, duty: 0.25,
    lead: bars(
      'B4 - E5 - G5 - B5 - - - A5 G5 F#5 - G5 -', 'E5 - - - - - G5 - C6 - B5 - G5 - E5 -', 'F#5 - A5 - D6 - - - C6 - A5 - F#5 - D5 -', 'D#5 - F#5 - B5 - - - A5 - F#5 - D#5 - B4 -',
      'B4 - E5 - G5 - B5 - - - A5 G5 F#5 - G5 -', 'E5 - - - - - G5 - C6 - D6 - E6 - - -', 'C6 - B5 - A5 - E5 - A5 - B5 - C6 - E6 -', 'D#6 - - - B5 - - - F#5 - A5 - B5 - - .',
      'G5 - . G5 . G5 A5 - G5 - E5 - . . C5 -', 'A5 - . A5 . A5 B5 - A5 - F#5 - . . D5 -', 'B5 - . B5 . B5 C6 - D6 - - - B5 - G5 -', 'D#6 - - - C6 - B5 - A5 - G5 - F#5 - D#5 -',
      'E5 - G5 - C6 - E6 - D6 - C6 - B5 - C6 -', 'D6 - - - A5 - F#5 - A5 - D6 - F#6 - - -', 'E6 - D#6 E6 B5 - G5 - E5 - G5 - B5 - E6 -', 'D#6 - - - - - - - F#6 - - - - - . .',
    ),
    arp: arps('Em', 'C', 'D', 'B', 'Em', 'C', 'Am', 'B', 'C', 'D', 'G', 'B', 'C', 'D', 'Em', 'B'),
    bass: bars(...['E2', 'C2', 'D2', 'B1', 'E2', 'C2', 'A1', 'B1', 'C2', 'D2', 'G2', 'B1', 'C2', 'D2', 'E2', 'B1'].map(gallop)),
    drum: bars(...Array(7).fill('K . H K S . H . K . H K S . H H'), 'K . H K S . H . K . S . S S S S', ...Array(7).fill('K . H . S . H . K K H . S . H S'), 'S . S . S S S . K . S S S S S S'),
  },
  // «Nattpatrull» – C-moll, 160 slag, mörkare
  nattpatrull: {
    bpm: 160, duty: 0.125,
    lead: bars(
      'G5 - - - D#5 - C5 - D#5 - G5 - C6 - B5 -', 'C6 - - - G#5 - - - D#5 - G#5 - C6 - D#6 -', 'D6 - - - A#5 - F5 - A#5 - D6 - F6 - D6 -', 'B5 - - - - - G5 - D6 - - - B5 - G5 -',
      'G5 - - - D#5 - C5 - D#5 - G5 - C6 - B5 -', 'C6 - - - D#6 - - - G#6 - G6 - F6 - D#6 -', 'F6 - D#6 - C6 - G#5 - F5 - G#5 - C6 - F6 -', 'D6 - - - B5 - - - G5 - - - . . . .',
      'D#5 - . D#5 G#5 - C6 - . . G#5 - D#5 - C5 -', 'F5 - . F5 A#5 - D6 - . . A#5 - F5 - D5 -', 'G5 - G5 - D#6 - D6 - C6 - - - G5 - - -', 'C6 - D6 - D#6 - F6 - G6 - - - D#6 - C6 -',
      'C6 - - - G#5 - C6 - D#6 - - - C6 - G#5 -', 'D6 - - - A#5 - D6 - F6 - - - D6 - A#5 -', 'B5 - C6 - D6 - B5 - G5 - A5 - B5 - D6 -', 'G6 - - - - - - - F6 - D6 - B5 - . .',
    ),
    arp: arps('Cm', 'Ab', 'Bb', 'G3', 'Cm', 'Ab', 'Fm', 'G3', 'Ab', 'Bb', 'Cm', 'Cm', 'Ab', 'Bb', 'G3', 'G3'),
    bass: bars(...['C2', 'G#1', 'A#1', 'G1', 'C2', 'G#1', 'F1', 'G1', 'G#1', 'A#1', 'C2', 'C2', 'G#1', 'A#1', 'G1', 'G1'].map(gallop)),
    drum: bars(...Array(7).fill('K . H . S . H K . K H . S . H H'), 'K . S . K . S . S S S . S S S S', ...Array(7).fill('K . K . S . H K K . K . S . H S'), 'S S S S K . S S S S K . S S S S'),
  },
  // «Garaget» – D-moll, 140 slag, menymusik
  menu: {
    bpm: 140, duty: 0.25,
    lead: bars(
      'D5 - - - A4 - D5 - F5 - - - E5 - D5 -', 'D5 - - - F5 - - - A#5 - - - A5 - F5 -', 'G5 - - - E5 - C5 - E5 - G5 - C6 - - -', 'C#6 - - - A5 - - - E5 - - - C#5 - E5 -',
      'D5 - - - A4 - D5 - F5 - - - E5 - D5 -', 'D5 - F5 - A#5 - D6 - - - C6 - A#5 - A5 -', 'G5 - - - A#5 - - - D6 - C6 - A#5 - G5 -', 'A5 - - - C#6 - - - E6 - - - . . . .',
      'F5 - . F5 A5 - C6 - . . A5 - F5 - C5 -', 'E5 - . E5 G5 - C6 - . . G5 - E5 - C5 -', 'F5 - . F5 A5 - D6 - . . F6 - E6 - D6 -', 'D6 - - - C6 - A#5 - A5 - G5 - F5 - - -',
      'G5 - A#5 - D6 - G6 - F6 - D6 - A#5 - G5 -', 'A5 - C#6 - E6 - A6 - G6 - E6 - C#6 - A5 -', 'D6 - - - F6 - - - E6 - D6 - C#6 - D6 -', 'E6 - - - - - - - C#6 - - - A5 - . .',
    ),
    arp: arps('Dm', 'Bb', 'C', 'A', 'Dm', 'Bb', 'Gm', 'A', 'F', 'C', 'Dm', 'Bb', 'Gm', 'A', 'Dm', 'A'),
    bass: bars(...['D2', 'A#1', 'C2', 'A1', 'D2', 'A#1', 'G1', 'A1', 'F2', 'C2', 'D2', 'A#1', 'G1', 'A1', 'D2', 'A1'].map(octs)),
    drum: bars(...Array(7).fill('K . H . S . H . K . H K S . H .'), 'K . H . S . H . K . S . S S S S', ...Array(7).fill('K . H K S . H . K . H K S . H H'), 'K . S . K . S . S S S . S S S S'),
  },
};
function events(seq) {
  const out = [];
  for (let i = 0; i < seq.length; i++) {
    const n = seq[i];
    if (n === '-' || n === '.') continue;
    let len = 1; while (seq[i + len] === '-') len++;
    out[i] = { n, len };
  }
  return out;
}
// AI-låtarna (Carls val 2026-12-11, tools/musik-in.sh → audio/musik). Menyn har sin låt; varje lopp slumpar en
// annan låt än förra gången ur sin lista. Går filen inte att spela (saknas, avkodas inte) spelas syntlåten ovan.
const MUSIK = {
  menu: ['meny'],
  race: ['fet', 'grym', 'ager', 'arkad3', 'euro', 'fm'],
  nattpatrull: ['psy', 'fmpsy', 'grym', 'ager'],
};
const FIL_GAIN = 2.2; // mp3:orna är mastrade till -15 LUFS; musicBus (0.2) är avvägd för syntlåtarna
let filEl = null, filGain = null, filNamn = null, filVill = false, senaste = '';
function filMusik(name) {
  const lista = MUSIK[name];
  if (!lista || !ac) return false;
  try {
    if (!filEl) {
      filEl = new Audio(); filEl.loop = true; filEl.preload = 'auto'; filEl.setAttribute('playsinline', '');
      filGain = ac.createGain(); filGain.gain.value = FIL_GAIN; filGain.connect(musicBus);
      ac.createMediaElementSource(filEl).connect(filGain);
      filEl.addEventListener('error', () => { if (filVill && filNamn) { const n = filNamn; stoppaFil(); synthMusik(n); } });
    }
  } catch { filEl = null; return false; }
  const val = lista.filter((l) => l !== senaste);
  const lat = (val.length ? val : lista)[Math.floor(Math.random() * (val.length || lista.length))];
  senaste = lat; filNamn = name; filVill = true;
  filEl.src = `audio/musik/${lat}.mp3`;
  spelaFil();
  return true;
}
function spelaFil() {
  if (!filEl || !filVill || !audio.music || document.hidden) return;
  const p = filEl.play(); if (p) p.catch(() => {}); // spärrat före första trycket: initAudio försöker igen
}
function stoppaFil() { filVill = false; filNamn = null; if (filEl) filEl.pause(); }
document.addEventListener('visibilitychange', () => { if (!filEl) return; if (document.hidden) filEl.pause(); else spelaFil(); });

let pendingSong = null, timer = 0, song = null, step = 0, nextT = 0;
export function startMusic(name) {
  pendingSong = name;
  if (!ac) return;
  if ((song && song.name === name) || filNamn === name) return;
  stopMusic(); pendingSong = name;
  if (filMusik(name)) return;
  synthMusik(name);
}
function synthMusik(name) {
  const S = SONGS[name];
  song = { name, bpm: S.bpm, duty: S.duty || 0.25, len: S.lead.length, lead: events(S.lead), arp: events(S.arp), bass: events(S.bass), drum: S.drum };
  echo.delayTime.setValueAtTime((60 / S.bpm / 4) * 3, ac.currentTime);
  step = 0; nextT = ac.currentTime + 0.08;
  timer = setInterval(sched, 25);
}
export function stopMusic() { clearInterval(timer); timer = 0; song = null; stoppaFil(); }
function sched() {
  if (!song || !ac) return;
  const dt = 60 / song.bpm / 4;
  while (nextT < ac.currentTime + 0.15) {
    const t = nextT, i = step % song.len;
    const L = song.lead[i]; if (L) tone(t, L.len * dt * 0.92, freq(L.n), { g: 0.15, bus: leadBus, attack: 0.006, duty: song.duty, vib: 0.012 });
    const A = song.arp[i]; if (A) tone(t, dt * 0.7, freq(A.n), { g: 0.06, bus: musicBus, duty: 0.125 });
    const B = song.bass[i]; if (B) tone(t, B.len * dt * 0.9, freq(B.n), { type: 'triangle', g: 0.42, bus: musicBus });
    const D = song.drum[i];
    if (D === 'K') tone(t, 0.14, 150, { type: 'sine', g: 0.7, f2: 40, bus: musicBus });
    else if (D === 'S') { noise(t, 0.12, { f: 2500, type: 'highpass', g: 0.32, bus: musicBus }); tone(t, 0.08, 190, { type: 'triangle', g: 0.25, bus: musicBus }); }
    else if (D === 'H') noise(t, 0.03, { f: 8000, type: 'highpass', g: 0.12, bus: musicBus });
    nextT += dt; step++;
  }
}
