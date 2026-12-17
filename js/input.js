// Tangentbord, handkontroll och pekskärm → körkommandon + menyhändelser.
const keys = new Set();
const actions = [];
const MAP_ACT = {
  ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
  Enter: 'ok', Space: 'ok', NumpadEnter: 'ok', Escape: 'back', Backspace: 'back', KeyP: 'pause', KeyM: 'music', KeyR: 'reset', KeyT: 'horn', KeyH: 'horn', KeyB: 'box', Digit1: 'tyre1', Digit2: 'tyre2', Digit3: 'tyre3', Numpad1: 'tyre1', Numpad2: 'tyre2', Numpad3: 'tyre3',
};
// pek: 'peka' = håll fingret var som helst och dra åt det håll bilen ska köra (på skärmen) – bilen svänger dit själv,
//        drar man bakåt backar bilen och vänder (Carl 2026-12-17: «styrningen är för svår … man måste kunna backa»);
// 'dra' = håll fingret för gas, dra i sidled för att styra, släpp för att bromsa;
// 'knappar' = styrknappar + gas/broms (autoGas = bilen gasar själv)
export const input = { touch: false, touchMode: 'peka', autoGas: false, pointer: null, press: null, lastDevice: 'kb' };
// dra-styrningen: hur långt (spelpixlar) fingret dras för fullt rattutslag
export const DRAG_R = 22;
// peka-styrningen: spakens radie och dödzon (spelpixlar)
export const STICK_R = 20, STICK_DEAD = 5;

addEventListener('keydown', (e) => {
  if (e.repeat) { if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault(); return; }
  keys.add(e.code); input.lastDevice = 'kb';
  const a = MAP_ACT[e.code];
  if (a) actions.push(a);
  if (/^Key[A-Z]$/.test(e.code)) actions.push({ ch: e.code.slice(3) });
  if (/^(Digit|Numpad)[0-9]$/.test(e.code)) actions.push({ ch: e.code.slice(-1) });
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
});
addEventListener('keyup', (e) => keys.delete(e.code));
addEventListener('blur', () => keys.clear());

// ---------- pek ----------
export const touchButtons = []; // {id, x, y, r} i spelpixlar, sätts av main
const touches = new Map();
const TAP = new Set(['pause', 'box', 'tyre']); // knappar som ger en händelse i stället för att hållas
let toLogical = (x, y) => [x, y];
export function setPointerMap(fn) { toLogical = fn; }
function hitButton(x, y) {
  let best = null, bd = 1e9;
  for (const b of touchButtons) { const d = Math.hypot(x - b.x, y - b.y); if (d < b.r + 6 && d < bd) { bd = d; best = b.id; } }
  return best;
}
function onTouch(e) {
  input.touch = true; input.lastDevice = 'touch';
  for (const t of e.changedTouches) {
    const [x, y] = toLogical(t.clientX, t.clientY);
    if (e.type === 'touchstart') {
      const b = hitButton(x, y);
      touches.set(t.identifier, { b, x, y, x0: x, y0: y, ly: y, drag: false });
      // menyer: knappen trycks ned direkt men utlöses när fingret släpps (dra = rulla, inget tryck)
      if (!b) input.press = [x, y];
      if (TAP.has(b)) actions.push(b);
    } else if (e.type === 'touchmove') {
      const o = touches.get(t.identifier);
      if (o) {
        o.x = x; o.y = y; const b = hitButton(x, y); if (b && !TAP.has(b) && !TAP.has(o.b) && (o.b || input.touchMode === 'knappar')) o.b = b; // styrfingret glider inte in i knapparna
        if (!o.b) {
          if (!o.drag && Math.hypot(x - o.x0, y - o.y0) > 5) { o.drag = true; input.press = null; }
          if (o.drag && y !== o.ly) { actions.push({ drag: y - o.ly }); o.ly = y; }
        }
      }
    } else {
      const o = touches.get(t.identifier);
      if (o && !o.b && !o.drag && e.type === 'touchend') actions.push({ tap: [o.x0, o.y0] });
      if (o && !o.b) input.press = null;
      touches.delete(t.identifier);
    }
  }
  e.preventDefault();
}
for (const ev of ['touchstart', 'touchmove', 'touchend', 'touchcancel']) addEventListener(ev, onTouch, { passive: false });
let mouseDown = null;
addEventListener('mousedown', (e) => { if (input.touch) return; const p = toLogical(e.clientX, e.clientY); mouseDown = p; input.press = p; input.lastDevice = 'mouse'; });
addEventListener('mouseup', (e) => {
  if (input.touch || !mouseDown) return;
  const p = toLogical(e.clientX, e.clientY);
  if (Math.hypot(p[0] - mouseDown[0], p[1] - mouseDown[1]) < 8) actions.push({ tap: mouseDown });
  mouseDown = null; input.press = null;
});
addEventListener('mousemove', (e) => { if (input.touch) return; input.pointer = toLogical(e.clientX, e.clientY); if (mouseDown) input.press = input.pointer; });
addEventListener('wheel', (e) => actions.push(e.deltaY > 0 ? 'down' : 'up'), { passive: true });

// ---------- handkontroll ----------
let padPrev = [];
function pollPad() {
  const pads = navigator.getGamepads ? navigator.getGamepads() : [];
  const p = pads && [...pads].find((g) => g && g.connected);
  if (!p) return null;
  const b = (i) => !!(p.buttons[i] && p.buttons[i].pressed);
  const v = (i) => (p.buttons[i] ? p.buttons[i].value : 0);
  const now = p.buttons.map((x) => x.pressed);
  const edge = (i) => now[i] && !padPrev[i];
  if (edge(12)) actions.push('up'); if (edge(13)) actions.push('down'); if (edge(14)) actions.push('left'); if (edge(15)) actions.push('right');
  if (edge(0)) actions.push('ok'); if (edge(1)) actions.push('back'); if (edge(9)) actions.push('pause');
  const ax = p.axes[0] || 0, ay = p.axes[1] || 0;
  if (Math.abs(ay) > 0.6 && !(padPrev.ay > 0.6 && Math.sign(ay) === Math.sign(padPrev.ayv))) actions.push(ay < 0 ? 'up' : 'down');
  padPrev = now; padPrev.ay = Math.abs(ay); padPrev.ayv = ay;
  if (now.some(Boolean) || Math.abs(ax) > 0.3) input.lastDevice = 'pad';
  return {
    steer: Math.abs(ax) > 0.12 ? ax : (b(14) ? -1 : b(15) ? 1 : 0),
    gas: Math.max(v(7), b(0) ? 1 : 0), brake: Math.max(v(6), b(1) ? 1 : 0),
    fire: b(2) || b(5), rear: b(3) || b(4), nitro: b(10) || b(11) || (v(7) > 0.5 && b(5) && false),
  };
}

export function pollActions() { pollPadOnce(); return actions.splice(0); }
let padState = null, padT = -1;
function pollPadOnce() { const t = performance.now(); if (t - padT > 8) { padState = pollPad(); padT = t; } }

// Körkommandon för spelarens bil
const clamp1 = (v) => Math.max(-1, Math.min(1, v));
const wrapA = (a) => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
const unstick = { t: 0, stuck: 0, back: 0, dir: 1 };
export function driveInput(inp, car = null, running = true) {
  pollPadOnce();
  const k = (c) => keys.has(c);
  let steer = (k('ArrowLeft') || k('KeyA') ? -1 : 0) + (k('ArrowRight') || k('KeyD') ? 1 : 0);
  let gas = k('ArrowUp') || k('KeyW') ? 1 : 0, brake = k('ArrowDown') || k('KeyS') ? 1 : 0;
  let fire = k('Space') || k('KeyX') || k('KeyJ'), rear = k('KeyZ') || k('KeyK') || k('KeyE'), nitro = k('ShiftLeft') || k('ShiftRight') || k('KeyC') || k('KeyL');
  if (padState) {
    if (padState.steer) steer = padState.steer;
    gas = Math.max(gas, padState.gas); brake = Math.max(brake, padState.brake);
    fire ||= padState.fire; rear ||= padState.rear; nitro ||= padState.nitro;
  }
  if (input.touch && (input.touchMode === 'dra' || input.touchMode === 'peka')) {
    // första fingret som inte är på en knapp styr; ankaret följer med när man drar förbi fullt utslag
    let any = false, drive = null, back = false;
    for (const t of touches.values()) {
      if (t.b === 'pause' || t.b === 'box' || t.b === 'tyre') continue;
      any = true;
      if (t.b === 'fire') fire = true; else if (t.b === 'rear') rear = true; else if (t.b === 'nitro') nitro = true; else if (t.b === 'back') back = true;
      else if (!t.b && !drive) drive = t;
    }
    if (input.touchMode === 'peka') {
      // spaken: riktningen på skärmen = riktningen bilen ska köra åt; bilen svänger själv dit
      if (drive) {
        if (drive.ax == null) { drive.ax = drive.x0; drive.ay = drive.y0; }
        let dx = drive.x - drive.ax, dy = drive.y - drive.ay, l = Math.hypot(dx, dy);
        if (l > STICK_R) { drive.ax = drive.x - dx / l * STICK_R; drive.ay = drive.y - dy / l * STICK_R; dx = dx / l * STICK_R; dy = dy / l * STICK_R; l = STICK_R; }
        gas = 1;
        if (l > STICK_DEAD && car) {
          // skärm → värld (iso 2:1): sx = x − y, sy = (x + y)/2
          const want = Math.atan2(dy - dx / 2, dy + dx / 2);
          const diff = wrapA(want - car.ang);
          const ad = Math.abs(diff);
          // spaken pekar bakåt: backa och vrid fronten mot spaken (trepunktsvändning); i fart framåt bromsar bilen först
          if (!drive.rev && ad > 2.0) drive.rev = true; else if (drive.rev && ad < 1.3) drive.rev = false;
          if (drive.rev && car.vf > 25) { gas = 0; brake = 1; steer = steer || clamp1(diff * 2); }
          else if (drive.rev) { gas = 0; brake = 1; steer = steer || -Math.sign(diff); }
          else steer = steer || clamp1(diff * 2.2);
        }
      }
    } else if (drive) {
      if (drive.ax == null) drive.ax = drive.x0;
      let dx = drive.x - drive.ax;
      if (Math.abs(dx) > DRAG_R) { drive.ax = drive.x - Math.sign(dx) * DRAG_R; dx = Math.sign(dx) * DRAG_R; }
      const v = dx / DRAG_R;
      steer = steer || (Math.abs(v) < 0.1 ? 0 : v);
    }
    if (back) { gas = 0; brake = 1; }
    else if (input.touchMode === 'dra' && any) gas = 1;
    // släppt = broms, men bara i fart framåt (bromsen backar annars bilen i stillastående)
    else if (!any && (!car || car.vf > 12)) brake = Math.max(brake, 0.75);
    } else if (input.touch) {
    let tl = false, tr = false, tb = false;
    for (const t of touches.values()) {
      if (t.b === 'left') tl = true; else if (t.b === 'right') tr = true; else if (t.b === 'brake') tb = true;
      else if (t.b === 'fire') fire = true; else if (t.b === 'rear') rear = true; else if (t.b === 'nitro') nitro = true; else if (t.b === 'gas') gas = 1;
    }
    steer = steer || (tl ? -1 : 0) + (tr ? 1 : 0);
    if (tb) brake = 1;
    if (input.autoGas && !tb) gas = 1;
  }
  // fast mot ett räcke eller en klippa med gasen i botten: bilen backar själv en stund och vrider loss (pek-lägena saknar
  // annars ett sätt att backa när fingret pekar framåt)
  const now = performance.now(), fdt = Math.min(0.1, (now - unstick.t) / 1000); unstick.t = now;
  if (input.touch && input.touchMode !== 'knappar' && car && running && !car.air && car.wreckT <= 0) {
    if (unstick.back > 0) { unstick.back -= fdt; gas = 0; brake = 1; steer = unstick.dir; }
    else if (gas > 0 && !brake && Math.abs(car.vf) < 8) { unstick.stuck += fdt; if (unstick.stuck > 0.6) { unstick.back = 0.9; unstick.stuck = 0; unstick.dir = -(Math.sign(steer || car.steer) || 1); } }
    else unstick.stuck = 0;
  } else { unstick.stuck = 0; unstick.back = 0; }
  inp.steer = Math.max(-1, Math.min(1, steer)); inp.gas = gas; inp.brake = brake;
  inp.fire = fire; inp.rear = rear; inp.nitro = nitro;
}
export function heldTouches() { return touches; }
// fingret som styr i dra-läget (för att rita ratt-indikatorn)
export function driveTouch() { for (const t of touches.values()) if (!t.b) return t; return null; }
