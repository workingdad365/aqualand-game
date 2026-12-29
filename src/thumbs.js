// Card pictures are photographs of the real models, taken with the game's own renderer.
import { THREE, R, canvas, environment } from './stage.js';
import { Geo, dispose } from './geo.js';
import { MODS } from './modules.js';
import { room } from './deckview.js';
import { buildExterior, paletteOf } from './exterior.js';
import { derive } from './sim.js';

const done = new Map(), queue = []; let scene, cam;
export const thumbHTML = (key, w, h, cls = '') => `<canvas class="th ${cls}" data-th="${key}" width="${w * 2}" height="${h * 2}" style="width:${w}px;height:${h}px"></canvas>`;
/** Fill every thumbnail canvas under `root`; make(key) returns a Geo plus framing. */
export function wire(root, make) { root.querySelectorAll('canvas[data-th]').forEach(c => { const k = c.dataset.th + '|' + c.width + 'x' + c.height; if (done.has(k)) c.getContext('2d').drawImage(done.get(k), 0, 0); else queue.push([k, c, make]); }); }
export function moduleShot(id, pal) {
  const M = MODS[id], g = new Geo(), h = M.vary ? 2 : M.h, s = { mods: [], theme: { ...pal }, deckTheme: {}, paint: { funnel: pal.funnel, band: pal.band, house: '#fff', hull: '#123', deck: '#c99b68' } }, S = paletteOf(s, 0), m = { t: id, x: 0, z: 0, r: 0, k: 0, h, fl: 0, v: 0 };
  room(g, s, null, m, { door: M.walls ? { x: M.door, z: M.d - 1, dir: 0, k: 0 } : null }, 0, S, 0); const H = /funnel|slide|radar/.test(id) ? 4.4 : 1.4; return { g, c: [M.w / 2, H * .38, M.d / 2], r: Math.hypot(M.w, M.d, H) / 2, yaw: .5, pitch: .92 };
}
export function shipShot(s) { const S = derive(s).S; return { g: buildExterior(s), c: [0, S.yMain + 1.5, S.L * .43], r: S.L * .5, yaw: -2.25, pitch: .24, wide: 1 }; }
export function pumpThumbs() {
  if (!queue.length) return false; if (!scene) { scene = new THREE.Scene(); scene.environment = environment(); scene.environmentIntensity = .55; const a = new THREE.DirectionalLight('#fff4e0', 2.5), b = new THREE.HemisphereLight('#f2fbff', '#9fb0b4', 1.1); a.position.set(-.5, 1, .6); scene.add(a, a.target, b); cam = new THREE.PerspectiveCamera(20, 1, 1, 2000); }
  const pr = R.getPixelRatio(), t0 = performance.now(), old = new THREE.Vector4(); R.getViewport(old); const bg = R.getClearAlpha(); R.setClearAlpha(0);
  while (queue.length && performance.now() - t0 < 22) {
    const [key, c, make] = queue.shift(); if (done.has(key)) { c.getContext('2d').drawImage(done.get(key), 0, 0); continue; } if (!c.isConnected) continue; const o = make(c.dataset.th); if (!o) continue; const G = o.g.build({ noShadow: true }); scene.add(G);
    const q = Math.min(1, canvas.width / c.width, canvas.height / c.height), W = Math.floor(c.width * q), H = Math.floor(c.height * q), w = W / pr, h = H / pr, half = Math.tan(cam.fov * Math.PI / 360), asp = w / h, d = o.r / half * (o.wide ? 1 / Math.min(2.1, asp) * 1.0 : 1.04); cam.aspect = asp; cam.updateProjectionMatrix(); const cp = Math.cos(o.pitch); cam.position.set(o.c[0] + Math.sin(o.yaw) * cp * d, o.c[1] + Math.sin(o.pitch) * d, o.c[2] + Math.cos(o.yaw) * cp * d); cam.lookAt(...o.c);
    if (o.wide) scene.children[0].position.set(-.8, .9, -.6); else scene.children[0].position.set(-.5, 1, .6);
    R.setViewport(0, 0, w, h); R.setScissor(0, 0, w, h); R.setScissorTest(true); R.clear(); R.render(scene, cam); const o2 = document.createElement('canvas'); o2.width = c.width; o2.height = c.height; o2.getContext('2d').drawImage(canvas, 0, canvas.height - H, W, H, 0, 0, c.width, c.height); done.set(key, o2); c.getContext('2d').drawImage(o2, 0, 0); dispose(G);
  }
  R.setScissorTest(false); R.setViewport(old); R.setClearAlpha(bg); return true;
}
