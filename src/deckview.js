// One deck, opened up. Corridors, lounges and lobbies share the ship's floor and wall style;
// every room keeps the same style on the side that faces the corridor.
import { MODS } from './modules.js';
import { CUT, F, dark, light, mix, INK } from './furniture.js';
import { Geo } from './geo.js';
import { DH, TINTED } from './data.js';
import { derive, span, toShip } from './sim.js';
import { bay, curveBays, drawModule, lineOf, outline, paletteOf, partitions, rail, runs, solid, teak, tint } from './exterior.js';

const OFF = [[.5, 1], [1, .5], [.5, 0], [0, .5]], T = .1, CAP = '#2b3a46';
const h32 = (a, b, c) => { let h = a * 374761393 + b * 668265263 + c * 2147483647; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const floorOf = (S) => [S.floor, TINTED.has(S.floor) ? S.fc : '#ffffff'];

/** A wall piece in the +z plane, 1 m unless a..b says otherwise: corridor side towards +z, room side towards -z. */
function wall(g, S, inner, door, accent, a = -.5, b = .5) {
  const z = -T / 2;
  if (door) {
    for (const s of [-1, 1]) g.box(s * .45, 0, z, .1, CUT, T + .04, S.wain); g.box(0, CUT - .16, z, .8, .16, T, S.wain); g.box(0, CUT, z, 1, .03, T, CAP);
    g.box(.38, .02, z - .4, .05, 1.1, .72, accent); g.box(0, .012, .15, .66, .012, .24, accent); return;
  }
  const m = (a + b) / 2, w = b - a;
  g.quad([[a, 0, 0], [b, 0, 0], [b, .46, 0], [a, .46, 0]], S.wain, 's', [.8, .8, 1, 1]); g.quad([[a, .46, 0], [b, .46, 0], [b, CUT, 0], [a, CUT, 0]], S.wall); g.box(m, .45, .012, w, .045, .03, light(S.wain, .3));
  g.quad([[b, 0, -T], [a, 0, -T], [a, CUT, -T], [b, CUT, -T]], inner, 's', [.82, .82, 1, 1]); g.quad([[a - .01, CUT, .014], [b + .01, CUT, .014], [b + .01, CUT, -T], [a - .01, CUT, -T]], CAP);
}

/** Pattern and colour of a module's floor. */
function floorStyle(m, S) { const M = MODS[m.t], [p, c] = !M.fl || M.fl[0] === 'ship' ? floorOf(S) : M.fl[0] === 'teak' ? ['teak', teak(S.deck)] : M.fl; return [p, M.cat === 'cabins' ? mix(c, tint(S, m).accent, .28) : c]; }
/** Inner face of an outside wall between a and b: room colour, or the corridor style with its wainscot. */
function lining(g, S, m, a, b, z = -.16, out = 0) {
  const M = m && MODS[m.t], own = M && M.walls, c = own ? M.room || light(S.wall, .3) : S.wall;
  g.quad([[b, 0, z], [a, 0, z], [a, CUT, z], [b, CUT, z]], c, 's', [.8, .8, 1, 1]); g.quad([[a, CUT, out], [b, CUT, out], [b, CUT, z], [a, CUT, z]], CAP);
  if (!own) { g.quad([[b, 0, z - .01], [a, 0, z - .01], [a, .46, z - .01], [b, .46, z - .01]], S.wain); g.box((a + b) / 2, .45, z - .02, b - a, .045, .03, light(S.wain, .3)); }
}

/** Interpolation: only whole tiles can be built on, yet the hull and the front wall are curved. Every strip
    in between takes over the floor and the walls of whatever stands on the tiles next to it. */
function blend(g, s, d, k, S, skip) {
  const { S: H } = d, { B, hd } = H, own = (i, j) => { const v = d.own(k, i, j); return skip && v >> 1 === skip ? 0 : v; }, [fp, fc] = floorOf(S);
  for (const c of H.deckFill[k]) g.poly(c.p, c.i - B / 2, c.j, 'teak', teak(S.deck), 0);
  for (const c of H.fill[k].list) {
    const o = own(c.i, c.j), m = o > 1 ? s.mods[(o >> 1) - 1] : null; if (!m) { g.poly(c.p, c.i - B / 2, c.j, fp, fc); continue; }
    if (o & 1) { g.poly(c.p, c.i - B / 2, c.j, 'teak', teak(S.deck), .06); continue; }
    const [p, col] = floorStyle(m, S), M = MODS[m.t], lv = k - m.k; let y = .02;
    if (lv && M.hole) { // beside the open middle of a tall room the strip stays open as well
      const [W, D] = span(m.t, m.r), x = Math.max(m.x, Math.min(m.x + W - 1, c.i)) + .5, z = Math.max(m.z, Math.min(m.z + D - 1, c.j)) + .5, [hx, hz, hw, hh] = M.hole(m), [ax, az] = toShip(m, hx, hz), [bx, bz] = toShip(m, hx + hw, hz + hh);
      if ((x - ax) * (x - bx) < 0 && (z - az) * (z - bz) < 0) y -= DH;
    }
    g.poly(c.p, c.i - B / 2, c.j, p, col, y);
  }
  partitions(s, d, k, own, (e, u, v, i, j, a) => { const m = s.mods[(a >> 1) - 1]; g.at(i + OFF[e][0] - B / 2, j + OFF[e][1], e, () => { if (a & 1) g.box((u + v) / 2, 0, -.05, v - u, CUT, .08, S.house); else wall(g, S, MODS[m.t].room || light(S.wall, .3), false, null, u, v); }); });
  if (k < hd) { const line = lineOf(H, k, 'rim'); g.bend(line, () => { for (const r of runs(H, line, own)) lining(g, S, r.code > 1 ? s.mods[(r.code >> 1) - 1] : null, r.a, r.b, -.05, .06); }); return; }
  const line = lineOf(H, k, 'nose'); if (!line) return;
  g.bend(line, () => curveBays(s, d, k, own, (kind, x, w, q, code) => {
    if (kind === 'rail') { rail(g, S, x, w); return; }
    g.at(x, 0, 0, () => bay(g, kind, S, q + k * 3, w, CUT)); lining(g, S, code > 1 ? s.mods[(code >> 1) - 1] : null, x - w / 2, x + w / 2);
  }));
}

export function moduleFloor(g, m, S, y, B, lv, hole) {
  const M = MODS[m.t], [W, D] = span(m.t, m.r); if (M.fl === null) return; const [p, col] = floorStyle(m, S);
  if (!hole) { g.floor(m.x - B / 2, m.z, W, D, p, col, y); return; }
  // Upper storeys leave the void open: floor only where the hole is not.
  const [hx, hz, hw, hd] = hole, [ax, az] = toShip(m, hx, hz), [bx, bz] = toShip(m, hx + hw, hz + hd), x0 = Math.min(ax, bx), x1 = Math.max(ax, bx), z0 = Math.min(az, bz), z1 = Math.max(az, bz);
  for (let j = m.z; j < m.z + D; j++) for (let i = m.x; i < m.x + W; i++) if (!(i + .5 > x0 && i + .5 < x1 && j + .5 > z0 && j + .5 < z1)) g.floor(i - B / 2, j, 1, 1, p, col, y);
  for (const [a, b, c2, d2] of [[x0, z0, x1, z0], [x0, z1, x1, z1], [x0, z0, x0, z1], [x1, z0, x1, z1]]) g.box((a + c2) / 2 - B / 2, y - .3, (b + d2) / 2, Math.max(.05, Math.abs(c2 - a)), .3, Math.max(.05, Math.abs(d2 - b)), dark(S.wall, .25));
}

/** Walls, floor and furniture of a single module at level lv. */
export function room(g, s, d, m, info, lv, S, B, walls = true) {
  const M = MODS[m.t], [W, D] = span(m.t, m.r), y = 0, k = m.k + lv, hole = lv && M.hole ? M.hole(m) : null;
  moduleFloor(g, m, S, y + .02, B, lv, hole);
  if (hole) { moduleFloor(g, m, S, y + .02 - DH, B, lv - 1, null); drawModule(g, m, lv - 1, S, y - DH, B / 2, 0); }
  drawModule(g, m, lv, S, y + .02, B / 2, 0);
  if (!walls || !M.walls) return;
  const inner = M.room || light(S.wall, .3), acc = tint(S, m).accent, sd = d ? solid(s, d, k) : null, hull = d && k < d.S.hd;
  for (let e = 0; e < 4; e++) { const n = e & 1 ? D : W; for (let q = 0; q < n; q++) {
    const i = e === 1 ? m.x + W - 1 : e === 3 ? m.x : m.x + q, j = e === 0 ? m.z + D - 1 : e === 2 ? m.z : m.z + q, ni = i + [0, 1, 0, -1][e], nj = j + [1, 0, -1, 0][e];
    const nb = d ? d.own(k, ni, nj) : -1; if (nb > 1 && s.mods[(nb >> 1) - 1] === m) continue; // the room runs on to the curved wall
    const outside = !d ? false : nb < 0 && !(ni >= 0 && nj >= 0 && ni < B && nj < d.S.L && sd[nj * B + ni]); if (outside && !hull) continue; // facade draws this side
    const dr = info && info.door, isDoor = dr && dr.k === k && dr.x === i && dr.z === j && dr.dir === e; g.at(i + OFF[e][0] - B / 2, j + OFF[e][1], e, () => wall(g, S, inner, isDoor, acc), y);
  } }
}

/** Build deck k with its floor at y = 0 (the caller lifts the group to the deck's height). */
export function buildDeck(s, k, opt = {}) {
  const d = derive(s), { S } = d, { B, L, hd } = S, g = new Geo(), P = paletteOf(s, k), on = solid(s, d, k), skip = opt.skip ? s.mods.findIndex(m => m.id === opt.skip) + 1 : 0, occ = d.occ[k], [fp, fc] = floorOf(P);
  // Slab under everything, seen only where no floor lies on it.
  if (k <= hd) { const Y = S.y[k] + .1; for (let j = Math.floor(S.bowZ(Y)); j < L; j++) { const a = S.half(Math.max(j, S.bowZ(Y)), Y), b = S.half(Math.min(j + 1, S.sternZ(Y)), Y), z0 = Math.max(j, S.bowZ(Y)), z1 = Math.min(j + 1, S.sternZ(Y)); if (z1 > z0) g.quad([[-a, -.03, z0], [-b, -.03, z1], [b, -.03, z1], [a, -.03, z0]], k === hd ? P.deck : fc); } }
  for (let j = 0; j < L; j++) for (let i = 0; i < B; i++) { const c = S.at(k, i, j), o = occ[j * B + i]; if (!c || (o && o !== skip)) continue; if (c === 1) g.floor(i - B / 2, j, 1, 1, fp, fc); else g.floor(i - B / 2, j, 1, 1, 'teak', teak(P.deck)); }
  s.mods.forEach((m, q) => { if (k < m.k || k >= m.k + m.h || q + 1 === skip) return; room(g, s, d, m, d.info[q], k - m.k, P, B); });
  blend(g, s, d, k, P, skip);
  // Facade, cut at the same height as the rooms. The curved front is part of blend().
  if (k >= hd) outline(B, L, on, (side, i, j) => {
    if (on[j * B + i] === 1 && d.own(k, i + [0, 1, 0, -1][side], j + [1, 0, -1, 0][side]) >= 0) return;
    const o = occ[j * B + i], m = o && o !== skip ? s.mods[o - 1] : null, M = m && MODS[m.t], [ox, oz] = OFF[side], back = m && (m.r + 2) % 4 === side, dr = m && d.info[o - 1].door;
    g.at(i + ox - B / 2, j + oz, side, () => {
      if (dr && dr.k === k && dr.x === i && dr.z === j && dr.dir === side) { wall(g, P, M.room || P.wall, true, tint(P, m).accent); return; }
      if (back && (M.face === 'balcony' || M.face === 'loft') && k === m.k) { g.box(0, 0, -.05, 1, .1, .1, P.house); g.box(0, .1, -.04, 1, .8, .03, '#a9d6e2', 'g'); g.box(0, .9, -.04, 1, .06, .08, WHITE); return; }
      bay(g, m ? (M.face === 'balcony' || M.face === 'loft' ? 'cabin' : M.face === 'open' ? 'plain' : M.face) : (side & 1 ? j : i) % 3 ? 'plain' : 'cabin', P, (side & 1 ? j : i) + k * 3, 1, CUT);
      lining(g, P, m, -.5, .5);
    });
  });
  decor(g, s, d, k, P, skip);
  return g;
}
const WHITE = '#ffffff';

/** Corridor dressing follows the style automatically: lamps, art and plants find their own places. */
function decor(g, s, d, k, S, skip) {
  if (S.decor === 'none') return; const { B, L } = d.S, occ = d.occ[k], all = S.decor === 'full', free = (i, j) => d.S.at(k, i, j) === 1 && !occ[j * B + i], doorAt = new Set();
  d.info.forEach(I => { if (I.door && I.door.k === k) { const v = [[0, 1], [1, 0], [0, -1], [-1, 0]][I.door.dir]; doorAt.add((I.door.x + v[0]) + ',' + (I.door.z + v[1])); } });
  for (let j = 0; j < L; j++) for (let i = 0; i < B; i++) { if (!free(i, j)) continue; for (let e = 0; e < 4; e++) {
    const ni = i + [0, 1, 0, -1][e], nj = j + [1, 0, -1, 0][e], o = d.S.at(k, ni, nj) ? occ[nj * B + ni] : 0; if (!o || o === skip || !MODS[s.mods[o - 1].t].walls) continue; const dr = d.info[o - 1].door; if (dr && dr.k === k && dr.x === ni && dr.z === nj && dr.dir === (e + 2) % 4) continue;
    const u = e & 1 ? j : i, r = h32(i, j, e); g.at(i + OFF[e][0] - B / 2, j + OFF[e][1], (e + 2) % 4, () => {
      if ((all || S.decor === 'lamps') && u % 3 === 0) { g.box(0, .78, .05, .1, .26, .08, S.accent); g.ball(0, 1.12, .1, .1, '#ffe2a0', 1, 'e', 6); }
      else if ((all || S.decor === 'art') && u % 3 === 1 && r > .3) F.art(g, .6, ['#d9573f', '#2c7fa8', '#5f8f58', S.accent][Math.floor(r * 40) % 4], .62);
      else if ((all || S.decor === 'plants') && !doorAt.has(i + ',' + j) && r > (all ? .82 : .62) && corridorWide(free, i, j)) g.at(.22, .26, 0, () => F.plant(g, .75, S.wain));
    }, .02);
  } }
}
const corridorWide = (free, i, j) => (free(i - 1, j) || free(i + 1, j)) && (free(i, j - 1) || free(i, j + 1));

/** Ghost of a module that is being placed: solid room on a coloured base plate. */
export function buildGhost(s, m) {
  const g = new Geo(), S = paletteOf(s, m.k); const M = MODS[m.t], B = 0, z = { ...m, x: 0, z: 0 };
  room(g, s, null, z, { door: M.walls ? ghostDoor(z) : null }, 0, S, B); return g;
}
function ghostDoor(m) { const M = MODS[m.t], [x, z] = toShip(m, M.door + .5, M.d - .5); return { x: Math.floor(x), z: Math.floor(z), dir: m.r, k: m.k }; }
