// The ship scene: exterior on the water, or one opened deck seen from above.
import { THREE, applyHour, draw, environment, makeLights, makeSky, makeWater, cam, R, rig, size, time, view } from './stage.js';
import { dispose, Geo, lettering, M, shading } from './geo.js';
import { F, dark, light, mix, STEEL, INK } from './furniture.js';
import { MODS } from './modules.js';
import { PORT } from './data.js';
import { check, derive, drive, G, span } from './sim.js';
import { noise } from './nav.js';
import { buildExterior, frontKind, hooded, namePlate, paletteOf } from './exterior.js';
import { buildDeck, buildGhost } from './deckview.js';

export const SV = { scene: null, ship: null, deck: null, ghost: null, sel: null, skip: 0, cam: 'tilt' };
let L, sky, water, body, hullG, deckG, ghostG, overG, quayG, crowd, quayKey = '';

export function initShipView() {
  const s = (SV.scene = new THREE.Scene()); s.environment = environment(); s.environmentIntensity = .55; L = makeLights(s, 50); sky = makeSky(420); s.add(sky); water = makeWater(7000, 7000); s.add(water); s.fog = new THREE.Fog('#cfe8f2', 100, 900);
  body = new THREE.Group(); s.add(body); overG = new THREE.Group(); body.add(overG); crowd = new Crowd(body);
}

/* ---------- people ---------- */
class Crowd {
  constructor(parent) { this.p = parent; this.w = []; this.m = ['#ffffff', '#f0b44c', '#e4657a', '#4c8fd0', '#5fb58a'].map((c, i) => { const g = new Geo(); F.person(g, c, ['#e6b48f', '#c68b62', '#f0c8a4', '#8a5a3c', '#e0ab84'][i], i === 1 ? '#f4e6c0' : null); const q = new THREE.InstancedMesh(g.build().children[0].geometry, M.s, 40); q.count = 0; q.frustumCulled = false; parent.add(q); return q; }); }
  /** cells: list of [x, z, y, key]; people stroll from tile to tile. */
  set(cells, n) { this.c = new Map(cells.map(c => [c[3], c])); this.w = []; for (let i = 0; i < Math.min(n, 200, cells.length); i++) { const c = cells[Math.floor(Math.random() * cells.length)]; this.w.push({ a: c, b: c, t: Math.random(), v: .55 + Math.random() * .5, rest: Math.random() * 4, r: Math.random() * 6 }); } }
  step(dt) {
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), pos = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1); this.m.forEach(m => (m.count = 0));
    this.w.forEach((w, i) => {
      if (w.rest > 0) w.rest -= dt; else { w.t += dt * w.v; if (w.t >= 1) { const [k, x, z] = w.b[3].split(',').map(Number), o = []; for (const [a, b] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) { const c = this.c.get(k + ',' + (x + a) + ',' + (z + b)); if (c && c !== w.a) o.push(c); } const n = o.length ? o[Math.floor(Math.random() * o.length)] : w.a; w.a = w.b; w.b = n; w.t = 0; if (Math.random() < .12) w.rest = 1 + Math.random() * 5; } }
      const x = w.a[0] + (w.b[0] - w.a[0]) * w.t, z = w.a[1] + (w.b[1] - w.a[1]) * w.t, go = w.rest <= 0 && w.a !== w.b; if (go) { const g = Math.atan2(w.b[0] - w.a[0], w.b[1] - w.a[1]); let d = g - w.r; d = Math.atan2(Math.sin(d), Math.cos(d)); w.r += d * Math.min(1, dt * 8); }
      q.setFromAxisAngle(up, w.r); pos.set(x + (i % 3 - 1) * .16, w.a[2] + (go ? Math.abs(Math.sin(w.t * 9.4)) * .05 : 0), z); m4.compose(pos, q, one); const M0 = this.m[i % this.m.length]; if (M0.count < 40) M0.setMatrixAt(M0.count++, m4);
    }); this.m.forEach(m => (m.instanceMatrix.needsUpdate = true));
  }
}

/* ---------- building the picture ---------- */
export function showShip(s) { SV.ship = s; SV.deck = null; SV.ghost = null; SV.sel = null; SV.skip = 0; rebuild(); home(true); }
/** Distance and target that fit the whole ship into the free part of the screen. */
export function frameShip(S, yaw, pitch) {
  const cp = Math.cos(pitch), f = [-Math.sin(yaw) * cp, -Math.sin(pitch), -Math.cos(yaw) * cp], r = [Math.cos(yaw), 0, -Math.sin(yaw)], u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]], top = S.y[S.n - 1] + 4, pts = [];
  for (const Y of [.2, S.yMain, S.yMain + S.top(0)]) for (let j = 0; j <= 20; j++) { const z = S.bowZ(Y) + (S.L - S.bowZ(Y)) * j / 20, w = S.half(z, Y); for (const x of [-w, w]) pts.push([x, Y, z - S.L / 2], [x, z > S.L * .4 ? top : Y, z - S.L / 2]); }
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], tv = Math.tan(16 * Math.PI / 180), th = tv * size.w / size.h, free = .72; let c = [0, S.yMain, 0], d = S.L * 2;
  for (let i = 0; i < 8; i++) { let a0 = 9, a1 = -9, b0 = 9, b1 = -9; for (const p of pts) { const q = [p[0] - c[0], p[1] - c[1], p[2] - c[2]], w = d + dot(q, f), a = dot(q, r) / w, b = dot(q, u) / w; a0 = Math.min(a0, a); a1 = Math.max(a1, a); b0 = Math.min(b0, b); b1 = Math.max(b1, b); } const sx = (a0 + a1) / 2 * d, sy = (b0 + b1) / 2 * d; c = c.map((v, j) => v + r[j] * sx + u[j] * sy); d *= Math.max((a1 - a0) / (2 * th * .9), (b1 - b0) / (2 * tv * free * .8)); }
  const k = (c[1] - S.yMain) / (f[1] || 1); return { x: c[0] - f[0] * k, y: S.yMain, z: c[2] - f[2] * k, d: d + k, yaw, pitch };
}
export function home(now) { const S = derive(SV.ship).S, port = SV.ship.state === 'dock'; rig.mode = 'orbit'; rig.lim = { d: [18, S.L * 4], pitch: [.04, 1.45], x: [-40, 40], z: [-S.L, S.L] }; view(frameShip(S, port ? -2.7 : -2.72, .36), now); }
export function rebuild() { const s = SV.ship; if (!s) return; hull(); deck(); quay(); people(); R.shadowMap.needsUpdate = true; }
function hull() { dispose(hullG); const S = derive(SV.ship).S; hullG = buildExterior(SV.ship, SV.deck == null ? {} : { below: SV.deck }).build({ under: 1 }); if (SV.ship.name && (SV.deck == null || SV.deck > S.hd)) { const d = derive(SV.ship), P = paletteOf(SV.ship, 0), n = hooded(d); hullG.add(lettering(SV.ship.name, [-1, 1].map(q => a => namePlate(S, P, q, a, n)))); } hullG.position.z = -S.L / 2; body.add(hullG); L.fit(SV.deck == null ? (SV.ship.state === 'dock' ? Math.max(84, S.L * .62 + 4) : S.L * .62 + 4) : S.L * .56, SV.deck == null ? 6 : S.y[SV.deck]); }
function deck() { dispose(deckG); deckG = null; if (SV.deck == null) return; const S = derive(SV.ship).S; deckG = buildDeck(SV.ship, SV.deck, { skip: SV.skip }).build(); deckG.position.set(0, S.y[SV.deck], -S.L / 2); body.add(deckG); }
export function people() {
  const s = SV.ship, d = derive(s), { S } = d, c = []; const add = k => { const f = SV.deck == null && k > S.hd && S.C.decks[k].house && ['slope', 'wing', 'hood'].includes(frontKind(d, k)) ? S.C.decks[k].house[0] + S.C.front.len : 0; for (let j = f; j < S.L; j++) for (let i = 0; i < S.B; i++) { const g = S.at(k, i, j); if (!g || d.occ[k][j * S.B + i] || !d.cells[k][j * S.B + i]) continue; if (SV.deck == null && g !== 2) continue; if (SV.deck == null && k === S.hd && j < S.C.decks[k].house[0]) continue; c.push([i + .5 - S.B / 2, j + .5 - S.L / 2, S.y[k] + .04, k + ',' + i + ',' + j]); } };
  if (SV.deck == null) for (let k = S.hd; k < S.n; k++) add(k); else add(SV.deck); const n = s.pax ? (SV.deck == null ? s.pax * .35 : s.pax / S.n * 1.1 + 3) : d.tot.pax && SV.deck == null ? 3 : 2; crowd.set(c, Math.round(n));
}
/** Open deck k from above (null = close the ship again). */
export function showDeck(k, now) {
  const first = SV.deck == null; SV.deck = k; SV.sel = null; rebuild(); if (k == null) { home(); return; } const S = derive(SV.ship).S, [a, b] = S.range[k]; rig.mode = 'pan'; rig.lim = { d: [14, S.L * 3.2 + 30], pitch: [.6, 1.56], x: [-S.B, S.B], z: [-S.L / 2 - 6, S.L / 2 + 6] }; rig.g.y = S.y[k]; if (first || now) view({ x: 0, z: (a + b) / 2 - S.L / 2, d: Math.max(S.B * 4.4 * Math.max(.45, .462 / (size.w / size.h)), 40), yaw: 0, pitch: SV.cam === 'top' ? 1.555 : 1.02 }); overlay();
}
export function camMode(m) { SV.cam = m; view({ pitch: m === 'top' ? 1.555 : 1.02 }); }
export function refreshDeck() { deck(); people(); overlay(); R.shadowMap.needsUpdate = true; }

/* ---------- placing overlays ---------- */
const OK = '#2fb57c', NO = '#e5484d', PICK = '#f05a28'; let gridM, gridKey = '';
function frame(g, x, z, w, d, c, y = .06, t = .1) { g.box(x + w / 2, y, z, w + t, .05, t, c, 'e'); g.box(x + w / 2, y, z + d, w + t, .05, t, c, 'e'); g.box(x, y, z + d / 2, t, .05, d, c, 'e'); g.box(x + w, y, z + d / 2, t, .05, d, c, 'e'); }
export function overlay() {
  dispose(ghostG); ghostG = null; for (const c of [...overG.children]) if (c !== gridM) dispose(c); if (SV.deck == null) { if (gridM) gridM.visible = false; return; }
  const s = SV.ship, S = derive(s).S, y = S.y[SV.deck], B = S.B, g = new Geo(); overG.position.set(0, y, -S.L / 2);
  if (SV.sel) { const m = s.mods.find(q => q.id === SV.sel); if (m) { const [W, D] = span(m.t, m.r); frame(g, m.x - B / 2, m.z, W, D, PICK, 1.32, .14); frame(g, m.x - B / 2, m.z, W, D, PICK, .04, .14); } }
  if (SV.ghost) {
    const m = SV.ghost, [W, D] = span(m.t, m.r), bad = !!m.why, c = bad ? NO : OK; g.box(m.x + W / 2 - B / 2, .035, m.z + D / 2, W, .02, D, light(c, .45), 'e'); frame(g, m.x - B / 2, m.z, W, D, c, 1.36, .16); frame(g, m.x - B / 2, m.z, W, D, c, .05, .16);
    const v = [[0, 1], [1, 0], [0, -1], [-1, 0]][m.r], cx = m.x + W / 2 - B / 2 + v[0] * (W / 2 + .55), cz = m.z + D / 2 + v[1] * (D / 2 + .55); if (MODS[m.t].walls) g.at(cx, cz, m.r, () => { g.quad([[-.5, .3, -.28], [0, .3, .42], [.5, .3, -.28]], c, 'e'); });
    ghostG = buildGhost(s, m).build({ noShadow: true }); ghostG.position.set(m.x - B / 2, y + .05, m.z - S.L / 2); body.add(ghostG);
  }
  overG.add(g.build({ noShadow: true })); const key = s.id + s.cls + SV.deck; if (gridM && gridKey !== key) { dispose(gridM); gridM = null; } if (!gridM) { gridKey = key; const p = []; for (let j = 0; j <= S.L; j++) for (let i = 0; i <= B; i++) { const a = S.at(SV.deck, i, j); if (a || S.at(SV.deck, i, j - 1)) p.push(i - B / 2, .05, j, i + 1 - B / 2, .05, j); if (a || S.at(SV.deck, i - 1, j)) p.push(i - B / 2, .05, j, i - B / 2, .05, j + 1); } const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); gridM = new THREE.LineSegments(q, new THREE.LineBasicMaterial({ color: '#0f3444', transparent: true, opacity: .34 })); overG.add(gridM); } gridM.visible = !!SV.ghost;
}
export const deckY = () => derive(SV.ship).S.y[SV.deck || 0];

/* ---------- harbour ---------- */
const STYLE = { // walls and roofs as the sun leaves them; land: shore, low, wood, upper slope, rock
  'Coral Coast': { wall: ['#eee5d6', '#e2c99c', '#d3a08a', '#a7bdb4', '#f0eae0', '#d5b18e'], roof: ['#b1674c', '#bd7a59', '#a35a45', '#b58a6b', '#96604e'], tree: 'palm', land: ['#d9c79a', '#91a066', '#5f7a48', '#7d8a5a', '#9b9484'], rise: 1, wood: ['#4f6f40', '#5f7d47', '#6d8650'] },
  'Jade Sea': { wall: ['#e6ddcc', '#ece8df', '#d3c3aa', '#c3cbc4', '#b9a78c'], roof: ['#49535b', '#5a6063', '#3e4850', '#69655e'], tree: '#e3a7b6', land: ['#cdc3a4', '#879c6b', '#4f6f4b', '#64805a', '#8d8f86'], rise: 1.15, wood: ['#416044', '#4d6d49', '#5b7850', '#c79aa2'] },
  'Polar Reach': { wall: ['#96423a', '#c39a4c', '#3f6480', '#e4e4df', '#4f7566', '#8f8c84'], roof: ['#565b60', '#6f4740', '#e3e9ec', '#434d54', '#8a9095'], tree: '#4b6858', land: ['#9ea3a0', '#7d8a78', '#56695c', '#e6ecef', '#727c84'], rise: 1.9, wood: ['#3d5549', '#4a6153', '#c9d3d4'], peak: 1 },
  'Amber Gulf': { wall: ['#dcc49a', '#e8dabd', '#cbac7c', '#eee8dc', '#d2b48c'], roof: ['#d9be94'], tree: 'palm', land: ['#e3cd9f', '#d0b07c', '#bf9a68', '#c9a673', '#a5835f'], rise: .62, wood: ['#7f8a55'], dome: 1 },
};
function quay() {
  const s = SV.ship, d = derive(s), S = d.S, at = s.state === 'dock' && SV.deck == null, key = at ? s.port + S.L + S.B : ''; if (key === quayKey) { if (quayG) quayG.visible = at; return; } quayKey = key; dispose(quayG); quayG = null; if (!at) return;
  const P = PORT[s.port], T = STYLE[P.region], g = new Geo(), x0 = S.B / 2 + 1.5, len = S.L * 1.7 + 30, z0 = -len / 2; let q = P.id.length * 91 + P.id.charCodeAt(1); const r = () => (q = (q * 16807) % 2147483647) / 2147483647, C = '#cfcac0', H = 1.5;
  g.box(x0 + 12, -4, 0, 24, 4 + H, len, C); g.box(x0 + .25, H, 0, .5, .12, len, '#f0b44c'); for (let z = z0 + 3; z < -z0; z += 5) { g.box(x0 - .12, -.4, z, .3, 1.5, .8, INK); g.cyl(x0 + .9, H, z + 2, .18, .42, '#33424c', 8, .24); }
  for (let z = z0 + 4; z < -z0; z += 10) { g.cyl(x0 + 5, H, z, .09, 5.2, '#4b5960', 7); g.box(x0 + 4.4, H + 5.1, z, 1.5, .12, .3, '#4b5960'); g.box(x0 + 3.9, H + 5, z, .7, .1, .26, '#ffe9b0', 'n'); }
  // Joints in the concrete, the road along the quay
  for (let z = z0 + 6; z < -z0; z += 6) g.box(x0 + 11, H, z, 21, .012, .07, '#aaa59a'); for (const x of [4, 9]) g.box(x0 + x, H, 0, .07, .012, len, '#aaa59a'); g.box(x0 + 22.4, H, 0, 3.2, .03, len, '#6f7274'); for (let z = z0 + 2; z < -z0; z += 4) g.box(x0 + 22.4, H + .03, z, .14, .01, 1.8, '#e6e3da');
  // Terminal
  const tz = 0, tl = Math.min(46, S.L * .62), tx = x0 + 14; g.box(tx, H, tz, 9, .3, tl + 1, '#e8e2d6'); g.box(tx + .3, H, tz, 7.6, 4.6, tl, '#ebe8e1'); for (let i = 0; i < Math.floor(tl / 2); i++) { const z = tz - tl / 2 + 1 + i * 2; g.lamp = .75 + (i % 3) * .1; g.box(tx - 3.55, H + .4, z, .12, 3.6, 1.8, '#3d6076', 'n'); g.box(tx - 3.7, H, z + 1, .3, 4.6, .16, '#ffffff'); } g.box(tx - .6, H + 4.6, tz, 11, .4, tl + 2.4, T.peak ? '#dfe7ea' : '#eeece6'); g.box(tx - 5.9, H + 4.45, tz, .5, .7, tl + 2.4, s.paint.funnel); for (let z = tz - tl / 2; z <= tz + tl / 2; z += tl / 4) g.cyl(tx - 5.4, H, z, .12, 4.5, '#ffffff', 8);
  g.box(tx + .4, H + 5, tz, 5, 2.4, tl * .3, '#ffffff'); g.box(tx - 2.2, H + 5.5, tz, .1, 1.4, tl * .28, '#3d6076', 'n'); g.box(tx + .4, H + 7.4, tz, 5.8, .3, tl * .3 + .8, s.paint.band);
  // Gangway to the main deck
  const gz = S.C.decks[S.hd].house[0] + 7 - S.L / 2, hx = S.half(gz + S.L / 2, S.yMain); g.tube(hx, S.yMain + .1, gz, x0 + 3.4, H + .15, gz, .08, STEEL, 6); for (const o of [-.6, .6]) { g.quad([[hx - .1, S.yMain + .05, gz + o], [x0 + 3.4, H + .1, gz + o], [x0 + 3.4, H + 1, gz + o], [hx - .1, S.yMain + 1, gz + o]], '#ffffff', 'hull'); } g.quad([[hx - .1, S.yMain + .06, gz - .6], [hx - .1, S.yMain + .06, gz + .6], [x0 + 3.4, H + .1, gz + .6], [x0 + 3.4, H + .1, gz - .6]], '#c99b68', 'hull');
  const tree = (x, z, h, y = H) => g.at(x, z, 0, () => (T.tree === 'palm' ? F.palm(g, h) : T.peak ? (g.cyl(0, 0, 0, .12, h * .3, '#6b4a30', 6), g.cyl(0, h * .22, 0, h * .3, h * .42, T.tree, 8, .02), g.cyl(0, h * .5, 0, h * .22, h * .42, light(T.tree, .12), 8, .02), g.cyl(0, h * .74, 0, h * .14, h * .3, '#eef4f7', 8, .02)) : F.tree(g, h, T.tree)), y);
  for (let z = z0 + 4; z < -z0; z += 6.5) if (Math.abs(z) > tl / 2 + 2) tree(x0 + 8.5, z, 4 + r() * 2);
  for (let i = 0; i < 7; i++) g.box(x0 + 3.5 + (i % 2) * 1.6, H, z0 + 10 + i * 3.4, 1.4, 1.4, 3, ['#d9573f', '#2c7fa8', '#f0b44c', '#5f8f58'][i % 4]);
  // The coast behind: one piece of ground that climbs from the beach to the ridge, woods on its slopes, the town at its foot
  const ss = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); }, half = len * .85, Z1 = half + 130, off = P.id.length * 37 + P.id.charCodeAt(0), fbm = (x, z) => noise(x, z) * .55 + noise(x * 2.1 + 5, z * 2.1) * .28 + noise(x * 4.4, z * 4.4 + 9) * .17;
  const hgt = (x, z) => { const u = x - x0, n = fbm(u * .0125 + off, z * .0125), v = T.peak ? 1 - Math.abs(n * 2 - 1) * 1.15 : n, up = Math.pow(ss(38, 215, u), 1.25), edge = Math.abs(z) + (noise(z * .02 + off, u * .02) - .5) * 70; return -4 + 5.45 * ss(8, 25, u) * ss(half + 60, half + 12, edge) + up * (10 + 95 * v * v) * T.rise * ss(Z1 + 20, half - 30, edge) + (noise(x * .11, z * .11) - .5) * 2.4 * ss(34, 90, u); };
  const st = 6, rows = Math.ceil((Z1 + 40) / st), G0 = []; for (let a = -rows; a <= rows; a++) { const w = []; for (let b = 0; b <= 52; b++) { const x = x0 + 8 + b * st * (b < 20 ? .72 : 1.05) + (b < 20 ? 0 : -20 * st * .33), z = a * st + (noise(a * 3.1, b * 1.7) - .5) * 2; w.push([x, hgt(x, z), z]); } G0.push(w); }
  const [shoreC, lowC, woodC, upC, rockC] = T.land; g.terrain(G0, ([x, y, z], ny) => { const n = fbm(x * .045, z * .045), m = noise(x * .31, z * .31), hi = ss(26, 62, y + (n - .5) * 34); let c = mix(mix(lowC, woodC, ss(.38, .62, n)), upC, hi); c = mix(c, shoreC, ss(1.9, .9, y + (m - .5) * .6)); c = mix(c, rockC, ss(.80, .62, ny + (m - .5) * .16)); return m > .5 ? light(c, (m - .5) * .16) : dark(c, (.5 - m) * .22); }, (a, b) => Math.max(G0[a][b][1], G0[a + 1][b][1], G0[a][b + 1][1], G0[a + 1][b + 1][1]) > -1);
  for (let i = 0, n = 0; i < 2600 && n < (T.dome ? 80 : 820); i++) { const x = x0 + 60 + Math.pow(r(), 1.3) * 190, z = (r() * 2 - 1) * Z1, y = hgt(x, z); if (y < 2.2 || y > (T.peak ? 58 : 82) || fbm(x * .045, z * .045) < .44 && r() > .12) continue; n++; const k = 1 + r() * 1.7, c = T.wood[Math.floor(r() * T.wood.length)]; if (T.peak) g.cyl(x, y - .3, z, k * .8, k * 3, c, 5, .05); else { g.ball(x, y + k * .35, z, k, c, .82, 's', 5); g.ball(x + k * .8, y + k * .1, z + k * (r() - .5), k * .72, light(c, .07), .85, 's', 5); } }
  for (let i = 0; i < 64; i++) {
    const x = x0 + 27 + (i % 5) * 9 + r() * 4, z = (Math.floor(i / 5) - 6) * len * .115 + r() * 6, w = 4 + r() * 3.5, dp = 4 + r() * 4, h = 3 + Math.floor(r() * 3) * 2.2, y0 = Math.max(H - .1, hgt(x, z) - .2), c = mix(T.wall[Math.floor(r() * T.wall.length)], r() > .5 ? '#fbf6ea' : '#a89a86', r() * .3), rc = mix(T.roof[Math.floor(r() * T.roof.length)], '#c9b8a2', r() * .28);
    g.box(x, y0 - 3, z, w, h + 3, dp, c); g.box(x, y0, z, w + .1, .4, dp + .1, dark(c, .18)); for (let a = 0; a < h / 2.2 - .4; a++) for (let b = -1; b < 2; b++) { const Y = y0 + .9 + a * 2.2, Z = z + b * dp * .3; g.lamp = r() > .45 ? .5 + r() * .6 : .03; g.box(x - w / 2 - .01, Y - .08, Z, .05, 1.16, dp * .16 + .16, light(c, .35)); g.box(x - w / 2 - .03, Y, Z, .05, 1, dp * .16, '#38474f', 'n'); }
    if (T.dome && r() > .62) g.ball(x, y0 + h, z, Math.min(w, dp) * .32, r() > .4 ? '#e9e4d8' : '#7da3a3', 1.05, 's', 12); else if (T.dome) { g.box(x, y0 + h, z, w + .2, .5, dp + .2, light(c, .2)); g.box(x, y0 + h + .5, z, w - .5, .02, dp - .5, dark(c, .12)); }
    else { const o = .45, y = y0 + h, k = w * .36; g.quad([[x - w / 2 - o, y - .12, z + dp / 2 + o], [x, y + k, z + dp / 2 + o], [x, y + k, z - dp / 2 - o], [x - w / 2 - o, y - .12, z - dp / 2 - o]], rc, 'hull'); g.quad([[x + w / 2 + o, y - .12, z + dp / 2 + o], [x, y + k, z + dp / 2 + o], [x, y + k, z - dp / 2 - o], [x + w / 2 + o, y - .12, z - dp / 2 - o]], dark(rc, .06), 'hull'); g.quad([[x - w / 2, y, z + dp / 2], [x + w / 2, y, z + dp / 2], [x, y + k * .9, z + dp / 2]], c); g.quad([[x + w / 2, y, z - dp / 2], [x - w / 2, y, z - dp / 2], [x, y + k * .9, z - dp / 2]], c); g.box(x, y + k - .03, z, .24, .1, dp + o * 2, dark(rc, .2)); if (r() > .4) g.box(x + w * .2, y + k * .3, z + dp * (r() - .5) * .6, .6, k * .95, .6, mix(c, '#8d7f72', .4)); }
    if (r() > .4) tree(x + w / 2 + 1.4, z + dp / 2, 3 + r() * 2.4, y0);
  }
  quayG = g.build(); SV.scene.add(quayG);
}

/* ---------- per frame ---------- */
export function updateShip(dt, hour) {
  const s = SV.ship; if (!s) return; const open = SV.deck != null, sail = s.state === 'sail', S = derive(s).S, kn = sail ? drive(s).kn : 0, k = applyHour(open ? 11 : hour, L, water, open ? 1.14 : 1);
  if (open) { L.sun.position.copy(L.sun.target.position).add(new THREE.Vector3(-.42, 1, .38).normalize().multiplyScalar(L.sun.d)); L.hemi.intensity = 1.15; } SV.scene.environmentIntensity = open ? .5 : .14 + .27 * k.day;
  const u = water.u, P = s.paint, dock = s.state === 'dock' && !open; u.uShip.value.set(S.L, S.B, S.yMain, S.y[S.n - 1]); u.uHull.value.set(P.hull); u.uHouse.value.set(P.house); u.uBed.value.set(S.B / 2 + 1.5, dock ? 1 : 0); water.position.y = open ? Math.min(0, S.y[SV.deck] - .3) : 0; // the lowest decks lie below the waterline
  u.uSpd.value += ((sail ? Math.min(1, kn / 20) : .06) - u.uSpd.value) * Math.min(1, dt * 2); u.uSea.value += ((sail ? 1 : .55) - u.uSea.value) * Math.min(1, dt * 2); u.uFlow.value += dt * kn * .55 * (open ? .4 : 1); shading.uNet.value = open ? 0 : 1; sky.visible = !open; sky.position.copy(cam.position);
  const fog = SV.scene.fog; fog.color.copy(k.sky); fog.near = open ? 3000 : rig.d * 1.15; fog.far = open ? 4000 : rig.d * 1.15 + 620;
  const t = time.value, a = open ? 0 : sail ? 1 : .35; body.rotation.z = Math.sin(t * .7) * .006 * a; body.rotation.x = Math.sin(t * .53 + 1) * .004 * a; body.position.y = open ? 0 : Math.sin(t * .8) * .07 * a; crowd.step(dt);
  if (!open && G.speed) { shadowT += dt; if (shadowT > .5) { shadowT = 0; R.shadowMap.needsUpdate = true; } }
}
let shadowT = 0;
export const drawShip = () => draw(SV.scene, water);
