import { frameCam, initStage, pace, rig, setTop, size, time } from './stage.js';
import { drawShip, home, initShipView, showShip, updateShip } from './shipview.js';
import { WV, drawWorld, initWorld, updateWorld } from './world.js';
import { LIVERIES } from './data.js';
import * as X from './sim.js';
import { quickFit } from './layout.js';
import { U, frame, go, initUI, titleScreen } from './ui.js';
import { pumpThumbs } from './thumbs.js';

function boot(kept) {
  let yaw = 0;
  initStage(document.getElementById('gl')); initShipView(); initWorld(); initUI(); X.newGame();
  if (kept?.ships && X.load(kept)) { U.ship = X.G.ships[0]?.id; WV.sel = U.ship; go('map', { now: true }); }
  else { // a Tern under way behind the title
    const s = { ...quickFit('tern'), id: 'title', name: '', paint: { ...LIVERIES[0] }, state: 'sail', port: 'marisol', leg: { from: 'marisol', to: 'nordvik', d: 0 }, fuel: 1, sup: 1, kwh: 0, pax: 90, pace: 1 }; showShip(s); titleScreen(); setTop(size.h * .52); size.top = size.h * .52 - 1; home(true); yaw = rig.g.yaw;
  }
  let last = performance.now(), saved = 0;
  const loop = now => {
    const dt = Math.min(.1, (now - last) / 1000), real = Math.min(1, (now - last) / 1000); pace(now - last); last = now; time.value += dt; if (U.scr !== 'title') X.tick(real); else rig.g.yaw = yaw + Math.sin(time.value * .16) * .14; frameCam(dt); pumpThumbs(); const hour = U.scr === 'title' ? 10 : X.G.t % 24;
    if (U.scr === 'map') { updateWorld(dt, hour); drawWorld(); } else { updateShip(dt, hour); drawShip(); } frame(); saved += dt; if (saved > 12 && U.scr !== 'title') { saved = 0; X.save(); } requestAnimationFrame(loop);
  }; requestAnimationFrame(loop);
  document.addEventListener('visibilitychange', () => { if (document.hidden && U.scr !== 'title') X.save(); last = performance.now(); });
  try { window.claude?.hot?.snapshot(() => (U.scr === 'title' ? null : X.snapshot())); } catch { /* not hosted */ }
}
const hot = window.claude?.hot; if (hot?.ready) hot.ready(boot); else boot(hot?.data);
