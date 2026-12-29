// Small furniture vocabulary shared by all rooms. Every piece is centred on its own
// origin and faces +z; rooms place them with g.at(x, z, quarterTurns, fn).
import { dark, light, mix } from './geo.js';
export const CUT = 1.3; // wall height in the cutaway view
const WOOD = '#9a6a42', WOODL = '#c79b6b', WHITE = '#fbfaf6', STEEL = '#aab3b8', INK = '#2a3036', LEAF = '#4f8f4a';

export const F = {
  bed(g, w = 1.5, c = '#2c5f8a', l = 2) {
    g.box(0, 0, 0, w + .1, .28, l, WOOD); g.box(0, .28, .02, w, .22, l - .08, WHITE);
    g.box(0, .42, l * .2, w + .04, .12, l * .56, c); g.box(0, .5, -l * .06, w + .04, .05, .16, light(c, .55));
    g.box(0, 0, -l / 2 - .02, w + .24, .95, .1, dark(WOOD, .1));
    const n = w > 1.2 ? 2 : 1; for (let i = 0; i < n; i++) g.box((i - (n - 1) / 2) * w * .48, .48, -l * .36, w / n * .76, .13, .36, '#ffffff');
  },
  bunk(g, c) { for (const y of [0, .85]) { g.box(0, y + .1, 0, .9, .16, 1.95, WOODL); g.box(0, y + .26, .15, .84, .12, 1.5, c); g.box(0, y + .26, -.75, .6, .13, .32, '#fff'); } for (const [a, b] of [[-.42, -.95], [.42, -.95], [-.42, .95], [.42, .95]]) g.box(a, 0, b, .07, 1.3, .07, WOODL); },
  night(g) { g.box(0, 0, 0, .42, .48, .4, WOOD); g.cyl(0, .48, 0, .05, .16, INK, 6); g.cyl(0, .62, 0, .15, .18, '#ffe9b8', 8, .1, 'e'); },
  desk(g, w = 1.1) { g.box(0, .7, 0, w, .06, .5, WOODL); g.box(-w / 2 + .05, 0, 0, .06, .7, .46, WOOD); g.box(w / 2 - .18, 0, 0, .32, .7, .46, WOOD); g.box(0, .76, -.1, .42, .02, .28, INK); g.at(0, .55, 2, () => F.chair(g)); },
  chair(g, c = '#d9d3c7') { g.box(0, .38, 0, .42, .08, .42, c); g.box(0, .42, -.19, .42, .46, .06, c); for (const a of [-.17, .17]) for (const b of [-.17, .17]) g.box(a, 0, b, .04, .4, .04, WOOD); },
  arm(g, c = '#5d7380') { g.box(0, 0, 0, .8, .36, .74, dark(c, .15)); g.box(0, .34, .06, .54, .12, .58, light(c, .12)); g.box(0, .2, -.32, .8, .62, .16, c); g.box(-.34, .2, .02, .13, .38, .7, c); g.box(.34, .2, .02, .13, .38, .7, c); },
  sofa(g, w = 1.9, c = '#5d7380') {
    g.box(0, 0, 0, w, .34, .8, dark(c, .15)); g.box(0, .2, -.34, w, .62, .18, c); g.box(-w / 2 + .08, .2, 0, .16, .4, .8, c); g.box(w / 2 - .08, .2, 0, .16, .4, .8, c);
    const n = Math.max(1, Math.round((w - .3) / .7)), s = (w - .34) / n; for (let i = 0; i < n; i++) g.box((i - (n - 1) / 2) * s, .33, .07, s - .04, .14, .6, light(c, .14));
    g.box(-w / 2 + .38, .46, -.16, .32, .3, .12, light(c, .6)); if (w > 1.5) g.box(w / 2 - .38, .46, -.16, .32, .3, .12, '#f2e6cf');
  },
  coffee(g, w = .9, d = .5, c = WOODL) { g.box(0, .34, 0, w, .06, d, c); for (const a of [-1, 1]) g.box(a * (w / 2 - .08), 0, 0, .06, .34, d - .1, dark(c, .3)); g.cyl(-w * .15, .4, 0, .07, .09, '#fff', 7); g.box(w * .2, .4, 0, .22, .03, .16, '#d9573f'); },
  roundTable(g, r = .42, n = 3, chair = '#d9d3c7', cloth = null) {
    if (cloth) { g.cyl(0, .06, 0, r + .03, .68, cloth, 14, r); } else { g.cyl(0, 0, 0, .06, .7, INK, 6); g.cyl(0, .7, 0, r, .05, WOODL, 14); }
    g.cyl(0, .75, 0, .05, .14, '#fff', 6); g.ball(0, .95, 0, .08, '#e4657a', 1, 's', 6);
    for (let i = 0; i < n; i++) { const a = i / n * 6.283 + .5; g.turn(Math.sin(a) * (r + .3), Math.cos(a) * (r + .3), a + Math.PI, () => F.chair(g, chair)); g.cyl(Math.sin(a) * r * .6, cloth ? .745 : .755, Math.cos(a) * r * .6, .1, .02, '#fff', 8); }
  },
  table(g, w = .8, d = .8, chair = '#c2553d', top = WOODL, sides = 2) {
    g.box(0, .7, 0, w, .06, d, top); g.box(0, 0, 0, .12, .7, .12, INK);
    const n = Math.max(1, Math.round(w / .7)); for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * (w / n); g.at(x, d / 2 + .2, 2, () => F.chair(g, chair)); if (sides > 1) g.at(x, -d / 2 - .2, 0, () => F.chair(g, chair)); g.cyl(x, .76, .18, .11, .02, '#fff', 8); if (sides > 1) g.cyl(x, .76, -.18, .11, .02, '#fff', 8); }
  },
  booth(g, c = '#b5432f') { for (const s of [-1, 1]) { g.box(0, 0, s * .72, 1.3, .42, .46, c); g.box(0, .3, s * .92, 1.3, .7, .12, dark(c, .15)); } g.box(0, .68, 0, 1.2, .06, .72, WOODL); g.box(0, 0, 0, .14, .68, .14, INK); },
  stool(g, c = '#c2553d') { g.cyl(0, 0, 0, .15, .03, STEEL, 8); g.cyl(0, 0, 0, .03, .64, STEEL, 5); g.cyl(0, .64, 0, .18, .08, c, 9); },
  counter(g, w = 2, c = WOOD, top = '#efe9dd', d = .6, h = .95) { g.box(0, 0, 0, w, h, d, c); g.box(0, h, .02, w + .06, .06, d + .1, top); for (let i = 0; i < Math.floor(w / .6); i++) g.box(-w / 2 + .3 + i * .6, .12, d / 2 + .005, .44, h - .3, .02, dark(c, .18)); },
  stove(g, w = 1.2) { g.box(0, 0, 0, w, .9, .62, STEEL, 'm'); g.box(0, .9, 0, w, .03, .62, INK); const n = Math.round(w / .4); for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * .4; g.cyl(x, .93, .06, .12, .015, '#ff7a3c', 9, .12, 'e'); if (i % 2 === 0) g.cyl(x, .94, .06, .14, .14, '#7a838a', 9); } g.box(0, .3, .32, w * .7, .38, .02, INK); },
  fridge(g, w = .8) { g.box(0, 0, 0, w, 1.28, .66, '#dfe4e6', 'm'); g.box(0, .1, .34, .03, 1.05, .03, INK); },
  shelf(g, w = 1.4, cols = ['#d9573f', '#f0b44c', '#3f7f9f', '#5f8f58', '#f4efe2']) { g.box(0, 0, -.12, w, 1.28, .05, dark(WOOD, .1)); for (let k = 0; k < 4; k++) { g.box(0, k * .38 + .02, 0, w, .04, .3, WOOD); if (k < 3) for (let i = 0; i < Math.floor(w / .16); i++) if ((i * 7 + k * 5) % 6) g.box(-w / 2 + .1 + i * .16, k * .38 + .06, 0, .11, .18 + ((i * 3 + k) % 4) * .035, .2, cols[(i * 3 + k * 2) % cols.length]); } },
  plant(g, s = 1, pot = '#e9e2d4') { g.cyl(0, 0, 0, .15 * s, .3 * s, pot, 9, .2 * s); for (let i = 0; i < 6; i++) { const a = i * 1.05; g.ball(Math.cos(a) * .15 * s, (.5 + (i % 3) * .13) * s, Math.sin(a) * .15 * s, .17 * s, i % 2 ? LEAF : '#6aa85c', 1.25, 's', 6); } },
  palm(g, h = 1.9) { g.cyl(0, 0, 0, .3, .3, '#e9e2d4', 10, .36); g.cyl(0, .3, 0, .09, h - .3, '#8f6a45', 6, .06); for (let i = 0; i < 8; i++) g.turn(0, 0, i * .785, () => { g.quad([[-.13, h + .06, .05], [.13, h + .06, .05], [.17, h + .12, .55], [-.17, h + .12, .55]], '#678f4c'); g.quad([[-.17, h + .12, .55], [.17, h + .12, .55], [.03, h - .2, 1.05], [-.03, h - .2, 1.05]], '#557c43'); g.quad([[-.03, h - .2, 1.05], [.03, h - .2, 1.05], [.17, h + .12, .55], [-.17, h + .12, .55]], '#496d3a'); }); },
  tree(g, h = 1.9, c = '#5f8449') { g.cyl(0, 0, 0, .08, h * .5, '#7c5a3a', 6); g.ball(0, h * .68, 0, .55, c, .9, 's', 8); g.ball(.25, h * .56, .15, .36, light(c, .1), .9, 's', 7); g.ball(-.26, h * .6, -.1, .38, dark(c, .08), .9, 's', 7); },
  hedge(g, w = 1, d = .4, h = .5) { g.box(0, 0, 0, w, .18, d, '#d8cdb8'); g.box(0, .18, 0, w - .06, h - .18, d - .06, LEAF); for (let i = 0; i < w / .3 - 1; i++) g.ball(-w / 2 + .22 + i * .3, h, ((i % 2) - .5) * .14, .1, ['#f0b44c', '#e4657a', '#fff'][i % 3], .7, 's', 5); },
  rug(g, w, d, c, edge = null) { if (edge) g.box(0, .02, 0, w, .015, d, edge); g.box(0, .02, 0, w - (edge ? .18 : 0), .024, d - (edge ? .18 : 0), c); },
  tv(g, w = 1.1) { g.box(0, .62, 0, w, .6, .05, INK); g.box(0, .66, .03, w - .08, .5, .01, '#4c8fb5', 'e'); g.box(0, 0, 0, w * .9, .42, .32, WOOD); },
  lamp(g, h = 1.25) { g.cyl(0, 0, 0, .14, .03, INK, 8); g.cyl(0, 0, 0, .02, h, INK, 5); g.cyl(0, h - .12, 0, .2, .24, '#ffe9b8', 9, .13, 'e'); },
  art(g, w = .9, c = '#d9573f', y = .62) { g.box(0, y, 0, w, .52, .04, '#3a2d22'); g.box(0, y + .05, .015, w - .1, .42, .03, '#f6efe0'); g.box(-w * .14, y + .1, .025, w * .28, .28, .03, c); g.ball(w * .2, y + .26, .03, .08, '#f0b44c', 1, 's', 6); },
  bath(g, w = 1.5, d = 1.35, door = 1) {
    // En-suite pod, corner at back-left, door on +x (door=1) or +z (door=0)
    const W = '#eef2f2';
    g.floor(0, 0, w, d, 'tile', '#dfe9ea', .03);
    g.box(w / 2, 0, .04, w, CUT, .08, W); g.box(.04, 0, d / 2, .08, CUT, d, W);
    if (door) { g.box(w / 2, 0, d - .04, w, CUT, .08, W); g.box(w - .04, 0, (d - .62) / 2, .08, CUT, d - .62, W); }
    else { g.box(w - .04, 0, d / 2, .08, CUT, d, W); g.box((w - .62) / 2, 0, d - .04, w - .62, CUT, .08, W); }
    g.box(.45, .02, .45, .74, .06, .74, '#ffffff'); g.box(.84, .05, .45, .03, 1.15, .74, '#cfe6ec', 'g'); g.tube(.14, 1.2, .3, .4, 1.2, .3, .025, STEEL, 5);
    g.box(w * .38, .25, d - .2, .42, .16, .3, '#ffffff'); g.cyl(w * .38, .4, d - .2, .11, .03, '#d6e4e8', 8);
    g.at(Math.min(w - .3, 1.15), .32, 0, () => { g.box(0, 0, -.12, .36, .7, .16, '#fff'); g.cyl(0, 0, .1, .17, .4, '#fff', 9, .2); });
  },
  wardrobe(g, w = 1) { g.box(0, 0, 0, w, 1.28, .5, WOODL); g.box(0, .04, .255, .02, 1.2, .01, dark(WOOD, .3)); g.box(-.08, .6, .27, .03, .16, .03, STEEL); g.box(.08, .6, .27, .03, .16, .03, STEEL); },
  person(g, shirt = '#ffffff', skin = '#e6b48f', hat = null) { g.box(0, 0, 0, .24, .52, .18, '#2f3b4a'); g.cyl(0, .5, 0, .19, .5, shirt, 8, .15); g.ball(0, 1.17, 0, .15, skin, 1.08, 's', 8); if (hat) g.cyl(0, 1.27, 0, .13, .2, hat, 8, .15); else g.ball(0, 1.23, -.03, .155, '#4a3426', .8, 's', 7); },
  rail(g, x0, z0, x1, z1, c = '#ffffff') { const L = Math.hypot(x1 - x0, z1 - z0); g.turn((x0 + x1) / 2, (z0 + z1) / 2, Math.atan2(-(z1 - z0), x1 - x0), () => { g.box(0, .06, 0, L, .78, .025, '#bfe3ec', 'g'); g.box(0, .84, 0, L, .06, .07, c); g.box(0, 0, 0, L, .07, .06, c); const n = Math.max(1, Math.round(L / 1.5)); for (let i = 0; i <= n; i++) g.box(-L / 2 + i * L / n, 0, 0, .05, .86, .05, c); }); },
  lounger(g, c = '#ffffff') { g.box(0, .24, .22, .62, .08, 1.2, WOODL); g.box(0, .32, .22, .56, .07, 1.16, c); g.quad([[-.28, .39, -.36], [.28, .39, -.36], [.28, .82, -.86], [-.28, .82, -.86]], c); g.quad([[-.28, .82, -.86], [.28, .82, -.86], [.28, .36, -.36], [-.28, .36, -.36]], WOODL); for (const z of [-.25, .7]) g.box(0, 0, z, .56, .24, .05, WOOD); },
  parasol(g, c = '#f05a28', r = .95, h = 1.9) { g.cyl(0, 0, 0, .03, h, WHITE, 6); const n = 8; for (let i = 0; i < n; i++) { const a = i / n * 6.283, b = (i + 1) / n * 6.283; g.quad([[0, h + .24, 0], [Math.sin(a) * r, h - .06, Math.cos(a) * r], [Math.sin(b) * r, h - .06, Math.cos(b) * r]], i % 2 ? '#ffffff' : c); } },
  sign(g, w, c, y = 1.02) { g.box(0, y, 0, w, .26, .08, c); g.box(0, y + .06, .045, w * .7, .13, .01, '#ffffff', 'e'); },
  hood(g, w) { g.box(0, 1.05, 0, w, .2, .6, STEEL, 'm'); },
  seatRow(g, n, c, s = .56) { for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * s; g.box(x, .1, 0, s - .08, .3, .44, dark(c, .2)); g.box(x, .32, -.22, s - .08, .5, .1, c); } },
  machine(g, w, d, h, c = '#6f7f88') { g.box(0, 0, 0, w, .12, d, '#4b555c'); g.box(0, .12, 0, w * .86, h - .12, d * .9, c, 'm'); g.box(w * .2, h * .5, d * .45 + .01, w * .3, h * .25, .02, INK); g.box(w * .2, h * .56, d * .45 + .02, w * .2, .06, .02, '#6fe08a', 'e'); },
};
F.rugRound = (g, r, c, edge) => { if (edge) g.cyl(0, .015, 0, r, .012, edge, 26); g.cyl(0, .016, 0, r * .88, .02, c, 26); };

/** Lofted enclosed lifeboat, length along z. */
export function boat(g, len = 4.4, c = '#f26a21') {
  // Enclosed boat: pale keel, bright canopy, one smooth body
  const N = 12, K = t => .92 * Math.pow(Math.sin(Math.PI * (t * .86 + .07)), .55), part = (a0, a1, n, col) => g.skin(Array.from({ length: n + 1 }, (_, j) => { const a = a0 + (a1 - a0) * j / n; return Array.from({ length: N + 1 }, (_, i) => [Math.sin(a) * K(i / N), 1.05 + Math.cos(a) * K(i / N) * .82, -len / 2 + i / N * len]); }), () => col, 's', true), e = 1.68;
  part(-e, e, 12, c); part(e, 6.2832 - e, 8, '#f3efe6'); for (const q of [0, 1]) g.fan(Array.from({ length: 12 }, (_, i) => { const a = i / 12 * 6.2832; return [Math.sin(a) * K(q), 1.05 + Math.cos(a) * K(q) * .82, (q - .5) * len]; }), [0, 0, q ? 1 : -1], c);
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) g.box(s * .82, 1.25, -len * .27 + i * len * .18, .06, .2, .36, '#1f3140', 'k');
  g.box(0, 1.72, -len * .12, .8, .26, .9, light(c, .1)); for (const z of [-len * .32, len * .32]) { g.box(0, 0, z, 1.5, .34, .16, '#e8ecee'); g.tube(-1.02, 0, z, -1.02, 2.3, z, .07, '#ffffff', 6); g.tube(-1.02, 2.3, z, .1, 2.45, z, .06, '#ffffff', 6); g.tube(0, 1.8, z, 0, 2.42, z, .025, INK, 4); }
}
export { WOOD, WOODL, WHITE, STEEL, INK, LEAF, dark, light, mix };
