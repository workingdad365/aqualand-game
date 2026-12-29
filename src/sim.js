// Company simulation: ships, module placement, corridors, power, money, voyages, missions.
import { CLASSES, CLS, PORTS, PORT, THEMES, LIVERIES, MISSIONS, START_CASH, HOUR, WORLD } from './data.js';
import { MODS } from './modules.js';
import { shape } from './hull.js';
import { lane, along } from './nav.js';

const KEY = 'aqualand.save.1';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const money = v => (v < 0 ? '-' : '') + '$' + Math.round(Math.abs(v)).toLocaleString('en-US');
export const short = v => { const a = Math.abs(v), s = v < 0 ? '-$' : '$'; return a >= 1e6 ? s + (a / 1e6).toFixed(a >= 1e7 ? 1 : 2) + 'M' : a >= 1e5 ? s + Math.round(a / 1e3) + 'k' : s + Math.round(a).toLocaleString('en-US'); };

export let G = null;
const subs = [];
export const on = f => subs.push(f);
const emit = (type, data) => subs.forEach(f => f(type, data));
const NAMES = ['Meridian', 'Halcyon', 'Coral Belle', 'Northern Light', 'Amber Tide', 'Lady Marisol', 'Wayfarer', 'Blue Horizon', 'Serenade', 'Evening Star', 'Odyssey', 'Silver Wake', 'Morning Pearl', 'Trade Wind', 'Solstice', 'Isle Runner', 'Aurelia', 'Sea Lantern', 'Compass Rose', 'Little Dipper'];

/* ---------- company ---------- */
export function newGame(company = 'Aqualand Cruises') {
  G = { v: 1, company, cash: START_CASH, t: 8, speed: 1, ships: [], seq: 1, livery: 'aqua', day: {}, days: [], stat: { trips: 0, nm: 0, served: 0, shopped: 0, kwh: 0, greenNm: 0, topKn: 0, ports: [], bestStars: 0, guests: 0 }, done: [], news: [], seen: {} };
  return G;
}
export function save() { try { localStorage.setItem(KEY, JSON.stringify(G)); } catch { /* private mode: play on without saving */ } }
export function snapshot() { return G; }
export function hasSave() { try { return !!localStorage.getItem(KEY); } catch { return false; } }
export function load(data) {
  try { const d = data || JSON.parse(localStorage.getItem(KEY)); if (!d || d.v !== 1) return null; G = d; for (const s of G.ships) { s.rev = 1; s.mods = s.mods.filter(m => MODS[m.t]); refit(s); } return G; } catch { return null; }
}
/** What the last load gave back: [{ ship, n, cash }]. */
export const refits = [];
/** Older saves can hold modules on tiles the curved front now covers: those go back for the full price. */
function refit(s) {
  const S = shape(s.cls), out = s.mods.filter(m => { const [W, D] = span(m.t, m.r); for (let l = 0; l < m.h; l++) for (let z = m.z; z < m.z + D; z++) for (let x = m.x; x < m.x + W; x++) { const g = S.at(m.k + l, x, z); if (!g || MODS[m.t].sky && g !== 2) return true; } return false; });
  if (!out.length) return; const v = out.reduce((a, m) => a + modValue(m), 0); s.mods = s.mods.filter(m => !out.includes(m)); G.cash += v; trim(s); refits.push({ ship: s.name, n: out.length, cash: v });
  G.news.unshift({ t: G.t, text: `${s.name} has a new curved front. ${[...new Set(out.map(m => MODS[m.t].name))].join(', ')} refunded for ${money(v)}`, ship: s.id, tone: 'info' }); G.news.length = Math.min(G.news.length, 40);
}
export const ship = id => G.ships.find(s => s.id === id);
export const unlocked = t => !MODS[t].lock || G.done.includes(MODS[t].lock);
export function book(kind, v, s) {
  G.cash += v; G.day[kind] = (G.day[kind] || 0) + v;
  if (s && kind !== 'assets') { s.stats.net += v; if (v > 0) s.stats.rev += v; }
}
export function news(text, shipId, tone = 'info') { G.news.unshift({ t: G.t, text, ship: shipId, tone }); G.news.length = Math.min(G.news.length, 40); emit('news', { text, ship: shipId, tone }); }

/* ---------- modules on the grid ---------- */
export const span = (t, r) => { const m = MODS[t]; return r & 1 ? [m.d, m.w] : [m.w, m.d]; };
export const price = (t, h) => MODS[t].cost * (MODS[t].vary ? Math.max(1, h - 1) : 1);
export const modValue = m => price(m.t, m.h);
export const interiorValue = s => s.mods.reduce((a, m) => a + modValue(m), 0);
export const shipValue = s => CLS[s.cls].price + interiorValue(s);
/** Local module point -> ship tile space. */
export function toShip(m, x, z) {
  const M = MODS[m.t], [W, D] = span(m.t, m.r); let a = x - M.w / 2, b = z - M.d / 2; if (m.fl) a = -a;
  const c = [1, 0, -1, 0][m.r], s = [0, 1, 0, -1][m.r];
  return [m.x + W / 2 + c * a + s * b, m.z + D / 2 - s * a + c * b];
}
const DIR = [[0, 1], [1, 0], [0, -1], [-1, 0]];

/** Everything that follows from the layout. Recomputed only when the layout changes. */
const memo = new WeakMap();
export function derive(s) {
  const old = memo.get(s.mods); if (old && old.rev === s.rev) return old;
  const S = shape(s.cls), { B, L, n } = S, occ = S.grid.map(() => new Int16Array(B * L));
  const d = { rev: s.rev, S, occ, cells: null, info: [], tot: {} };
  s.mods.forEach((m, i) => { const [W, D] = span(m.t, m.r); for (let l = 0; l < m.h; l++) for (let z = m.z; z < m.z + D; z++) for (let x = m.x; x < m.x + W; x++) if (occ[m.k + l]) occ[m.k + l][z * B + x] = i + 1; });
  /* Who owns a tile: -1 not indoors, 0 corridor, n * 2 module n, n * 2 + 1 its balcony row. Tiles that a
     curve cuts through take the owner of the whole tile behind them, so rooms grow out to the curved wall. */
  const sideOf = (m, i, j) => { const [W, D] = span(m.t, m.r); return [j === m.z + D - 1, i === m.x + W - 1, j === m.z, i === m.x][(m.r + 2) % 4]; };
  const known = S.grid.map(() => new Map());
  const own = d.own = (k, i, j, deep = 0) => {
    if (i >= 0 && j >= 0 && i < B && j < L && S.grid[k][j * B + i] === 1) { const o = occ[k][j * B + i]; if (!o) return 0; const m = s.mods[o - 1], f = MODS[m.t].face; return o * 2 + ((f === 'balcony' || f === 'loft' && k === m.k) && sideOf(m, i, j) ? 1 : 0); }
    const q = S.key(i, j), c = S.fill[k].map.get(q); if (!c) return -1; if (known[k].has(q)) return known[k].get(q); if (deep > 40) return 0;
    let v = own(k, i + c.di, j + c.dj, deep + 1); if (v < 0) v = own(k, i + (c.di ? 0 : i + .5 < B / 2 ? 1 : -1), j + (c.di ? (j < L / 2 ? 1 : -1) : 0), deep + 1); known[k].set(q, v = Math.max(0, v)); return v;
  };
  const walk = (k, x, z) => { if (!S.at(k, x, z)) { const o = own(k, x, z); return o === 0 || o > 1 && !MODS[s.mods[(o >> 1) - 1].t].walls; } const o = occ[k][z * B + x]; return !o || !MODS[s.mods[o - 1].t].walls; };
  const cells = S.grid.map(() => new Uint8Array(B * L)), links = {};
  const flood = (k, x, z, id) => {
    const q = [[k, x, z]]; cells[k][z * B + x] = id; let c = 0;
    while (q.length) {
      const [a, i, j] = q.pop(); c++;
      for (const [u, v] of DIR) { const X = i + u, Z = j + v; if (X >= 0 && Z >= 0 && X < B && Z < L && !cells[a][Z * B + X] && walk(a, X, Z)) { cells[a][Z * B + X] = id; q.push([a, X, Z]); } }
      const o = occ[a][j * B + i]; if (o && MODS[s.mods[o - 1].t].conn && !links[o + ':' + id]) { links[o + ':' + id] = 1; const m = s.mods[o - 1], [W, D] = span(m.t, m.r); for (let l = 0; l < m.h; l++) for (let Z = m.z; Z < m.z + D; Z++) for (let X = m.x; X < m.x + W; X++) if (!cells[m.k + l][Z * B + X]) { cells[m.k + l][Z * B + X] = id; q.push([m.k + l, X, Z]); } }
    } return c;
  };
  // Guests embark on the main deck: the largest walkable area there is the ship's public network (id 1).
  let best = null; const mk = S.hd, seen = new Uint8Array(B * L);
  for (let z = 0; z < L; z++) for (let x = 0; x < B; x++) if (!seen[z * B + x] && walk(mk, x, z)) { let c = 0; const q = [[x, z]]; seen[z * B + x] = 1; while (q.length) { const [i, j] = q.pop(); c++; for (const [u, v] of DIR) { const X = i + u, Z = j + v; if (X >= 0 && Z >= 0 && X < B && Z < L && !seen[Z * B + X] && walk(mk, X, Z)) { seen[Z * B + X] = 1; q.push([X, Z]); } } } if (!best || c > best[0]) best = [c, x, z]; }
  if (best) flood(mk, best[1], best[2], 1);
  d.cells = cells; d.walk = walk;

  const T = { pax: 0, rate: 0, mw: 0, burn: 0, boost: 0, draw: 0, charge: 0, fuel: CLS[s.cls].stock.fuel, sup: CLS[s.cls].stock.supplies, kwh: 0, solar: 0, bridge: 0, radar: 0, gate: 0, med: 0, wash: 0, need: 0, slots: 0, serveF: 0, serveE: 0, serveS: 0, spendF: 0, spendE: 0, spendS: 0, p: { c: 0, d: 0, k: 0, e: 0, f: 0 }, cut: 0, boats: 0, value: 0 };
  s.mods.forEach((m, i) => {
    const M = MODS[m.t], [W, D] = span(m.t, m.r), I = { door: null, state: 'ok', sea: false };
    // Sea view: the back row looks out past the hull or over open deck.
    const bk = DIR[(m.r + 2) % 4]; let out = 0, len = 0;
    for (let q = 0; q < M.w; q++) { const [x, z] = toShip(m, q + .5, .5), tx = Math.floor(x), tz = Math.floor(z), g0 = S.at(m.k, tx, tz), nx = tx + bk[0], nz = tz + bk[1], g1 = S.at(m.k, nx, nz); len++; if (!g1 || (g1 === 2 && !(occ[m.k][nz * B + nx] && MODS[s.mods[occ[m.k][nz * B + nx] - 1].t].walls))) out++; if (g0 === 0) out--; }
    I.sea = out >= len / 2;
    if (M.walls) {
      const mid = M.door, order = [...Array(M.w).keys()].sort((a, b) => Math.abs(a - mid) - Math.abs(b - mid)), cand = [];
      for (let lv = 0; lv < (M.vary ? 1 : m.h); lv++) { for (const q of order) cand.push([q + .5, M.d - .5, 0, lv]); for (let q = M.d - 1; q >= 0; q--) { cand.push([M.w - .5, q + .5, 1, lv]); cand.push([.5, q + .5, 3, lv]); } for (const q of order) cand.push([q + .5, .5, 2, lv]); }
      let any = null;
      for (const [lx, lz, side, lv] of cand) { const [x, z] = toShip(m, lx, lz), f = m.fl && side & 1 ? 4 - side : side, dr = DIR[(f + m.r) % 4], X = Math.floor(x) + dr[0], Z = Math.floor(z) + dr[1], k = m.k + lv; if (X < 0 || Z < 0 || X >= B || Z >= L || !walk(k, X, Z)) continue; const door = { x: Math.floor(x), z: Math.floor(z), dir: (f + m.r) % 4, k }; any = any || door; if (cells[k][Z * B + X]) { I.door = door; break; } }
      if (!I.door) { I.door = any; I.state = any ? 'cut' : 'blocked'; }
    } else {
      let ok = false; for (let l = 0; l < m.h && !ok; l++) for (let z = m.z; z < m.z + D && !ok; z++) for (let x = m.x; x < m.x + W; x++) if (cells[m.k + l][z * B + x]) { ok = true; break; } if (!ok) I.state = 'cut';
    }
    if (M.free) I.state = 'ok';
    d.info.push(I); T.value += modValue(m); T.need += M.crew || 0;
    if (I.state !== 'ok') { T.cut++; return; }
    if (M.pax) { T.pax += M.pax; T.rate += M.rate * (M.sea && I.sea ? 1.1 : 1); }
    T.mw += M.mw || 0; T.burn += M.burn || 0; T.boost += M.boost || 0; T.draw += M.draw_kw || 0; T.charge += M.charge || 0; T.fuel += M.fuel || 0; T.sup += M.sup || 0; T.kwh += M.kwh || 0; T.solar += M.solar || 0;
    T.bridge = Math.max(T.bridge, M.bridge || 0); T.radar += M.radar || 0; T.gate += M.gate ? 1 : 0; T.med += M.med || 0; T.wash += M.wash || 0; T.slots += M.slots || 0; if (m.t === 'lifeboat') T.boats++;
    if (M.serve) { const q = M.food ? 'F' : M.shop ? 'S' : 'E'; T['serve' + q] += M.serve; T['spend' + q] += M.serve * M.spend; }
    for (const q in M.pts) T.p[q] += M.pts[q];
  });
  T.need = Math.ceil(T.need + T.pax / 14); T.power = CLS[s.cls].power; T.staff = T.need ? clamp(T.slots / T.need, 0, 1) : 1;
  const decks = S.grid.map((_, k) => themeOf(s, k).decor); T.p.d += decks.reduce((a, q) => a + ({ none: 0, lamps: 1, plants: 1.5, art: 1.5, full: 3 }[q] || 0), 0);
  d.tot = T; memo.set(s.mods, d); return d;
}
export const themeOf = (s, k) => (s.deckTheme && s.deckTheme[k]) || s.theme;
export const touch = s => { s.rev++; };

/** Five categories, 0-5 stars each, then the mean. Same five the reference wiki lists. */
export function rating(s) {
  const T = derive(s).tot, cap = Math.max(12, T.pax), st = .55 + .45 * T.staff, r = {};
  const q = (v, per, base) => clamp(base + (5 - base) * Math.min(1, v / (cap * per)), 0, 5);
  r.clean = Math.min(q(T.p.c, .45, 1.5) * st, T.wash ? 5 : 4); r.decor = q(T.p.d, .85, .8); r.comfort = Math.min(q(T.p.k, .75, 1.2) * st, T.med ? 5 : 4);
  r.fun = q(T.p.e, .7, .4) * st; r.food = s.sup > .001 ? q(T.p.f, .4, 0) * st : 0;
  r.stars = (r.clean + r.decor + r.comfort + r.fun + r.food) / 5; return r;
}
export const fareMult = st => 1 + st / 10;
export const occupancy = st => clamp(.5 + st * .1, 0, 1);

/** Speed in knots plus what limits it. */
export function drive(s, night = false) {
  const T = derive(s).tot, full = s.pace !== 0, f = full ? 1 : .6; let mw = (s.fuel > 0 ? T.mw * f : 0), elec = false;
  if (s.fuel <= 0) mw += derive(s).info.reduce((a, I, i) => a + (s.mods[i].t === 'nuke' ? 20 : 0), 0);
  if (s.boost && T.boost && s.kwh > 1 && mw > 0) { mw += T.boost; elec = true; }
  if (mw <= 0) return { kn: 3, mw: 0, elec: false, adrift: true };
  let kn = CLS[s.cls].speed * Math.min(1.7, Math.cbrt(mw / T.power)); if (s.auto) kn *= .8 + (T.radar ? .1 : 0) + (T.bridge > 1 ? .1 : 0);
  return { kn, mw, elec, adrift: false };
}
/** Nautical miles the fuel on board lasts at the current setting. */
export function range(s, full = false) { const T = derive(s).tot, d = drive(full ? { ...s, fuel: T.fuel || 1, rev: s.rev } : s), b = T.burn * (s.pace ? 1 : .55); return d.adrift ? 0 : b ? (full ? T.fuel : s.fuel) / b * d.kn : Infinity; }
/** What still keeps a ship in port. */
export function blockers(s) {
  const T = derive(s).tot, b = [];
  if (!T.mw) b.push(['engine', 'Install an engine', 'power']); if (!T.bridge) b.push(['helm', 'Install a control room', 'control']);
  if (T.burn > 0 && s.fuel < .05) b.push(['fuel', 'Buy some fuel', null]); return b;
}
export function advice(s) {
  const T = derive(s).tot, a = []; if (!T.pax) a.push('No cabins yet, so nobody pays a fare.'); if (T.cut) a.push(`${T.cut} module${T.cut > 1 ? 's are' : ' is'} cut off from the corridors.`);
  if (T.staff < 1) a.push(`Crew bunks for ${T.slots} of ${T.need} crew. Service is slower.`); if (T.pax && !T.p.f) a.push('Guests have nothing to eat.'); if (T.pax && !T.wash) a.push('No laundry: cleanliness stops at 4 stars.'); if (T.pax && !T.med) a.push('No medical centre: comfort stops at 4 stars.');
  if (T.mw && T.mw < T.power * .75) a.push(`${T.mw} MW installed. This hull needs ${T.power} MW for full speed.`); return a;
}

/* ---------- placing ---------- */
export function check(s, t, x, z, r, k, h, skip = -1) {
  const S = shape(s.cls), M = MODS[t], [W, D] = span(t, r), occ = derive(s).occ, B = S.B;
  if (k + h > S.n) return `Needs ${h} decks from here up`;
  for (let l = 0; l < h; l++) for (let j = z; j < z + D; j++) for (let i = x; i < x + W; i++) {
    const g = S.at(k + l, i, j); if (!g) return S.plated(k + l, i, j) ? 'The curved front takes part of this tile' : l ? `Deck above is too short here (needs ${h} decks)` : 'Outside the ship';
    const o = occ[k + l][j * B + i]; if (o && o - 1 !== skip) return `Occupied by ${MODS[s.mods[o - 1].t].name}`;
    if (M.sky) { if (g !== 2) return 'Needs open sky above'; for (let q = k + 1; q < S.n; q++) if (S.at(q, i, j)) return 'Needs open sky above'; }
  }
  return null;
}
/** Rotation that puts the back of a module to the sea and its door to the corridor. */
export function facing(s, t, x, z, k) {
  const S = shape(s.cls), M = MODS[t], [a, b] = S.range[k];
  if (M.bow) return 0; if (!M.sea && !M.walls && M.w === M.d) return 0;
  if (M.seaX) return x < S.B / 2 ? 1 : 3;
  if (M.sea) { const side = Math.min(x, S.B - x), end = Math.min(z - a, b - z); if (end < 2 && end < side) return z - a < b - z ? 0 : 2; return x < S.B / 2 ? 1 : 3; }
  return 0;
}
export const deckSpan = (s, t, k) => { const M = MODS[t]; return M.vary ? clamp(M.id === 'stairs' ? 2 : M.h, 2, Math.max(2, shape(s.cls).n - k)) : M.h; };

function touchScore(s, t, x, z, r, k, h, skip) {
  // How snugly a spot fits: back to the sea, door on the corridor, neighbours touching.
  const S = shape(s.cls), M = MODS[t], [W, D] = span(t, r), d = derive(s), B = S.B, mid = (B - 1) / 2; let v = 0;
  const cell = (i, j) => { const g = S.at(k, i, j); if (!g) return 'x'; const o = d.occ[k][j * B + i]; return o && o - 1 !== skip ? 'm' : g === 1 ? 'w' : 'o'; };
  const own = S.at(k, x + (W >> 1), z + (D >> 1)), side = q => { let sea = 0, w = 0, m = 0, n = 0; const dr = DIR[(q + r) % 4], len = dr[0] ? D : W; for (let e = 0; e < len; e++) { const i = dr[0] ? (dr[0] > 0 ? x + W : x - 1) : x + e, j = dr[0] ? z + e : dr[1] > 0 ? z + D : z - 1, c = cell(i, j); n++; if (c === 'x' || (c === 'o' && own === 1)) sea++; else if (c === 'm') m++; else w++; } return [sea / n, w / n, m / n]; };
  const f = side(0), bk = side(2), a = side(1), c = side(3);
  if (M.sea) v += bk[0] * 6 - f[0] * 5; if (M.walls) v += (f[1] ? 3 : -6) + f[1]; v += (a[2] + c[2]) * 1.3 + (a[0] + c[0]) * .5 + bk[2] * .6;
  if (M.sea && M.walls && !(r & 1) === false) { const inner = r === 1 ? x + W - 1 : mid * 2 - x; if (inner >= mid) v -= 5 * (inner - mid + 1); }
  if (!M.sea) v -= Math.abs(x + W / 2 - B / 2) * .5;
  if ((M.open || M.sky) && own !== 2) v -= 6; if (!M.open && !M.sky && own === 2) v -= 5;
  return v;
}
/** Nearest sensible free slot for a module, or null. */
export function findSpot(s, t, k, o = {}) {
  const S = shape(s.cls), M = MODS[t], [a, b] = S.range[k], h = o.h || deckSpan(s, t, k); let best = null;
  const rs = o.r != null ? [o.r] : M.bow ? [0] : M.seaX ? [1, 3] : M.sea ? [1, 3, 0, 2] : M.w === M.d && !M.walls ? [0] : [0, 1, 3];
  for (const r of rs) { const [W, D] = span(t, r); for (let z = a; z <= b - D; z++) for (let x = 0; x <= S.B - W; x++) { if (check(s, t, x, z, r, k, h, o.skip)) continue; let v = touchScore(s, t, x, z, r, k, h, o.skip); if (o.near) v -= Math.hypot(x + W / 2 - o.near[0], z + D / 2 - o.near[1]) * (o.pull || .22); if (!best || v > best.v + 1e-6) best = { x, z, r, k, h, v }; } }
  return best;
}
/** Every remaining good slot for a room along both sides of a deck. */
export function fillList(s, t, k, v = 0, max = 60) {
  const S = shape(s.cls), M = MODS[t], [a, b] = S.range[k], h = deckSpan(s, t, k), out = [], probe = { ...s, mods: [...s.mods], rev: -Math.random() }; if (!M.sea || !M.walls) return out;
  for (const r of [1, 3]) { const [W, D] = span(t, r); for (let z = a; z <= b - D && out.length < max; z++) for (let q = 0; q + W <= (S.B - 1) / 2; q++) { const x = r === 1 ? q : S.B - q - W; if (check(probe, t, x, z, r, k, h)) continue; if (touchScore(probe, t, x, z, r, k, h) < 8.4) continue; const m = { t, k, x, z, r, h, v, fl: r === 3 ? 1 : 0 }; probe.mods.push(m); probe.rev = -Math.random(); out.push(m); break; } }
  return out.sort((p, q) => p.z - q.z);
}
/** Pull a dragged ghost onto the closest legal tile within reach. */
export function snap(s, t, x, z, r, k, h, skip = -1, reach = 3) {
  const X = Math.round(x), Z = Math.round(z); let best = null;
  for (let j = Z - reach; j <= Z + reach; j++) for (let i = X - reach; i <= X + reach; i++) { const q = Math.hypot(i - x, j - z); if ((!best || q < best.q) && !check(s, t, i, j, r, k, h, skip)) best = { x: i, z: j, q }; }
  return best || { x: X, z: Z, q: 0, why: check(s, t, X, Z, r, k, h, skip) };
}

/* ---------- editing with undo ---------- */
const hist = new Map();
const H = s => { let h = hist.get(s.id); if (!h) hist.set(s.id, h = { u: [], r: [] }); return h; };
export const canUndo = s => H(s).u.length > 0, canRedo = s => H(s).r.length > 0;
export const clearHistory = s => hist.delete(s.id);
const pack = s => JSON.stringify([s.mods, s.theme, s.deckTheme]);
export function edit(s, fn) {
  const before = pack(s), v0 = interiorValue(s); fn(); touch(s); const cost = interiorValue(s) - v0;
  if (cost > 0 && cost > G.cash) { [s.mods, s.theme, s.deckTheme] = JSON.parse(before); touch(s); emit('toast', { text: `You need ${money(cost - G.cash)} more`, tone: 'bad' }); return false; }
  book('assets', -cost, s); const h = H(s); h.u.push(before); if (h.u.length > 60) h.u.shift(); h.r = []; trim(s); emit('layout', s); return true;
}
function step(s, a, b) { const h = H(s); if (!h[a].length) return false; const now = pack(s), v0 = interiorValue(s); [s.mods, s.theme, s.deckTheme] = JSON.parse(h[a].pop()); const cost = interiorValue(s) - v0; if (cost > G.cash) { [s.mods, s.theme, s.deckTheme] = JSON.parse(now); emit('toast', { text: 'Not enough cash', tone: 'bad' }); touch(s); return false; } h[b].push(now); touch(s); book('assets', -cost, s); trim(s); emit('layout', s); return true; }
export const undo = s => step(s, 'u', 'r'), redo = s => step(s, 'r', 'u');
/** Selling a tank refunds what no longer fits inside it. */
function trim(s) { const T = derive(s).tot; if (s.fuel > T.fuel) { book('fuel', (s.fuel - T.fuel) * 400, s); s.fuel = T.fuel; } if (s.sup > T.sup) { book('supplies', (s.sup - T.sup) * 700, s); s.sup = T.sup; } s.kwh = Math.min(s.kwh, T.kwh); }
export const add = (s, m) => edit(s, () => s.mods.push({ id: G.seq++, fl: 0, v: 0, ...m }));
export const addMany = (s, list) => edit(s, () => list.forEach(m => s.mods.push({ id: G.seq++, fl: 0, v: 0, ...m })));
export const sell = (s, ids) => edit(s, () => { s.mods = s.mods.filter(m => !ids.includes(m.id)); });
export const change = (s, id, p) => edit(s, () => Object.assign(s.mods.find(m => m.id === id), p));
export function clearDeck(s, k) { return edit(s, () => { s.mods = k == null ? [] : s.mods.filter(m => m.k > k || m.k + m.h <= k); }); }
/** Copy one half of a deck onto the other side. Returns how many modules were added. */
export function mirrorDeck(s, k) {
  const S = shape(s.cls), B = S.B, side = [0, 0]; const cx = m => m.x + span(m.t, m.r)[0] / 2; const on = s.mods.filter(m => m.k === k);
  on.forEach(m => { if (Math.abs(cx(m) - B / 2) > .6) side[cx(m) < B / 2 ? 0 : 1] += modValue(m); }); const from = side[0] >= side[1] ? 0 : 1, add = [];
  const probe = { ...s, mods: [...s.mods], rev: -Math.random() };
  for (const m of on) { if (Math.abs(cx(m) - B / 2) <= .6 || (cx(m) < B / 2 ? 0 : 1) !== from) continue; const [W] = span(m.t, m.r), c = { t: m.t, k, h: m.h, v: m.v, z: m.z, x: B - m.x - W, r: m.r & 1 ? 4 - m.r : m.r, fl: m.fl ? 0 : 1 }; if (!check(probe, c.t, c.x, c.z, c.r, k, c.h)) { probe.mods.push(c); probe.rev = -Math.random(); add.push(c); } }
  return add.length && addMany(s, add) ? add.length : 0;
}

/* ---------- buying, selling, swapping ships ---------- */
export function buyShip(cls, port, mods = [], name) {
  const C = CLS[cls], cost = C.price + mods.reduce((a, m) => a + modValue(m), 0); if (cost > G.cash) { emit('toast', { text: `You need ${money(cost - G.cash)} more`, tone: 'bad' }); return null; }
  const used = new Set(G.ships.map(s => s.name)), L = LIVERIES.find(l => l.id === G.livery) || LIVERIES[0], T = THEMES[0];
  const s = { id: 's' + G.seq++, name: name || NAMES.find(n => !used.has(n)) || 'Ship ' + G.seq, cls, mods: mods.map(m => ({ id: G.seq++, fl: 0, v: 0, ...m })), paint: { hull: L.hull, band: L.band, house: L.house, funnel: L.funnel, deck: L.deck }, theme: { ...T }, deckTheme: {}, fuel: 0, kwh: 0, sup: 0, pax: 0, state: 'dock', port, route: [], ri: 0, auto: false, boost: true, pace: 1, svc: { fuel: true, kwh: true, sup: true }, dwell: 0, fare: 0, stats: { trips: 0, nm: 0, rev: 0, net: 0, guests: 0 }, rev: 1 };
  G.cash -= cost; G.day.assets = (G.day.assets || 0) - cost; G.ships.push(s); visit(port); news(`${s.name} joined the fleet at ${PORT[port].name}`, s.id, 'good'); progress(); emit('fleet'); return s;
}
export function sellShip(s) { const v = shipValue(s) + s.fuel * PORT[s.port].fuel + s.sup * PORT[s.port].sup; G.cash += v; G.day.assets = (G.day.assets || 0) + v; G.ships = G.ships.filter(q => q !== s); news(`${s.name} sold for ${money(v)}`, null); emit('fleet'); return v; }
/** Trade a docked ship for another class: full value back, new hull charged, name, colours and route kept. */
export function swapShip(s, cls, mods = []) {
  const back = shipValue(s) + s.fuel * PORT[s.port].fuel + s.sup * PORT[s.port].sup, cost = CLS[cls].price + mods.reduce((a, m) => a + modValue(m), 0); if (cost - back > G.cash) { emit('toast', { text: `You need ${money(cost - back - G.cash)} more`, tone: 'bad' }); return false; }
  G.cash += back - cost; G.day.assets = (G.day.assets || 0) + back - cost; Object.assign(s, { cls, mods: mods.map(m => ({ id: G.seq++, fl: 0, v: 0, ...m })), deckTheme: {}, fuel: 0, kwh: 0, sup: 0, pax: 0, auto: false }); touch(s); clearHistory(s); news(`${s.name} is now a ${CLS[cls].name} ship`, s.id, 'good'); emit('fleet'); return true;
}

/* ---------- services ---------- */
export const SERVICES = { fuel: { unit: 't', name: 'Fuel', key: 'fuel', price: 'fuel' }, kwh: { unit: 'kWh', name: 'Energy', key: 'kwh', price: 'energy' }, sup: { unit: 't', name: 'Supplies', key: 'sup', price: 'sup' } };
export const capOf = (s, k) => derive(s).tot[k];
export function refill(s, k, frac = 1) {
  if (s.state !== 'dock') return 0; const P = PORT[s.port][SERVICES[k].price], want = Math.max(0, capOf(s, k) * frac - s[k]), got = Math.min(want, Math.max(0, G.cash) / P); if (got <= 0) return 0;
  s[k] += got; book(k === 'kwh' ? 'energy' : k === 'sup' ? 'supplies' : 'fuel', -got * P, s); return got * P;
}
export function rescue(s) { const T = derive(s).tot, amt = Math.min(T.fuel, Math.max(1, T.burn * 24)), c = amt * 1200; if (c > G.cash) { emit('toast', { text: `Emergency fuel costs ${money(c)}`, tone: 'bad' }); return; } s.fuel += amt; s.low = 0; book('fuel', -c, s); }

/* ---------- voyages ---------- */
function visit(p) { if (!G.stat.ports.includes(p)) G.stat.ports.push(p); }
export function depart(s, to) {
  if (s.state !== 'dock' || to === s.port) return false; const b = blockers(s); if (b.length) { emit('toast', { text: b[0][1] + ' first', tone: 'bad' }); return false; }
  const T = derive(s).tot, R = rating(s); s.pax = Math.round(T.pax * occupancy(R.stars)); s.state = 'sail'; s.leg = { from: s.port, to, d: 0, hrs: 0, sales: 0 }; s.fare = 0; s.low = 0; G.stat.guests += s.pax; s.stats.guests += s.pax; emit('depart', s); return true;
}
export const nextStop = s => { if (!s.route.length) return null; const i = s.route.indexOf(s.port, 0); let n = s.state === 'dock' ? s.ri : s.ri; for (let q = 0; q < s.route.length; q++) { const p = s.route[(n + q) % s.route.length]; if (p !== s.port) return p; } return i < 0 ? s.route[0] : null; };
export function setAuto(s, v) { if (v && !derive(s).tot.bridge) { emit('toast', { text: 'Autopilot needs a control room', tone: 'bad' }); return; } if (v && new Set([...s.route]).size < 2 && !(s.route.length === 1 && s.route[0] !== s.port)) { emit('toast', { text: 'Add at least two ports to the route', tone: 'bad' }); return; } s.auto = v; if (v && s.state === 'dock') s.dwell = Math.min(s.dwell || 1, 1); emit('fleet'); }
function arrive(s) {
  const T = derive(s).tot, P = PORT[s.leg.to], nm = lane(s.leg.from, s.leg.to).nm, fee = Math.round(derive(s).S.total * .22), pay = Math.round(s.fare); s.state = 'dock'; s.port = s.leg.to; s.dwell = T.gate ? 1 : 3;
  book('fares', pay, s); book('fees', -fee, s); s.stats.trips++; if (s.pax > 0) G.stat.trips++; const i = s.route.indexOf(s.port, s.ri % Math.max(1, s.route.length)); if (i >= 0) s.ri = (i + 1) % s.route.length;
  s.last = { from: s.leg.from, to: s.leg.to, nm, hrs: s.leg.hrs, fare: pay, sales: Math.round(s.leg.sales), pax: s.pax, fee }; s.leg = null; s.fare = 0; s.pax = 0; visit(s.port);
  if (s.auto) for (const k of ['fuel', 'kwh', 'sup']) if (s.svc[k]) refill(s, k); news(`${s.name} arrived at ${P.name}: ${money(pay)} in fares`, s.id, 'good'); progress(); emit('arrive', s);
}
export function eta(s) { if (s.state !== 'sail') return 0; return (lane(s.leg.from, s.leg.to).nm - s.leg.d) / drive(s).kn; }
export function pos(s) { const L = s.state === 'sail' ? lane(s.leg.from, s.leg.to) : null; if (L) return along(L, s.leg.d / WORLD.nm); const P = PORT[s.port]; const n = G.ships.filter(q => q.state === 'dock' && q.port === s.port).indexOf(s), a = Math.atan2(P.dir[0], P.dir[1]) + Math.PI / 2; return [P.dock[0] + Math.sin(a) * n * 2.4 + P.dir[0] * .6, P.dock[1] + Math.cos(a) * n * 2.4 + P.dir[1] * .6, a]; }

/* ---------- the clock ---------- */
export function tick(real) {
  if (!G || !G.speed) return; let dh = Math.min(real, 1) * G.speed / HOUR; const day0 = Math.floor(G.t / 24);
  while (dh > 0) { const q = Math.min(dh, .25); dh -= q; hour(q); }
  if (Math.floor(G.t / 24) !== day0) { G.days.push(G.day); if (G.days.length > 14) G.days.shift(); G.day = {}; emit('day'); save(); }
}
function hour(dh) {
  G.t += dh; const sun = Math.max(0, Math.sin((G.t % 24 - 6) / 12 * Math.PI));
  for (const s of G.ships) {
    const T = derive(s).tot, wage = T.need * T.staff * 9; if (T.solar && s.kwh < T.kwh) s.kwh = Math.min(T.kwh, s.kwh + T.solar * sun * dh);
    if (s.state === 'dock') { if (s.auto) { s.dwell -= dh; if (s.dwell <= 0) { const to = nextStop(s); if (to && !blockers(s).length) depart(s, to); else { s.dwell = 6; if (!s.warned) { s.warned = 1; news(`${s.name} cannot leave ${PORT[s.port].name}`, s.id, 'bad'); } } } } continue; }
    s.warned = 0; const d = drive(s), R = rating(s), nm = d.kn * dh; s.leg.d += nm; s.leg.hrs += dh; s.stats.nm += nm; G.stat.nm += nm; G.stat.topKn = Math.max(G.stat.topKn, d.kn); G.stat.bestStars = Math.max(G.stat.bestStars, s.pax > 0 ? R.stars : 0); s.fuel = Math.max(0, s.fuel - T.burn * (s.pace ? 1 : .55) * dh);
    if (d.elec) { const u = Math.min(s.kwh, T.draw * dh); s.kwh -= u; G.stat.kwh += u; G.stat.greenNm += nm; } else if (T.charge && s.fuel > 0 && !s.boost) s.kwh = Math.min(T.kwh, s.kwh + T.charge * dh);
    const occ = T.pax ? s.pax / T.pax : 0; s.fare += T.rate * occ * fareMult(R.stars) * nm / CLS[s.cls].speed; const hadFood = s.sup > .001; s.sup = Math.max(0, s.sup - s.pax * .0004 * dh);
    const eat = hadFood ? Math.min(T.serveF * T.staff, s.pax * .4) * dh : 0, play = Math.min(T.serveE * T.staff, s.pax * .2) * dh, shop = Math.min(T.serveS * T.staff, s.pax * .1) * dh, day = .35 + sun; G.stat.served += eat; G.stat.shopped += shop;
    const sale = (eat * (T.serveF ? T.spendF / T.serveF : 0) + play * (T.serveE ? T.spendE / T.serveE : 0) + shop * (T.serveS ? T.spendS / T.serveS : 0)) * fareMult(R.stars) * day; s.leg.sales += sale; book('sales', sale, s); book('wages', -wage * dh, s);
    if (s.fuel <= 0 && T.burn > 0 && !s.low) { s.low = 1; news(`${s.name} ran out of fuel and is crawling at 3 knots`, s.id, 'bad'); }
    if (s.pax && !hadFood && !s.hungry) { s.hungry = 1; news(`${s.name} has no supplies left. Guests are hungry.`, s.id, 'bad'); } if (hadFood) s.hungry = 0;
    if (s.leg.d >= lane(s.leg.from, s.leg.to).nm) arrive(s);
  }
}

/* ---------- missions ---------- */
export const goalValue = k => k === 'ports' ? G.stat.ports.length : k === 'ships' ? G.ships.length : G.stat[k];
export const missionOpen = m => !m.after || G.done.includes(m.after);
export function progress() { for (const m of MISSIONS) if (!G.done.includes(m.id) && missionOpen(m) && m.goals.every(([k, n]) => goalValue(k) >= n)) { G.done.push(m.id); G.cash += m.cash; G.day.missions = (G.day.missions || 0) + m.cash; emit('mission', m); } }
export { emit, CLASSES, CLS, PORTS, PORT };
