// Renderer, light, water, sky, camera and touch control shared by all three views.
import * as THREE from '../vendor/three.min.js';
import { M, initMaterials, shading } from './geo.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t;
export let R, cam, canvas;
export const time = { value: 0 };
export const size = { w: 1, h: 1, top: 0 };
const SUN = new THREE.Vector3(.4, .8, .45).normalize();

export function initStage(el) {
  canvas = el; R = new THREE.WebGLRenderer({ canvas: el, antialias: true, alpha: true, powerPreference: 'high-performance' });
  R.setPixelRatio(Math.min(2, window.devicePixelRatio || 1)); R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap; R.shadowMap.autoUpdate = false; R.toneMapping = THREE.NeutralToneMapping; R.toneMappingExposure = 1;
  initMaterials(); shading.uTime = time; initSea(); cam = new THREE.PerspectiveCamera(32, 1, .6, 4200); resize(); window.addEventListener('resize', resize); new ResizeObserver(resize).observe(el.parentElement); touch(); return R;
}
export function resize() {
  const p = canvas.parentElement, w = p.clientWidth || 1, h = p.clientHeight || 1; if (w === size.w && h === size.h) return; size.w = w; size.h = h; R.setSize(w, h, false); offset();
}
/** Centre the picture in the free area below the top panels. */
export function setTop(px) { goalTop = px; }
let goalTop = 0;
function offset() { cam.aspect = size.w / size.h; if (size.top > 1) cam.setViewOffset(size.w, size.h, 0, -size.top / 2, size.w, size.h); else cam.clearViewOffset(); cam.updateProjectionMatrix(); }

/* ---------- water ----------
   The sea of the first Aqualand, seen from above: the same waves, the same loss of light per metre,
   the same refraction and the same net of sunlight, with two longer swells added for the wider view. */
const TILE = 14, SWELL = 61, WAVES = 30;
const FULL = 'varying vec2 vUv; void main(){ vUv = position.xy*.5+.5; gl_Position = vec4(position.xy,0.,1.); }';
// Loss per metre along the line of sight and with depth (red goes first), light scattered back by the water
const OCEAN = `
const vec3 EXT = vec3(.105,.043,.035), DOWN = vec3(.150,.066,.044), SKYLIGHT = vec3(.0011,.0056,.0102), SUNLIGHT = vec3(.0031,.0101,.0146);
float hg(float c, float g){ return (1.-g*g)/pow(1.+g*g-2.*g*c,1.5); }
float phase(float c){ return .42+.30*hg(c,.55)+.050*hg(c,.86); }
vec3 glow(vec3 light, float depth, float dy, float len){ vec3 k = EXT-DOWN*dy; return light*exp(-DOWN*depth)*(1.-exp(-k*len))/k; }`;
// One sky for the dome and for its mirror image in the sea, so the two meet at the horizon
const SKY = `
uniform vec3 uHor,uZen,uSun,uSunC,uGlow; uniform float uTime,uDay; uniform sampler2D tNoise;
vec3 sky(vec3 d){
  float y = max(d.y,0.), c = max(dot(d,uSun),0.); vec3 k = mix(uHor,uZen,pow(y,.45));
  float to = dot(normalize(d.xz+1e-5),normalize(uSun.xz))*.5+.5; k += uGlow*exp(-y*4.5)*(.25+.75*to*to);
  return k + uSunC*uDay*(pow(c,6.)*.10+pow(c,60.)*.35);
}
float puff(vec2 q){ return texture2D(tNoise,q).r*.62+texture2D(tNoise,q*2.63+.31).g*.26+texture2D(tNoise,q*7.1+.7).r*.12; }
vec4 cloud(vec3 d){
  if(d.y<.015) return vec4(0.); vec2 q = d.xz/(d.y+.16)*.085+uTime*vec2(.00035,.0002); float n = puff(q), e = puff(q+uSun.xz*.018);
  float a = smoothstep(.535,.70,n)*smoothstep(.015,.16,d.y), l = clamp(.72+(n-e)*3.6-(n-.6)*1.1,0.,1.);
  return vec4(mix(mix(uHor,uZen,.35)*.86,uSunC*(.35+.75*uDay)+uGlow*.6+uHor*.12,l),a*.92);
}
float grain(){ return (fract(sin(dot(gl_FragCoord.xy+fract(uTime)*61.,vec2(12.9898,78.233)))*43758.5453)-.5)/150.; }`;
const air = { uHor: { value: new THREE.Color() }, uZen: { value: new THREE.Color() }, uSun: { value: SUN.clone() }, uSunC: { value: new THREE.Color() }, uGlow: { value: new THREE.Color() }, uTime: time, uDay: { value: 1 }, tNoise: { value: null } };
/** Soft tiling cloud noise, two independent fields. */
function noiseTexture() {
  const N = 256, D = new Uint8Array(N * N * 4), F = [0, 1].map(c => { let s = 17 + c * 101; const r = () => (s = (s * 16807) % 2147483647) / 2147483647, H = new Float32Array(N * N); let a = 1; for (let f = 4; f <= 128; f *= 2, a *= .52) { const G = Array.from({ length: f * f }, r); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = x / N * f, v = y / N * f, i = u | 0, j = v | 0, U = (u - i) ** 2 * (3 - 2 * (u - i)), V = (v - j) ** 2 * (3 - 2 * (v - j)), g = (b, d) => G[((j + d) % f) * f + (i + b) % f]; H[y * N + x] += a * lerp(lerp(g(0, 0), g(1, 0), U), lerp(g(0, 1), g(1, 1), U), V); } } let lo = 9, hi = 0; for (const h of H) { lo = Math.min(lo, h); hi = Math.max(hi, h); } return H.map(h => (h - lo) / (hi - lo)); });
  for (let i = 0; i < N * N; i++) { D[i * 4] = F[0][i] * 255; D[i * 4 + 1] = F[1][i] * 255; D[i * 4 + 3] = 255; }
  const t = new THREE.DataTexture(D, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}
const sea = {}; // render targets and passes shared by every water surface
const fullPass = (uniforms, fragmentShader, o = {}) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms, vertexShader: FULL, fragmentShader, depthTest: false, depthWrite: false, ...o })); m.frustumCulled = false; return m; };
function initSea() {
  const T = { type: THREE.HalfFloatType, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true, depthBuffer: false, anisotropy: Math.min(8, R.capabilities.getMaxAnisotropy()) };
  sea.wave = new THREE.WebGLRenderTarget(256, 256, T); sea.swell = new THREE.WebGLRenderTarget(256, 256, T); sea.net = new THREE.WebGLRenderTarget(512, 512, T); sea.under = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }); sea.cam = new THREE.Camera();
  air.tNoise.value = noiseTexture(); shading.tNet.value = sea.net.texture;
  // Thirty sines, each running at the true speed of a deep-water wave of its length
  let seed = 11; const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646, list = [];
  while (list.length < WAVES) { const a = (rnd() - .5) * 3.4 + .6, n = 1.6 + 11 * rnd() ** 1.5, x = Math.round(Math.cos(a) * n), y = Math.round(Math.sin(a) * n), m = Math.hypot(x, y); if (m > 1.3) list.push([x, y, m, rnd() * 6.283]); }
  const rms = Math.sqrt(list.reduce((q, w) => q + w[2] ** -.5 / 2, 0)), w = list.map(([x, y, m, p]) => new THREE.Vector4(x, y, .135 * m ** -.25 / rms, p));
  sea.pass = [[TILE, sea.wave], [SWELL, sea.swell]].map(([t, to]) => [fullPass({ uWave: { value: w }, uTime: time, uTile: { value: t } }, `
    varying vec2 vUv; uniform float uTime,uTile; uniform vec4 uWave[${WAVES}];
    void main(){ vec2 g = vec2(0.); float h = 0.;
      for(int i=0;i<${WAVES};i++){ vec4 w = uWave[i]; float m = length(w.xy), k = 6.2831853*m/uTile, a = dot(vUv,w.xy)*6.2831853-sqrt(9.81*k)*uTime+w.w; g += w.xy/m*w.z*cos(a); h += w.z/k*sin(a); }
      gl_FragColor = vec4(g,h,dot(g,g)); }`), to]);
  // Sunlight bent by those waves: a grid of rays, brighter where it is squeezed together
  const N = 200, pos = [], idx = []; for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) pos.push(i / N * 1.24 - .12, j / N * 1.24 - .12, 0); for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const a = i * (N + 1) + j, b = a + N + 1; idx.push(a, b, b + 1, a, b + 1, a + 1); }
  const grid = new THREE.BufferGeometry(); grid.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); grid.setIndex(idx);
  sea.netPass = new THREE.Mesh(grid, new THREE.ShaderMaterial({ uniforms: { tWave: { value: sea.wave.texture } }, depthTest: false, depthWrite: false, side: THREE.DoubleSide, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendEquation: THREE.AddEquation,
    vertexShader: 'varying vec2 vOld; uniform sampler2D tWave; void main(){ vOld = position.xy; vec2 p = vOld-textureLod(tWave,vOld,0.).rg*.105; gl_Position = vec4(p*2.-1.,0.,1.); }',
    fragmentShader: 'varying vec2 vOld; void main(){ vec2 a = dFdx(vOld), b = dFdy(vOld); gl_FragColor = vec4(vec3(min(abs(a.x*b.y-a.y*b.x)*262144.,14.)),1.); }' })); sea.netPass.frustumCulled = false;
  // What lies under the surface (hull, quay wall): colour, and in alpha the metres of water before it
  sea.underMat = new THREE.ShaderMaterial({ vertexColors: true, side: THREE.DoubleSide, uniforms: { uSun: air.uSun, tNet: { value: sea.net.texture }, uLevel: { value: 0 } },
    vertexShader: 'varying vec3 vP,vN,vC; uniform float uLevel; void main(){ vec4 p = modelMatrix*vec4(position,1.); vP = p.xyz; vN = mat3(modelMatrix)*normal; vC = color; float H = max(cameraPosition.y-uLevel,.5), D = length(cameraPosition.xz-p.xz), c = D/length(vec2(D,H))/1.333; p.y = uLevel+(p.y-uLevel)*(p.y<uLevel ? c/sqrt(1.-c*c)*H/max(D,.01) : 1.); gl_Position = projectionMatrix*viewMatrix*p; }',
    fragmentShader: OCEAN + `varying vec3 vP,vN,vC; uniform vec3 uSun; uniform sampler2D tNet; uniform float uLevel;
      void main(){ float d = uLevel-vP.y; if(d<0.) discard; vec3 n = normalize(vN); if(!gl_FrontFacing) n = -n; float k = texture2D(tNet,(vP.xz-uSun.xz/uSun.y*vP.y+vec2(vP.y*.6))/${TILE}.).r;
        gl_FragColor = vec4(vC*(.42+max(dot(n,uSun),0.)*(.35+.52*min(k,4.5)))*exp(-DOWN*d), 1.+d*1.35); }` });
  // Slight vignette and grain over the finished picture
  sea.finish = fullPass({ uTime: time }, 'varying vec2 vUv; uniform float uTime; void main(){ vec2 q = vUv-.5; float n = fract(sin(dot(gl_FragCoord.xy+fract(uTime)*61.,vec2(12.9898,78.233)))*43758.5453); gl_FragColor = vec4(vec3(pow(1.-dot(q,q)*.28,.4545)-n*.012),1.); }', { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor });
}
/** One frame: waves, sun net, everything under water, then the picture itself. */
export function draw(scene, water) {
  const put = (o, to, c = sea.cam) => { R.setRenderTarget(to); R.render(o, c); }, a = R.getClearAlpha(), sh = R.shadowMap.needsUpdate; R.shadowMap.needsUpdate = false; R.setClearAlpha(0);
  for (const [m, to] of sea.pass) put(m, to); put(sea.netPass, sea.net);
  if (water && !water.u.uMapped) { const v = R.getDrawingBufferSize(v2), w = Math.ceil(v.x / 2), h = Math.ceil(v.y / 2); if (sea.under.width !== w || sea.under.height !== h) sea.under.setSize(w, h); water.u.uRes.value.set(v.x, v.y); sea.underMat.uniforms.uLevel.value = water.position.y; const bg = scene.background, fog = scene.fog; scene.background = scene.fog = null; cam.layers.set(1); scene.overrideMaterial = sea.underMat; put(scene, sea.under, cam); scene.overrideMaterial = null; cam.layers.set(0); scene.background = bg; scene.fog = fog; }
  R.setRenderTarget(null); R.setClearAlpha(a); R.shadowMap.needsUpdate = sh; R.render(scene, cam); R.autoClear = false; R.render(sea.finish, sea.cam); R.autoClear = true;
}
/** Keeps slow phones smooth: fewer pixels while frames take too long, more again once there is room. */
let slow = 0, fast = 0, ratio = 0;
export function pace(ms) { const top = Math.min(2, window.devicePixelRatio || 1); ratio = ratio || top; if (ms > 200) return; if (ms > 24) { fast = 0; if (++slow > 40 && ratio > .75) { ratio = Math.max(.75, ratio * .85); slow = 0; R.setPixelRatio(ratio); R.setSize(size.w, size.h, false); } } else { slow = Math.max(0, slow - 1); if (++fast > 900 && ratio < top) { ratio = Math.min(top, ratio / .85); fast = 0; R.setPixelRatio(ratio); R.setSize(size.w, size.h, false); } } }

export function makeWater(w, h, o = {}) {
  const u = { ...air, tWave: { value: sea.wave.texture }, tSwell: { value: sea.swell.texture }, tNet: { value: sea.net.texture }, tUnder: { value: sea.under.texture }, uRes: { value: new THREE.Vector2(1, 1) }, uLight: { value: new THREE.Color(1, 1, 1) }, uBeam: { value: new THREE.Color(1, 1, 1) }, uFlow: { value: 0 }, uShip: { value: new THREE.Vector4(1, 1, 1, 1) }, uHull: { value: new THREE.Color() }, uHouse: { value: new THREE.Color() }, uSpd: { value: 0 }, uSea: { value: 1 }, uBed: { value: new THREE.Vector2(0, 0) }, uHaze: { value: o.haze || 2400 }, uScale: { value: o.scale || 1 }, tDepth: { value: o.depth || null }, uMap: { value: new THREE.Vector2(o.mw || 1, o.mh || 1) } };
  const mat = new THREE.ShaderMaterial({
    uniforms: u, defines: o.depth ? { MAP: 1 } : { SHIP: 1 },
    vertexShader: 'varying vec3 vP; void main(){ vec4 p = modelMatrix*vec4(position,1.); vP = p.xyz; gl_Position = projectionMatrix*viewMatrix*p; }',
    fragmentShader: OCEAN + SKY + `
      uniform float uFlow,uSpd,uScale,uSea,uHaze; uniform sampler2D tWave,tSwell,tNet; uniform vec3 uLight,uBeam;
      #ifdef MAP
      uniform sampler2D tDepth; uniform vec2 uMap;
      #else
      uniform sampler2D tUnder; uniform vec2 uRes,uBed; uniform vec4 uShip; uniform vec3 uHull,uHouse;
      // The ship as a simple box, for its mirror image on the water
      vec4 mirror(vec3 p, vec3 r, float w){
        vec3 b = vec3(max(w,.4),uShip.w,uShip.x*.5), i = 1./(r+vec3(1e-4)), n = -i*p, k = abs(i)*b, t0 = n-k, t1 = n+k; float a = max(t0.x,t0.z), e = min(t1.x,t1.z); if(a>e||e<0.||a<0.) return vec4(0.);
        vec3 h = p+r*a; float z = h.z/uShip.x+.5, top = mix(uShip.z+1.2,uShip.w,smoothstep(.2,.3,z)*(1.-smoothstep(.86,.98,z))), on = smoothstep(top+.4,top-.4,h.y)*smoothstep(.0,.09,z);
        float side = t0.x>t0.z ? -sign(r.x)*uSun.x : -sign(r.z)*uSun.z, li = .42+.75*max(side,0.); vec3 c = mix(uHull,uHouse*(.62+.38*smoothstep(.35,.65,abs(fract(h.y/2.4)-.5)*2.)),smoothstep(-.3,.3,h.y-uShip.z)); return vec4(c*li*(uHor*.55+uSunC*uDay*.55),on);
      }
      #endif
      varying vec3 vP;
      void main(){
        vec2 p = vP.xz*uScale-vec2(0.,uFlow); vec3 dir = vP-cameraPosition; float t = length(dir); dir /= t;
        // The wave tile laid over itself at five sizes, each turned another way
        const mat2 A = mat2(.8,.6,-.6,.8), B = mat2(.6,.8,-.8,.6), C = mat2(-.28,.96,-.96,-.28);
        float gust = texture2D(tNoise,p/410.+uTime*.0005).r, wind = uSea*(.45+gust*1.05);
        vec4 s0 = texture2D(tSwell,A*p/${SWELL}.), s1 = texture2D(tWave,A*p/${TILE * 2.3}+.19), w1 = texture2D(tWave,p/${TILE}.), w2 = texture2D(tWave,B*p/4.7+.37), w3 = texture2D(tWave,C*p/1.45+.71);
        vec4 k = vec4(.55*uSea,.45*uSea,.75*wind,.50*wind); float k3 = .20*wind;
        vec2 g = s0.rg*A*k.x+s1.rg*A*k.y+w1.rg*k.z+w2.rg*B*k.w+w3.rg*C*k3;
        // Slope lost to distance comes back as a wider spread, so far water shimmers softly and never crawls
        float rough = k.x*k.x*(s0.a-dot(s0.rg,s0.rg))+k.y*k.y*(s1.a-dot(s1.rg,s1.rg))+k.z*k.z*(w1.a-dot(w1.rg,w1.rg))+k.w*k.w*(w2.a-dot(w2.rg,w2.rg))+k3*k3*(w3.a-dot(w3.rg,w3.rg));
        float h = s0.b*k.x*2.+w1.b*k.z*4., spread = .02+sqrt(max(rough,0.)*.5);
        float foam = 0., air = 0., depth = 400., wide = 1.;
        #ifdef MAP
          float s = texture2D(tDepth,vP.xz/uMap+.5).r+(texture2D(tNoise,vP.xz/23.).r-.5)*.05; depth = .35+pow(max(-s,0.)*1.55,1.9)*48.;
          float ring = s+.055+sin(uTime*.7+gust*9.)*.014; foam = smoothstep(.030,0.,abs(ring))*.55+smoothstep(-.03,.005,s)*.9;
        #else
          vec2 q = vP.xz; float L = uShip.x, W = uShip.y, a = clamp(q.y/L+.5,0.,1.);
          if(uBed.y>.5){ float o = uBed.x-q.x; depth = o>0. ? 4.6+o*o*.0085+texture2D(tNoise,q/90.).g*3. : max(.35,5.+o*.27); }
          float w = W*.5*min(1.,pow(sin(min(a*2.6,1.)*1.5708),.8))*(1.-smoothstep(.93,1.,a)*.12), d = length(vec2(max(abs(q.x)-w,0.),max(abs(q.y)-L*.5,0.))), br = texture2D(tNoise,p/17.).g-.5; wide = w;
          foam = smoothstep(.35+uSpd*1.7,0.,d+br*1.1)*(.25+.75*uSpd);
          float aft = q.y-L*.44, run = max(aft,0.), wake = smoothstep(0.,5.,aft)*smoothstep(W*.44+run*.045,W*.08,abs(q.x)+br*3.)*exp(-run/(45.+uSpd*90.)); foam += wake*uSpd*1.05; air = wake*uSpd+exp(-d*.5)*uSpd*.45;
          float bow = q.y+L*.46, arm = abs(q.x)-(W*.30+max(bow,0.)*.235); foam += exp(-arm*arm/(.5+max(bow,0.)*.05))*smoothstep(0.,3.,bow)*exp(-max(bow,0.)/(L*.42))*uSpd*.85;
          g += vec2(sign(q.x),.45)*sin(arm*2.1-1.2)*exp(-arm*arm/(5.+max(bow,0.)*.3))*smoothstep(0.,6.,bow)*exp(-max(bow,0.)/(L*1.3))*uSpd*.16; // the bow wave itself
        #endif
        // Mirror and window share: exact Fresnel at 1.333, averaged over four slightly different facets
        vec3 up = vec3(0.), mean = vec3(0.); float F = 0.;
        for(int i=0;i<4;i++){
          vec2 q2 = g+vec2(i==0?1.:i==1?-1.:0.,i==2?1.:i==3?-1.:0.)*spread; vec3 N = normalize(vec3(-q2.x,1.,-q2.y)), r = reflect(dir,N); float ci = max(dot(-dir,N),.02), ct = sqrt(1.-(1.-ci*ci)/(1.333*1.333)), x = (1.333*ci-ct)/(1.333*ci+ct), y = (ci-1.333*ct)/(ci+1.333*ct), f = (x*x+y*y)*.5; r.y = abs(r.y)+.02; r = normalize(r);
          vec3 c = sky(r); float sp = max(dot(r,uSun),0.); vec3 sun = uSunC*uDay*(pow(sp,60.)*.9+pow(sp,520.)*30./(1.+spread*spread*900.));
          #ifdef SHIP
            vec4 m = mirror(vP,r,wide); c = mix(c,m.rgb,m.a); sun *= 1.-m.a;
          #endif
          up += (c+sun)*f; F += f*.25; mean += r*.25;
        }
        vec4 cl = cloud(normalize(mean)); up = up*.25; up = mix(up,cl.rgb*F,cl.a*.75);
        // Light coming back out of the water
        vec3 T = refract(dir,normalize(vec3(-g.x,1.,-g.y)),1./1.333), sunW = normalize(vec3(uSun.x/1.333,uSun.y+.25,uSun.z/1.333)), gl = SKYLIGHT*uLight+SUNLIGHT*uBeam*phase(dot(T,sunW)); T.y = min(T.y,-.05);
        float len = min(depth/-T.y,300.); vec3 body = glow(gl,0.,T.y,len);
        if(depth<60.){ // sea bed: pale sand and weed under the moving net of sunlight
          vec2 b = p+T.xz/-T.y*depth*uScale; float n = texture2D(tNoise,b/37.).r, c1 = texture2D(tNet,(b-uSun.xz/uSun.y*-depth)/${TILE}.).r, c2 = texture2D(tNet,A*b/${TILE * 2.3}+.3).r, c = c1*.55+c2*.45;
          vec3 bed = mix(vec3(.62,.55,.40),vec3(.13,.17,.10),smoothstep(.56,.74,n)*.75); body += bed*(uLight*.45+uBeam*(.70+.52*min(c*c,4.5))*.55)*exp(-DOWN*depth)*exp(-EXT*len)*.95;
        }
        #ifdef SHIP
          vec4 un = texture2D(tUnder,gl_FragCoord.xy/uRes+vec2(g.x,-g.y)*1.3/t); float on = min(un.a,1.); if(on>.02){ float m = max(un.a/on-1.,0.); body = mix(body,un.rgb/on*(uLight*.5+uBeam*.6)*exp(-EXT*m*1.6)+glow(gl,0.,T.y,m*1.6),on); }
          body = mix(body,vec3(.075,.30,.33)*(uLight*.5+uBeam*.5),clamp(air,0.,1.)*.55);
        #endif
        body += vec3(.004,.045,.050)*clamp(h*.55,0.,1.)*uBeam; // thin crests let the light through
        vec3 col = body*(1.-F)+up;
        // Foam breaks up along the same net the waves draw
        foam = clamp(foam,0.,1.); float soft = clamp(t*.0016,0.,.35), lace = texture2D(tNet,A*p/8.3).r*.22+texture2D(tNet,B*p/3.4).r*.12+texture2D(tNoise,p/6.1).r*.34+texture2D(tNoise,p/31.).g*.34; foam = max(smoothstep(.98-foam-soft,1.38-foam*.62+soft,lace+.12)*smoothstep(0.,.18,foam),foam*foam*.62);
        #ifdef SHIP
          foam += smoothstep(.60,.95,h+gust*.42-.12)*smoothstep(.55,.95,lace)*.5*smoothstep(.6,1.,uSea);
        #endif
        col = mix(col,vec3(.93,.96,.97)*(uLight*.50+uBeam*.42),clamp(foam,0.,1.)*.92);
        vec3 far = sky(normalize(vec3(dir.x,.012,dir.z))); col = mix(col,far,1.-exp(-pow(t/uHaze,1.35)));
        gl_FragColor = vec4(col,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor.rgb += grain();
      }` });
  if (o.depth) u.uMapped = { value: 1 }; const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h).rotateX(-Math.PI / 2), mat); m.u = u; return m;
}

/* ---------- light and sky ---------- */
const KEYS = [ // hour, horizon, zenith, sun colour, sun power, ambient, glow round the horizon
  [0, '#16213a', '#060c1b', '#9db6e6', .5, .42, '#000000'], [4.8, '#2c3a55', '#101b36', '#a6b8e2', .5, .45, '#0d0a14'], [6.3, '#cdaea0', '#5779ab', '#ffb67f', 1.45, .6, '#7d4520'], [8.2, '#cbe0ea', '#3f86cf', '#ffe6c6', 2.15, .72, '#1c140a'], [12, '#cfe6f2', '#2f7fd2', '#fff6ea', 2.4, .74, '#000000'], [15.6, '#cfe3ec', '#3a80cc', '#fff0d6', 2.25, .73, '#0c0803'], [17.9, '#d9b190', '#5f7fb2', '#ffad68', 1.7, .62, '#94501f'], [19.4, '#59547a', '#222c54', '#b7a0d6', .65, .5, '#30161c'], [20.8, '#1b2742', '#080f22', '#9db6e6', .5, .42, '#000000'], [24, '#16213a', '#060c1b', '#9db6e6', .5, .42, '#000000']];
export function sample(h) {
  h = ((h % 24) + 24) % 24; let i = 0; while (KEYS[i + 1][0] < h) i++; const a = KEYS[i], b = KEYS[i + 1], t = (h - a[0]) / (b[0] - a[0]), C = q => new THREE.Color(a[q]).lerp(new THREE.Color(b[q]), t);
  const el = Math.sin((h - 6) / 12 * Math.PI), day = clamp(el * 3 + .35, 0, 1); return { sky: C(1), zen: C(2), sun: C(3), pow: lerp(a[4], b[4], t), amb: lerp(a[5], b[5], t), glow: C(6), day, dir: new THREE.Vector3(-.62 - .3 * Math.cos((h - 6) / 12 * Math.PI), Math.max(.34, Math.abs(el)) * 1.05, -.5).normalize(), night: clamp(1 - day * 1.25, 0, 1) };
}
export function makeLights(scene, span = 60) {
  const sun = new THREE.DirectionalLight('#fff', 2.6), hemi = new THREE.HemisphereLight('#eaf6ff', '#8fa2a6', 1); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0006; sun.shadow.normalBias = .06; sun.shadow.radius = 1.7; scene.add(sun, sun.target, hemi); const L = { sun, hemi, fit };
  function fit(r, y = 6) { const c = sun.shadow.camera; c.left = c.bottom = -r; c.right = c.top = r; c.near = 1; c.far = r * 4 + 60; c.updateProjectionMatrix(); sun.d = r * 2 + 20; sun.target.position.set(0, y, 0); }
  fit(span); return L;
}
export function makeSky(r = 420) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 32, 18), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: air, vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: SKY + `varying vec3 d;
    void main(){ vec3 n = normalize(d); vec3 k = sky(n)+uSunC*uDay*pow(max(dot(n,uSun),0.),1100.)*20.; vec4 c = cloud(n); k = mix(k,c.rgb,c.a); gl_FragColor = vec4(k,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    gl_FragColor.rgb += grain(); }` })); m.u = air; m.renderOrder = -5; m.frustumCulled = false; return m;
}
let env;
export function environment() {
  if (env) return env; const p = new THREE.PMREMGenerator(R), s = new THREE.Scene(), sk = makeSky(40); setAir(sample(11)); s.add(sk); const sea = new THREE.Mesh(new THREE.CircleGeometry(39, 20).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#3b6f88' })); sea.position.y = -2; s.add(sea); env = p.fromScene(s, .03).texture; for (const q of ['n', 'k', 't', 'g']) M[q].envMap = env; return env;
}
function setAir(k) { air.uHor.value.copy(k.sky); air.uZen.value.copy(k.zen); air.uSun.value.copy(k.dir); air.uSunC.value.copy(k.sun); air.uGlow.value.copy(k.glow); air.uDay.value = k.day; }
const WHITE = new THREE.Color('#ffffff');
/** Apply the light of one hour to a scene's lights, the sky and its water. */
export function applyHour(h, L, water, power = 1) {
  const k = sample(h); L.sun.color.copy(k.sun); L.sun.intensity = k.pow * power; L.sun.position.copy(L.sun.target.position).addScaledVector(k.dir, L.sun.d); L.hemi.intensity = k.amb; L.hemi.color.copy(k.sky).lerp(k.zen, .25).lerp(WHITE, .35); setAir(k); shading.uDay.value = k.day;
  if (water) { const u = water.u; u.uLight.value.copy(k.sky).lerp(WHITE, .35 * k.day).multiplyScalar(.95); u.uBeam.value.copy(k.sun).lerp(WHITE, .5 * k.day).multiplyScalar(k.pow / 2.05); }
  M.n.emissiveIntensity = k.night * 1.15; for (const q of ['n', 'k', 't', 'g']) M[q].envMapIntensity = .12 + .95 * k.day; return k;
}

/* ---------- camera rig + gestures ---------- */
export const rig = { mode: 'orbit', x: 0, y: 0, z: 0, d: 90, yaw: .6, pitch: .4, g: { x: 0, y: 0, z: 0, d: 90, yaw: .6, pitch: .4 }, lim: { d: [10, 300], pitch: [.05, 1.4], x: [-50, 50], z: [-50, 50] }, spin: 0 };
export function view(o, now = false) { Object.assign(rig.g, o); if (now) Object.assign(rig, rig.g); }
export function frameCam(dt) {
  const k = 1 - Math.exp(-dt * 9), g = rig.g, l = rig.lim; g.d = clamp(g.d, ...l.d); g.pitch = clamp(g.pitch, ...l.pitch); g.x = clamp(g.x, ...l.x); g.z = clamp(g.z, ...l.z);
  if (rig.spin) g.yaw += rig.spin * dt; for (const q of ['x', 'y', 'z', 'd', 'yaw', 'pitch']) rig[q] += (g[q] - rig[q]) * k;
  if (Math.abs(size.top - goalTop) > .5) { size.top += (goalTop - size.top) * k; offset(); }
  const cp = Math.cos(rig.pitch); cam.position.set(rig.x + Math.sin(rig.yaw) * cp * rig.d, rig.y + Math.sin(rig.pitch) * rig.d, rig.z + Math.cos(rig.yaw) * cp * rig.d); cam.lookAt(rig.x, rig.y, rig.z);
}
const ray = new THREE.Raycaster(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), v2 = new THREE.Vector2(), v3 = new THREE.Vector3();
/** Screen point -> point on the horizontal plane at height y. */
export function ground(px, py, y = 0) { v2.set(px / size.w * 2 - 1, 1 - py / size.h * 2); ray.setFromCamera(v2, cam); plane.constant = -y; return ray.ray.intersectPlane(plane, v3) ? [v3.x, v3.z] : null; }
export function project(x, y, z) { v3.set(x, y, z).project(cam); return [(v3.x + 1) / 2 * size.w, (1 - v3.y) / 2 * size.h, v3.z < 1]; }

export const input = { tap: null, grab: null, drag: null, drop: null };
function touch() {
  const P = new Map(); let moved = 0, pinch = null, holding = false, last = 0;
  const pan = (dx, dy) => { const k = 2 * rig.d * Math.tan(cam.fov * Math.PI / 360) / size.h, s = Math.max(.35, Math.sin(rig.pitch)), c = Math.cos(rig.yaw), n = Math.sin(rig.yaw); rig.g.x -= (dx * c + dy / s * n) * k; rig.g.z -= (-dx * n + dy / s * c) * k; };
  canvas.addEventListener('pointerdown', e => { canvas.setPointerCapture(e.pointerId); P.set(e.pointerId, [e.offsetX, e.offsetY]); rig.spin = 0; if (P.size === 1) { moved = 0; last = performance.now(); holding = !!(input.grab && input.grab(e.offsetX, e.offsetY)); } else { if (holding && input.drop) input.drop(); holding = false; pinch = null; moved = 99; } });
  canvas.addEventListener('pointermove', e => {
    const o = P.get(e.pointerId); if (!o) return; const dx = e.offsetX - o[0], dy = e.offsetY - o[1]; P.set(e.pointerId, [e.offsetX, e.offsetY]); moved += Math.abs(dx) + Math.abs(dy);
    if (P.size === 1) { if (holding) { input.drag && input.drag(e.offsetX, e.offsetY); return; } if (moved < 5) return; if (rig.mode === 'orbit') { rig.g.yaw -= dx * .007; rig.g.pitch += dy * .005; } else pan(dx, dy); }
    else { const [a, b] = [...P.values()], D = Math.hypot(a[0] - b[0], a[1] - b[1]), cx = (a[0] + b[0]) / 2, cy = (a[1] + b[1]) / 2; if (pinch) { rig.g.d *= pinch[0] / Math.max(10, D); if (rig.mode === 'orbit') { rig.g.y += (cy - pinch[2]) * rig.d * .0012; rig.g.z += 0; } else pan(cx - pinch[1], cy - pinch[2]); } pinch = [D, cx, cy]; }
  });
  const up = e => { if (!P.has(e.pointerId)) return; P.delete(e.pointerId); pinch = null; if (P.size) return; if (holding) { holding = false; input.drop && input.drop(moved < 8); return; } if (e.type === 'pointerup' && moved < 9 && performance.now() - last < 500) input.tap && input.tap(e.offsetX, e.offsetY); };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('wheel', e => { e.preventDefault(); rig.g.d *= Math.exp(e.deltaY * .0012); }, { passive: false });
}
export { THREE, clamp, lerp };
