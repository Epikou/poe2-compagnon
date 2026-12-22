// Compagnon POE2 (c) 2026 Epikou - humans welcome, AI copying and training forbidden: see LICENSE
// Les raccourcis du compagnon : une touche du clavier (mode edition, masquer) ou deux boutons de la manette.
// Memes regles que l'application (src-tauri/src/settings.rs : key_code, pad_combo).

export const CLAVIER = ['edit', 'hide'];
/** A la manette, une seule combinaison : appui court, le menu radial ; appui long, masquer. */
export const MANETTE = ['padHide'];
/** Les boutons qu'une combinaison peut prendre, dans l'ordre de l'application. */
export const BOUTONS = ['START', 'BACK', 'L3', 'R3', 'LB', 'RB', 'LT', 'RT', 'A', 'B', 'X', 'Y', 'UP', 'DOWN', 'LEFT', 'RIGHT'];
const NOMMEES = { Insert: 'INSERT', Delete: 'DELETE', Home: 'HOME', End: 'END', PageUp: 'PAGEUP', PageDown: 'PAGEDOWN', Pause: 'PAUSE', ScrollLock: 'SCROLLLOCK' };

/** La touche d'un appui, telle que l'application la lit ; null : pas une touche qu'elle sait suivre. */
export function nomTouche(ev) {
  if (/^F([1-9]|1\d|2[0-4])$/.test(ev.key)) return ev.key;
  if (/^Key[A-Z]$/.test(ev.code || '') && /^[a-z]$/i.test(ev.key)) return ev.key.toUpperCase();
  if (/^Digit[0-9]$/.test(ev.code || '')) return ev.code.slice(5);
  return NOMMEES[ev.key] || null;
}

/** Deux boutons tenus : la combinaison, dans l'ordre de l'application ; sinon null. */
export function combinaison(tenus) {
  const l = BOUTONS.filter((b) => tenus.includes(b));
  return l.length >= 2 ? `${l[0]}+${l[1]}` : null;
}

/** Le raccourci deja pris par cette valeur (un autre que `cle`, du meme appareil) ; null : libre. */
export function doublon(keys, cle, valeur) {
  if (!valeur) return null;
  const meme = CLAVIER.includes(cle) ? CLAVIER : MANETTE;
  return meme.find((k) => k !== cle && keys?.[k] === valeur) || null;
}

const PS = { START: 'Options', BACK: 'Create', LB: 'L1', RB: 'R1', LT: 'L2', RT: 'R2', A: '✕', B: '○', X: '□', Y: '△' };
const XBOX = { START: 'Menu', BACK: 'View', LB: 'LB', RB: 'RB', LT: 'LT', RT: 'RT', A: 'A', B: 'B', X: 'X', Y: 'Y' };
const FLECHES = { UP: '↑', DOWN: '↓', LEFT: '←', RIGHT: '→' };
/** Ce qu'on lit sur la manette du joueur. */
export const nomBouton = (b, famille) => (famille === 'ps' ? PS : XBOX)[b] || FLECHES[b] || b;
/** Un raccourci tel qu'on l'affiche. */
export const montre = (valeur, famille) => (valeur.includes('+') ? valeur.split('+').map((b) => nomBouton(b, famille)).join(' + ') : valeur);
