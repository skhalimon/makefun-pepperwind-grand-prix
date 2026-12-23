// Pepperwind Grand Prix — race state, kart physics, AI drivers, items,
// laps and positions. Rendering lives in render.js, the circuit in track.js.
import { TRACK_LEN, ROAD_HALF, pointAt, nearest, bendAt, makeCrates, PADS, onCut } from './track.js';
import { drawWorld } from './render.js';
import { ensureAudio, engineSound, sfx, toggleMute } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const $ = id => document.getElementById(id);
const LAPS = 3;

const DRIVERS = [
  { name: 'You', color: '#e8452c', dark: '#982416', helmet: '#ffd94d', suit: '#2c7be8', skill: 1 },
  { name: 'Pippa', color: '#2c7be8', dark: '#174a8a', helmet: '#ffffff', suit: '#e8452c', skill: 0.985 },
  { name: 'Bruno', color: '#37b06a', dark: '#1e6b3e', helmet: '#ffd94d', suit: '#333', skill: 0.975 },
  { name: 'Suki', color: '#ff8fb2', dark: '#c2517a', helmet: '#7a4fd0', suit: '#fff', skill: 0.99 },
  { name: 'Otto', color: '#e8a02c', dark: '#9a640f', helmet: '#2c7be8', suit: '#333', skill: 0.965 },
  { name: 'Mira', color: '#7a4fd0', dark: '#4a2b8a', helmet: '#ff8fb2', suit: '#ffd94d', skill: 0.98 },
  { name: 'Felix', color: '#22b8b0', dark: '#12706b', helmet: '#e8452c', suit: '#fff', skill: 0.97 },
  { name: 'Nora', color: '#f2f0e6', dark: '#8a8578', helmet: '#37b06a', suit: '#e8a02c', skill: 0.955 },
];

const ITEMS = {
  pepper: { icon: '🌶️', name: 'PEPPER BOOST' },
  soap: { icon: '🫧', name: 'SOAP SLICK' },
  bubble: { icon: '🛡️', name: 'BUBBLE SHIELD' },
};

const state = {
  phase: 'title', // title | countdown | racing | paused | finished
  time: 0, countdown: 0, lapStart: 0, bestLap: 0, lastLap: 0,
  karts: [], crates: makeCrates(), slicks: [],
  particles: [], camera: { x: 500, y: 1250, zoom: 0.92 }, shake: 0,
};
const keys = new Set();
let toastTimer = 0;

function toast(msg) {
  const el = $('toast');
  el.textContent = msg; el.style.opacity = 1;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.style.opacity = 0, 2200);
}

function makeKarts() {
  return DRIVERS.map((d, i) => {
    const row = Math.floor(i / 2), col = i % 2;
    const s = -46 - row * 74, side = col ? 46 : -46;
    const p = pointAt(s, side);
    return {
      ...d, number: i + 1, isPlayer: i === 0,
      x: p.x, y: p.y, angle: p.angle, vx: 0, vy: 0,
      s, total: s, hint: nearest(p.x, p.y, 0).index,
      lap: 1, item: null, boost: 0, shield: 0, spin: 0, drift: 0, draft: 0,
      itemTimer: 2 + Math.random() * 4, lane: (Math.random() - 0.5) * 90,
      finished: false, finishTime: 0, offroad: false,
    };
  });
}

function reset() {
  state.karts = makeKarts();
  state.crates = makeCrates();
  state.slicks = []; state.particles = [];
  state.time = 0; state.shake = 0;
  state.lapStart = 0; state.bestLap = 0; state.lastLap = 0;
  const p = state.karts[0];
  state.camera.x = p.x; state.camera.y = p.y;
  updateHud();
}

function startRace() {
  ensureAudio();
  reset();
  $('overlay').style.display = 'none';
  $('finish').hidden = true;
  state.phase = 'countdown';
  state.countdown = 3.999;
}

const player = () => state.karts[0];
const speedOf = k => Math.hypot(k.vx, k.vy);
const ordinal = n => n + (['th', 'st', 'nd', 'rd'][n % 10 > 3 || (n % 100 >= 11 && n % 100 <= 13) ? 0 : n % 10]);

function standings() {
  return [...state.karts].sort((a, b) =>
    (b.finished - a.finished) ||
    (a.finished && b.finished ? a.finishTime - b.finishTime : b.total - a.total));
}

function fmtTime(t) {
  const m = Math.floor(t / 60), s = t - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}

function updateHud() {
  const p = player(), order = standings();
  $('lap').textContent = `LAP ${Math.min(p.lap, LAPS)}/${LAPS}`;
  $('clock').textContent = state.bestLap
    ? `${fmtTime(state.time)} · BEST ${fmtTime(state.bestLap)}`
    : fmtTime(state.time);
  $('position').textContent = ordinal(order.indexOf(p) + 1);
  $('speed').textContent = Math.round(speedOf(p) * 0.42);
  const item = p.item ? ITEMS[p.item] : null;
  $('itemIcon').textContent = item ? item.icon : '?';
  $('itemName').textContent = item ? item.name : 'NO ITEM';
  $('standings').innerHTML = order.map(k =>
    `<li class="${k.isPlayer ? 'me' : ''}">${k.name}${k.finished ? ' 🏁' : ''}</li>`).join('');
}

function giveItem(k) {
  const order = standings(), place = order.indexOf(k) + 1;
  const roll = Math.random();
  // Comeback weighting: leaders mostly get defence, trailers get speed.
  k.item = place <= 2 ? (roll < 0.55 ? 'bubble' : roll < 0.85 ? 'soap' : 'pepper')
    : place >= 6 ? (roll < 0.6 ? 'pepper' : roll < 0.82 ? 'bubble' : 'soap')
    : (roll < 0.4 ? 'pepper' : roll < 0.72 ? 'soap' : 'bubble');
  if (k.isPlayer) { sfx.pickup(); toast(`${ITEMS[k.item].icon} ${ITEMS[k.item].name} — Space to use`); }
}

function useItem(k) {
  if (!k.item || k.spin > 0) return;
  const item = k.item; k.item = null;
  if (item === 'pepper') {
    k.boost = Math.max(k.boost, 1.7);
    if (k.isPlayer) { sfx.boost(); toast('🌶️ Pepper boost!'); }
  } else if (item === 'bubble') {
    k.shield = 7;
    if (k.isPlayer) { sfx.shield(); toast('🛡️ Bubble shield up'); }
  } else {
    const bx = k.x - Math.cos(k.angle) * 52, by = k.y - Math.sin(k.angle) * 52;
    state.slicks.push({ x: bx, y: by, rot: Math.random() * 3, owner: k, age: 0 });
    if (k.isPlayer) toast('🫧 Soap slick dropped');
  }
}

function spinKart(k, bySoap) {
  if (k.shield > 0) {
    k.shield = 0;
    if (k.isPlayer) toast('🛡️ Shield popped — saved!');
    return;
  }
  k.spin = 1.15; k.boost = 0;
  if (k.isPlayer) { sfx.spin(); state.shake = 0.35; toast(bySoap ? '🫧 You hit a soap slick!' : '💫 Spun out!'); }
}

function puff(x, y, color, n = 6, spread = 60) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, v = Math.random() * spread;
    state.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
      r: 4 + Math.random() * 7, life: 0.55, max: 0.55, color,
    });
  }
}

function drivePlayer(k, dt) {
  const up = keys.has('arrowup') || keys.has('w');
  const down = keys.has('arrowdown') || keys.has('s');
  const left = keys.has('arrowleft') || keys.has('a');
  const right = keys.has('arrowright') || keys.has('d');
  const drifting = (keys.has('shift')) && (left || right) && speedOf(k) > 190;
  const steer = (right ? 1 : 0) - (left ? 1 : 0);
  const fwd = k.vx * Math.cos(k.angle) + k.vy * Math.sin(k.angle);
  k.angle += steer * dt * (drifting ? 3.1 : 2.15) * Math.min(1, Math.abs(fwd) / 160 + 0.15) * (fwd < -10 ? -1 : 1);
  k.drift = drifting ? Math.min(1, k.drift + dt * 2.2) : 0;
  if (drifting && Math.random() < 0.75)
    puff(k.x - Math.cos(k.angle) * 24, k.y - Math.sin(k.angle) * 24, 'rgba(240,240,240,0.8)', 2, 34);
  if (!drifting && k.drift > 0.55) { // releasing a held drift pays out a mini-boost
    k.boost = Math.max(k.boost, 0.55);
    toast('💨 Drift boost!');
    sfx.boost();
  }
  const power = k.boost > 0 ? 640 : 430;
  if (up || k.boost > 0) { k.vx += Math.cos(k.angle) * power * dt; k.vy += Math.sin(k.angle) * power * dt; }
  if (down) { k.vx -= Math.cos(k.angle) * 380 * dt; k.vy -= Math.sin(k.angle) * 380 * dt; }
}

function driveAI(k, dt) {
  const bend = bendAt(k.s, 300);
  const target = pointAt(k.s + 150 + speedOf(k) * 0.34, k.lane * (1 - bend * 0.6));
  const want = Math.atan2(target.y - k.y, target.x - k.x);
  let diff = want - k.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  k.angle += Math.max(-2.5 * dt, Math.min(2.5 * dt, diff * 5 * dt));
  k.lane += Math.sin(state.time * 0.35 + k.number * 2.1) * dt * 14;
  k.lane = Math.max(-58, Math.min(58, k.lane));
  // gentle rubber-banding keeps the pack — and the item game — alive
  const gap = player().total - k.total;
  const pace = k.skill * (gap > 700 ? 1.045 : gap < -700 ? 0.955 : 1);
  const top = (k.boost > 0 ? 560 : 408 * pace) * (1 - bend * 0.34);
  const fwd = k.vx * Math.cos(k.angle) + k.vy * Math.sin(k.angle);
  if (fwd < top) { k.vx += Math.cos(k.angle) * 420 * dt; k.vy += Math.sin(k.angle) * 420 * dt; }
  k.itemTimer -= dt;
  if (k.item && k.itemTimer <= 0) { useItem(k); k.itemTimer = 2.5 + Math.random() * 4; }
}

// Slipstream: tuck in close behind a rival on the tarmac and the wake
// charges up; hold it for just over a second and it slingshots you past.
// Leaving the wake (or the road) lets the charge bleed away.
function updateDraft(k, dt) {
  const fx = Math.cos(k.angle), fy = Math.sin(k.angle);
  let inWake = false;
  if (!k.finished && k.spin <= 0 && !k.offroad && speedOf(k) > 260) {
    for (const r of state.karts) {
      if (r === k || r.finished) continue;
      const dx = r.x - k.x, dy = r.y - k.y;
      const ahead = dx * fx + dy * fy;
      const side = Math.abs(-dx * fy + dy * fx);
      if (ahead > 56 && ahead < 168 && side < 36) { inWake = true; break; }
    }
  }
  if (!inWake) {
    k.draft = Math.max(0, k.draft - dt * 1.6);
    return;
  }
  k.draft += dt;
  if (Math.random() < 0.8) // wind streaks streaming past the kart
    puff(k.x + fx * 30 + (Math.random() - 0.5) * 44,
      k.y + fy * 30 + (Math.random() - 0.5) * 44, 'rgba(255,255,255,0.75)', 1, 16);
  if (k.draft >= 1.1) {
    k.draft = 0;
    k.boost = Math.max(k.boost, 0.85);
    if (k.isPlayer) { sfx.boost(); toast('💨 Slipstream!'); }
  }
}

function stepKart(k, dt) {
  k.boost = Math.max(0, k.boost - dt);
  k.shield = Math.max(0, k.shield - dt);
  if (k.spin > 0) {
    k.spin -= dt;
    k.angle += dt * 11;
    k.vx *= Math.pow(0.12, dt); k.vy *= Math.pow(0.12, dt);
  } else if (!k.finished) {
    if (k.isPlayer) drivePlayer(k, dt); else driveAI(k, dt);
  }
  // grip: kill sideways slide, harder while drifting
  const fx = Math.cos(k.angle), fy = Math.sin(k.angle);
  const fwd = k.vx * fx + k.vy * fy;
  const sideX = k.vx - fx * fwd, sideY = k.vy - fy * fwd;
  const grip = Math.pow(k.drift > 0 ? 0.16 : 0.0015, dt);
  k.vx = fx * fwd + sideX * grip;
  k.vy = fy * fwd + sideY * grip;
  // surface drag: tarmac < clover cut < grass
  const near = nearest(k.x, k.y, k.hint);
  k.hint = near.index;
  k.offroad = near.dist > ROAD_HALF;
  const drag = k.offroad ? (onCut(k.x, k.y) ? 0.55 : 0.16) : 0.86;
  const keep = Math.pow(drag, dt * (k.boost > 0 ? 0.35 : 1));
  k.vx *= keep; k.vy *= keep;
  const cap = k.boost > 0 ? 590 : 452;
  const sp = speedOf(k);
  if (sp > cap) { k.vx *= cap / sp; k.vy *= cap / sp; }
  k.x += k.vx * dt; k.y += k.vy * dt;
  // progress along the centreline, unwrapped across the start line
  const now = nearest(k.x, k.y, k.hint);
  k.hint = now.index;
  let delta = now.s - k.s;
  if (delta > TRACK_LEN / 2) delta -= TRACK_LEN;
  if (delta < -TRACK_LEN / 2) delta += TRACK_LEN;
  const prevLap = Math.floor(k.total / TRACK_LEN);
  k.total += delta; k.s = now.s;
  const newLap = Math.floor(k.total / TRACK_LEN);
  k.lap = Math.max(1, newLap + 1);
  if (newLap > prevLap && k.total > 0) {
    // Best-lap timing for the player: the first crossing arms the clock,
    // every later crossing closes a lap and keeps the quickest.
    let lapNote = '';
    if (k.isPlayer && state.phase === 'racing') {
      if (state.lapStart > 0 || k.lap > 1) {
        state.lastLap = state.time - state.lapStart;
        if (!state.bestLap || state.lastLap < state.bestLap) {
          state.bestLap = state.lastLap;
          lapNote = ` · ⭐ best lap ${fmtTime(state.bestLap)}`;
        } else {
          lapNote = ` · lap ${fmtTime(state.lastLap)}`;
        }
      }
      state.lapStart = state.time;
    }
    if (k.lap > LAPS && !k.finished) finishKart(k);
    else if (k.isPlayer && state.phase === 'racing') {
      sfx.lap();
      toast((k.lap === LAPS ? '🏁 Final lap!' :
        `Lap ${k.lap} — ${ordinal(standings().indexOf(k) + 1)} place`) + lapNote);
    }
  }
  // boost pads
  for (const pad of PADS) {
    if (Math.hypot(k.x - pad.x, k.y - pad.y) < 58 && k.boost < 0.9) {
      k.boost = 1.05;
      if (k.isPlayer) sfx.boost();
    }
  }
  // item crates
  if (!k.item) for (const c of state.crates) {
    if (c.ready <= 0 && Math.hypot(k.x - c.x, k.y - c.y) < 44) {
      c.ready = 6; giveItem(k);
      puff(c.x, c.y, '#ffd94d', 10, 90);
      break;
    }
  }
  // soap slicks (not your own, not in the first moment)
  for (const s of state.slicks) {
    if (s.owner !== k && s.age > 0.6 && Math.hypot(k.x - s.x, k.y - s.y) < 40 && k.spin <= 0) {
      s.age = 999; spinKart(k, true);
      puff(k.x, k.y, 'rgba(160,225,250,0.9)', 12, 110);
    }
  }
  if (k.offroad && sp > 130 && Math.random() < 0.5)
    puff(k.x, k.y, onCut(k.x, k.y) ? 'rgba(201,161,95,0.8)' : 'rgba(90,160,70,0.8)', 2, 46);
  updateDraft(k, dt);
}

function finishKart(k) {
  k.finished = true; k.finishTime = state.time;
  if (k.isPlayer) {
    state.phase = 'finished';
    sfx.finish();
    const place = standings().indexOf(k) + 1;
    $('finishTitle').textContent =
      place === 1 ? '🏆 You win the Grand Prix!' :
      place <= 3 ? `${ordinal(place)} — on the podium!` : `${ordinal(place)} place`;
    $('results').innerHTML = standings().map(r =>
      `<li class="${r.isPlayer ? 'me' : ''}">${r.name}${r.finished ? ` — ${fmtTime(r.finishTime)}` : ''}</li>`).join('');
    $('finish').hidden = false;
    for (let i = 0; i < 5; i++)
      puff(k.x + (Math.random() - 0.5) * 260, k.y - 60 - Math.random() * 120,
        ['#ffd94d', '#e8452c', '#2c7be8', '#37b06a', '#ff8fb2'][i], 22, 170);
  } else if (state.phase === 'racing') {
    toast(`🏁 ${k.name} finished`);
  }
}

function step(dt) {
  if (state.phase === 'countdown') {
    const before = Math.ceil(state.countdown);
    state.countdown -= dt;
    const after = Math.ceil(state.countdown);
    if (after !== before && after >= 0) sfx.count(after === 0);
    $('banner').textContent = state.countdown > 0.15 ? String(Math.ceil(state.countdown)) : 'GO!';
    if (state.countdown <= -0.55) { state.phase = 'racing'; $('banner').textContent = ''; }
  }
  if (state.phase === 'racing' || state.phase === 'finished') {
    state.time += dt;
    for (const k of state.karts) stepKart(k, dt);
    // kart-to-kart bumps
    for (let i = 0; i < state.karts.length; i++)
      for (let j = i + 1; j < state.karts.length; j++) {
        const a = state.karts[i], b = state.karts[j];
        const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
        if (d > 0 && d < 52) {
          const push = (52 - d) / 2, ux = dx / d, uy = dy / d;
          a.x -= ux * push; a.y -= uy * push;
          b.x += ux * push; b.y += uy * push;
          const rel = (b.vx - a.vx) * ux + (b.vy - a.vy) * uy;
          if (rel < 0) {
            a.vx += ux * rel * 0.55; a.vy += uy * rel * 0.55;
            b.vx -= ux * rel * 0.55; b.vy -= uy * rel * 0.55;
            if ((a.isPlayer || b.isPlayer) && rel < -70) { sfx.bump(); state.shake = Math.max(state.shake, 0.18); }
          }
        }
      }
    for (const c of state.crates) c.ready = Math.max(0, c.ready - dt);
    for (const s of state.slicks) s.age += dt;
    state.slicks = state.slicks.filter(s => s.age < 26);
  }
  for (const p of state.particles) {
    p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt;
    p.vx *= 0.94; p.vy *= 0.94;
  }
  state.particles = state.particles.filter(p => p.life > 0);
  // camera leads the player a little, shakes on hits
  const p = player();
  const tx = p.x + p.vx * 0.34, ty = p.y + p.vy * 0.34;
  state.camera.x += (tx - state.camera.x) * Math.min(1, dt * 4.2);
  state.camera.y += (ty - state.camera.y) * Math.min(1, dt * 4.2);
  state.camera.zoom += ((speedOf(p) > 430 ? 0.84 : 0.94) - state.camera.zoom) * dt * 2;
  state.shake = Math.max(0, state.shake - dt);
  engineSound(Math.min(1, speedOf(p) / 520), state.phase === 'racing');
  updateHud();
}

// Deterministic poses for the entry screenshots (?shot=grid|race|drift|finish).
function pose(name) {
  reset();
  $('overlay').style.display = 'none';
  const place = (k, s, side, speed) => {
    const p = pointAt(s, side);
    k.x = p.x; k.y = p.y; k.angle = p.angle;
    k.vx = Math.cos(p.angle) * speed; k.vy = Math.sin(p.angle) * speed;
    k.s = ((s % TRACK_LEN) + TRACK_LEN) % TRACK_LEN;
    k.total = s; k.hint = nearest(k.x, k.y, 0).index;
    k.lap = Math.max(1, Math.floor(s / TRACK_LEN) + 1);
  };
  if (name === 'grid') {
    state.phase = 'countdown'; state.countdown = 2.4;
    $('banner').textContent = '3';
    const c = pointAt(-210, 30);
    state.camera.x = c.x; state.camera.y = c.y;
  } else if (name === 'race') {
    state.phase = 'racing'; state.time = 74.6;
    const base = TRACK_LEN * 1.16;
    // Pippa leads; the player sits in her slipstream, charge nearly full,
    // with the rest of the pack strung out behind.
    const offsets = [-118, 0, -262, -348, -452, -540, -648, -742];
    const lanes = [22, 22, -40, 48, -56, 10, -28, 44];
    state.karts.forEach((k, i) => place(k, base + offsets[i], lanes[i], 408));
    player().item = 'pepper';
    player().draft = 0.92;
    state.bestLap = 58.4; state.lastLap = 59.1; state.lapStart = 15.5;
    state.camera.x = player().x; state.camera.y = player().y;
  } else if (name === 'drift') {
    state.phase = 'racing'; state.time = 132.2;
    const base = TRACK_LEN * 2.44;
    state.karts.forEach((k, i) => place(k, base - i * 76, [0, -52, 46, -20, 58, -60, 24, -40][i], 420));
    const p = player();
    p.angle += 0.42; p.drift = 0.9; p.item = 'soap'; p.shield = 4;
    state.karts[1].boost = 1.2;
    state.slicks.push({ x: p.x - 130, y: p.y + 70, rot: 0.6, owner: state.karts[3], age: 3 });
    for (let i = 0; i < 26; i++)
      puff(p.x - Math.cos(p.angle) * (24 + i * 7), p.y - Math.sin(p.angle) * (24 + i * 7) + (Math.random() - 0.5) * 26,
        'rgba(245,245,245,0.85)', 1, 12);
    state.camera.x = p.x; state.camera.y = p.y;
  } else if (name === 'finish') {
    state.phase = 'racing'; state.time = 186.4;
    const base = TRACK_LEN * LAPS;
    state.karts.forEach((k, i) => place(k, base + 30 - i * 120, [-20, 42, -52, 16, -36, 56, -8, 34][i], 430));
    player().boost = 1.4;
    finishKart(player());
    state.camera.x = player().x; state.camera.y = player().y;
  }
  updateHud();
}

addEventListener('keydown', e => {
  const key = e.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) e.preventDefault();
  keys.add(key === ' ' ? 'space' : key);
  ensureAudio();
  if (key === ' ' && state.phase === 'racing') useItem(player());
  if (key === 'enter' && state.phase === 'title') startRace();
  if (key === 'r' && state.phase !== 'title') startRace();
  if (key === 'm') toast(toggleMute() ? '🔇 Sound off' : '🔊 Sound on');
  if (key === 'p') {
    if (state.phase === 'racing') { state.phase = 'paused'; $('banner').textContent = 'PAUSED'; }
    else if (state.phase === 'paused') { state.phase = 'racing'; $('banner').textContent = ''; }
  }
});
addEventListener('keyup', e => keys.delete(e.key.toLowerCase() === ' ' ? 'space' : e.key.toLowerCase()));
$('startBtn').addEventListener('click', startRace);
$('againBtn').addEventListener('click', startRace);
canvas.addEventListener('pointerdown', () => {
  ensureAudio();
  if (state.phase === 'racing') useItem(player());
});

reset();
const shot = new URLSearchParams(location.search).get('shot');
if (shot) pose(shot);

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.033, (now - last) / 1000);
  last = now;
  // Screenshot poses hold still so the staged frame is the one captured.
  if (shot) { /* frozen pose */ }
  else if (state.phase !== 'paused' && state.phase !== 'title') step(dt);
  else if (state.phase === 'title') {
    // slow orbit over the grid behind the title
    const p = pointAt(Math.sin(now / 5200) * 260 - 60, 0);
    state.camera.x = p.x; state.camera.y = p.y; state.camera.zoom = 0.8;
    updateHud();
  }
  ctx.save();
  if (state.shake > 0)
    ctx.translate((Math.random() - 0.5) * state.shake * 26, (Math.random() - 0.5) * state.shake * 26);
  drawWorld(ctx, state, now / 1000);
  ctx.restore();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
