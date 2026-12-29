// The sea chart: islands, harbours, lanes and every ship of the fleet under way at once.
import { THREE, applyHour, draw, environment, makeLights, makeWater, R, rig, time, view } from './stage.js';
import { dispose, Geo, shading } from './geo.js';
import { F, light, mix } from './furniture.js';
import { ISLES, PORTS, WORLD } from './data.js';
import { land, lane, noise, shore } from './nav.js';
import { derive, G, pos } from './sim.js';
import { buildMini } from './exterior.js';

export const WV = { scene: null, sel: null };
let L, water, dots, ring; const minis = new Map();
const BIO = {
  tropic: { sand: '#e4d3a6', low: '#93a765', mid: '#5f7f48', high: '#4f6b3e', top: '#75805a', roof: ['#b1674c', '#bd7a59', '#a35a45'], wall: '#eee8dc' },
  blossom: { sand: '#d6caa8', low: '#93a874', mid: '#5a7b52', high: '#4c6b49', top: '#7a8a70', roof: ['#49535b', '#5a6063', '#69655e'], wall: '#e6ddcc' },
  snow: { sand: '#a9b0af', low: '#cdd6d6', mid: '#e3e9eb', high: '#a5b2ba', top: '#f1f4f5', roof: ['#7c4038', '#565b60', '#434d54'], wall: '#e4e4df' },
  desert: { sand: '#e6d1a0', low: '#d3b47d', mid: '#c19963', high: '#a97f54', top: '#9a7453', roof: ['#d9be94', '#e8dabd'], wall: '#e4d2ac' },
};
function height(I, x, z) {
  const f = shore(I, x, z); if (f <= 0) return f * 2.2; const isle = ISLES[I]; let h = 0, w = 0; for (const [bx, bz, r, H] of isle.b) { const k = Math.exp(-Math.pow(Math.hypot(x - bx, z - bz) / r, 2) * 2.4); h += H * k; w = Math.max(w, k); }
  const rid = isle.biome === 'snow' ? 1 - Math.abs(noise(x * .17, z * .17 + 9) * 2 - 1) : noise(x * .19, z * .19 + 3), t = Math.min(1, f * 1.5), pk = noise(x * .42 + 7, z * .42), s2 = t * t * (3 - 2 * t); return .16 + Math.min(1, f * 5) * (.35 + rid * .5) + s2 * h * (.2 + rid * rid * .95 + pk * .3) * (isle.biome === 'desert' ? .75 : 1);
}
export function initWorld() {
  const s = (WV.scene = new THREE.Scene()); s.environment = environment(); s.environmentIntensity = .3; L = makeLights(s, 40); s.fog = new THREE.Fog('#cfe8f2', 150, 330);
  const W = WORLD.w, H = WORLD.h, D = new Uint16Array(W * H * 4), half = THREE.DataUtils.toHalfFloat; for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const v = land(i + .5 - W / 2, j + .5 - H / 2, 16)[0], q = (j * W + i) * 4; D[q] = half(Math.max(-1, Math.min(1, v))); }
  const tex = new THREE.DataTexture(D, W, H, THREE.RGBAFormat, THREE.HalfFloatType); tex.magFilter = tex.minFilter = THREE.LinearFilter; tex.needsUpdate = true; water = makeWater(900, 900, { depth: tex, mw: W, mh: H, scale: 2.4, haze: 700 }); s.add(water);
  const g = new Geo(), T = []; ISLES.forEach((I, n) => {
    const C = BIO[I.biome]; let a = 1e9, b = -1e9, c = 1e9, d = -1e9; for (const [x, z, r] of I.b) { a = Math.min(a, x - r * 1.25); b = Math.max(b, x + r * 1.25); c = Math.min(c, z - r * 1.25); d = Math.max(d, z + r * 1.25); } const st = 1, P = (x, z) => { const q = noise(x * 3.1, z * 2.7), X = x + (q - .5) * .5, Z = z + (noise(z * 3.3, x) - .5) * .5; return [X, height(n, X, Z), Z]; };
    const Q = []; for (let z = Math.floor(c); z <= d; z += st) { const row = []; for (let x = Math.floor(a); x <= b; x += st) { const p = P(x, z); row.push(p); if (p[1] > .4 && p[1] < 3.4 && noise(x * 1.7 + 4, z * 1.9) > (I.biome === 'desert' ? .8 : .5)) T.push([p, I.biome]); } Q.push(row); }
    const ss = (e, f, v) => { const t = Math.max(0, Math.min(1, (v - e) / (f - e))); return t * t * (3 - 2 * t); };
    g.terrain(Q, ([x, y, z], ny) => { const q = noise(x * .7, z * .7), w = noise(x * .23 + 3, z * .23), y1 = y + (q - .5) * .5; let col = mix(C.low, C.mid, ss(.35, .75, w + (q - .5) * .4)); col = mix(col, C.high, ss(1.1, 2.6, y1)); col = mix(col, C.top, ss(3.6, 6.2, y1)); col = mix(col, C.sand, ss(.62, .30, y1)); if (I.biome !== 'desert') col = mix(col, I.biome === 'snow' ? '#7f8d97' : '#8a8675', ss(.70, .46, ny) * .75); return mix(col, q > .5 ? '#ffffff' : '#1d2a20', Math.abs(q - .5) * .16); }, (e, f) => Math.max(Q[e][f][1], Q[e + 1][f][1], Q[e][f + 1][1], Q[e + 1][f + 1][1]) > -.6);
  });
  for (const [p, b] of T) { const h = .5 + noise(p[0] * 5, p[2] * 5) * .4; if (b === 'snow') { g.cyl(p[0], p[1], p[2], .26, h * 1.5, noise(p[0], p[2]) > .5 ? '#465f52' : '#5a7263', 6, .01); } else if (b === 'desert') { g.cyl(p[0], p[1], p[2], .04, h, '#8f6a45', 4); g.ball(p[0], p[1] + h, p[2], .24, '#7b8f54', .4, 's', 5); } else { g.cyl(p[0], p[1] - .1, p[2], .05, .35, '#7c5a3a', 4); g.ball(p[0], p[1] + h * .6, p[2], .3 + h * .16, b === 'blossom' ? (noise(p[0], p[2]) > .62 ? '#d9a5b2' : '#6f8d57') : noise(p[0], p[2]) > .5 ? '#4c6d3f' : '#62834b', .9, 's', 5); } }
  // Harbour towns
  for (const p of PORTS) { const C = BIO[ISLES[p.isle].biome], [dx, dz] = p.dir, a = Math.atan2(dx, dz), n = 7 + p.size * 7; g.turn(p.shore[0], p.shore[1], a, () => {
    g.box(0, -.4, .7, 1.1, .62, 3.2, '#cfcac0'); g.box(0, -.4, 2.1, 4.2, .62, .7, '#cfcac0'); for (let i = 0; i < n; i++) { const x = ((i * 1.37) % 5.4) - 2.7, z = -.9 - Math.floor(i / 5) * 1.05 - (i % 3) * .2, h = .5 + ((i * 7) % 4) * .2, lx = p.shore[0] + Math.cos(a) * x + Math.sin(a) * z, lz = p.shore[1] - Math.sin(a) * x + Math.cos(a) * z, y = Math.max(.1, height(p.isle, lx, lz)) - .1; g.box(x, y, z, .62, h + .1, .62, i % 3 ? C.wall : ['#d3a08a', '#c39a4c', '#a7bdb4', '#3f6480'][i % 4]); g.cyl(x, y + h + .1, z, .52, .34, C.roof[i % C.roof.length], 4, .02); }
    if (p.yard) { g.box(2.9, 0, 1.1, 1.5, 1.1, 1.8, '#dfe4e6'); g.box(2.9, 1.1, 1.1, 1.7, .14, 2, '#f05a28'); g.box(-2.4, 0, 1.6, .14, 2.4, .14, '#f0b44c'); g.box(-2.4, 2.3, 2, .14, .14, 1.9, '#f0b44c'); }
    g.cyl(-1.9, .1, 2.1, .2, 1.3, '#ffffff', 8, .14); g.cyl(-1.9, 1.4, 2.1, .17, .24, '#ffe9a0', 8, .17, 'e'); g.cyl(-1.9, 1.64, 2.1, .22, .2, '#c23b22', 8, .02); }); }
  const G0 = g.build(); s.add(G0); const c = new THREE.CircleGeometry(.26, 10).rotateX(-Math.PI / 2); dots = new THREE.InstancedMesh(c, new THREE.MeshBasicMaterial({ color: '#ffffff' }), 900); dots.count = 0; dots.frustumCulled = false; s.add(dots);
  ring = new THREE.Mesh(new THREE.RingGeometry(2.4, 2.75, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#f05a28', transparent: true })); s.add(ring);
}
export function enterMap(now) { rig.mode = 'pan'; rig.lim = { d: [34, 400], pitch: [.7, 1.2], x: [-86, 86], z: [-122, 122] }; rig.g.y = 0; const s = G.ships.find(q => q.id === WV.sel) || G.ships[0]; const p = s ? pos(s) : [-30, -20]; view({ x: p[0], z: p[1], y: 0, d: 200, yaw: 0, pitch: 1.02 }, now); R.shadowMap.needsUpdate = true; }
export const look = (x, z, d) => view({ x, z, ...(d ? { d } : {}) });
/** Lanes to show as dotted lines: list of [from, to, colour]. */
export function showLanes(list) {
  const m = new THREE.Matrix4(); let n = 0; const col = new THREE.Color(); for (const [a, b, c] of list) { const l = lane(a, b); for (let d = .8; d < l.len && n < 900; d += 1.5) { let i = 1; while (i < l.at.length - 1 && l.at[i] < d) i++; const t = (d - l.at[i - 1]) / (l.at[i] - l.at[i - 1] || 1), p = l.p[i - 1], q = l.p[i]; m.makeTranslation(p[0] + (q[0] - p[0]) * t, .12, p[1] + (q[1] - p[1]) * t); dots.setMatrixAt(n, m); dots.setColorAt(n, col.set(c || '#ffffff')); n++; } }
  dots.count = n; dots.instanceMatrix.needsUpdate = true; if (dots.instanceColor) dots.instanceColor.needsUpdate = true;
}
export function dropMini(id) { const m = minis.get(id); if (m) { dispose(m.g); minis.delete(id); } }
export function updateWorld(dt, hour) {
  const k = applyHour(hour, L, water), t = time.value; WV.scene.fog.color.copy(k.sky); WV.scene.fog.near = rig.d * 1.25; WV.scene.fog.far = rig.d * 3; water.u.uHaze.value = rig.d * 7; shading.uNet.value = 0;  WV.scene.background = k.sky; WV.scene.environmentIntensity = .12 + .25 * k.day; L.sun.target.position.set(rig.x, 0, rig.z); L.sun.position.copy(L.sun.target.position).addScaledVector(k.dir.setZ(.42).normalize(), 120); const r = Math.min(120, rig.d * .75); if (Math.abs(r - (L.r || 0)) > 6) { L.r = r; L.fit(r, 0); L.sun.target.position.set(rig.x, 0, rig.z); }
  for (const [id] of minis) if (!G.ships.some(s => s.id === id)) dropMini(id);
  const zoom = Math.max(1, Math.min(2.3, rig.d / 95)); for (const s of G.ships) { let m = minis.get(s.id); const key = s.cls + s.rev + s.paint.hull + s.paint.funnel + s.paint.band; if (!m || m.key !== key) { dropMini(s.id); const g = new THREE.Group(), b = buildMini(s).build(), S = derive(s).S; b.position.z = -S.L / 2; g.add(b); const wk = wake(S); g.add(wk); g.userData.w = wk; m = { g, key, k: .062 * Math.pow(46 / S.L, .42) }; WV.scene.add(g); minis.set(s.id, m); } const p = pos(s); m.g.position.set(p[0], Math.sin(t * 1.4 + p[0]) * .04, p[1]); m.g.rotation.y = p[2] + Math.PI; m.g.rotation.z = Math.sin(t * 1.1 + p[1]) * .02; m.g.scale.setScalar(m.k * zoom); m.g.userData.w.visible = s.state === 'sail'; }
  const s = G.ships.find(q => q.id === WV.sel); ring.visible = !!s; if (s) { const p = pos(s); ring.position.set(p[0], .1, p[1]); const q = zoom * (1 + Math.sin(t * 3) * .05); ring.scale.set(q, 1, q); } R.shadowMap.needsUpdate = true;
}
function wake(S) { const g = new THREE.BufferGeometry(), B = S.B, L0 = S.L, p = [], c = []; for (const sd of [-1, 1]) { p.push(sd * B * .3, 1, -L0 * .32, sd * B * .8, 1, L0 * .2, sd * B * 3.2, 1, L0 * 2.1, sd * B * .3, 1, -L0 * .32, sd * B * 3.2, 1, L0 * 2.1, sd * B * 2.4, 1, L0 * 2.1); c.push(1, 1, 1, .9, 1, 1, 1, .7, 1, 1, 1, 0, 1, 1, 1, .9, 1, 1, 1, 0, 1, 1, 1, 0); } p.push(-B * .4, 1.2, L0 * .45, B * .4, 1.2, L0 * .45, 0, 1.2, L0 * 1.9); c.push(1, 1, 1, .85, 1, 1, 1, .85, 1, 1, 1, 0); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 4)); return new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, side: THREE.DoubleSide, depthWrite: false })); }
export const drawWorld = () => draw(WV.scene, water);
