// Turns a ship class into the shared grid: one tile map per deck plus the smooth outlines
// that both the exterior and the deck editor are drawn from.
import { CLS, DH } from './data.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const memo = {};
export const TUNNEL = .75;   // clear height between the twin hulls of a catamaran
const CAP = 2.2;

export function shape(id) {
  if (memo[id]) return memo[id];
  const C = CLS[id], { L, B, hull: H } = C, n = C.decks.length, hd = C.hullDecks;
  const y = C.decks.map((_, k) => C.y0 + k * DH), yMain = y[hd], keel = -C.draft;
  const lvl = Y => clamp((Y - keel) / (yMain - keel), 0, 1), SH = H.sheer;

  // Bow and stern profile: where the hull starts and ends along z at height Y.
  const bowZ = Y => {
    const v = lvl(Y);
    if (H.type === 'xbow') return Y > .4 ? .258 * Math.pow(Y - .4, 1.7) : 1.6 * Math.pow((lvl(.4) - v) / lvl(.4), 1.5); // one backward curve, up to the bridge
    if (Y > yMain) return (yMain - Y) * SH.lean; // the plating above the main deck leans out over the sea
    return H.rake * Math.pow(1 - v, 1.15) + (H.type === 'cat' && Y <= TUNNEL ? 2.4 : 0); // twin hulls start under the box
  };
  const sternZ = Y => L - H.sternRake * Math.pow(1 - lvl(Y), .9);
  /** Half breadth of the hull at length z and height Y (0 outside the hull). */
  const half = (z, Y) => {
    const v = lvl(Y), a = bowZ(Y), b = sternZ(Y);
    if (z < a - 1e-6 || z > b + 1e-6) return 0;
    const up = Math.max(0, Y - yMain), bl = H.bow * (H.type === 'cat' ? 1 : lerp(1.45, 1, v)) + (up ? bowZ(yMain) - a : 0), s = clamp((z - a) / bl, 0, 1), t = clamp((b - z) / H.stern, 0, 1);
    const f = H.type === 'cat' ? lerp(.62, 1, Math.pow(Math.sin(s * Math.PI / 2), .8)) : Math.pow(Math.sin(s * Math.PI / 2), lerp(1.15, .78, v) - Math.min(.2, up * .05));
    // The twin hulls carry a box whose face is a light curve, not a straight edge.
    const cap = H.type === 'cat' && Y > TUNNEL && z < a + CAP ? Math.pow(1 - Math.pow(1 - (z - a) / CAP, 2.6), 1 / 2.6) : 1;
    const bilge = H.type === 'cat' ? cap : 1 - .55 * Math.pow(1 - clamp(v / .45, 0, 1), 3);
    return (B / 2 + .14) * f * lerp(H.sternW, 1, Math.sin(t * Math.PI / 2)) * bilge;
  };

  /* Sheer: how high the plating stands above the main deck at length z, and how far up it carries the hull colour. */
  const [h0, h1] = C.decks[hd].house, swell = (z, e) => Math.pow(clamp((SH.z - z) / (SH.z + SH.bow * SH.lean), 0, 1), e);
  const top = z => z < h1 - 1 ? SH.mid + (SH.bow - SH.mid) * swell(z, 1.7) : lerp(SH.mid, SH.aft, (t => t * t * (3 - 2 * t))(clamp((z - h1) / 2, 0, 1)));
  const paint = z => SH.paint ? Math.min(top(z), SH.paint[0] + (SH.paint[1] - SH.paint[0]) * swell(z, 1.25)) : top(z);

  const odd = h => { const w = Math.floor(h - .5 + .06) + .5; return w < .5 ? 0 : Math.min(w, B / 2); };
  // The front of a deckhouse is a smooth curve. Tiles are whatever fits inside it as a whole square.
  const F = C.front, H2 = B / 2;
  const front0 = (z, z0) => { const t = (z0 + F.len - z) / F.d; return t >= 1 ? 0 : t <= 0 ? H2 : H2 * Math.pow(1 - Math.pow(t, F.n), 1 / F.n); };
  const curve = (z, z0) => Math.min(front0(z, z0), half(z, yMain) + .02);
  const rowOf = (j, z0) => odd(Math.min(front0(j, z0), half(j, yMain), half(j + 1, yMain)));
  const grid = [], plate = [], house = [];
  C.decks.forEach((D, k) => {
    const pw = new Array(L).fill(0), hw = new Array(L).fill(0);
    for (let j = 0; j < L; j++) {
      if (k < hd) {
        if (j < D.a || j >= D.b) continue;
        const h = Math.min(half(j, y[k] + .1), half(j + 1, y[k] + .1), half(j, y[k] + DH * .85), half(j + 1, y[k] + DH * .85));
        hw[j] = pw[j] = odd(h - .08);
      } else {
        pw[j] = k === hd ? odd(Math.min(half(j, yMain), half(j + 1, yMain))) : j >= D.plate[0] && j < D.plate[1] ? rowOf(j, D.plate[0]) : 0;
        if (D.house && j >= D.house[0] && j < D.house[1]) hw[j] = Math.min(pw[j], rowOf(j, D.house[0]));
      }
    }
    plate.push({ w: pw }); house.push({ w: hw });
  });

  /* Outlines. A curve runs from the starboard side round the front to the port side. */
  const front = (z0, end) => {
    const z1 = z0 + F.len; let ze = z1; while (ze < end && Math.min(half(ze, yMain), half(ze + 1, yMain)) + .06 < H2) ze++;
    const r = []; for (let z = ze; z > z1; z -= .25) r.push([curve(z, z0), z]);
    for (let q = 0; q < 48; q++) { const a = q / 48 * Math.PI / 2, z = z1 - F.d * Math.pow(Math.sin(a), 2 / F.n); r.push([Math.min(H2 * Math.pow(Math.cos(a), 2 / F.n), curve(z, z0)), z]); }
    return { ze, p: [...r, [0, z1 - F.d], ...r.map(([x, z]) => [-x, z]).reverse()] };
  };
  /** Stations along the hull at height Y, closer together where the bow bends. */
  const stations = Y => { let a = bowZ(Y); const b = sternZ(Y), N = Math.round(L * 1.5), r = []; if (H.type === 'cat') { for (let q = 0; q < 18; q++) r.push(a + CAP * (1 - Math.cos(q / 18 * Math.PI / 2))); a += CAP; } for (let q = 0; q <= N; q++) { const u = q / N; r.push(Math.min(b, a + (b - a) * (.35 * (1 - Math.cos(u * Math.PI / 2)) + .65 * u))); } r[r.length - 1] = b; return r; };
  const ring = Y => { const r = stations(Y).reverse().map(z => [half(z, Y), z]); return [...r, ...r.map(([x, z]) => [-x, z]).reverse()]; };
  const rim = [], brow = [], nose = [];
  C.decks.forEach((D, k) => {
    rim[k] = k <= hd ? ring(k === hd ? yMain : y[k] + .1) : null;
    brow[k] = k > hd ? front(D.plate[0], D.plate[1]) : null; nose[k] = D.house ? front(D.house[0], D.house[1]) : null;
  });

  /* The leaning face of deck k: its foot stands on the edge of the deck, its head meets the edge of the
     deck above, so all fronts together read as one slope. Both lines are walked in step. */
  const arc = (z0, ze) => { const z1 = z0 + F.len, r = [], p = []; for (let q = 0; q < 10; q++) { const z = lerp(ze, z1, q / 10); r.push([curve(z, z0), z]); } for (let q = 0; q < 40; q++) { const a = q / 40 * Math.PI / 2, z = z1 - F.d * Math.pow(Math.sin(a), 2 / F.n); p.push([Math.min(H2 * Math.pow(Math.cos(a), 2 / F.n), curve(z, z0)), z]); } const h = [...r, ...p]; return [...h, [0, z1 - F.d], ...h.map(([x, z]) => [-x, z]).reverse()]; };
  const face = C.decks.map((D, k) => { if (k < hd) return null; const c = D.house ? D.house[0] : D.plate[0] + 2, a = k === hd ? c - F.foot : D.plate[0], ze = (D.house ? nose[k].ze : Math.max(brow[k].ze, c + F.len)); return { ze, foot: arc(a, ze), head: arc(c, ze), side: 10 }; });
  /** Wheelhouse front: one shallow curve across the whole beam that runs out into the wings. */
  const wings = C.decks.map(D => { if (!D.wing) return null; const X = H2 + D.wing, d = F.d + .9 + D.wing * .3, zf = D.plate[0] + F.len - F.d + .5, z1 = zf + d, zb = Math.max(z1 + 1.2, D.house[0] + F.len + .4), r = [[H2 - .3, zb], [X - .02, zb], [X, zb - .02], [X, z1]]; for (let q = 1; q < 36; q++) { const a = q / 36 * Math.PI / 2; r.push([X * Math.pow(Math.cos(a), 2 / (F.n + .3)), z1 - d * Math.pow(Math.sin(a), 2 / (F.n + .3))]); } return [...r, [0, zf], ...r.map(([x, z]) => [-x, z]).reverse()]; });

  /* Interpolation. Tiles that a curve cuts through cannot be built on. Each one keeps the part that
     lies inside (its polygon) and a step (di, dj) towards the tile it takes its floor and walls from. */
  const clip = (p, ax, lim, s) => { const o = []; for (let q = 0; q < p.length; q++) { const a = p[q], b = p[(q + 1) % p.length], A = (a[ax] - lim) * s, Z = (b[ax] - lim) * s; if (A >= 0) o.push(a); if (A >= 0 !== Z >= 0) { const t = A / (A - Z), c = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; c[ax] = lim; o.push(c); } } return o; };
  /** Area and centre of a polygon. */
  const mass = p => { let s = 0, x = 0, z = 0; const [u, v] = p[0]; for (let q = 0; q < p.length; q++) { const a = p[q], b = p[(q + 1) % p.length], c = (a[0] - u) * (b[1] - v) - (b[0] - u) * (a[1] - v); s += c; x += c * (a[0] + b[0] - 2 * u); z += c * (a[1] + b[1] - 2 * v); } return Math.abs(s) < 1e-9 ? [0, u, v] : [Math.abs(s) / 2, u + x / s / 3, v + z / s / 3]; };
  const cut = (poly, z0, z1, skip) => {
    const out = [];
    for (let j = Math.floor(z0); j < Math.ceil(z1); j++) {
      const row = clip(clip(poly, 1, j, 1), 1, j + 1, -1); if (row.length < 3) continue;
      for (let i = -1; i <= B; i++) {
        if (skip(i, j)) continue; const p = clip(clip(row, 0, i - H2, 1), 0, i + 1 - H2, -1), [A, mx, mz] = p.length > 2 ? mass(p) : [0]; if (A < .004) continue;
        const cx = mx - (i + .5 - H2), cz = mz - (j + .5), sideways = A < .985 && Math.abs(cx) > Math.abs(cz) + 1e-6; out.push({ i, j, p, A, di: sideways ? Math.sign(cx) : 0, dj: sideways ? 0 : A < .985 && cz ? Math.sign(cz) : j < L / 2 ? 1 : -1 });
      }
    }
    return out;
  };
  const key = (i, j) => j * (B + 2) + i + 1, fill = [], deckFill = [];
  C.decks.forEach((D, k) => {
    const g = new Uint8Array(L * B), inside = (w, i, j) => i >= 0 && i < B && j >= 0 && j < L && Math.abs(i + .5 - H2) + .5 <= w[j] + .01;
    const box = (c, z1) => [...c.p, [-H2, z1], [H2, z1]];
    for (let j = 0; j < L; j++) for (let i = 0; i < B; i++) g[j * B + i] = inside(house[k].w, i, j) ? 1 : inside(plate[k].w, i, j) ? 2 : 0;
    const F0 = k < hd ? cut(rim[k], rim[k][Math.floor(rim[k].length / 2)][1], L, (i, j) => inside(house[k].w, i, j)) : nose[k] ? cut(box(nose[k], nose[k].ze), D.house[0] - 1, nose[k].ze, (i, j) => inside(house[k].w, i, j)) : [];
    for (const c of F0) if (c.i >= 0 && c.i < B && c.j < L) { const q = c.j * B + c.i; if (g[q] === 2 && c.A > .02) g[q] = 0; }
    fill[k] = { list: F0, map: new Map(F0.map(c => [key(c.i, c.j), c])) };
    deckFill[k] = k < hd ? [] : cut(k === hd ? rim[k] : box(brow[k], D.plate[1]), 0, L, (i, j) => i >= 0 && i < B && (!!g[j * B + i] || (fill[k].map.get(key(i, j)) || { A: 0 }).A > .985));
    grid.push(g);
  });
  const at = (k, i, j) => k < 0 || k >= n || i < 0 || j < 0 || i >= B || j >= L ? 0 : grid[k][j * B + i];
  const tiles = grid.map(g => g.reduce((s, v) => s + (v ? 1 : 0), 0));
  /** True when any part of tile (i,j) carries deck plating, built on or not. */
  const plated = (k, i, j) => k >= 0 && k < n && i >= 0 && j >= 0 && i < B && j < L && Math.abs(i + .5 - H2) + .5 <= plate[k].w[j] + .01;
  const range = plate.map(p => { const a = p.w.findIndex(v => v > 0); let b = L; while (b > a && !p.w[b - 1]) b--; return [a, b]; });
  return (memo[id] = { C, L, B, n, hd, y, yMain, keel, half, bowZ, sternZ, grid, plate, house, rim, brow, nose, fill, deckFill, face, wings, top, paint, key, plated, stations, at, tiles, total: tiles.reduce((a, b) => a + b, 0), range });
}
