// Geometry kit: every room, hull panel and island is assembled from these primitives,
// then merged into one mesh per material layer so phones draw very few calls.
import * as THREE from '../vendor/three.min.js';

const cache = new Map();
export function lin(hex) {
  let c = cache.get(hex);
  if (!c) { const t = new THREE.Color(hex); c = [t.r, t.g, t.b]; cache.set(hex, c); }
  return c;
}
export function mix(a, b, t) {
  const A = new THREE.Color(a), B = new THREE.Color(b);
  return '#' + A.lerp(B, t).getHexString();
}
export const dark = (c, t = .25) => mix(c, '#000000', t);
export const light = (c, t = .25) => mix(c, '#ffffff', t);

/* ---------- floor pattern atlas (8 x 8 cells, one cell = one 1 m tile) ---------- */
const CELL = 128, PAD = 8, IN = CELL - PAD * 2, N = 8;
export const PAT = ['plain', 'planks', 'planksLight', 'planksDark', 'herring', 'marble', 'marbleDark', 'check', 'terrazzo',
  'carpet', 'diamond', 'scallop', 'stripe', 'zigzag', 'dots', 'tile', 'hex', 'steel', 'rubber', 'grass', 'pool', 'kitchen',
  'teak', 'court', 'deco', 'lattice', 'ice', 'sand'];
const patIndex = Object.fromEntries(PAT.map((p, i) => [p, i]));

function rnd(seed) { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; }

function paint(x, name, S) {
  const r = rnd(name.length * 977 + name.charCodeAt(0));
  const fill = (c, a = 1) => { x.globalAlpha = a; x.fillStyle = c; };
  const rect = (a, b, w, h) => x.fillRect(a, b, w, h);
  const base = c => { fill(c); rect(0, 0, S, S); };
  const speck = (n, c, a, s = 2) => { for (let i = 0; i < n; i++) { fill(c, a * r()); rect(r() * S, r() * S, s, s); } x.globalAlpha = 1; };
  const wood = (cols, rows, gap) => {
    const h = S / rows;
    for (let i = 0; i < rows; i++) {
      const cut = (i * .37 % 1) * S;
      for (const [a, b] of [[0, cut], [cut, S]]) {
        fill(cols[Math.floor(r() * cols.length)]); rect(a, i * h, b - a, h);
        for (let k = 0; k < 5; k++) { fill('#000', .05); rect(a, i * h + r() * h, b - a, 1); }
        fill(gap, .55); rect(b - 1, i * h, 1.5, h);
      }
      fill(gap, .6); rect(0, i * h, S, 1.5); x.globalAlpha = 1;
    }
  };
  const line = (pts, w, c, a = 1) => { x.globalAlpha = a; x.strokeStyle = c; x.lineWidth = w; x.beginPath(); pts.forEach((p, i) => i ? x.lineTo(...p) : x.moveTo(...p)); x.stroke(); x.globalAlpha = 1; };
  const weave = () => speck(500, '#000', .07, 2);
  switch (name) {
    case 'planks': wood(['#b98755', '#c4935f', '#ad7b4a', '#bf8d59'], 5, '#5b3a1e'); break;
    case 'planksLight': wood(['#dcc4a0', '#e4cfae', '#d4ba93', '#e0caa7'], 5, '#9b8058'); break;
    case 'planksDark': wood(['#5f3f2a', '#6a4730', '#553725', '#64432d'], 5, '#28170d'); break;
    case 'teak': wood(['#bb9569', '#c5a27a', '#b28c61', '#c09a70'], 7, '#4a3a2c'); break;
    case 'herring': {
      base('#b48453');
      const u = S / 4;
      for (let i = -2; i < 10; i++) for (let k = -2; k < 10; k++) {
        x.save(); x.translate((k + i) * u, (k - i) * u + S / 2);
        fill(['#bd8d5b', '#a97a4a', '#c69864'][(((i + k * 2) % 3) + 3) % 3]); rect(0, 0, u * 2 - 1.5, u - 1.5);
        fill(['#b28251', '#c08f5c', '#a57646'][(((i * 2 + k) % 3) + 3) % 3]); rect(-u, 0, u - 1.5, u * 2 - 1.5);
        x.restore();
      } break;
    }
    case 'marble': case 'marbleDark': {
      const d = name === 'marbleDark'; base(d ? '#2b2f36' : '#f1eeea');
      for (let i = 0; i < 7; i++) { let px = r() * S, py = r() * S; const p = [[px, py]]; for (let k = 0; k < 6; k++) { px += (r() - .3) * 26; py += (r() - .4) * 22; p.push([px, py]); } line(p, 1 + r() * 1.6, d ? '#8b8f98' : '#b9b3ab', .35); }
      line([[0, 0], [S, 0]], 2, d ? '#111' : '#cfc9c1', .8); line([[0, 0], [0, S]], 2, d ? '#111' : '#cfc9c1', .8); break;
    }
    case 'check': base('#f3efe8'); fill('#30343c'); rect(0, 0, S / 2, S / 2); rect(S / 2, S / 2, S / 2, S / 2); break;
    case 'terrazzo': base('#eee8de'); for (let i = 0; i < 80; i++) { fill(['#c98f6b', '#7f9aa0', '#d8b66a', '#9d8f86', '#5e6b70'][Math.floor(r() * 5)], .8); x.beginPath(); x.ellipse(6 + r() * (S - 12), 6 + r() * (S - 12), 1.5 + r() * 3, 1 + r() * 2.4, r() * 3, 0, 7); x.fill(); } break;
    case 'carpet': base('#fff'); weave(); speck(300, '#000', .05); break;
    case 'diamond': base('#fff'); weave();
      for (const [a, b] of [[S / 2, S / 2], [0, 0], [S, 0], [0, S], [S, S]]) { fill('#000', .2); x.beginPath(); x.moveTo(a, b - 26); x.lineTo(a + 26, b); x.lineTo(a, b + 26); x.lineTo(a - 26, b); x.fill(); fill('#fff', .8); x.beginPath(); x.moveTo(a, b - 9); x.lineTo(a + 9, b); x.lineTo(a, b + 9); x.lineTo(a - 9, b); x.fill(); } break;
    case 'scallop': base('#fff'); weave();
      for (let j = 0; j <= 4; j++) for (let i = -1; i <= 4; i++) { const cx = i * S / 4 + (j % 2 ? S / 8 : 0), cy = j * S / 4; for (const q of [S / 8, S / 13]) { x.globalAlpha = .24; x.strokeStyle = '#000'; x.lineWidth = 2; x.beginPath(); x.arc(cx, cy, q, 0, Math.PI); x.stroke(); } } break;
    case 'stripe': base('#fff'); weave(); for (let i = 0; i < 4; i++) { fill('#000', .17); rect(i * S / 4, 0, S / 9, S); } break;
    case 'zigzag': base('#fff'); weave(); for (let j = -1; j < 5; j++) line([...Array(9)].map((_, i) => [i * S / 8, j * S / 4 + (i % 2 ? S / 8 : 0) + 6]), 6, '#000', .18); break;
    case 'dots': base('#fff'); weave(); for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { fill('#000', .2); x.beginPath(); x.arc((i + .5) * S / 4, (j + .5) * S / 4, 4, 0, 7); x.fill(); } break;
    case 'deco': base('#fff'); weave();
      for (const cx of [0, S / 2, S]) for (let q = 5; q > 0; q--) { x.globalAlpha = q % 2 ? .26 : .1; x.fillStyle = '#000'; x.beginPath(); x.arc(cx, S, q * S / 10, Math.PI, 0); x.fill(); x.beginPath(); x.arc(cx + S / 4, S / 2, q * S / 10, Math.PI, 0); x.fill(); } break;
    case 'lattice': base('#fff'); weave(); line([[0, 0], [S, S]], 5, '#000', .2); line([[S, 0], [0, S]], 5, '#000', .2); break;
    case 'tile': base('#fff'); for (let i = 0; i < 4; i++) { fill('#7d8b92', .55); rect(i * S / 4, 0, 2, S); rect(0, i * S / 4, S, 2); } speck(60, '#000', .06, 6); break;
    case 'kitchen': base('#e6e4df'); fill('#c9c5bd'); for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) if ((i + j) % 2) rect(i * S / 4, j * S / 4, S / 4, S / 4); break;
    case 'hex': { base('#fff'); const q = S / 6; for (let j = -1; j < 5; j++) for (let i = -1; i < 4; i++) { const cx = i * S / 3 + (j % 2 ? S / 6 : 0), cy = j * S / 4; x.globalAlpha = .28; x.strokeStyle = '#000'; x.lineWidth = 2; x.beginPath(); for (let k = 0; k < 7; k++) { const a = k * Math.PI / 3 + Math.PI / 6; x[k ? 'lineTo' : 'moveTo'](cx + Math.cos(a) * q, cy + Math.sin(a) * q); } x.stroke(); } break; }
    case 'steel': base('#fff'); for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) { x.save(); x.translate((i + .5) * S / 8, (j + .5) * S / 8); x.rotate((i + j) % 2 ? .78 : -.78); fill('#000', .16); rect(-4, -1.2, 8, 2.4); x.restore(); } break;
    case 'rubber': base('#fff'); speck(900, '#000', .22, 2); break;
    case 'grass': base('#6d8f4e'); for (let i = 0; i < 900; i++) { fill(['#7b9c58', '#5f8245', '#88a566'][i % 3], .7); rect(r() * S, r() * S, 2, 5); } break;
    case 'pool': base('#fff'); for (let i = 0; i < 6; i++) { fill('#7fb8c4', .5); rect(i * S / 6, 0, 1.5, S); rect(0, i * S / 6, S, 1.5); } break;
    case 'court': base('#fff'); speck(300, '#000', .08, 2); break;
    case 'ice': base('#eef8fc'); for (let i = 0; i < 14; i++) line([[r() * S, r() * S], [r() * S, r() * S]], 1, '#a9cfe0', .5); break;
    case 'sand': base('#ecd9a8'); speck(700, '#a5824a', .3, 2); break;
    default: base('#fff');
  }
  x.globalAlpha = 1;
}
let atlasTex;
export function patternCanvas(name, tint = '#ffffff', size = 64) {
  const a = document.createElement('canvas'); a.width = a.height = IN;
  const x = a.getContext('2d'); paint(x, name, IN);
  x.globalCompositeOperation = 'multiply'; x.fillStyle = tint; x.fillRect(0, 0, IN, IN);
  const b = document.createElement('canvas'); b.width = b.height = size;
  b.getContext('2d').drawImage(a, 0, 0, size, size); return b;
}
function atlas() {
  if (atlasTex) return atlasTex;
  const c = document.createElement('canvas'); c.width = c.height = CELL * N;
  const x = c.getContext('2d'), t = document.createElement('canvas'); t.width = t.height = IN;
  PAT.forEach((p, i) => {
    const tx = t.getContext('2d'); tx.setTransform(1, 0, 0, 1, 0, 0); tx.clearRect(0, 0, IN, IN);
    tx.save(); tx.beginPath(); tx.rect(0, 0, IN, IN); tx.clip(); paint(tx, p, IN); tx.restore();
    const cx = (i % N) * CELL, cy = Math.floor(i / N) * CELL;
    x.save(); x.beginPath(); x.rect(cx, cy, CELL, CELL); x.clip();
    for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) x.drawImage(t, cx + PAD + a * IN, cy + PAD + b * IN);
    x.restore();
  });
  atlasTex = new THREE.CanvasTexture(c); atlasTex.colorSpace = THREE.SRGBColorSpace; atlasTex.anisotropy = 4; atlasTex.flipY = false;
  return atlasTex;
}

/* ---------- shared materials ---------- */
export const M = {};
/** Shared by every solid surface: hour of day and the net of sunlight thrown up by the waves. */
export const shading = { uDay: { value: 1 }, uTime: { value: 0 }, uNet: { value: 0 }, uShade: { value: .36 }, uEdge: { value: 1 }, tNet: { value: null } };
/** Light and shade as on the creatures of the first Aqualand: shade turns to the colours of the sky (teal at its edge, then
    blue, then violet) instead of black, and along the border between light and shade, the terminator, the colour runs richer and warmer. */
export function shade(m) {
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, shading); if (m.emissive.getHex()) { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float lamp; varying float vLamp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLamp = lamp;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vLamp;').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance *= mix(vec3(1.06,.84,.58),vec3(1.05,1.02,1.),fract(vLamp*7.))*vLamp;'); } s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;').replace('#include <project_vertex>', '#include <project_vertex>\nvec4 wp0 = vec4(transformed,1.);\n#ifdef USE_INSTANCING\nwp0 = instanceMatrix*wp0;\n#endif\nvWp = (modelMatrix*wp0).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp; uniform float uDay,uTime,uNet,uShade,uEdge; uniform sampler2D tNet; float lightOn = 1.;')
      .replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin.replace(/directLight\.color \*= (\( directLight\.visible && receiveShadow \) \? getShadow\( directionalShadowMap[^;]+);/, 'lightOn = $1; directLight.color *= lightOn;'))
      .replace('#include <opaque_fragment>', `
      #if NUM_DIR_LIGHTS > 0
      {
        vec3 sunDir = directionalLights[0].direction; float nl = dot(normal,sunDir), l = nl*.5+.5, lit = smoothstep(0.,.34,nl)*lightOn;
        vec3 r = mix(vec3(.361,.445,.823),vec3(.397,.565,.905),smoothstep(.10,.38,l)); r = mix(r,vec3(.445,.761,.965),smoothstep(.38,.62,l)); r /= dot(r,vec3(.3,.55,.15));
        outgoingLight *= mix(vec3(1.),r,uShade*(1.-lit)*(.45+.55*uDay));
        float turn = mix(.45,1.,smoothstep(0.,.004,fwidth(nl))); // flat walls take less of it than anything that curves away
        float edge = max(smoothstep(-.30,.02,nl)*(1.-smoothstep(.10,.55,nl))*lightOn*turn, 2.3*lightOn*(1.-lightOn)*smoothstep(.05,.35,nl))*uDay, y = dot(outgoingLight,vec3(.2126,.7152,.0722));
        vec3 rich = pow(max(outgoingLight,vec3(1e-4))/max(y,1e-4),vec3(1.+.5*edge)); rich *= y/max(dot(rich,vec3(.2126,.7152,.0722)),1e-4); // richer hue at the same brightness, never clipped
        outgoingLight = rich*mix(vec3(1.),vec3(1.10,.94,.84),.6*edge)+diffuseColor.rgb*mix(directionalLights[0].color,vec3(2.2,1.5,1.1),.4)*vec3(.105,.030,.004)*edge*uEdge;
      }
      #endif
      if(uNet>0.&&vWp.y<4.&&vWp.y>-9.){ // sunlight thrown back from the waves onto the hull and the quay wall
        vec3 wn = inverseTransformDirection(normal,viewMatrix); float side = 1.-abs(wn.y), n = texture2D(tNet,vec2(vWp.z+vWp.x*.4,vWp.y*1.8)/7.5).r; outgoingLight += diffuseColor.rgb*vec3(1.,.96,.86)*min(n*n,5.)*.085*side*side*exp(-max(vWp.y,0.)*.6)*uNet*uDay;
      }
      #include <opaque_fragment>`);
  }; m.customProgramCacheKey = () => 'shade' + (m.emissive.getHex() ? 1 : 0); return m;
}
export function initMaterials() {
  const S = THREE.MeshStandardMaterial;
  M.s = new S({ vertexColors: true, roughness: .78 });
  M.f = new S({ vertexColors: true, roughness: .82, map: atlas() });
  M.g = new S({ vertexColors: true, roughness: .06, metalness: .1, transparent: true, opacity: .34, depthWrite: false, side: THREE.DoubleSide });
  M.t = new S({ vertexColors: true, roughness: .07, metalness: .35, transparent: true, opacity: .62, side: THREE.DoubleSide });
  M.e = new THREE.MeshBasicMaterial({ vertexColors: true });
  M.w = new S({ vertexColors: true, roughness: .05, metalness: .05, emissive: '#0a5a70', emissiveIntensity: .25 });
  M.n = new S({ vertexColors: true, roughness: .08, metalness: .55, emissive: '#ffc876', emissiveIntensity: 0 });
  M.k = new S({ vertexColors: true, roughness: .08, metalness: .55 });
  M.m = new S({ vertexColors: true, roughness: .32, metalness: .55 });
  M.hull = new S({ vertexColors: true, roughness: .42, metalness: .05, side: THREE.DoubleSide });
  for (const k of ['s', 'f', 'n', 'k', 'm', 'hull']) shade(M[k]).dithering = true;
}
const SHADOW = { s: 1, m: 1, f: 0 };

/** Arc-length walk along a polyline of [x, z] points: position, direction and outward normal. */
export function track(p) {
  const s = [0], n = p.length, T = []; for (let i = 1; i < n; i++) s.push(s[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]));
  for (let i = 0; i < n; i++) { const a = p[Math.max(0, i - 1)], b = p[Math.min(n - 1, i + 1)], m = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; T.push([(b[0] - a[0]) / m, (b[1] - a[1]) / m]); }
  let tip = 0; for (let i = 1; i < n; i++) if (p[i][1] < p[tip][1]) tip = i; // foremost point
  return { len: s[n - 1], tip: s[tip], at(q) { let a = 0, b = n - 1; while (b - a > 1) { const m = (a + b) >> 1; if (s[m] <= q) a = m; else b = m; } const t = (q - s[a]) / (s[b] - s[a] || 1), u = Math.max(0, Math.min(1, t)); let tx = T[a][0] + (T[b][0] - T[a][0]) * u, tz = T[a][1] + (T[b][1] - T[a][1]) * u; const m = Math.hypot(tx, tz) || 1; tx /= m; tz /= m; return { x: p[a][0] + (p[b][0] - p[a][0]) * t, z: p[a][1] + (p[b][1] - p[a][1]) * t, tx, tz, nx: -tz, nz: tx }; } };
}
/** Two lines walked in step, the foot and the head of a leaning wall h metres high: at(q, y) is the point at height y. */
export function loft(foot, head, h) {
  const n = foot.length, M = foot.map((a, i) => [(a[0] + head[i][0]) / 2, (a[1] + head[i][1]) / 2]), s = [0], T = []; for (let i = 1; i < n; i++) s.push(s[i - 1] + Math.max(1e-4, Math.hypot(M[i][0] - M[i - 1][0], M[i][1] - M[i - 1][1])));
  for (let i = 0; i < n; i++) { const a = M[Math.max(0, i - 1)], b = M[Math.min(n - 1, i + 1)], m = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; T.push([(b[0] - a[0]) / m, (b[1] - a[1]) / m]); }
  return { len: s[n - 1], tip: s[n >> 1], s, at(q, y = h / 2) {
    let a = 0, b = n - 1; while (b - a > 1) { const m = (a + b) >> 1; if (s[m] <= q) a = m; else b = m; } const t = Math.max(0, Math.min(1, (q - s[a]) / (s[b] - s[a]))), v = y / h, P = (i, j) => { const f = foot[i][j], g = head[i][j]; return f + (g - f) * v; };
    let tx = T[a][0] + (T[b][0] - T[a][0]) * t, tz = T[a][1] + (T[b][1] - T[a][1]) * t; const m = Math.hypot(tx, tz) || 1; tx /= m; tz /= m; const L = (l, j) => l[a][j] + (l[b][j] - l[a][j]) * t, nx = -tz, nz = tx;
    return { x: P(a, 0) + (P(b, 0) - P(a, 0)) * t, z: P(a, 1) + (P(b, 1) - P(a, 1)) * t, tx, tz, nx, nz, up: ((L(foot, 0) - L(head, 0)) * nx + (L(foot, 1) - L(head, 1)) * nz) / h };
  } };
}
const BEND = .26;   // longest straight piece on a curved wall

/* ---------- builder ---------- */
export class Geo {
  constructor() { this.l = {}; this.a = 1; this.b = 0; this.c = 0; this.d = 1; this.x = 0; this.z = 0; this.y = 0; this.st = []; this.on = null; }
  layer(k) { return this.l[k] || (this.l[k] = { p: [], n: [], c: [], i: [], u: k === 'f' ? [] : null, q: k === 'n' ? [] : null, v: 0 }); }
  /** Enter a local frame centred on (x,z), front facing +z turned r quarter-turns (1 = +x, 2 = -z, 3 = -x). */
  at(x, z, r, fn, y = 0, flip = false) {
    const q = ((r % 4) + 4) % 4, c = [1, 0, -1, 0][q], s = [0, 1, 0, -1][q];
    this.frame(c, s, -s, c, x, z, y, flip, fn);
  }
  turn(x, z, ang, fn, y = 0) { const c = Math.cos(ang), s = Math.sin(ang); this.frame(c, s, -s, c, x, z, y, false, fn); }
  frame(a, b, c, d, x, z, y, flip, fn) {
    this.st.push([this.a, this.b, this.c, this.d, this.x, this.z, this.y]);
    if (flip) { a = -a; c = -c; }
    const { a: A, b: B, c: C, d: D } = this;
    this.x += A * x + B * z; this.z += C * x + D * z; this.y += y;
    this.a = A * a + B * c; this.b = A * b + B * d; this.c = C * a + D * c; this.d = C * b + D * d;
    fn(); [this.a, this.b, this.c, this.d, this.x, this.z, this.y] = this.st.pop();
  }
  /** Wrap everything drawn in fn along a curve: local x runs along it, local z points outward.
      Straight panels, windows and rails come out smoothly bent, so one kit serves flat and round walls. */
  bend(curve, fn) {
    this.st.push([this.a, this.b, this.c, this.d, this.x, this.z, this.y]); this.a = this.d = 1; this.b = this.c = this.x = this.z = 0; this.on = curve; this.oy = this.y;
    fn(); this.on = null; [this.a, this.b, this.c, this.d, this.x, this.z, this.y] = this.st.pop();
  }
  vert(L, x, y, z, nx, ny, nz, c, f = 1, u, v) {
    let X = this.a * x + this.b * z + this.x, Z = this.c * x + this.d * z + this.z, NX = this.a * nx + this.b * nz, NZ = this.c * nx + this.d * nz;
    if (this.on) { const q = this.on.at(X, y + this.y - this.oy), m = NX, up = q.up || 0, k = NZ / Math.hypot(1, up); X = q.x + q.nx * Z; Z = q.z + q.nz * Z; NX = q.tx * m + q.nx * k; NZ = q.tz * m + q.nz * k; ny += up * k; }
    L.p.push(X, y + this.y, Z); L.n.push(NX, ny, NZ);
    L.c.push(c[0] * f, c[1] * f, c[2] * f);
    if (L.u) L.u.push(u || 0, v || 0);
    if (L.q) L.q.push(this.lamp ?? .8);
    return L.v++;
  }
  idx(L, a, b, c) { if (this.a * this.d - this.b * this.c < 0) L.i.push(a, c, b); else L.i.push(a, b, c); }
  /** Box: x,z = centre, y = base. Bottom edge is shaded slightly to ground it. */
  box(x, y, z, w, h, d, color, k = 's', ends = 3) {
    if (this.on && w > BEND + .01) { const n = Math.ceil(w / BEND), q = w / n; for (let i = 0; i < n; i++) this.box(x - w / 2 + (i + .5) * q, y, z, q, h, d, color, k, (i ? 0 : 1) | (i < n - 1 ? 0 : 2)); return; }
    const L = this.layer(k), c = lin(color), X = w / 2, Z = d / 2, t = y + h, lo = k === 's' && h > .12 ? .74 : 1;
    const F = [[1, 0, 0, [X, -Z], [X, Z]], [-1, 0, 0, [-X, Z], [-X, -Z]], [0, 0, 1, [X, Z], [-X, Z]], [0, 0, -1, [-X, -Z], [X, -Z]]];
    for (const [nx, , nz, p, q] of F) {
      if (nx && !(ends & (nx > 0 ? 2 : 1))) continue;
      const a = this.vert(L, x + p[0], y, z + p[1], nx, 0, nz, c, lo), b = this.vert(L, x + p[0], t, z + p[1], nx, 0, nz, c), e = this.vert(L, x + q[0], t, z + q[1], nx, 0, nz, c), f = this.vert(L, x + q[0], y, z + q[1], nx, 0, nz, c, lo);
      this.idx(L, a, b, e); this.idx(L, a, e, f);
    }
    const a = this.vert(L, x - X, t, z - Z, 0, 1, 0, c), b = this.vert(L, x - X, t, z + Z, 0, 1, 0, c), e = this.vert(L, x + X, t, z + Z, 0, 1, 0, c), f = this.vert(L, x + X, t, z - Z, 0, 1, 0, c);
    this.idx(L, a, b, e); this.idx(L, a, e, f);
  }
  /** Vertical cylinder / cone. */
  cyl(x, y, z, r, h, color, seg = 10, r2 = r, k = 's') {
    const L = this.layer(k), c = lin(color), ny = (r - r2) / (h || 1), s0 = L.v;
    for (let i = 0; i <= seg; i++) {
      const a = i / seg * Math.PI * 2, C = Math.cos(a), S = Math.sin(a);
      this.vert(L, x + C * r, y, z + S * r, C, ny, S, c, k === 's' ? .78 : 1); this.vert(L, x + C * r2, y + h, z + S * r2, C, ny, S, c);
    }
    for (let i = 0; i < seg; i++) { const a = s0 + i * 2; this.idx(L, a, a + 1, a + 2); this.idx(L, a + 1, a + 3, a + 2); }
    if (r2 > .01) { const m = this.vert(L, x, y + h, z, 0, 1, 0, c), s = L.v; for (let i = 0; i <= seg; i++) { const a = i / seg * Math.PI * 2; this.vert(L, x + Math.cos(a) * r2, y + h, z + Math.sin(a) * r2, 0, 1, 0, c); } for (let i = 0; i < seg; i++) this.idx(L, m, s + i + 1, s + i); }
  }
  ball(x, y, z, r, color, sy = 1, k = 's', seg = 8) {
    const L = this.layer(k), c = lin(color), rows = Math.max(4, seg * .75 | 0), s = L.v;
    for (let j = 0; j <= rows; j++) { const p = j / rows * Math.PI; for (let i = 0; i <= seg; i++) { const a = i / seg * Math.PI * 2, X = Math.sin(p) * Math.cos(a), Y = Math.cos(p), Z = Math.sin(p) * Math.sin(a); this.vert(L, x + X * r, y + Y * r * sy, z + Z * r, X, Y, Z, c, .82 + .18 * (Y + 1) / 2); } }
    for (let j = 0; j < rows; j++) for (let i = 0; i < seg; i++) { const a = s + j * (seg + 1) + i, b = a + seg + 1; this.idx(L, a, a + 1, b); this.idx(L, a + 1, b + 1, b); }
  }
  /** Tube between two points. */
  tube(x0, y0, z0, x1, y1, z1, r, color, seg = 6, k = 's') {
    const L = this.layer(k), c = lin(color), d = new THREE.Vector3(x1 - x0, y1 - y0, z1 - z0).normalize();
    const u = new THREE.Vector3(Math.abs(d.y) > .9 ? 1 : 0, Math.abs(d.y) > .9 ? 0 : 1, 0).cross(d).normalize(), v = d.clone().cross(u), s = L.v;
    for (let i = 0; i <= seg; i++) { const a = i / seg * Math.PI * 2, C = Math.cos(a), S = Math.sin(a), nx = u.x * C + v.x * S, ny = u.y * C + v.y * S, nz = u.z * C + v.z * S; this.vert(L, x0 + nx * r, y0 + ny * r, z0 + nz * r, nx, ny, nz, c); this.vert(L, x1 + nx * r, y1 + ny * r, z1 + nz * r, nx, ny, nz, c); }
    for (let i = 0; i < seg; i++) { const a = s + i * 2; this.idx(L, a, a + 2, a + 1); this.idx(L, a + 1, a + 2, a + 3); }
  }
  /** Quad from 4 points, counter-clockwise seen from the front. */
  quad(p, color, k = 's', f = [1, 1, 1, 1]) {
    if (this.on && p.length > 3) {
      const [a, b, c, d] = p, e = Math.max(Math.abs(b[0] - a[0]), Math.abs(c[0] - d[0])), h = Math.max(Math.abs(c[0] - b[0]), Math.abs(d[0] - a[0]));
      if (Math.max(e, h) > BEND + .01) {
        const n = Math.ceil(Math.max(e, h) / BEND), at = (P, Q, t) => P.map((v, i) => v + (Q[i] - v) * t), F = (u, v, t) => f[u] + (f[v] - f[u]) * t;
        for (let i = 0; i < n; i++) { const s = i / n, t = (i + 1) / n; if (e >= h) this.quad([at(a, b, s), at(a, b, t), at(d, c, t), at(d, c, s)], color, k, [F(0, 1, s), F(0, 1, t), F(3, 2, t), F(3, 2, s)]); else this.quad([at(a, d, s), at(b, c, s), at(b, c, t), at(a, d, t)], color, k, [F(0, 3, s), F(1, 2, s), F(1, 2, t), F(0, 3, t)]); }
        return;
      }
    }
    const L = this.layer(k), c = lin(color), [A, B, C] = p;
    const ux = B[0] - A[0], uy = B[1] - A[1], uz = B[2] - A[2], vx = C[0] - A[0], vy = C[1] - A[1], vz = C[2] - A[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const m = Math.hypot(nx, ny, nz) || 1; nx /= m; ny /= m; nz /= m;
    const v = p.map((q, i) => this.vert(L, q[0], q[1], q[2], nx, ny, nz, c, f[i]));
    this.idx(L, v[0], v[1], v[2]); if (v.length > 3) this.idx(L, v[0], v[2], v[3]);
  }
  /** Smooth plating through rows of points. col(r) colours the strip between row r and r + 1 (null = leave it open). */
  skin(P, col, k = 'hull', flip = false, f = 1, normal) {
    const L = this.layer(k), R = P.length, C = P[0].length, s = flip ? -1 : 1, N = P.map((row, r) => row.map((p, c) => { if (normal) return normal(p, r, c);
      const a = P[Math.max(0, r - 1)][c], b = P[Math.min(R - 1, r + 1)][c], d = row[Math.max(0, c - 1)], e = row[Math.min(C - 1, c + 1)], u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [e[0] - d[0], e[1] - d[1], e[2] - d[2]];
      const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], m = (Math.hypot(...n) || 1) * s; return [n[0] / m, n[1] / m, n[2] / m]; }));
    for (let r = 0; r < R - 1; r++) { const h = col(r); if (!h) continue; const c = lin(h), o = L.v; for (const q of [r, r + 1]) for (let i = 0; i < C; i++) this.vert(L, ...P[q][i], ...N[q][i], c, f);
      for (let i = 0; i < C - 1; i++) { const a = o + i, b = a + 1, d = a + C, e = d + 1; if (flip) { this.idx(L, a, b, d); this.idx(L, b, e, d); } else { this.idx(L, a, d, b); this.idx(L, b, d, e); } } }
  }
  /** Ground: rows of points with one colour per point, smooth normals; cells where keep() is false stay open. */
  terrain(P, col, keep = () => true, k = 's') {
    const L = this.layer(k), R = P.length, C = P[0].length, o = L.v;
    for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) { const a = P[Math.max(0, r - 1)][c], b = P[Math.min(R - 1, r + 1)][c], d = P[r][Math.max(0, c - 1)], e = P[r][Math.min(C - 1, c + 1)], u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [e[0] - d[0], e[1] - d[1], e[2] - d[2]], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], m = Math.hypot(...n) || 1; this.vert(L, ...P[r][c], n[0] / m, n[1] / m, n[2] / m, lin(col(P[r][c], n[1] / m, r, c))); }
    for (let r = 0; r < R - 1; r++) for (let c = 0; c < C - 1; c++) if (keep(r, c)) { const a = o + r * C + c, b = a + 1, d = a + C, e = d + 1; this.idx(L, a, d, b); this.idx(L, b, d, e); }
  }
  /** Flat patch with its own normal, corners in order round the edge. */
  fan(p, n, color, k = 's') { const L = this.layer(k), c = lin(color), v = p.map(q => this.vert(L, ...q, ...n, c)), [A, B, C] = p, w = (B[1] - A[1]) * (C[2] - A[2]) - (B[2] - A[2]) * (C[1] - A[1]), t = (B[2] - A[2]) * (C[0] - A[0]) - (B[0] - A[0]) * (C[2] - A[2]), u = (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]), ok = w * n[0] + t * n[1] + u * n[2] > 0; for (let q = 1; q < v.length - 1; q++) if (ok) this.idx(L, v[0], v[q], v[q + 1]); else this.idx(L, v[0], v[q + 1], v[q]); }
  /** Patterned 1 m floor tiles covering a rectangle whose corner is (x,z). */
  floor(x, z, w, d, pat, color = '#ffffff', y = .02) {
    const L = this.layer('f'), c = lin(color), i = patIndex[pat] || 0, u0 = ((i % N) * CELL + PAD) / (CELL * N), v0 = (Math.floor(i / N) * CELL + PAD) / (CELL * N), s = IN / (CELL * N);
    for (let a = 0; a < w; a++) for (let b = 0; b < d; b++) {
      const W = Math.min(1, w - a), D = Math.min(1, d - b), X = x + a, Z = z + b;
      const p = this.vert(L, X, y, Z, 0, 1, 0, c, 1, u0, v0), q = this.vert(L, X, y, Z + D, 0, 1, 0, c, 1, u0, v0 + s * D), r = this.vert(L, X + W, y, Z + D, 0, 1, 0, c, 1, u0 + s * W, v0 + s * D), t = this.vert(L, X + W, y, Z, 0, 1, 0, c, 1, u0 + s * W, v0);
      this.idx(L, p, q, r); this.idx(L, p, r, t);
    }
  }
  /** Flat polygon cut out of one floor tile. The pattern lines up with the whole tiles around it. */
  poly(p, i, j, pat, color = '#ffffff', y = .02, up = 1) {
    const L = this.layer(pat ? 'f' : 's'), c = lin(color), t = patIndex[pat] || 0, u0 = ((t % N) * CELL + PAD) / (CELL * N), v0 = (Math.floor(t / N) * CELL + PAD) / (CELL * N), s = IN / (CELL * N);
    let r = 0; for (let q = 0; q < p.length; q++) { const a = p[q], b = p[(q + 1) % p.length]; r += a[0] * b[1] - b[0] * a[1]; }
    const v = p.map(([x, z]) => this.vert(L, x, y, z, 0, up, 0, c, 1, u0 + (x - i) * s, v0 + (z - j) * s)); for (let q = 1; q < v.length - 1; q++) if (r * up < 0) this.idx(L, v[0], v[q], v[q + 1]); else this.idx(L, v[0], v[q + 1], v[q]);
  }
  build(opt = {}) {
    const G = new THREE.Group();
    for (const [k, L] of Object.entries(this.l)) {
      if (!L.i.length) continue;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(L.p), 3));
      g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(L.n), 3));
      g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(L.c), 3));
      if (L.q) g.setAttribute('lamp', new THREE.BufferAttribute(new Float32Array(L.q), 1));
      if (L.u) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(L.u), 2));
      g.setIndex(new THREE.BufferAttribute(L.v > 65535 ? new Uint32Array(L.i) : new Uint16Array(L.i), 1));
      const m = new THREE.Mesh(g, (opt.mat && opt.mat[k]) || M[k]);
      m.castShadow = !opt.noShadow && !!SHADOW[k]; m.receiveShadow = !opt.noShadow && k !== 'e' && k !== 'g' && k !== 't';
      if (k === 'g' || k === 't') m.renderOrder = 2; if (k === 'hull' && opt.under) m.layers.enable(1);
      G.add(m);
    }
    return G;
  }
}
export function dispose(o) { if (!o) return; o.traverse(m => { m.geometry && m.geometry.dispose(); if (m.own) { m.own.dispose(); m.material.dispose(); } }); o.parent && o.parent.remove(o); }

/** Lettering laid over rows of [point, normal]. fit(aspect) returns { rows, flip, color } once the width of the text is known. */
export function lettering(text, fits) {
  const c = document.createElement('canvas'), x = c.getContext('2d'), font = '600 88px Jost, "Avenir Next", system-ui, sans-serif', t = text.toUpperCase().split('').join('\u200a'); x.font = font; const w = Math.ceil(x.measureText(t).width) + 16; c.width = w; c.height = 100; x.font = font; x.fillStyle = '#ffffff'; x.textBaseline = 'middle'; x.fillText(t, 8, 54);
  const tex = new THREE.CanvasTexture(c); tex.anisotropy = 4; const G = new THREE.Group();
  for (const fit of fits) { const { rows, flip, color } = fit(w / 100), p = [], n = [], u = [], ix = [], C = rows[0].length; rows.forEach((r, i) => r.forEach(([a, b], j) => { p.push(...a); n.push(...b); u.push(flip ? 1 - j / (C - 1) : j / (C - 1), i / (rows.length - 1)); })); for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < C - 1; j++) { const a = i * C + j, b = a + 1, d = a + C, e = d + 1; ix.push(a, d, b, b, d, e); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(ix); const m = new THREE.Mesh(g, shade(new THREE.MeshStandardMaterial({ color, map: tex, alphaTest: .4, roughness: .6, side: THREE.DoubleSide }))); m.receiveShadow = true; m.own = tex; G.add(m); }
  return G;
}
