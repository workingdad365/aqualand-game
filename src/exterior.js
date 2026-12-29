// The outside of a ship, generated from the same tiles as the inside. Every facade bay is
// exactly 1 m wide and one deck high, so whatever module sits behind it decides how it looks.
import { MODS } from './modules.js';
import { F, dark, light, mix, INK } from './furniture.js';
import { Geo, loft, track } from './geo.js';
import { DH } from './data.js';
import { TUNNEL } from './hull.js';
import { derive, span, themeOf } from './sim.js';

const GLASS = '#23394a', GLASSL = '#3d6076', WHITE = '#ffffff';
export const teak = c => mix(c, '#ffffff', .72);
export const paletteOf = (s, k) => { const T = themeOf(s, k), P = s.paint; return { wall: T.wall, wain: T.wain, accent: T.accent, floor: T.floor, fc: T.fc, decor: T.decor, funnel: P.funnel, band: P.band, hull: P.hull, house: P.house, deck: P.deck, room: '#f6f0e4' }; };
const VAR = [null, '#2c5f8a', '#b9455f', '#2f7f79', '#d9a441', '#6d4a7c', '#5d7380'];
export const variants = VAR;
/** Palette for one module: its own accent colour when the player picked one. */
export const tint = (S, m) => (VAR[m.v] ? { ...S, accent: VAR[m.v] } : S);

/** Draw a module's interior for level L at height y. */
export function drawModule(g, m, L, S, y, ox, oz) {
  const M = MODS[m.t], [W, D] = span(m.t, m.r);
  g.at(m.x + W / 2 - ox, m.z + D / 2 - oz, m.r, () => { g.at(0, 0, 0, () => g.at(-M.w / 2, -M.d / 2, 0, () => M.draw(g, tint(S, m), L, m)), 0, !!m.fl); }, y);
}

/* ---------- hull ---------- */
const DARK = '#10181e', lerp = (a, b, t) => a + (b - a) * t;
/** Point and outward normal of the plating at length z, height Y. s: -1 port, 1 starboard. */
function plate(S, s, z, Y) { const e = .06, x = S.half(z, Y), dz = (S.half(z + e, Y) - S.half(z - e, Y)) / (2 * e), dy = (S.half(z, Y + e) - S.half(z, Y - e)) / (2 * e), m = Math.hypot(1, dz, dy); return { p: [s * x, Y, z], n: [s / m, -dy / m, -dz / m] }; }
/** How brightly room n shines at night: some are dark, no two alike. */
const lampOf = n => { const h = Math.abs(Math.sin(n * 12.9898 + 4.1) * 43758.5453) % 1; return h < .22 ? .05 : .35 + h * .75; };
const skinN = (S, s) => ([, Y, z]) => plate(S, s, z, Y).n; // true normal of the plating, so neighbouring strips shade as one
const rrect = (w, h, r) => { const o = []; for (const [x, y, a] of [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]]) for (let q = 0; q < 4; q++) { const t = (a + q / 3) * Math.PI / 2; o.push([x * (w / 2 - r) + Math.cos(t) * r, y * (h / 2 - r) + Math.sin(t) * r]); } return o; };
const disc = (r, n = 14) => Array.from({ length: n }, (_, q) => [Math.cos(q / n * 6.2832) * r, Math.sin(q / n * 6.2832) * r]);
/** Something flat fixed to the plating (window, frame, marking): it follows every bend of the bow. */
function decal(g, S, s, z, Y, pts, color, k = 's', off = .02) { g.fan(pts.map(([u, v]) => { const { p, n } = plate(S, s, z + u, Y + v); return p.map((c, i) => c + n[i] * off); }), plate(S, s, z, Y).n, color, k); }
/** One line along the hull between za (null = the stem) and zb, at a height above the main deck given by f(z). */
function sheerline(S, s, za, zb, f, off = 0) {
  let a = za; if (za == null) { a = 0; for (let q = 0; q < 12; q++) a = S.bowZ(S.yMain + f(a)); }
  const n = Math.max(6, Math.round((zb - (za ?? 0)) * 1.4)), r = []; for (let q = 0; q <= n; q++) { const u = q / n, z = a + (zb - a) * (za == null ? .4 * (1 - Math.cos(u * Math.PI / 2)) + .6 * u : u), Y = S.yMain + f(z); if (off) { const e = plate(S, s, z, Y); r.push(e.p.map((c, i) => c + e.n[i] * off)); } else r.push([s * S.half(z, Y), Y, z]); } return r;
}
/** Inside of a bulwark and the rail on top of it. A = foot, C = top edge. */
function lip(g, s, A, C, color, cap) {
  const inw = (row, t) => row.map((p, i) => { const a = row[Math.max(0, i - 1)], b = row[Math.min(row.length - 1, i + 1)], dx = b[0] - a[0], dz = b[2] - a[2], m = Math.hypot(dx, dz) || 1, x = p[0] - s * Math.abs(dz) / m * t, q = s > 0 ? Math.max(0, x) : Math.min(0, x); return [q, p[1], p[2] + Math.abs(dx) / m * t]; });
  g.skin([inw(A, .14), inw(C, .14)], () => color, 's', s > 0, .94); const o = inw(C, -.05).map(p => [p[0], p[1] + .03, p[2]]), n = inw(C, .2).map(p => [p[0], p[1] + .03, p[2]]); g.skin([o, n], () => cap, 's', s < 0); g.skin([C.map(p => [p[0], p[1] - .06, p[2]]), o], () => cap, 's', s < 0);
}
/** True when somebody has built on the open tiles in front of deck k's house: then that front stays an open terrace. */
export function busy(d, k) { const { S } = d, D = S.C.decks[k], end = D.house ? D.house[0] + S.C.front.len : 0; for (let j = 0; j < end; j++) for (let i = 0; i < S.B; i++) if (d.occ[k][j * S.B + i] && S.at(k, i, j) === 2) return true; return false; }
export const hooded = d => { const { S } = d, n = S.C.hull.hood || 0; for (let k = S.hd; k < S.hd + n; k++) if (busy(d, k)) return 0; return n; };

function hull(g, S, P, cut = 99, low = 99, hood = 0) {
  const { L, B, yMain, keel } = S, H = S.C.hull, cat = H.type === 'cat', boot = mix(P.hull, '#8f2f2a', .8), whole = cut >= yMain;
  if (cat && whole) twin(g, S, P, boot);
  else {
    const rows = [keel, keel * .72, keel * .4, -.02, .2, ...(cat ? [TUNNEL - .01, TUNNEL + .01] : []), yMain * .3 + .1, yMain * .65, yMain].filter((v, i, a) => !i || v > a[i - 1] + .03).filter(v => v < cut - .02).concat(whole ? [] : [cut]);
    const R = rows.map(Y => S.stations(Y).map(z => [S.half(z, Y), Y, z])), N = R[0].length - 1;
    for (const s of [-1, 1]) g.skin(R.map(r => r.map(p => [s * p[0], p[1], p[2]])), r => (rows[r] < .19 ? boot : P.hull), 'hull', s < 0, 1, skinN(S, s));
    for (let r = 0; r < rows.length - 1; r++) { const a = R[r][N], b = R[r + 1][N]; if (a[0] > .05) g.quad([[-a[0], a[1], a[2]], [a[0], a[1], a[2]], [b[0], b[1], b[2]], [-b[0], b[1], b[2]]], rows[r] < .19 ? boot : P.hull, 'hull'); }
    if (!whole) { // cut edge, drawn dark like a section in a plan
      const Z = S.stations(cut); for (const s of [-1, 1]) for (let i = 0; i < Z.length - 1; i++) { const z0 = Z[i], z1 = Z[i + 1], h0 = S.half(z0, cut), h1 = S.half(z1, cut), q = [[s * h0, cut, z0], [s * h1, cut, z1], [s * Math.max(0, h1 - .16), cut, z1], [s * Math.max(0, h0 - .16), cut, z0]]; g.quad(s > 0 ? [q[3], q[2], q[1], q[0]] : q, INK); }
    }
  }
  if (cat) { // tunnel between the twin hulls
    const w = B * .24, t = TUNNEL, z0 = 7, z1 = L * .93; g.box(0, t, (z0 + z1) / 2, w * 2, .06, z1 - z0, dark(P.hull, .5)); for (const s of [-1, 1]) g.box(s * w, keel, (z0 + z1) / 2, .06, t - keel, z1 - z0, dark(P.hull, .4)); g.box(0, keel, 6.95, B * .7, yMain - 1.2 - keel, .06, '#0a1a22'); g.box(0, keel, L - .02, w * 2, t - keel, .06, '#0a1a22');
  }
  if (!whole) return;
  // Plating above the main deck: it rises with the sheer towards the bow and drops to a bulwark aft
  const [h0, h1] = S.C.decks[S.hd].house, full = H.sheer.mid >= DH, cl = f => z => Math.min(f(z), low), band = cat ? .5 : .2, ends = full ? [[null, S.face[S.hd].ze], [h1, L]] : [[null, L]];
  const rows = H.sheer.paint ? [() => 0, z => Math.max(.02, S.paint(z) - .2), S.paint, z => (S.paint(z) + S.top(z)) / 2, S.top] : [() => 0, z => (S.top(z) - band) / 2, z => S.top(z) - band, S.top], C = H.sheer.paint ? [P.hull, P.band, P.house, P.house] : [P.hull, P.hull, hood ? P.hull : P.band];
  for (const [za, zb] of ends) { for (const s of [-1, 1]) { const Q = rows.map(f => sheerline(S, s, za, zb, cl(f))); g.skin(Q, r => C[r], 'hull', s < 0, 1, skinN(S, s)); if (!hood || za) lip(g, s, Q[0], Q[Q.length - 1], light(P.house, .1), P.house); }
    if (zb === L) for (let r = 0; r < rows.length - 1; r++) { const y0 = yMain + cl(rows[r])(L), y1 = yMain + cl(rows[r + 1])(L), a = S.half(L, y0), b = S.half(L, y1); g.quad([[-a, y0, L], [a, y0, L], [b, y1, L], [-b, y1, L]], C[r], 'hull'); g.quad([[a, y0, L - .14], [-a, y0, L - .14], [-b, y1, L - .14], [b, y1, L - .14]], P.house); if (r === rows.length - 2) g.box(0, y1, L - .08, b * 2, .05, .26, P.house); } }
  const belt = (za, zb, f0, f1, c, off = .015) => { for (const s of [-1, 1]) g.skin([sheerline(S, s, za, zb, cl(f0), off), sheerline(S, s, za, zb, cl(f1), off)], () => c, 'hull', s < 0); };
  if (H.sheer.paint) belt(ends[0][1], h1, z => S.paint(z) - .2, S.paint, P.band);
  if (hood) hoodOf(g, S, P, belt);
  // Mooring ports, fairleads, anchors and the marks every ship carries near the waterline
  const zf = -H.sheer.bow * H.sheer.lean, q = Math.max(.62, Math.min(1, L / 84)), port = (s, z, Y, w, h) => { decal(g, S, s, z, Y, rrect(w + .16, h + .16, .16), light(P.house, .1)); decal(g, S, s, z, Y, rrect(w, h, .12), DARK, 's', .035); };
  if (low > 9) for (const s of [-1, 1]) {
    if (!hood) for (let z = zf + 5.2 * q, i = 0; z < h0 - 1.2 && i < 3; z += 2.7 * q, i++) { const T = S.top(z), a = H.sheer.paint ? S.paint(z) : 0, m = yMain + (H.sheer.paint ? (a + T) / 2 + .05 : T * .56); if (T - a > .85) { port(s, z, m, 1.15 * q, Math.min(.58, (T - a) * .36)); if (!H.sheer.paint && T > 1.6) decal(g, S, s, z + 1.2 * q, m - .75 * q, rrect(.5 * q, .16, .07), light(P.house, .1)); } }
    for (let z = h1 + 1.6; z < L - 1; z += 1.7) port(s, z, yMain + .48, .8, .26);
    const Y = hood ? yMain * .95 : cat ? yMain * .62 : (yMain + S.top(3)) * (H.sheer.paint ? .4 : .43), z = S.bowZ(Y) + (cat ? 4.6 : hood ? 4.4 : 3.1 * q + .6), steel = '#aab3b8'; // anchor in its pocket
    decal(g, S, s, z, Y, rrect(1.6 * q, 1.35 * q, .16), dark(P.hull, .3)); decal(g, S, s, z, Y, rrect(1.42 * q, 1.17 * q, .12), DARK, 's', .03); decal(g, S, s, z, Y + .12 * q, rrect(.15 * q, .8 * q, .03), steel, 'm', .1); decal(g, S, s, z, Y - .32 * q, rrect(.86 * q, .2 * q, .06), steel, 'm', .12); for (const e of [-1, 1]) decal(g, S, s, z, Y, [[e * .43, -.36], [e * .5, .12], [e * .28, -.24]].map(v => v.map(c => c * q)), steel, 'm', .12);
    const mark = light(P.hull, .85), zb = S.bowZ(.85) + (cat ? 5.6 : 3.6 * q); for (const o of cat ? [0] : [0, 1.7 * q]) { decal(g, S, s, zb + o, .85, disc(.26 * q), mark); decal(g, S, s, zb + o, .85, disc(.19 * q), P.hull, 's', .03); for (const e of [-1, 1]) decal(g, S, s, zb + o, .85, [[-.17, -.13 * e], [-.13, -.17 * e], [.17, .13 * e], [.13, .17 * e]].map(v => v.map(c => c * q)), mark, 's', .04); }
  }
  if (H.type === 'raked') g.ball(0, keel * .62, S.bowZ(keel * .6) - .2, Math.abs(keel) * .32, boot, .9, 's', 12);
  if (low > 9 && !cat) { const Y = hood ? S.y[S.hd + hood] + .45 : yMain + H.sheer.bow, z = hood ? S.bowZ(Y) + .3 : zf + .35; g.tube(0, Y - .4, z + .1, 0, Y + 2.1, z - .25, .045, '#ffffff', 6); g.ball(0, Y + 2.15, z - .26, .08, '#ffffff', 1, 's', 6); }
}

/** Where the ship's name is painted: rows of points on the plating for `w` metres of lettering, plus its colour. */
export function namePlate(S, P, s, aspect, hood) {
  const H = S.C.hull, y = S.yMain, q = Math.max(.62, Math.min(1, S.L / 84)), zf = -H.sheer.bow * H.sheer.lean, low = H.type !== 'raked', h = low ? .62 : .8 * q, a0 = low ? (hood ? 6.6 : 8.4) : zf + 5.2 * q + 2.7 * q * 2 + 1.3 * q, w = Math.min(h * aspect, S.L * .2);
  const mid = z => (low ? y - .52 : H.sheer.paint ? y + (S.paint(z) + S.top(z)) / 2 : y + S.top(z) * .62), n = Math.ceil(w / .4), row = o => Array.from({ length: n + 1 }, (_, i) => { const z = a0 + w * i / n, e = plate(S, s, z, mid(z) + o); return [e.p.map((c, k) => c + e.n[k] * .03), e.n]; });
  const base = H.sheer.paint ? P.house : P.hull, c = parseInt(base.slice(1), 16), lum = ((c >> 16) * .3 + (c >> 8 & 255) * .59 + (c & 255) * .11) / 255; return { rows: [row(-h / 2), row(0), row(h / 2)], flip: s > 0, color: hood && lum < .6 ? P.band : lum < .6 ? '#ffffff' : P.hull === base ? '#22384a' : P.hull };
}

/** Expedition bow: the plating sweeps back over the lower decks right up to the wheelhouse. */
function hoodOf(g, S, P, belt) {
  const n = S.C.hull.hood, k = S.hd + n, Yt = S.y[k] + .42, y0 = S.yMain + S.C.hull.sheer.mid, ze = S.face[k - 1].ze + .4, rows = 12, NZ = 40, w = q => Math.pow(q / NZ, 1.25);
  const row = (Y, a, b, s, off) => Array.from({ length: NZ + 1 }, (_, q) => { const z = a + (b - a) * w(q), e = plate(S, s, z, Y); return off ? e.p.map((c, i) => c + e.n[i] * off) : [s * S.half(z, Y), Y, z]; });
  for (const s of [-1, 1]) {
    const R = []; for (let r = 0; r <= rows; r++) { const Y = lerp(y0 - .02, Yt, r / rows); R.push(row(Y, S.bowZ(Y), ze, s)); } g.skin(R, () => P.hull, 'hull', s < 0, 1, skinN(S, s));
    const f = row(S.y[k], S.bowZ(S.y[k]), ze, s); lip(g, s, f, R[rows], light(P.house, .1), P.house); for (let r = 0; r < rows; r++) { const a = R[r][NZ], b = R[r + 1][NZ], q = [[a[0], a[1], ze], [a[0] - s * .4, a[1], ze], [b[0] - s * .4, b[1], ze], [b[0], b[1], ze]]; g.quad(s > 0 ? [q[1], q[0], q[3], q[2]] : q, P.house); }
    // White superstructure with its rounded front edge and the coloured line round it
    const ya = y0 - .02, yb = S.y[k] - .1, ym = (ya + yb) / 2, zf = Y => 10.4 + (Y - ya) * .32 - 2.7 * Math.sqrt(Math.max(0, 1 - Math.pow((Y - ym) / (ym - ya), 2))), M = 14, col = (o0, o1, off, c) => { const Q = []; for (let r = 0; r <= M; r++) { const Y = ym - Math.cos(r / M * Math.PI) * (ym - ya), z = zf(Y); Q.push(row(Y, z + o0, o1 == null ? ze : z + o1, s, off)); } g.skin(Q, () => c, 'hull', s < 0); };
    col(0, null, .02, P.house); col(-.2, .02, .03, P.band);
    for (const [z, Y, a, h] of [[9.4, ya + 1.3, .9, .5], [11, ya + 1.3, .9, .5], [12.6, ya + 1.3, .9, .5], [10.6, ya + 3.4, 1, .55], [12, ya + 3.4, 1, .55], [13.4, ya + 3.4, 1, .55], [14.8, ya + 3.4, 1, .55]]) { decal(g, S, s, z, Y, rrect(a + .12, h + .12, .16), dark(P.house, .14), 's', .035); decal(g, S, s, z, Y, rrect(a, h, .12), GLASS, 'n', .045); }
  }
  belt(10.3, S.L, z => S.top(z) - .2, S.top, P.band, .035);
  const top = S.y[k] - .03, p = [], a = S.bowZ(top); for (let q = 0; q <= 30; q++) { const z = a + (ze - a) * w(q * NZ / 30); p.push([S.half(z, top) - .1, z]); } g.poly([...p.reverse(), ...p.map(([x, z]) => [-x, z]).reverse()].filter((v, i, r) => !i || Math.hypot(v[0] - r[i - 1][0], v[1] - r[i - 1][1]) > 1e-4), 0, 0, null, P.deck, top);
}

/** Twin-hull bow: two knife-sharp stems that flare into one wide face, with an arch between them. */
function twin(g, S, P, boot) {
  const { L, B, yMain: yM, keel } = S, xo = B / 2 + .14, xc = B * .365, w = B * .24, lv = Y => (Y - keel) / (yM - keel), stem = Y => lerp(5.2, 1.7, Math.pow(lv(Y), .85)), ys = [keel, keel * .7, keel * .4, -.4, .2, .8, 1.4, 2, 2.6, 3.2, yM], N = 26, zE = 11;
  const edge = x => { let a = 0, b = 8; for (let q = 0; q < 26; q++) { const m = (a + b) / 2; if (S.half(m, yM) < x) a = m; else b = m; } return b; }, zc = edge(xc);
  for (const s of [-1, 1]) {
    // Outer side: starts at the stem, swells to the full beam and runs aft
    const R = ys.map(Y => { const v = lv(Y), a = lerp(stem(Y), zc, Math.pow(v, 3)), r = []; for (let q = 0; q <= N; q++) { const u = q / N, z = a + (zE - a) * Math.pow(u, 1.3), lo = xc + (xo - xc) * Math.pow(Math.sin(Math.min(1, u * 1.25) * Math.PI / 2), lerp(1.1, .55, v)), hi = v === 1 ? Math.max(xc, S.half(z, yM)) : xc + (S.half(z, yM) - xc) * Math.min(1, Math.pow(u * 6, .6)); r.push([s * lerp(lo, hi, Math.pow(v, 2.2)), Y, z]); } for (let z = zE + 3; z < L; z += 3) r.push([s * S.half(z, yM), Y, z]); r.push([s * S.half(S.sternZ(Y), yM), Y, S.sternZ(Y)]); return r; });
    g.skin(R, r => (ys[r] < .19 ? boot : P.hull), 'hull', s < 0);
  }
  { const x = S.half(L, yM); g.quad([[-x, .2, S.sternZ(.2)], [x, .2, S.sternZ(.2)], [x, yM, L], [-x, yM, L]], P.hull, 'hull'); g.quad([[-x, keel, S.sternZ(keel)], [x, keel, S.sternZ(keel)], [x, .2, S.sternZ(.2)], [-x, .2, S.sternZ(.2)]], boot, 'hull'); }
  // Front face between the stems. Each column runs from the deck edge down to the rim of the arch.
  const crown = yM - 1.25, K = 44, F = []; for (let r = 0; r < ys.length; r++) { const v = lv(ys[r]), row = []; for (let q = 0; q <= K; q++) { const e = -1 + 2 * q / K, t = Math.sign(e) * Math.pow(Math.abs(e), .55), x = xc * t, m = Math.abs(t), Y0 = crown - (crown - keel) * Math.pow(m, 5), Y = lerp(Y0, yM, v), l = lv(Y), a = lerp(stem(Y), zc, Math.pow(l, 3)); row.push([x, Y, a + 2.6 * Math.pow(1 - m, .55) * Math.pow(Math.max(0, 1 - l), .8) + (edge(Math.max(.02, Math.abs(x))) - zc) * Math.pow(l, 2.4)]); } F.push(row); }
  g.skin(F, () => P.hull, 'hull', false);
  g.skin([F[0].map(p => [p[0], p[1], 7]), F[0]], () => dark(P.hull, .45), 'hull', false);
}
/** Winches, bollards, a hatch and the wave breaker on the foredeck, as long as nothing is built there. */
function gear(g, S, P) {
  const y = S.yMain + .02, [h0] = S.C.decks[S.hd].house, tip = h0 + S.C.front.len - S.C.front.d - S.C.front.foot, q = Math.max(.7, Math.min(1, S.B / 15)), W = '#eef1f2', D = '#5d6a71', room = z => S.half(z, S.yMain); if (tip < 4) return;
  g.at(0, 0, 0, () => {
    const z = Math.max(2.6, tip * .42); for (const s of [-1, 1]) { const x = Math.min(1.7 * q, room(z) - .9); if (x > .5) { g.box(s * x, 0, z, 1 * q, .16, 1.3 * q, D); g.tube(s * x - .42 * q, .52, z, s * x + .42 * q, .52, z, .26 * q, W, 10); for (const e of [-1, 1]) g.tube(s * x + e * .4 * q, .52, z, s * x + e * .48 * q, .52, z, .36 * q, D, 12); g.box(s * x, .1, z + .5 * q, .8 * q, .5, .3 * q, W); g.tube(s * x, .3, z - .4, s * Math.min(.5, x), .12, z - 1.8 * q, .06, D, 5); } }
    for (let j = 1.6; j < tip - 1.6; j += 2.6) for (const s of [-1, 1]) { const x = room(j) - .8; if (x > .8) { g.box(s * x, 0, j, .34, .08, .8, D); for (const e of [-.22, .22]) g.cyl(s * x, .06, j + e, .1, .42, W, 8, .12); } }
    if (tip > 8) { g.box(0, 0, tip * .72, 1.8 * q, .5, 1.5 * q, W); g.box(0, .5, tip * .72, 1.95 * q, .08, 1.65 * q, light(D, .5)); }
    if (tip > 7) for (const s of [-1, 1]) { const a = tip - .7, x = Math.min(room(a) - .5, S.B * .36), p = [[0, a - 1.5], [s * x, a]]; const A = [p[0][0], 0, p[0][1]], C = [p[1][0], 0, p[1][1]]; for (const f of [0, 1]) { const o = f * .1, v = [[A[0], 0, A[2] + o], [C[0], 0, C[2] + o], [C[0], .85, C[2] + .25 + o], [A[0], .85, A[2] + .25 + o]]; g.quad((s > 0) === !f ? [v[1], v[0], v[3], v[2]] : v, W); } }
  }, y);
}

/* ---------- facade bays ---------- */
/** One 1 m bay in the xy plane, facing +z, from y=0 to DH. */
export function bay(g, kind, P, n, w = 1, cut = 0) {
  const c = P.house, top = cut || DH, T = .12, z = -.02;
  const wall = (x0, x1, y0, y1, col = c) => { y1 = Math.min(y1, top); if (y1 > y0 && x1 > x0) g.quad([[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]], col); };
  g.lamp = lampOf(n); const pane = (x0, x1, y0, y1, lit = true, col = GLASS, d = .1) => { const Y = Math.min(y1, top); if (Y <= y0) return; g.quad([[x0, y0, z - d], [x1, y0, z - d], [x1, Y, z - d], [x0, Y, z - d]], col, lit ? 'n' : 'k'); g.quad([[x0, y0, z], [x1, y0, z], [x1, y0, z - d], [x0, y0, z - d]], light(c, .1)); if (!cut) g.quad([[x0, y1, z - d], [x1, y1, z - d], [x1, y1, z], [x0, y1, z]], dark(c, .35)); g.quad([[x0, y0, z], [x0, y0, z - d], [x0, Y, z - d], [x0, Y, z]], dark(c, .15)); g.quad([[x1, y0, z - d], [x1, y0, z], [x1, Y, z], [x1, Y, z - d]], dark(c, .15)); };
  const a = -w / 2, b = w / 2;
  switch (kind) {
    case 'cabin': wall(a, b, 0, .75); wall(a, b, 1.72, DH); if (w < .8) { wall(a, b, .75, 1.72); break; } wall(a, a + T, .75, 1.72); wall(b - T, b, .75, 1.72); pane(a + T, b - T, .75, 1.72, (n * 7) % 5 < 3); break;
    case 'slot': wall(a, b, 0, .8); wall(a, b, 1.66, DH); wall(a, a + .07, .8, 1.66); wall(b - .07, b, .8, 1.66); pane(a + .07, b - .07, .8, 1.66, (n * 7) % 5 < 3, P.tint || GLASS, .16); break; // one of a pair of wide front windows
    case 'service': wall(a, b, 0, DH); if (n % 2 === 0 && !cut) { g.at(0, z, 0, () => { g.box(0, 1, .02, .46, .46, .05, light(c, .2)); g.box(0, 1.06, .045, .34, .34, .02, GLASS, 'n'); }); } break;
    case 'band': wall(a, b, 0, .7); wall(a, b, 1.85, DH); pane(a, b, .7, 1.85, (n * 7) % 5 < 4, P.tint || '#1b3242', .07); g.box(a, .7, z - .04, .05, Math.min(top, 1.85) - .7, .07, INK); break;
    case 'mech': wall(a, b, 0, DH); if (n % 3 === 1 && !cut) for (let i = 0; i < 6; i++) g.box(0, .7 + i * .16, z + .02, w * .8, .07, .05, dark(c, .2)); break;
    case 'public': wall(a, b, 0, .22); wall(a, b, 2.06, DH); pane(a + .05, b - .05, .22, 2.06, true, GLASSL, .08); wall(a, a + .05, .22, 2.06); wall(b - .05, b, .22, 2.06); break;
    case 'bridge': wall(a, b, 0, .85); if (cut) { pane(a + .03, b - .03, .85, 1.95, false, '#16252f', .14); break; } // windows lean out at the top, as on a real wheelhouse
      wall(a, b, 2.02, DH); g.quad([[a, .85, z], [b, .85, z], [b, 1.98, z + .26], [a, 1.98, z + .26]], '#16252f', 'k'); g.quad([[a, 1.98, z + .3], [b, 1.98, z + .3], [b, 2.1, z], [a, 2.1, z]], light(c, .1)); g.quad([[a, 1.98, z], [b, 1.98, z], [b, 1.98, z + .3], [a, 1.98, z + .3]], dark(c, .2));
      for (const x of [a, b]) { const q = [[x, .85, z], [x, 1.98, z + .26], [x, 1.98, z], [x, .85, z]]; g.quad(q, '#16252f'); g.quad([q[3], q[2], q[1], q[0]], '#16252f'); g.tube(x, .85, z, x, 1.98, z + .26, .03, c, 4); } break;
    case 'glass': pane(a, b, .28, DH - .22, true, P.tint || GLASSL, .06); wall(a, b, 0, .28); wall(a, b, DH - .22, DH); g.box(a, .28, z, .06, Math.min(top, DH - .22) - .28, .07, c); if (!cut) g.box(0, 1.25, z - .02, w, .05, .05, c); break;
    case 'gate': wall(a, b, 0, DH, '#f0b44c'); if (!cut) g.box(0, .1, z + .01, w * .94, 1.95, .04, GLASS, 'k'); break;
    default: wall(a, b, 0, DH);
  }
}
/** A balcony bay is a 1 m deep recess: the balcony itself belongs to the cabin module.
    `open` leaves the front to a railing that follows the curve further out. */
function balconyBay(g, P, n, loft, first, last, open) {
  const c = P.house, y1 = loft ? DH * 2 : DH, d = 1;
  g.quad([[-.5, .02, 0], [.5, .02, 0], [.5, .02, -d], [-.5, .02, -d]], P.deck); g.quad([[-.5, y1 - .16, -d], [.5, y1 - .16, -d], [.5, y1 - .16, 0], [-.5, y1 - .16, 0]], dark(c, .12));
  g.quad([[-.5, .02, -d], [.5, .02, -d], [.5, y1 - .16, -d], [-.5, y1 - .16, -d]], dark(c, .06)); for (let q = 0; q < (loft ? 2 : 1); q++) g.quad([[-.46, .08 + q * DH, -d + .02], [.46, .08 + q * DH, -d + .02], [.46, 2.02 + q * DH, -d + .02], [-.46, 2.02 + q * DH, -d + .02]], n % 4 === 3 ? GLASSL : GLASS, (n * 5) % 7 < 4 ? 'n' : 'k');
  if (!open) rail(g, P, 0, 1, y1);
  if (first) g.box(-.5, 0, -d / 2, .1, y1, d, c); if (last) g.box(.5, 0, -d / 2, .1, y1, d, c);
}

/** Balcony front, also used along curves: beam above, kerb, glass, handrail. x = middle, w = length. */
export function rail(g, P, x, w, y1) { const c = P.house; if (y1) g.box(x, y1 - .16, -.06, w, .16, .12, c); g.box(x, 0, -.05, w, .12, .1, c); g.box(x, .12, -.03, w, .8, .03, '#a9d6e2', 'g'); g.box(x, .92, -.03, w, .06, .07, light(c, .3)); }

/* ---------- curved fronts ---------- */
const tracks = new Map();
/** The curve of a deck as a walkable line. what: 'nose' (house front), 'brow' (deck edge) or 'rim' (hull, closed). */
export function lineOf(S, k, what) { const q = S.C.id + what + k, c = S[what][k]; if (!tracks.has(q)) tracks.set(q, c ? track(what === 'rim' ? [...c, c[0]] : c.p) : null); return tracks.get(q); }
const leans = new Map();
/** The leaning front of deck k as a line that bends with the height. */
export function slopeOf(S, k) { const q = S.C.id + k; if (!leans.has(q)) { const f = S.face[k]; leans.set(q, f ? loft(f.foot, f.head, DH) : null); } return leans.get(q); }
/** A wall along `line` that leans back towards the middle of the ship, by t metres per metre of height. */
const leaning = (line, t) => ({ len: line.len, tip: line.tip, at(q, y = 0) { const e = line.at(q), k = Math.max(0, -e.nz) * t; return { ...e, x: e.x - e.nx * y * k, z: e.z - e.nz * y * k, up: k }; } });
const wingLine = (S, k) => { const q = S.C.id + 'w' + k; if (!tracks.has(q)) tracks.set(q, S.wings[k] ? track(S.wings[k]) : null); return tracks.get(q); };
/** Splits a curve where the owner behind it changes: [{ a, b, code }] in metres along the curve. */
export function runs(S, line, ownAt) {
  const r = [], step = .1; for (let q = step / 2; q < line.len; q += step) { const e = line.at(q); let c = -1; for (const deep of [.03, .3, .7]) { c = ownAt(Math.floor(e.x - e.nx * deep + S.B / 2), Math.floor(e.z - e.nz * deep)); if (c >= 0) break; } c = Math.max(0, c); const l = r[r.length - 1]; if (l && l.code === c) l.b = q + step / 2; else r.push({ a: q - step / 2, b: q + step / 2, code: c }); }
  for (let i = 0; i < r.length; i++) if (r.length > 1 && r[i].b - r[i].a < .45) { if (i) r[i - 1].b = r[i].b; else r[1].a = r[0].a; r.splice(i--, 1); } r[r.length - 1].b = line.len; return r;
}
/** Partition walls that continue from the whole tiles out to the curve: f(side, x0, x1, i, j, own code, other code).
    side as in outline(); x0..x1 is the part of the tile edge inside the curve, measured from the tile middle. */
export function partitions(s, d, k, own, f) {
  const { S } = d, { B } = S; for (const c of S.fill[k].list) { const a = own(c.i, c.j); if (a < 2 || !MODS[s.mods[(a >> 1) - 1].t].walls) continue;
    for (let e = 0; e < 4; e++) { const b = own(c.i + [0, 1, 0, -1][e], c.j + [1, 0, -1, 0][e]); if (b < 0 || b === a || (a & 1) && b === a - 1) continue;
      const ax = e & 1 ? 0 : 1, lim = ax ? c.j + (e === 0 ? 1 : 0) : c.i - B / 2 + (e === 1 ? 1 : 0), mid = ax ? c.i + .5 - B / 2 : c.j + .5, dir = e === 0 || e === 3 ? 1 : -1; let u = 9, v = -9; for (const q of c.p) if (Math.abs(q[ax] - lim) < 1e-6) { const w = (q[1 - ax] - mid) * dir; u = Math.min(u, w); v = Math.max(v, w); }
      if (v - u > .04) f(e, u, v, c.i, c.j, a, b); } }
}
/** Which facade a stretch of curve shows. */
export function curveKind(s, k, hd, code, n, look) { if (code < 2) { const c = look[k - hd] || 'cabin'; return c === 'pair' ? (n % 3 === 1 ? 'plain' : 'slot') : c === 'bridge' ? 'band' : c; } if (code & 1) return 'rail'; const f = MODS[s.mods[(code >> 1) - 1].t].face; return f === 'balcony' || f === 'loft' ? 'cabin' : f === 'open' ? 'plain' : f; }
/** Calls draw(kind, middle, width, index, code) for every bay of a curved front. */
export function curveBays(s, d, k, own, draw) {
  const { S } = d, line = lineOf(S, k, 'nose'); if (!line) return; let n = 0;
  for (const r of runs(S, line, own)) { const len = r.b - r.a, c = r.code & 1 ? 1 : Math.max(1, Math.floor(len + .2)), w = len / c; for (let q = 0; q < c; q++) { const x = r.a + (q + .5) * w; draw(curveKind(s, k, S.hd, r.code, Math.round(Math.abs(x - line.len / 2)), S.C.front.look), x, w, n++, r.code); } }
  return line;
}

export const faceKind = (s, d, k, i, j) => { const o = d.occ[k][j * d.S.B + i]; if (!o) return ['plain', null, 0]; const m = s.mods[o - 1], M = MODS[m.t]; return [M.face, m, k - m.k]; };

/** Indoor cells on deck k: the fixed house plus any walled module standing on open deck. */
export function solid(s, d, k) {
  const { S } = d, r = new Uint8Array(S.B * S.L); for (let q = 0; q < r.length; q++) { const g = S.grid[k][q], o = d.occ[k][q]; r[q] = g === 1 ? 1 : g === 2 && o && MODS[s.mods[o - 1].t].walls ? 2 : 0; } return r;
}
/** Straight runs of outline edges: calls f(side, i, j) with side 0 = +z, 1 = +x, 2 = -z, 3 = -x. */
export function outline(B, L, on, f) { const at = (i, j) => (i < 0 || j < 0 || i >= B || j >= L ? 0 : on[j * B + i]); for (let j = 0; j < L; j++) for (let i = 0; i < B; i++) if (at(i, j)) { if (!at(i, j + 1)) f(0, i, j); if (!at(i + 1, j)) f(1, i, j); if (!at(i, j - 1)) f(2, i, j); if (!at(i - 1, j)) f(3, i, j); } }
const OFF = [[.5, 1], [1, .5], [.5, 0], [0, .5]];

/** All tiles with deck plating on deck k, and whether tile (i,j) lies on the curved rim of that plating. */
const plates = (S, k) => { const r = new Uint8Array(S.B * S.L); for (let j = 0; j < S.L; j++) for (let i = 0; i < S.B; i++) if (S.plated(k, i, j)) r[j * S.B + i] = 1; return r; };
const curved = (S, k, i, j) => S.brow[k] && j >= S.C.decks[k].plate[0] - 1 && j < S.brow[k].ze && !S.plated(k, i, j) && i >= 0 && i < S.B;

function railing(g, S, k, on, P, y, front) {
  if (k === S.hd) return; // the plating stands above this deck
  const { B, L } = S, at = (i, j) => S.at(k, i, j), hd = S.hd;
  const post = (x, z) => g.box(x, 0, z, .05, .95, .05, WHITE), seg = (x0, z0, x1, z1) => { const len = Math.hypot(x1 - x0, z1 - z0); g.turn((x0 + x1) / 2, (z0 + z1) / 2, Math.atan2(-(z1 - z0), x1 - x0), () => { g.box(0, .95, 0, len, .06, .08, light('#c99b68', .1)); g.box(0, .1, 0, len, .78, .02, '#bfe3ec', 'g'); g.box(0, .08, 0, len, .03, .03, WHITE); }); post(x0, z0); };
  g.at(0, 0, 0, () => {
    outline(B, L, plates(S, k), (side, i, j) => { if (on[j * B + i] || side === 2 && curved(S, k, i, j - 1) || (side & 1) && curved(S, k, i + 2 - side, j)) return; const x = i - B / 2, p = [[x, j + .94, x + 1, j + .94], [x + .94, j, x + .94, j + 1], [x, j + .06, x + 1, j + .06], [x + .06, j, x + .06, j + 1]][side]; seg(...p); });
    if (front === 'open') { const line = lineOf(S, k, 'brow'); g.bend(line, () => { g.box(line.len / 2, 0, -.05, line.len, .98, .09, P.house); g.box(line.len / 2, .98, -.05, line.len, .05, .2, light(P.house, .2)); }); }
  }, y);
}

/** What stands at the front of deck k: 'hood', 'wing' (wheelhouse), 'screen' (top deck), 'slope', 'wall' or 'open'. */
export function frontKind(d, k, hood = hooded(d)) {
  const { S } = d, { hd, n } = S; if (k < hd) return null; if (k < hd + hood) return 'hood'; if (k === n - 1) return 'screen'; if (k > hd && busy(d, k)) return 'open'; if (k === hd) return S.C.front.foot && !busy(d, k) ? 'slope' : 'wall'; return S.wings[k] ? 'wing' : 'slope';
}
function front(g, s, d, k, P, y, kind) {
  const { S } = d, { B } = S, own = (i, j) => d.own(k, i, j), T = { ...P, tint: S.C.front.tint };
  if (kind === 'wall' || kind === 'open') { // upright, with the open terrace before it. Balconies keep their floor, ceiling and side walls.
    g.at(0, 0, 0, () => {
      const line = lineOf(S, k, 'nose'); if (!line) return;
      g.bend(line, () => curveBays(s, d, k, own, (kind, x, w, q) => { if (kind === 'rail') rail(g, P, x, w, DH); else g.at(x, 0, 0, () => bay(g, kind, T, q + k * 3, w)); }));
      for (const c of S.fill[k].list) if (own(c.i, c.j) & 1) { g.poly(c.p, c.i - B / 2, c.j, 'teak', teak(P.deck), .035); g.poly(c.p, c.i - B / 2, c.j, null, dark(P.house, .12), DH - .17, -1); }
      partitions(s, d, k, own, (e, u, v, i, j, a, b) => { if ((a | b) & 1) g.at(i + OFF[e][0] - B / 2, j + OFF[e][1], e, () => g.box((u + v) / 2, 0, -.04, v - u, DH - .16, .08, P.house)); });
    }, y); return;
  }
  if (kind === 'screen') { // slanted windbreak round the top deck
    const line = leaning(lineOf(S, k, 'brow'), .7), n = Math.round(line.len / 1.3); g.at(0, 0, 0, () => g.bend(line, () => { g.box(line.len / 2, 0, -.05, line.len, .22, .1, P.house); g.quad([[0, .22, -.05], [line.len, .22, -.05], [line.len, 1.3, -.05], [0, 1.3, -.05]], mix(T.tint, '#6fa6c4', .55), 't'); g.box(line.len / 2, 1.28, -.05, line.len, .06, .1, WHITE); for (let q = 0; q <= n; q++) g.box(q / n * line.len, .2, -.05, .06, 1.1, .08, WHITE); }), y); return;
  }
  const line = slopeOf(S, k), z0 = S.C.front.look[k - S.hd] || 'band';
  if (kind === 'wing') { // wheelhouse: windows across the whole beam, wings over the side
    const w = wingLine(S, k), N = Math.round(w.len / 1.02), roof = (o, h, c, up) => { const p = []; for (let q = 0; q <= 70; q++) { const e = w.at(q / 70 * w.len); p.push([e.x + e.nx * o, e.z + e.nz * o]); } g.poly(p, 0, 0, null, c, h, up); };
    g.at(0, 0, 0, () => { g.bend(w, () => { for (let q = 0; q < N; q++) g.at((q + .5) / N * w.len, 0, 0, () => bay(g, 'bridge', P, q, w.len / N)); g.box(w.len / 2, -.16, .02, w.len, .2, .1, P.house); g.box(w.len / 2, DH - .2, .2, w.len, .24, .5, P.house); }); roof(.4, DH + .035, P.house, 1); roof(0, -.15, dark(P.house, .2), -1); }, y); return;
  }
  // One leaning wall. The outer thirds are plain cheeks with a porthole, the middle shows what lies behind.
  const f = S.face[k], sa = line.s[f.side], arc = line.len - 2 * sa, N = Math.max(3, Math.round(arc / 1.04)), w = arc / N;
  g.at(0, 0, 0, () => g.bend(line, () => {
    if (sa > .2) for (const [a, m] of [[0, .5], [line.len - sa, .5]]) { g.at(a + sa / 2, 0, 0, () => bay(g, 'plain', T, 0, sa)); if (sa > 1.6) g.at(a + sa * m, 0, 0, () => { g.fan(disc(.33).map(([u, v]) => [u, v + 1.3, .0]), [0, 0, 1], light(P.house, .1)); g.fan(disc(.25).map(([u, v]) => [u, v + 1.3, .012]), [0, 0, 1], T.tint, 'n'); }); }
    for (let q = 0; q < N; q++) {
      const x = sa + (q + .5) * w, e = line.at(x, DH); let c = -1; for (const deep of [.03, .3, .7]) { c = own(Math.floor(e.x - e.nx * deep + B / 2), Math.floor(e.z - e.nz * deep)); if (c >= 0) break; }
      let t = curveKind(s, k, S.hd, Math.max(0, c), Math.abs(q - (N - 1) / 2) + (N % 3 === 1 ? 0 : N % 2 ? 1 : .5) | 0, S.C.front.look); t = t === 'rail' || t === 'bridge' ? 'band' : t === 'public' ? 'glass' : t === 'cabin' ? (q % 3 === 1 ? 'plain' : 'slot') : t; g.at(x, 0, 0, () => bay(g, t, T, q + k * 3, w));
    }
    g.box(line.len / 2, DH - .16, .0, line.len, .16, .16, P.house);
  }), y);
}

/** Everything of the ship as seen from outside. `skip` leaves out one deck and all above it. */
export function buildExterior(s, opt = {}) {
  const d = derive(s), { S } = d, { B, L, n, hd } = S, g = new Geo(), P = paletteOf(s, 0), top = opt.below ?? 99, sheer = S.C.hull.sheer, full = sheer.mid >= DH, painted = full && !sheer.paint ? { ...P, house: P.hull } : P, hood = top > hd + 1 ? hooded(d) : 0;
  hull(g, S, P, top < hd ? S.y[top] + 1.3 : 99, top === hd ? 1.15 : 99, hood);
  if (top > hd && !hood) { let free = true; for (let q = 0; q < S.C.decks[hd].house[0] * B; q++) if (d.occ[hd][q]) free = false; if (free) gear(g, S, P); }
  // Windows on hull decks follow the module behind them.
  for (let k = 0; k < Math.min(hd, top); k++) { const Y = S.y[k] + 1.15; if (Y < .55) continue; for (let j = 0; j < L; j++) for (const sd of [-1, 1]) { const w = S.plate[k].w[j]; if (!w) continue; const i = Math.round(B / 2 + sd * w - .5), [kind, m] = faceKind(s, d, k, i, j); if (kind === 'mech' || kind === 'plain' && j % 3) continue; const z = j + .5; g.lamp = lampOf(j * 3 + k * 17 + sd); if (m && m.t !== 'single' && kind === 'cabin' || kind === 'balcony') { decal(g, S, sd, z, Y, rrect(.74, .72, .14), light(P.hull, .45)); decal(g, S, sd, z, Y, rrect(.62, .6, .11), GLASS, 'n', .035); } else { decal(g, S, sd, z, Y, disc(.25), light(P.hull, .45)); decal(g, S, sd, z, Y, disc(.19), GLASS, 'n', .035); } } }
  for (let k = hd; k < Math.min(n, top); k++) {
    g.lamp = lampOf(k * 5); const y = S.y[k], on = solid(s, d, k), own = (i, j) => d.own(k, i, j), kind = frontKind(d, k, hood), W = k === hd ? painted : P, edge = S.C.hull.type === 'cat' && S.wings[k] ? P.band : P.house;
    // Deck plate: teak on top, white fascia along the edge.
    const R = S.range[k]; for (const c of S.deckFill[k]) g.poly(k === hd ? c.p.map(([x, z]) => [x - Math.sign(x) * Math.min(Math.abs(x), .07), z]) : c.p, c.i - B / 2, c.j, 'teak', teak(P.deck), y + .02);
    for (let j = R[0]; j < R[1]; j++) { const a = k === hd ? S.half(j, S.yMain) : S.plate[k].w[j], b = k === hd ? S.half(j + 1, S.yMain) : a; if (k === hd) { const c = Math.max(0, a - .06), e = Math.max(0, b - .06); g.quad([[-c, y, j], [-e, y, j + 1], [e, y, j + 1], [c, y, j]], P.deck); } for (let i = 0; i < B; i++) if (S.at(k, i, j) === 2 && !(on[j * B + i])) g.floor(i - B / 2, j, 1, 1, 'teak', teak(P.deck), y + .02); }
    if (k > hd) { const line = lineOf(S, k, 'brow'); g.at(0, 0, 0, () => kind !== 'hood' && g.bend(line, () => g.box(line.len / 2, -.2, -.03, line.len, .22, .16, edge)), y);
      outline(B, L, plates(S, k), (side, i, j) => { if (side === 2 && curved(S, k, i, j - 1) || (side & 1) && curved(S, k, i + 2 - side, j)) return; const [ox, oz] = OFF[side]; g.at(i + ox - B / 2, j + oz, side, () => { g.box(0, -.26, -.02, 1.04, .3, .16, edge); }, y); }); for (let j = 0; j < L; j++) { const w = S.plate[k].w[j]; if (w) { g.box(0, y - .24, j + .5, w * 2, .2, 1, dark(P.house, .06)); } } }
    // House facade
    outline(B, L, on, (side, i, j) => {
      const [ox, oz] = OFF[side], [kind, m, lv] = faceKind(s, d, k, i, j), round = on[j * B + i] === 1 && own(i + [0, 1, 0, -1][side], j + [1, 0, -1, 0][side]) >= 0, deep = m && !lv && (kind === 'balcony' || kind === 'loft') && (m.r + 2) % 4 === side;
      if (round && !deep) return; const out = k === hd && full && side & 1 && (i === 0 || i === B - 1) ? (2 - side) * Math.max(0, S.half(j + .5, S.yMain) - B / 2) : 0; g.at(i + ox - B / 2 + out, j + oz, side, () => { // main deck cabins sit flush with the plating
        const N = side & 1 ? j : i;
        if (m && (kind === 'balcony' || kind === 'loft') && (m.r + 2) % 4 === side) { if (lv) return; const [W, D] = span(m.t, m.r), a = side & 1 ? m.z : m.x, len = side & 1 ? D : W, q = N - a, f = side === 1 || side === 2 ? q === len - 1 : q === 0, l = side === 1 || side === 2 ? q === 0 : q === len - 1; balconyBay(g, W, N, kind === 'loft', f && !round, l && !round, round); return; }
        const t = kind === 'balcony' || kind === 'loft' ? (m && (m.r + 2) % 4 !== side && balconyRow(m, i, j) ? 'plain' : 'cabin') : kind === 'open' ? 'plain' : kind;
        bay(g, m ? t : N % 3 ? 'plain' : 'cabin', W, N + k * 3); if (out && W !== P) g.box(0, DH - .2, .005, 1, .2, .03, P.band);
      }, y);
    });
    if (kind !== 'hood') front(g, s, d, k, P, y, kind);
    // Roof where no deck plate covers the house, including deckhouses the player put outside.
    for (let j = 0; j < L; j++) for (let i = 0; i < B; i++) if (on[j * B + i] && !S.plated(k + 1, i, j) && !(k + 1 < n && d.occ[k + 1][j * B + i])) { g.box(i + .5 - B / 2, y + DH - .14, j + .5, 1.02, .16, 1.02, P.house); }
    railing(g, S, k, on, P, y, kind);
    // Raked struts carry the overhanging deck above, one line from terrace to terrace down to the stern
    if (k < n - 1) { const e = k === hd ? S.C.decks[k].house[1] + 3.4 : S.C.decks[k].plate[1] - .7, u = S.C.decks[k + 1].plate[1] - .55; for (const sd of [-1, 1]) { const i = sd < 0 ? 0 : B - 1, x = sd * Math.min(B / 2 - .1, k === hd ? S.half(e, S.yMain) - .3 : 99); let free = e > u && e - u < 4.6; for (let j = Math.floor(u) - 1; j <= Math.floor(e); j++) if (j < L && on[j * B + i] || j < L && d.occ[k][j * B + i]) free = false; if (free) for (const f of [-1, 1]) { const v = [[x + f * .07, y, e], [x + f * .07, y, e - .75], [x + f * .07, y + DH - .2, u - .75], [x + f * .07, y + DH - .2, u]]; g.quad(f > 0 ? v : [...v].reverse(), P.house); if (f > 0) { g.quad([[x - .07, y, e], [x + .07, y, e], [x + .07, y + DH - .2, u], [x - .07, y + DH - .2, u]], P.house); g.quad([[x + .07, y, e - .75], [x - .07, y, e - .75], [x - .07, y + DH - .2, u - .75], [x + .07, y + DH - .2, u - .75]], dark(P.house, .1)); } } } }
  }
  // Open-air modules, drawn with their full height
  s.mods.forEach((m, q) => { const M = MODS[m.t]; for (let l = 0; l < m.h; l++) { const k = m.k + l; if (k >= top || k < hd) continue; const [W, D] = span(m.t, m.r); if (S.at(k, m.x, m.z) !== 2 || M.walls) continue; drawModule(g, m, l, paletteOf(s, k), S.y[k] + .03, B / 2, 0); if (M.fl && !(M.fl[0] === 'teak') && M.fl[0] !== 'ship') g.floor(m.x - B / 2, m.z, W, D, M.fl[0], M.fl[1], S.y[k] + .035); } });
  return g;
}
function balconyRow(m, i, j) { const [W, D] = span(m.t, m.r), b = (m.r + 2) % 4; return b === 0 ? j === m.z + D - 1 : b === 2 ? j === m.z : b === 1 ? i === m.x + W - 1 : i === m.x; }

/** Tiny version for the world map: same proportions and colours, a few boxes. */
export function buildMini(s) {
  const S = derive(s).S, { B, L, hd, n, yMain } = S, P = s.paint, g = new Geo(), st = 16, H = S.C.hull.sheer, T = z => Math.max(.5, S.top(z)), tip = -H.bow * H.lean;
  for (const sd of [-1, 1]) {
    const low = Y => Array.from({ length: st + 1 }, (_, i) => { const u = i / st, a = S.bowZ(Y), z = a + (S.sternZ(Y) - a) * u; return [sd * S.half(z, Y), Y, z]; }), up = f => Array.from({ length: st + 1 }, (_, i) => { const z = tip * f + (L - tip * f) * i / st, Y = yMain + T(z) * f; return [sd * S.half(Math.max(z, S.bowZ(Y) + 1e-4), Y), Y, z]; });
    g.skin([low(-.6), low(.4), up(0), up(.82), up(1)], r => (r ? r === 3 ? P.band : P.hull : '#8f2f2a'), 'hull', sd < 0);
  }
  const w = S.half(L, yMain); g.quad([[-w, -.6, L - .1], [w, -.6, L - .1], [w, yMain + T(L), L], [-w, yMain + T(L), L]], P.hull, 'hull'); for (let i = 0; i < st; i++) { const a = i / st * L, b = (i + 1) / st * L, p = S.half(a, yMain), q = S.half(b, yMain); g.quad([[-p, yMain + .1, a], [-q, yMain + .1, b], [q, yMain + .1, b], [p, yMain + .1, a]], P.deck); }
  if (S.C.hull.hood) for (const sd of [-1, 1]) { const k = hd + S.C.hull.hood, rows = [0, .35, .7, 1].map(u => { const Y = yMain + (S.y[k] - yMain) * u, a = S.bowZ(Y); return Array.from({ length: 9 }, (_, i) => { const z = a + (16 - a) * i / 8; return [sd * S.half(z, Y), Y, z]; }); }); g.skin(rows, () => P.hull, 'hull', sd < 0); }
  for (let k = hd; k < n; k++) { // decks as blocks whose front leans back, with one ribbon of glass
    const D = S.C.decks[k]; if (!D.house) continue; const z1 = D.house[1], a = S.face[k].foot.reduce((m, p) => Math.min(m, p[1]), 99) + .6, b = S.face[k].head.reduce((m, p) => Math.min(m, p[1]), 99) + .6, W = Math.max(...S.house[k].w), y = S.y[k], c = k === hd && H.mid >= DH && !H.paint ? P.hull : P.house;
    const block = (y0, y1, o, col, l = 's') => { const f = v => a + (b - a) * (v - y) / DH - o, x = W + o, k0 = 2.2, q = v => [[-x, v, z1 + o], [-x, v, f(v) + k0], [-x + 2.4, v, f(v)], [x - 2.4, v, f(v)], [x, v, f(v) + k0], [x, v, z1 + o]], A = q(y0), C = q(y1); for (let i = 0; i < 6; i++) { const j = (i + 1) % 6; g.quad([A[j], A[i], C[i], C[j]], col, l); } g.fan(C, [0, 1, 0], col, l); };
    block(y, y + DH, 0, c); block(y + .8, y + 1.75, .06, GLASSL, 'n');
  }
  for (const m of s.mods) { const M = MODS[m.t]; if (/^funnel|^radar/.test(m.t)) drawModule(g, m, 0, paletteOf(s, m.k), S.y[m.k], B / 2, 0); else if (m.k >= hd && (m.t.startsWith('pool') || m.t === 'helipad' || m.t === 'lifeboat' || m.t === 'garden')) { const [w1, d1] = span(m.t, m.r); g.box(m.x + w1 / 2 - B / 2, S.y[m.k], m.z + d1 / 2, w1 * .8, m.t === 'lifeboat' ? 1.8 : .3, d1 * .85, { lifeboat: '#f26a21', garden: '#5f9d48', helipad: '#3f6f62' }[m.t] || '#4cc3d9'); } }
  return g;
}
