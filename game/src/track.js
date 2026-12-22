// Cloverleaf Coast Circuit: one closed Catmull-Rom loop sampled into a
// centreline with arc lengths, so progress, laps and AI targets all speak
// the same language — metres along the track.
export const WORLD = { w: 2600, h: 1700 };
export const ROAD_HALF = 96;

const CONTROL = [
  [500, 1250], [920, 1330], [1360, 1240], [1660, 1390], [2060, 1300],
  [2290, 1000], [2050, 750], [2210, 440], [1860, 270], [1460, 420],
  [1150, 240], [800, 380], [520, 290], [310, 590], [560, 860], [340, 1060],
];

function catmull(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return [0, 1].map(i => 0.5 * (
    2 * p1[i] + (-p0[i] + p2[i]) * t +
    (2 * p0[i] - 5 * p1[i] + 4 * p2[i] - p3[i]) * t2 +
    (-p0[i] + 3 * p1[i] - 3 * p2[i] + p3[i]) * t3));
}

export const CENTER = [];
{
  const n = CONTROL.length, per = 48;
  for (let i = 0; i < n; i++) {
    const p0 = CONTROL[(i - 1 + n) % n], p1 = CONTROL[i];
    const p2 = CONTROL[(i + 1) % n], p3 = CONTROL[(i + 2) % n];
    for (let j = 0; j < per; j++) {
      const [x, y] = catmull(p0, p1, p2, p3, j / per);
      CENTER.push({ x, y, s: 0 });
    }
  }
  let acc = 0;
  for (let i = 0; i < CENTER.length; i++) {
    const a = CENTER[i], b = CENTER[(i + 1) % CENTER.length];
    a.s = acc;
    acc += Math.hypot(b.x - a.x, b.y - a.y);
  }
  CENTER.total = acc;
}
export const TRACK_LEN = CENTER.total;

/** Point (and heading) at arc length s, offset sideways by `side`. */
export function pointAt(s, side = 0) {
  const total = TRACK_LEN;
  s = ((s % total) + total) % total;
  let lo = 0, hi = CENTER.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (CENTER[mid].s < s) lo = mid + 1; else hi = mid;
  }
  const b = CENTER[lo], a = CENTER[(lo - 1 + CENTER.length) % CENTER.length];
  const segLen = (b.s - a.s + total) % total || 1;
  const t = ((s - a.s + total) % total) / segLen;
  const x = a.x + (b.x - a.x) * t, y = a.y + (b.y - a.y) * t;
  const angle = Math.atan2(b.y - a.y, b.x - a.x);
  return {
    x: x + Math.cos(angle + Math.PI / 2) * side,
    y: y + Math.sin(angle + Math.PI / 2) * side,
    angle, s,
  };
}

/** Nearest centreline sample near a hint index (karts never teleport). */
export function nearest(x, y, hint = 0) {
  const n = CENTER.length;
  let best = hint, bestD = Infinity;
  for (let k = -70; k <= 70; k++) {
    const i = ((hint + k) % n + n) % n;
    const dx = CENTER[i].x - x, dy = CENTER[i].y - y;
    const d = dx * dx + dy * dy;
    if (d < bestD) { bestD = d; best = i; }
  }
  const p = CENTER[best], q = CENTER[(best + 1) % n];
  const angle = Math.atan2(q.y - p.y, q.x - p.x);
  const side = (x - p.x) * Math.cos(angle + Math.PI / 2) +
               (y - p.y) * Math.sin(angle + Math.PI / 2);
  return { index: best, s: p.s, dist: Math.sqrt(bestD), side, angle };
}

/** How sharply the road bends `ahead` metres past s (0 straight, 1 hairpin). */
export function bendAt(s, ahead = 260) {
  const a = pointAt(s).angle, b = pointAt(s + ahead).angle;
  let d = Math.abs(b - a) % (Math.PI * 2);
  if (d > Math.PI) d = Math.PI * 2 - d;
  return Math.min(1, d / 1.5);
}

// Item crates sit in rows of three across the road, four times a lap.
export const CRATE_ROWS = [0.16, 0.42, 0.66, 0.88].map(f => f * TRACK_LEN);
export function makeCrates() {
  const crates = [];
  for (const s of CRATE_ROWS)
    for (const side of [-52, 0, 52]) {
      const p = pointAt(s, side);
      crates.push({ x: p.x, y: p.y, s, side, ready: 0 });
    }
  return crates;
}

// Chevron boost pads on the exits of the slow corners.
export const PADS = [0.055, 0.31, 0.55, 0.79].map(f => {
  const p = pointAt(f * TRACK_LEN, 0);
  return { x: p.x, y: p.y, angle: p.angle, s: f * TRACK_LEN };
});

// The clover cut: a worn dirt shortcut across the infield hairpin. It is
// slower than tarmac, faster than grass — worth it only on a clean line.
export const CUT = { x: 1010, y: 700, rx: 300, ry: 150, rot: -0.5 };
export function onCut(x, y) {
  const dx = x - CUT.x, dy = y - CUT.y;
  const c = Math.cos(-CUT.rot), s = Math.sin(-CUT.rot);
  const u = (dx * c - dy * s) / CUT.rx, v = (dx * s + dy * c) / CUT.ry;
  return u * u + v * v < 1;
}

// Deterministic scenery, kept clear of the road.
function rng(seed) {
  return () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
}
export const TREES = [], FLOWERS = [], ROCKS = [];
{
  const rand = rng(20261223);
  const clear = (x, y, gap) => CENTER.every((p, i) =>
    i % 6 !== 0 || Math.hypot(p.x - x, p.y - y) > gap);
  for (let i = 0; i < 900 && TREES.length < 150; i++) {
    const x = 60 + rand() * (WORLD.w - 120), y = 60 + rand() * (WORLD.h - 120);
    if (clear(x, y, ROAD_HALF + 95) && !onCut(x, y))
      TREES.push({ x, y, r: 20 + rand() * 20, tone: rand() });
  }
  for (let i = 0; i < 700 && FLOWERS.length < 260; i++) {
    const x = 40 + rand() * (WORLD.w - 80), y = 40 + rand() * (WORLD.h - 80);
    if (clear(x, y, ROAD_HALF + 14))
      FLOWERS.push({ x, y, c: ['#ffd94d', '#ff8fb2', '#ffffff', '#c39bff'][i % 4] });
  }
  for (let i = 0; i < 300 && ROCKS.length < 36; i++) {
    const x = 60 + rand() * (WORLD.w - 120), y = 60 + rand() * (WORLD.h - 120);
    if (clear(x, y, ROAD_HALF + 30)) ROCKS.push({ x, y, r: 10 + rand() * 16 });
  }
}
export const POND = { x: 1560, y: 820, rx: 260, ry: 150 };
export const STAND = pointAt(330, -285);   // grandstand inside the start straight
export const TENTS = [pointAt(240, 210), pointAt(430, 225), pointAt(-420, 215)];
