// Coastlines, harbour positions and sea lanes. Shared by the simulation and the map view.
import { ISLES, PORTS, PORT, WORLD } from './data.js';

const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
export function noise(x, y) {
  const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g);
  return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v;
}
const box = ISLES.map(I => { let a = 1e9, b = -1e9, c = 1e9, d = -1e9; for (const [x, z, r] of I.b) { a = Math.min(a, x - r); b = Math.max(b, x + r); c = Math.min(c, z - r); d = Math.max(d, z + r); } return [a - 8, b + 8, c - 8, d + 8]; });

/** Signed shore field of one isle: > 0 on land, about -1 one radius away. */
export function shore(I, x, z) {
  let s = 0; for (const [bx, bz, r] of ISLES[I].b) s += Math.exp(7 * (1 - Math.hypot(x - bx, z - bz) / r));
  return Math.log(s) / 7 + (noise(x * .22 + I * 9, z * .22) - .5) * .3 + (noise(x * .6, z * .6 + I * 5) - .5) * .1;
}
export function land(x, z, pad = 0) {
  let best = -9, isle = -1;
  for (let I = 0; I < ISLES.length; I++) { const b = box[I]; if (x < b[0] - pad || x > b[1] + pad || z < b[2] - pad || z > b[3] + pad) continue; const v = shore(I, x, z); if (v > best) { best = v; isle = I; } }
  return [best, isle];
}

// Harbours: walk outwards from the isle centre until the ground ends.
for (const p of PORTS) {
  const [cx, cz] = ISLES[p.isle].b[0], a = p.ang * Math.PI / 180, dx = Math.sin(a), dz = -Math.cos(a);
  let t = 0, last = 0; for (; t < 60; t += .25) if (shore(p.isle, cx + dx * t, cz + dz * t) > 0) last = t;
  p.dir = [dx, dz]; p.shore = [cx + dx * last, cz + dz * last]; p.dock = [cx + dx * (last + 1.5), cz + dz * (last + 1.5)]; p.sea = [cx + dx * (last + 6), cz + dz * (last + 6)];
}

/* ---------- A* on a 2-unit grid ---------- */
const Q = 2, W = Math.ceil(WORLD.w / Q), H = Math.ceil(WORLD.h / Q); let blocked = null;
const cx = i => (i + .5) * Q - WORLD.w / 2, cz = j => (j + .5) * Q - WORLD.h / 2;
function grid() { if (!blocked) { blocked = new Uint8Array(W * H); for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) blocked[j * W + i] = land(cx(i), cz(j))[0] > -.22 ? 1 : 0; } return blocked; }
const cell = ([x, z]) => {
  const g = grid(); const i0 = Math.max(0, Math.min(W - 1, Math.floor((x + WORLD.w / 2) / Q))), j0 = Math.max(0, Math.min(H - 1, Math.floor((z + WORLD.h / 2) / Q)));
  let best = 1e9, r = j0 * W + i0; for (let j = Math.max(0, j0 - 5); j < Math.min(H, j0 + 6); j++) for (let i = Math.max(0, i0 - 5); i < Math.min(W, i0 + 6); i++) if (!g[j * W + i]) { const d = Math.hypot(cx(i) - x, cz(j) - z); if (d < best) { best = d; r = j * W + i; } } return r;
};
const clear = (a, b) => { const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / .8); for (let i = 1; i < n; i++) { const t = i / n; if (land(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)[0] > -.16) return false; } return true; };
const lanes = {};
/** Sea lane between two ports: { p: [[x, z]...], at: cumulative length, nm }. */
export function lane(a, b) {
  const key = a + '>' + b; if (lanes[key]) return lanes[key];
  if (lanes[b + '>' + a]) { const p = [...lanes[b + '>' + a].p].reverse(); return (lanes[key] = measure(p)); }
  const A = PORT[a], B = PORT[b], g = grid(), s = cell(A.sea), e = cell(B.sea), cost = new Float32Array(W * H).fill(1e9), from = new Int32Array(W * H).fill(-1), open = [s], F = new Float32Array(W * H);
  const ex = e % W, ey = Math.floor(e / W); cost[s] = 0; const done = new Uint8Array(W * H);
  while (open.length) {
    let m = 0; for (let i = 1; i < open.length; i++) if (F[open[i]] < F[open[m]]) m = i;
    const c = open[m]; open[m] = open[open.length - 1]; open.pop(); if (c === e) break; if (done[c]) continue; done[c] = 1; const i = c % W, j = Math.floor(c / W);
    for (let dj = -1; dj < 2; dj++) for (let di = -1; di < 2; di++) { if (!di && !dj) continue; const x = i + di, y = j + dj; if (x < 0 || y < 0 || x >= W || y >= H) continue; const n = y * W + x; if (g[n]) continue; const v = cost[c] + (di && dj ? 1.414 : 1); if (v < cost[n]) { cost[n] = v; from[n] = c; F[n] = v + Math.hypot(x - ex, y - ey); open.push(n); } }
  }
  let raw = []; for (let c = e; c >= 0; c = from[c]) raw.unshift([cx(c % W), cz(Math.floor(c / W))]);
  raw = [A.sea, ...raw.slice(1, -1), B.sea]; const pull = [raw[0]]; let i = 0; while (i < raw.length - 1) { let j = raw.length - 1; while (j > i + 1 && !clear(raw[i], raw[j])) j--; pull.push(raw[j]); i = j; }
  // Round the corners, then add the straight harbour approach at both ends.
  let P = [pull[0]]; for (let i = 0; i < pull.length - 1; i++) { const [a, b] = [pull[i], pull[i + 1]], d = Math.hypot(b[0] - a[0], b[1] - a[1]); if (d > 7) for (const t of [3 / d, 1 - 3 / d]) P.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); P.push(b); }
  for (let k = 0; k < 3; k++) { const q = [P[0]]; for (let i = 0; i < P.length - 1; i++) { const [a, b] = [P[i], P[i + 1]]; q.push([a[0] * .78 + b[0] * .22, a[1] * .78 + b[1] * .22], [a[0] * .22 + b[0] * .78, a[1] * .22 + b[1] * .78]); } q.push(P[P.length - 1]); P = q; }
  return (lanes[key] = measure([A.dock, ...P, B.dock]));
}
function measure(p) { const at = [0]; for (let i = 1; i < p.length; i++) at.push(at[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])); return { p, at, len: at[at.length - 1], nm: Math.round(at[at.length - 1] * WORLD.nm) }; }
/** Position and heading after `d` map units along a lane. */
export function along(L, d) {
  let i = 1; while (i < L.at.length - 1 && L.at[i] < d) i++;
  const a = L.p[i - 1], b = L.p[i], t = Math.max(0, Math.min(1, (d - L.at[i - 1]) / (L.at[i] - L.at[i - 1] || 1)));
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, Math.atan2(b[0] - a[0], b[1] - a[1])];
}
