// Static game data: ship classes, ports, interior themes, liveries, missions.
export const DH = 2.4;              // deck height; every room, window and balcony uses this one standard
export const HOUR = 4;              // real seconds per game hour at 1x
export const START_CASH = 600000;

/* ---------- ship classes (1 tile = 1 m) ---------- */
// front: the rounded face of every deckhouse. It reaches full width `len` tiles behind the first
// row, is `d` metres deep, and `n` sets the shape (2 = ellipse, higher = flatter with round corners).
// look: windows per deck, from the main deck up, wherever a corridor or lounge lies behind the front.
// foot: how far the main deck front leans forward at its base. tint: colour of the big front windows.
// sheer: height of the plating above the main deck amidships, at the bow and aft, the row where it
// starts to rise, how far the stem leans out per metre, and `paint`, the hull colour's own height
// amidships and at the bow when it stops below the top. hood: decks the bow itself closes over.
export const CLASSES = [
  {
    id: 'marlin', name: 'Marlin Class', kind: 'Coastal cruiser', price: 165000,
    ref: 'MS Esperanza', refSpec: '46 × 8.6 m, 38 guests',
    text: 'A small-ship cruiser for island hopping. Easy to fill, cheap to run.',
    L: 46, B: 9, y0: -.6, draft: 1.9, hull: { type: 'raked', bow: 13, rake: 4.5, stern: 3, sternW: .86, sternRake: 1, sheer: { mid: .62, bow: 2.5, aft: 1, z: 26, lean: 1 } },
    front: { len: 2, d: 2.5, n: 2.3, foot: .9, tint: '#1c3a50', look: ['pair', 'bridge'] }, hullDecks: 1, speed: 12, power: 10, stock: { fuel: 6, supplies: .3 },
    decks: [
      { name: 'Lower Deck', a: 5, b: 44 },
      { name: 'Main Deck', house: [13, 40] },
      { name: 'Upper Deck', plate: [13, 43], house: [15, 36], wing: .3 },
      { name: 'Sun Deck', plate: [15, 38] },
    ],
  },
  {
    id: 'manta', name: 'Manta Class', kind: 'Twin-hull cruiser', price: 640000,
    ref: 'SSC Radisson Diamond', refSpec: '131 × 32 m, 354 guests',
    text: 'Two slim hulls carry one very wide deck. Calm ride, huge rooms.',
    L: 54, B: 17, y0: 1.5, draft: 2.6, hull: { type: 'cat', bow: 7, rake: 2, stern: 2, sternW: .97, sternRake: .4, sheer: { mid: .6, bow: 1.05, aft: 1, z: 12, lean: .3 } },
    front: { len: 3, d: 3.5, n: 2.3, foot: 1.7, tint: '#2b4a55', look: ['glass', 'glass', 'bridge'] }, hullDecks: 1, speed: 14, power: 20, stock: { fuel: 12, supplies: .6 },
    decks: [
      { name: 'Lower Deck', a: 4, b: 52 },
      { name: 'Main Deck', house: [7, 50] },
      { name: 'Salon Deck', plate: [7, 52], house: [9, 47] },
      { name: 'Vista Deck', plate: [9, 49], house: [12, 42], wing: 1.5 },
      { name: 'Sun Deck', plate: [12, 45] },
    ],
  },
  {
    id: 'narwhal', name: 'Narwhal Class', kind: 'Polar expedition ship', price: 1650000,
    ref: 'National Geographic Endurance', refSpec: '124 × 21 m, 138 guests',
    text: 'The inverted X-bow slices through heavy seas on long polar legs.',
    L: 62, B: 13, y0: -2.3, draft: 3.2, hull: { type: 'xbow', bow: 15, rake: 0, stern: 3, sternW: .92, sternRake: .6, sheer: { mid: .5, bow: .5, aft: 1, z: 26, lean: 0 }, hood: 2 },
    front: { len: 4, d: 5.2, n: 2.2, foot: 0, tint: '#1a2c38', look: ['pair', 'pair', 'bridge'] }, hullDecks: 2, speed: 17, power: 28, stock: { fuel: 24, supplies: 1 },
    decks: [
      { name: 'Engine Deck', a: 6, b: 60 },
      { name: 'Lower Deck', a: 5, b: 60 },
      { name: 'Main Deck', house: [10, 57] },
      { name: 'Explorer Deck', plate: [10, 60], house: [12, 52] },
      { name: 'Bridge Deck', plate: [12, 55], house: [14, 46], wing: 1.5 },
      { name: 'Sun Deck', plate: [14, 49] },
    ],
  },
  {
    id: 'tern', name: 'Tern Class', kind: 'Boutique luxury yacht', price: 3200000,
    ref: 'Le Boréal', refSpec: '142 × 18 m, 264 guests',
    text: 'Long, low and sharp. Terraced aft decks made for balcony suites.',
    L: 74, B: 13, y0: -2.3, draft: 3, hull: { type: 'raked', bow: 20, rake: 8, stern: 4, sternW: .84, sternRake: 1.6, sheer: { mid: 2.4, bow: 2.9, aft: 1, z: 23, lean: 1.25, paint: [.1, 1.35] } },
    front: { len: 3, d: 3.7, n: 2.6, foot: 0, tint: '#1f3441', look: ['pair', 'band', 'bridge', 'band'] }, hullDecks: 2, speed: 16, power: 40, stock: { fuel: 36, supplies: 1.6 },
    decks: [
      { name: 'Engine Deck', a: 9, b: 71 },
      { name: 'Lower Deck', a: 7, b: 71 },
      { name: 'Main Deck', house: [18, 67] },
      { name: 'Riviera Deck', plate: [18, 71], house: [20, 62] },
      { name: 'Bridge Deck', plate: [20, 66], house: [22, 57], wing: 1.5 },
      { name: 'Horizon Deck', plate: [22, 60], house: [25, 50] },
      { name: 'Sun Deck', plate: [25, 54] },
    ],
  },
  {
    id: 'albatross', name: 'Albatross Class', kind: 'Classic mid-size', price: 7400000,
    ref: 'Renaissance R-class', refSpec: '181 × 25.5 m, 684 guests',
    text: 'The country-house cruise ship: tall cabin decks and a proud funnel.',
    L: 84, B: 15, y0: -2.4, draft: 3.4, hull: { type: 'raked', bow: 19, rake: 6, stern: 5, sternW: .8, sternRake: 1.4, sheer: { mid: 2.4, bow: 3.2, aft: 1, z: 23, lean: 1.15 } },
    front: { len: 3, d: 3.3, n: 3, foot: 0, tint: '#235a80', look: ['pair', 'pair', 'pair', 'bridge', 'glass'] }, hullDecks: 2, speed: 18, power: 80, stock: { fuel: 80, supplies: 3 },
    decks: [
      { name: 'Engine Deck', a: 9, b: 81 },
      { name: 'Lower Deck', a: 7, b: 81 },
      { name: 'Main Deck', house: [18, 78] },
      { name: 'Promenade Deck', plate: [18, 81], house: [20, 76] },
      { name: 'Atlantic Deck', plate: [20, 79], house: [22, 73] },
      { name: 'Bridge Deck', plate: [22, 76], house: [24, 69], wing: 1.5 },
      { name: 'Horizon Deck', plate: [24, 72], house: [27, 60] },
      { name: 'Sun Deck', plate: [27, 64] },
    ],
  },
  {
    id: 'orca', name: 'Orca Class', kind: 'Premium mid-size', price: 14800000,
    ref: 'Viking Star', refSpec: '228 × 29 m, 930 guests',
    text: 'Nine decks and a wide beam. Room for theatres, atriums and pools.',
    L: 100, B: 17, y0: -4.2, draft: 5.2, hull: { type: 'raked', bow: 21, rake: 7, stern: 5, sternW: .86, sternRake: 1.6, sheer: { mid: 2.4, bow: 3.5, aft: 1, z: 25, lean: 1.3 } },
    front: { len: 4, d: 4.75, n: 2, foot: 0, tint: '#1b2f3d', look: ['pair', 'pair', 'band', 'bridge', 'glass'] }, hullDecks: 3, speed: 20, power: 160, stock: { fuel: 160, supplies: 6 },
    decks: [
      { name: 'Engine Deck', a: 11, b: 96 },
      { name: 'Tank Deck', a: 9, b: 97 },
      { name: 'Lower Deck', a: 7, b: 97 },
      { name: 'Main Deck', house: [19, 94] },
      { name: 'Promenade Deck', plate: [19, 97], house: [21, 92] },
      { name: 'Atlantic Deck', plate: [21, 95], house: [23, 89] },
      { name: 'Bridge Deck', plate: [23, 92], house: [25, 84], wing: 1.5 },
      { name: 'Horizon Deck', plate: [25, 87], house: [28, 72] },
      { name: 'Sun Deck', plate: [28, 77] },
    ],
  },
];
export const CLS = Object.fromEntries(CLASSES.map(c => [c.id, c]));

/* ---------- ports: prices per ton / kWh / ton. Desert = cheap fuel, north = cheap energy, dear supplies ---------- */
export const PORTS = [
  { id: 'marisol', name: 'Port Marisol', region: 'Coral Coast', isle: 0, ang: 10, yard: true, fuel: 400, energy: .25, sup: 700, size: 3 },
  { id: 'odile', name: 'Saint Odile', region: 'Coral Coast', isle: 0, ang: 195, fuel: 450, energy: .3, sup: 680, size: 2 },
  { id: 'palmera', name: 'Palmera Key', region: 'Coral Coast', isle: 1, ang: 60, fuel: 450, energy: .3, sup: 760, size: 1 },
  { id: 'tamarind', name: 'Tamarind Cove', region: 'Coral Coast', isle: 2, ang: 330, fuel: 460, energy: .3, sup: 720, size: 1 },
  { id: 'hanari', name: 'Hanari Bay', region: 'Jade Sea', isle: 3, ang: 200, yard: true, fuel: 400, energy: .25, sup: 620, size: 3 },
  { id: 'kumo', name: 'Kumo Harbor', region: 'Jade Sea', isle: 4, ang: 160, fuel: 420, energy: .26, sup: 640, size: 1 },
  { id: 'seorae', name: 'Seorae', region: 'Jade Sea', isle: 5, ang: 250, fuel: 430, energy: .27, sup: 600, size: 2 },
  { id: 'nordvik', name: 'Nordvik', region: 'Polar Reach', isle: 6, ang: 95, yard: true, fuel: 500, energy: .2, sup: 1050, size: 2 },
  { id: 'frosthaven', name: 'Frosthaven', region: 'Polar Reach', isle: 6, ang: 195, fuel: 500, energy: .2, sup: 1100, size: 1 },
  { id: 'aurora', name: 'Aurora Point', region: 'Polar Reach', isle: 7, ang: 215, fuel: 500, energy: .2, sup: 1150, size: 1 },
  { id: 'zafira', name: 'Zafira', region: 'Amber Gulf', isle: 8, ang: 275, yard: true, fuel: 300, energy: .28, sup: 820, size: 3 },
  { id: 'qamar', name: 'Qamar Bay', region: 'Amber Gulf', isle: 8, ang: 15, fuel: 310, energy: .28, sup: 860, size: 1 },
  { id: 'dunemouth', name: 'Dunemouth', region: 'Amber Gulf', isle: 9, ang: 300, fuel: 320, energy: .3, sup: 880, size: 1 },
];
export const PORT = Object.fromEntries(PORTS.map(p => [p.id, p]));
// Islands as overlapping blobs [x, z, radius, height]. North is -z. 1 unit = 3 nm.
export const WORLD = { w: 180, h: 250, nm: 3 };
export const ISLES = [
  { biome: 'tropic', b: [[-46, -12, 17, 7], [-52, 4, 15, 9], [-38, 2, 11, 4], [-56, -22, 10, 5]] },
  { biome: 'tropic', b: [[-20, 32, 6, 3], [-24, 36, 4.5, 2]] },
  { biome: 'tropic', b: [[-62, 42, 8, 5], [-55, 47, 6, 3]] },
  { biome: 'blossom', b: [[56, -6, 16, 12], [48, 8, 12, 5], [64, -20, 10, 6]] },
  { biome: 'blossom', b: [[28, 26, 6, 4], [33, 30, 5, 3]] },
  { biome: 'blossom', b: [[62, 38, 10, 6], [68, 30, 8, 5]] },
  { biome: 'snow', b: [[-10, -102, 20, 11], [10, -106, 15, 9], [-28, -96, 11, 6]] },
  { biome: 'snow', b: [[52, -86, 9, 6], [58, -92, 8, 5]] },
  { biome: 'desert', b: [[8, 104, 20, 4], [-14, 108, 15, 5], [28, 110, 13, 6]] },
  { biome: 'desert', b: [[62, 92, 8, 3], [68, 98, 7, 4]] },
  { biome: 'tropic', b: [[4, -34, 4, 2.4]] }, { biome: 'snow', b: [[-54, -72, 5, 4]] },
  { biome: 'blossom', b: [[24, -40, 4.5, 4]] }, { biome: 'desert', b: [[-46, 84, 5.5, 3]] }, { biome: 'tropic', b: [[4, 58, 4, 2.6]] },
];

/* ---------- interior themes ---------- */
export const FLOORS = [['carpet', 'Plain carpet'], ['diamond', 'Diamond carpet'], ['scallop', 'Scallop carpet'], ['deco', 'Deco fan carpet'], ['stripe', 'Runner stripe'], ['zigzag', 'Zigzag carpet'], ['dots', 'Dotted carpet'], ['lattice', 'Lattice carpet'],
  ['planks', 'Oak planks'], ['planksLight', 'Ash planks'], ['planksDark', 'Walnut planks'], ['herring', 'Herringbone'], ['marble', 'White marble'], ['marbleDark', 'Black marble'], ['check', 'Checkerboard'], ['terrazzo', 'Terrazzo'], ['hex', 'Hex tile'], ['tile', 'Square tile']];
export const TINTED = new Set(['carpet', 'diamond', 'scallop', 'deco', 'stripe', 'zigzag', 'dots', 'lattice', 'hex', 'tile', 'plain', 'steel', 'rubber', 'court']);
export const FLOOR_COLORS = ['#8f2f3b', '#c2553d', '#d9a441', '#7f8f4e', '#2f7f79', '#2c5f8a', '#263c66', '#6d4a7c', '#a8728a', '#c9b79c', '#8d8f94', '#4a4d54'];
export const WALL_COLORS = ['#f6f1e6', '#ffffff', '#e8dcc6', '#dfe6e6', '#cfdde4', '#cddbc8', '#f0d9cf', '#d8cfe0', '#a9b7bd', '#5d7380', '#2f4858', '#6b3f3a'];
export const WAIN_COLORS = ['#7a4b2c', '#5a3622', '#a9713f', '#d3b48a', '#f2ede2', '#ffffff', '#33424c', '#23303a', '#2f6b66', '#8a2f38', '#c9a14a', '#b9c1c4'];
export const DECOR = [['none', 'None'], ['lamps', 'Wall lamps'], ['plants', 'Plants'], ['art', 'Artwork'], ['full', 'Everything']];
export const THEMES = [
  { id: 'liner', name: 'Grand Liner', floor: 'diamond', fc: '#8f2f3b', wall: '#f6f1e6', wain: '#7a4b2c', accent: '#263c66', decor: 'full' },
  { id: 'riviera', name: 'Riviera', floor: 'terrazzo', fc: '#ffffff', wall: '#ffffff', wain: '#cfdde4', accent: '#2c7fa8', decor: 'plants' },
  { id: 'nordic', name: 'Nordic Light', floor: 'planksLight', fc: '#ffffff', wall: '#ffffff', wain: '#d3b48a', accent: '#5d7380', decor: 'plants' },
  { id: 'deco', name: 'Art Deco', floor: 'deco', fc: '#2f7f79', wall: '#e8dcc6', wain: '#23303a', accent: '#c9a14a', decor: 'lamps' },
  { id: 'royal', name: 'Royal Navy', floor: 'lattice', fc: '#263c66', wall: '#ffffff', wain: '#f2ede2', accent: '#c9a14a', decor: 'full' },
  { id: 'tropic', name: 'Tropical', floor: 'planks', fc: '#ffffff', wall: '#f6f1e6', wain: '#2f6b66', accent: '#e0713c', decor: 'plants' },
  { id: 'sakura', name: 'Sakura', floor: 'scallop', fc: '#a8728a', wall: '#f0d9cf', wain: '#a9713f', accent: '#b9455f', decor: 'art' },
  { id: 'gallery', name: 'Gallery', floor: 'marble', fc: '#ffffff', wall: '#ffffff', wain: '#33424c', accent: '#33424c', decor: 'art' },
];

/* ---------- exterior liveries ---------- */
export const LIVERIES = [
  { id: 'aqua', name: 'Aqualand', hull: '#0f4c5c', band: '#f2b84b', house: '#ffffff', funnel: '#f05a28', deck: '#c99b68' },
  { id: 'navy', name: 'Atlantic', hull: '#1c2c4c', band: '#ffffff', house: '#ffffff', funnel: '#1c2c4c', deck: '#c99b68' },
  { id: 'white', name: 'Mediterranean', hull: '#ffffff', band: '#2c7fa8', house: '#ffffff', funnel: '#2c7fa8', deck: '#d6b384' },
  { id: 'liner', name: 'Ocean Liner', hull: '#1b1d22', band: '#ffffff', house: '#fbf6ea', funnel: '#c23b22', deck: '#b98755' },
  { id: 'coral', name: 'Coral', hull: '#f7f3ea', band: '#ee6c4d', house: '#ffffff', funnel: '#ee6c4d', deck: '#d6b384' },
  { id: 'graphite', name: 'Graphite', hull: '#3d454d', band: '#d9dde0', house: '#eef0f1', funnel: '#3d454d', deck: '#a88a68' },
  { id: 'jade', name: 'Jade', hull: '#1f6b5c', band: '#f3e2b8', house: '#fffaf0', funnel: '#1f6b5c', deck: '#c99b68' },
  { id: 'sunset', name: 'Sunset', hull: '#7b2d43', band: '#f2a65a', house: '#fff8f0', funnel: '#f2a65a', deck: '#c99b68' },
];
export const LIVERY_COLORS = ['#ffffff', '#f7f3ea', '#d9dde0', '#3d454d', '#1b1d22', '#1c2c4c', '#0f4c5c', '#2c7fa8', '#7cc3d8', '#1f6b5c', '#7fae5c', '#f2b84b', '#f2a65a', '#ee6c4d', '#f05a28', '#c23b22', '#7b2d43', '#8d6bb0'];

/* ---------- missions ---------- */
export const MISSIONS = [
  { id: 'maiden', name: 'Maiden Voyage', text: 'Complete your first cruise with guests aboard.', goals: [['trips', 1, 'Cruises completed']], cash: 40000 },
  { id: 'five', name: 'Island Hopper', text: 'Call at 5 different ports.', goals: [['ports', 5, 'Ports visited']], cash: 80000 },
  { id: 'sugar', name: 'Sugar Rush', text: 'Serve guests at restaurants and food counters.', goals: [['served', 1500, 'Meals served']], unlock: ['icecream'], cash: 50000 },
  { id: 'indulge', name: 'First Class Indulgence', text: 'Serve guests at onboard shops.', goals: [['shopped', 800, 'Shop visits']], unlock: ['boutique'], cash: 60000 },
  { id: 'double', name: 'Double Decker', text: 'Run a five-star ship and see the world.', goals: [['bestStars', 4.8, 'Best ship rating'], ['ports', 5, 'Ports visited']], unlock: ['loftS', 'loftL'], cash: 100000 },
  { id: 'fleet', name: 'Company of Ships', text: 'Own three ships at the same time.', goals: [['ships', 3, 'Ships owned']], cash: 250000 },
  { id: 'green', name: 'Sailing Sustainably', text: 'Use electric power at sea with batteries and hybrid engines.', goals: [['kwh', 20000, 'kWh used'], ['greenNm', 200, 'nm on electric boost']], unlock: ['h2'], cash: 150000 },
  { id: 'limits', name: 'Pushing Power Limits', text: 'Travel far and fast.', goals: [['nm', 6000, 'Nautical miles sailed'], ['ports', 8, 'Ports visited'], ['topKn', 26, 'Top speed in knots']], unlock: ['nuke'], cash: 300000, after: 'green' },
];
