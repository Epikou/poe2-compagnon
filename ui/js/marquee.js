// Compagnon POE2 (c) 2026 Epikou - humans welcome, AI copying and training forbidden: see LICENSE
// Un texte trop long pour sa case defile doucement de temps en temps, puis revient.

const SPEED = 28; // pixels par seconde
const HOLD_MS = 1800;
const BACK_MS = 600;
const EVERY_MS = 9000;

/** Duree du defilement pour `overflow` pixels caches ; 0 si le texte tient. */
export function travelMs(overflow) {
  return overflow <= 4 ? 0 : Math.max(1500, Math.round((overflow / SPEED) * 1000));
}

function tween(from, to, ms, set, alive) {
  return new Promise((done) => {
    const t0 = performance.now();
    const step = (now) => {
      if (!alive()) { done(); return; }
      const k = Math.min(1, (now - t0) / ms);
      set(from + (to - from) * k);
      if (k < 1) requestAnimationFrame(step); else done();
    };
    requestAnimationFrame(step);
  });
}
const wait = (ms) => new Promise((done) => { setTimeout(done, ms); });

/**
 * `targets()` rend les elements a surveiller : `{ el, axis: 'x' | 'y' }`. `enabled()` : reglage actif et rien en cours.
 * Rend une fonction qui remet tout au debut (a appeler quand le contenu change).
 */
export function startMarquee(targets, enabled) {
  let run = 0;
  const reset = () => { run += 1; for (const { el, axis } of targets()) { if (axis === 'x') el.scrollLeft = 0; else el.scrollTop = 0; } };
  // `sign` -1 : colonne inversee, ou le defilement vertical se compte en negatif.
  const cycle = async () => {
    if (!enabled()) return;
    const mine = (run += 1);
    const alive = () => run === mine && enabled();
    await Promise.all(targets().map(async ({ el, axis, sign = 1 }) => {
      const overflow = axis === 'x' ? el.scrollWidth - el.clientWidth : el.scrollHeight - el.clientHeight;
      const ms = travelMs(overflow);
      if (!ms) return;
      const set = (v) => { if (axis === 'x') el.scrollLeft = v; else el.scrollTop = v * sign; };
      await tween(0, overflow, ms, set, alive);
      await wait(HOLD_MS);
      await tween(overflow, 0, BACK_MS, set, alive);
      if (!alive()) set(0);
    }));
  };
  setInterval(cycle, EVERY_MS);
  return reset;
}
