// "Quick fit": a ready-to-sail interior for each class, assembled with the same modules
// and the same placement rules the player uses.
import { MODS } from './modules.js';
import { shape } from './hull.js';
import { THEMES } from './data.js';
import { check, deckSpan, derive, findSpot, span, touch } from './sim.js';

class Fit {
  constructor(cls) { this.S = shape(cls); this.B = this.S.B; this.s = { id: 'fit', cls, mods: [], theme: { ...THEMES[0] }, deckTheme: {}, rev: 1 }; }
  put(t, k, x, z, r, h, o = {}) { h = h || deckSpan(this.s, t, k); if (check(this.s, t, x, z, r, k, h)) return false; this.s.mods.push({ id: this.s.mods.length + 1, t, k, x, z, r, h, fl: 0, v: 0, ...o }); touch(this.s); return true; }
  /** Line modules up against one side, bow to stern, door towards the corridor. side: 1 port, 3 starboard. */
  side(k, side, list, z0, z1, lane = 1) {
    let z = z0; const lim = (this.B - lane) / 2;
    for (const t of list) { const [W, D] = span(t, side); let ok = false; for (let j = z; j <= z1 - D && !ok; j++) for (let q = 0; q + W <= lim && !ok; q++) { const x = side === 1 ? q : this.B - q - W; if (this.put(t, k, x, j, side, 0, { fl: side === 3 ? 1 : 0 })) { ok = true; z = j + D; } } }
    return z;
  }
  /** Machinery and tanks lie fore and aft along the hull side. */
  gear(k, list, z0, z1, sides = [1, 3], inset = 0) { for (const sd of sides) { let z = z0; for (const t of list) { const [W, D] = span(t, 0); let ok = false; for (let j = z; j <= z1 - D && !ok; j++) for (let q = inset; q + W <= (this.B + 1) / 2 && !ok; q++) if (this.put(t, k, sd === 1 ? q : this.B - q - W, j, 0)) { ok = true; z = j + D; } } } }
  both(k, list, z0, z1, lane) { this.side(k, 1, list, z0, z1, lane); this.side(k, 3, list, z0, z1, lane); }
  fill(k, t, z0, z1, lane) { this.both(k, Array(40).fill(t), z0, z1, lane); }
  /** Place on the centre line (or shifted by dx), nearest legal row to z. */
  mid(k, t, z, r = 0, dx = 0, h = 0) { const [W, D] = span(t, r), x = Math.floor((this.B - W) / 2) + dx; for (let q = 0; q < 14; q++) for (const j of [z + q, z - q]) if (this.put(t, k, x, j, r, h)) return j + D; return null; }
  /** A row of rooms down the middle of a wide deck, in blocks of four with cross passages and an aisle on both sides. */
  core(k, t, z0, z1, dx = 0) {
    const [W, D] = span(t, 1), x = Math.floor((this.B - W) / 2) + dx; let run = 0;
    for (let z = z0; z <= z1 - D;) { const o = derive(this.s).occ[k]; let free = true; for (let j = z - (run ? 0 : 2); j < z + D + 2; j++) for (let i = x; i < x + W; i++) if (o[j * this.B + i]) free = false; if (free && this.put(t, k, x, z, 1)) { z += D; if (++run === 4) { run = 0; z += 2; } } else { z++; run = 0; } }
  }
  any(k, t, near, r) { const p = findSpot(this.s, t, k, { near, r, pull: .8 }); return p && this.put(t, k, p.x, p.z, p.r, p.h); }
}

const R = {
  marlin(f) {
    f.mid(0, 'stairs', 33, 0, 0, 4); f.put('dieselS', 0, 4, 39, 0); f.side(0, 1, ['tankS'], 38, 45); f.side(0, 3, ['pantry'], 38, 45);
    f.both(0, ['bunk2'], 28, 40); f.both(0, ['laundryS'], 24, 40); f.fill(0, 'single', 12, 33);
    f.mid(1, 'lobCompact', 13); f.both(1, ['double', 'double', 'double', 'double', 'double'], 18, 33); f.both(1, ['wcS'], 33, 40);
    f.mid(2, 'bridgeS', 15); f.side(2, 1, ['medS', 'library'], 18, 32); f.side(2, 3, ['bar', 'coffee'], 18, 32); f.side(2, 1, ['nookRead'], 27, 33); f.side(2, 3, ['nookSofa'], 26, 33); f.mid(2, 'terrace', 37); f.side(2, 3, ['buffet'], 24, 33);
    f.mid(3, 'radar', 16); f.mid(3, 'hottub', 19); f.mid(3, 'sunbeds', 23); f.mid(3, 'funnelS', 27); f.both(3, ['lifeboat'], 24, 37);
  },
  manta(f) {
    f.mid(0, 'stairs', 28, 0, -2, 5); f.mid(1, 'lift', 24, 0, 2, 4);
    f.gear(0, ['tankS'], 5, 14, [1, 3], 1); f.gear(0, ['dieselS'], 46, 52, [1, 3], 1); f.both(0, ['bunk2', 'bunk4', 'laundryS'], 12, 46, 5); f.fill(0, 'double', 20, 45, 5); f.mid(0, 'pantry', 40); f.mid(0, 'nookCoffee', 34); f.core(0, 'double', 10, 24);
    f.mid(1, 'lobClassic', 8); f.fill(1, 'state', 14, 46, 5); f.mid(1, 'liftGlass', 21, 0, 2, 4); f.mid(1, 'nookPiano', 33); f.mid(1, 'nookGarden', 38); f.both(1, ['wcS'], 44, 50, 5); f.mid(1, 'terrace', 43);
    f.mid(2, 'buffet', 40, 2, -4); f.mid(2, 'dining', 38, 2, 2); f.both(2, ['stateB', 'stateB', 'stateB', 'stateB', 'stateB', 'stateB'], 16, 38, 5); f.mid(2, 'nookCoffee', 34); f.mid(2, 'nookGallery', 38);
    f.mid(3, 'bridgeL', 12); f.side(3, 1, ['spa', 'bar'], 17, 40, 5); f.side(3, 3, ['medS', 'casino'], 17, 40, 5); f.mid(3, 'coffee', 35); f.mid(3, 'poolS', 43); f.both(3, ['lifeboat'], 42, 49, 9);
    f.mid(4, 'radar', 14); f.mid(4, 'hottub', 18); f.mid(4, 'sunbeds', 22, 0, -4); f.mid(4, 'sunbeds', 22, 0, 4); f.mid(4, 'funnelX', 34); f.both(4, ['lifeboat', 'solar', 'solar'], 26, 44, 7);
  },
  narwhal(f) {
    f.mid(0, 'stairs', 40, 0, 0, 6); f.both(0, ['dieselS'], 53, 60); f.mid(0, 'dieselS', 53); f.both(0, ['tankS'], 45, 58); f.both(0, ['laundryS', 'pantry'], 34, 48, 3); f.gear(0, ['bunk4', 'bunk4'], 20, 34, [1, 3], 1);
    f.fill(1, 'double', 14, 57, 3); f.mid(1, 'nookRead', 30); f.mid(1, 'nookSofa', 46);
    f.mid(2, 'lobModern', 12); f.fill(2, 'state', 19, 44, 3); f.both(2, ['wcS'], 44, 50, 3); f.mid(2, 'dining', 48, 2); f.mid(2, 'nookGallery', 28, 1); f.mid(2, 'liftGlass', 33, 0, 0, 4);
    f.mid(3, 'nookCoffee', 13); f.fill(3, 'stateB', 17, 45, 1); f.mid(3, 'buffet', 46, 2); f.mid(3, 'terrace', 55);
    f.mid(4, 'bridgeL', 14); f.side(4, 1, ['library', 'medS', 'gym'], 20, 45, 3); f.side(4, 3, ['spa', 'bar', 'coffee'], 20, 45, 3); f.mid(4, 'hottub', 48); f.both(4, ['lifeboat'], 47, 55);
    f.mid(5, 'radar', 17); f.mid(5, 'radome', 20); f.mid(5, 'sunbeds', 23); f.mid(5, 'funnelW', 32); f.both(5, ['lifeboat', 'solar', 'solar'], 24, 48);
  },
  tern(f) {
    f.mid(0, 'stairs', 46, 0, -1, 7); f.mid(1, 'lift', 36, 0, 0, 5); f.both(0, ['dieselS'], 64, 71); f.mid(0, 'dieselS', 64); f.mid(0, 'dieselS', 59); f.both(0, ['tankS'], 56, 66); f.both(0, ['pantry', 'laundryS'], 50, 60, 3); f.gear(0, ['bunk4', 'bunk4', 'bunk4'], 24, 46, [1, 3], 1);
    f.fill(1, 'state', 18, 69, 3); f.mid(1, 'nookSofa', 28); f.mid(1, 'nookRead', 56);
    f.mid(2, 'lobClassic', 20); f.fill(2, 'state', 28, 56, 3); f.mid(2, 'dining', 58, 2); f.both(2, ['wcS'], 54, 60, 3); f.mid(2, 'nookGallery', 42, 1);
    f.fill(3, 'stateB', 28, 54, 1); f.mid(3, 'buffet', 55, 2, -3); f.mid(3, 'bar', 56, 2, 3); f.mid(3, 'poolS', 64); f.both(3, ['sunbeds'], 63, 70);
    f.mid(4, 'bridgeL', 22); f.fill(4, 'stateB', 29, 50, 1); f.both(4, ['library', 'coffee'], 50, 57, 3); f.mid(4, 'terrace', 59); f.both(4, ['lifeboat'], 58, 66);
    f.side(5, 1, ['spa', 'medS', 'gym'], 27, 50, 3); f.side(5, 3, ['casino', 'arcade', 'gift'], 27, 50, 1); f.mid(5, 'hottub', 53); f.both(5, ['lifeboat'], 51, 60);
    f.mid(6, 'radar', 28); f.mid(6, 'helipad', 31); f.mid(6, 'garden', 40, 0, 3); f.mid(6, 'funnelF', 47); f.both(6, ['solar', 'solar'], 32, 45); f.any(6, 'sunbeds', [3, 41]);
  },
  albatross(f) {
    f.mid(0, 'stairs', 34, 0, -1, 8); f.mid(0, 'lift', 34, 0, 1, 5); f.mid(1, 'stairs', 58, 0, -1, 6); f.mid(0, 'dieselL', 70); f.gear(0, ['tankM'], 60, 80, [1, 3], 1); f.both(0, ['laundryL', 'pantry', 'pantry'], 46, 62, 3); f.gear(0, ['bunk4', 'bunk4', 'bunk4', 'bunk4'], 22, 46, [1, 3], 1); f.mid(0, 'nookCoffee', 24);
    f.fill(1, 'state', 18, 70, 5); f.both(1, ['bunk4'], 70, 80, 5); f.mid(1, 'nookRead', 28); f.mid(1, 'nookCoffee', 46); f.mid(1, 'nookPiano', 64);
    f.mid(2, 'lobGarden', 20); f.fill(2, 'state', 30, 58, 5); f.mid(2, 'grandDining', 68, 2); f.both(2, ['wcL'], 58, 68, 3); f.mid(2, 'nookGallery', 44); f.mid(2, 'gate', 48, 1, -6);
    f.fill(3, 'stateB', 30, 66, 3); f.both(3, ['bakery'], 66, 76, 1); f.mid(3, 'nookRead', 40); f.mid(3, 'nookGarden', 50);
    f.fill(4, 'stateB', 26, 62, 3); f.mid(4, 'buffet', 66, 2, -4); f.mid(4, 'buffet', 66, 2, 4); f.mid(4, 'terrace', 75); f.mid(4, 'nookSofa', 46);
    f.mid(5, 'bridgeL', 24); f.fill(5, 'stateB', 30, 51, 3); f.mid(5, 'theater', 59, 2, -2); f.side(5, 3, ['casino'], 51, 69, 1); f.mid(5, 'hottub', 72); f.both(5, ['lifeboat'], 69, 76);
    f.side(6, 1, ['spa', 'library', 'bar'], 28, 60, 3); f.side(6, 3, ['gym', 'medS', 'kids'], 28, 60, 3); f.mid(6, 'poolS', 64); f.both(6, ['lifeboat', 'lifeboat'], 60, 72);
    f.mid(7, 'radar', 29); f.mid(7, 'court', 32); f.mid(7, 'garden', 43, 0, -4); f.mid(7, 'garden', 43, 0, 4); f.mid(7, 'funnelX', 52); f.both(7, ['lifeboat', 'solar', 'solar'], 30, 60, 7);
  },
  orca(f) {
    f.mid(0, 'stairs', 40, 0, -2, 9); f.mid(0, 'lift', 40, 0, 2, 5); f.mid(1, 'stairs', 68, 0, -2, 7); f.mid(3, 'liftGlass', 68, 0, 2, 5);
    f.mid(0, 'dieselL', 84, 0, -3); f.mid(0, 'dieselL', 84, 0, 3); f.gear(0, ['tankM', 'tankM'], 62, 84, [1, 3], 1); f.both(0, ['laundryL', 'laundryL', 'pantry'], 44, 62, 3); f.mid(0, 'freezer', 30, 0); f.gear(0, ['tankS', 'tankS'], 18, 40, [1, 3], 2);
    f.both(1, Array(4).fill('bunk4'), 24, 44, 5); f.fill(1, 'double', 44, 90, 7); f.mid(1, 'nookCoffee', 34); f.mid(1, 'nookPiano', 54); f.core(1, 'bunk4', 13, 33); f.core(1, 'double', 44, 82);
    f.fill(2, 'state', 18, 84, 5); f.mid(2, 'nookGallery', 30); f.mid(2, 'nookCoffee', 52); f.mid(2, 'nookGarden', 78); f.core(2, 'double', 20, 80); f.both(2, ['wcL'], 82, 96, 5);
    f.mid(3, 'lobAtrium', 22); f.fill(3, 'state', 32, 74, 5); f.mid(3, 'grandDining', 82, 2, -4); f.mid(3, 'grandDining', 82, 2, 5); f.both(3, ['wcL', 'medS'], 74, 84, 5); f.mid(3, 'gate', 50, 1, -7); f.mid(3, 'nookPiano', 50); f.core(3, 'double', 32, 74);
    f.fill(4, 'stateB', 32, 80, 5); f.mid(4, 'bakery', 86, 2, -3); f.mid(4, 'nookCoffee', 48); f.mid(4, 'nookRead', 60); f.mid(4, 'nookGallery', 36); f.mid(4, 'nookSofa', 54); f.mid(4, 'nookPiano', 76); f.side(4, 3, ['bar', 'coffee', 'coffee'], 76, 86, 3);
    f.fill(5, 'stateB', 32, 76, 5); f.mid(5, 'buffet', 82, 2, -4); f.mid(5, 'buffet', 82, 2, 4); f.mid(5, 'nookGarden', 50); f.mid(5, 'nookSofa', 60); f.mid(5, 'nookCoffee', 36); f.mid(5, 'nookGallery', 55); f.mid(5, 'nookRead', 73); f.side(5, 1, ['wcL'], 76, 84, 3); f.side(5, 3, ['pizza'], 76, 84, 3);
    f.mid(6, 'bridgeL', 25); f.fill(6, 'largeB', 31, 62, 1); f.side(6, 1, ['theater'], 66, 84, 1); f.side(6, 3, ['casino'], 70, 84, 1); f.mid(6, 'poolS', 86); f.both(6, ['lifeboat'], 84, 92);
    f.side(7, 1, ['spa', 'library', 'burger'], 29, 64, 3); f.side(7, 3, ['gym', 'cinema', 'bar', 'gift'], 29, 64, 3); f.mid(7, 'poolL', 74); f.both(7, ['lifeboat', 'lifeboat'], 72, 87);
    f.mid(8, 'radar', 30); f.mid(8, 'court', 33, 0, -3); f.mid(8, 'golf', 33, 0, 4); f.mid(8, 'garden', 44, 0, -4); f.mid(8, 'icerink', 50, 0, 3); f.mid(8, 'funnelX', 64); f.both(8, ['lifeboat', 'solar', 'solar'], 44, 77, 9);
  },
};
const memo = {};
export function quickFit(cls) {
  if (!memo[cls]) { const f = new Fit(cls); R[cls](f); memo[cls] = f.s; } return memo[cls];
}
