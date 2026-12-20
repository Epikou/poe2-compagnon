// Compagnon POE2 (c) 2026 Epikou - humans welcome, AI copying and training forbidden: see LICENSE
// Reaction visuelle a chaque evenement, selon le choix de l'utilisateur : none | hl | flash.

import { play } from './sound.js';

/** Evenement -> section mise en avant, couleur, delai (ms). Meme table que la maquette. */
export const TABLE = {
  zone: { sec: 'zone', kind: 'gold', delay: 0 },
  perm: { sec: 'miss', kind: 'gold', delay: 350 },
  under: { sec: 'zone', kind: 'red', delay: 500 },
  advice: { sec: 'adv', kind: 'gold', delay: 700 },
  lore: { sec: 'lore', kind: 'gold', delay: 900 },
  level: { sec: 'zone', kind: 'gold', delay: 0 },
  palier: { sec: 'build', kind: 'gold', delay: 200 },
  death: { sec: 'time', kind: 'red', delay: 0 },
};

/** Ce qu'il faut faire pour une alerte : rien, surbrillance, ou eclair (jamais d'eclair si les effets sont coupes). */
export function reaction(alert, settings) {
  const row = TABLE[alert];
  const mode = settings.ev?.[alert] || 'none';
  if (!row || mode === 'none' || (mode === 'flash' && !settings.fx)) return null;
  // La section duree est souvent masquee : la mort se signale alors sur la zone.
  const sec = row.sec === 'time' && !settings.secs?.time ? 'zone' : row.sec;
  return { sec, kind: row.kind, delay: row.delay, flash: mode === 'flash' };
}

/** Le son choisi pour cet evenement, ou rien (« aucun », ou volume a zero). */
export function soundFor(alert, settings) {
  const name = settings.evs?.[alert];
  return name && name !== 'none' && (settings.svol ?? 70) > 0 ? name : null;
}

const replay = (el, c) => { if (!el) return; el.classList.remove(c); void el.offsetWidth; el.classList.add(c); };
export function trigger(alerts, settings, win, level) {
  const sec = (n) => win.querySelector(`[data-sec=${n}]`);
  const flash = win.querySelector('.flash');
  if (alerts.includes('zone') && settings.fx && settings.trans) ['zone', 'miss', 'build', 'pts', 'asc', 'adv', ...(alerts.includes('lore') ? ['lore'] : [])].forEach((n) => replay(sec(n), 'swap'));
  if (alerts.includes('level') && settings.fx) {
    replay(win.querySelector('.lv'), 'lvup');
    // Nouveau niveau : un nouveau point passif a prendre.
    replay(sec('pts'), 'hl');
    if (settings.toast && settings.mode !== 'line' && level != null) { const toast = win.querySelector('.toast'); toast.textContent = level; replay(toast, 'on'); }
  }
  for (const alert of alerts) {
    const r = reaction(alert, settings);
    const row = TABLE[alert];
    // Le son ne depend pas de la reaction visuelle : chacun se regle a part.
    const sound = row && soundFor(alert, settings);
    if (sound) setTimeout(() => play(sound, row.kind === 'red', (settings.svol ?? 70) / 100), row.delay);
    if (!r) continue;
    setTimeout(() => {
      if (r.flash) { flash.className = 'flash'; void flash.offsetWidth; flash.className = `flash ${r.kind}`; }
      replay(sec(r.sec), r.kind === 'red' ? 'hl-bad' : 'hl');
      if (alert === 'death' && r.flash) replay(win, 'shake');
    }, r.delay);
  }
}
