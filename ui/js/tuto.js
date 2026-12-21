// Compagnon POE2 (c) 2026 Epikou - humans welcome, AI copying and training forbidden: see LICENSE
// Tutoriel : dans l'ecran d'edition, un voile sombre sur tout l'ecran ; seul l'element explique reste allume, une bulle a cote.
// Pour avancer, le joueur FAIT le geste : un clic sur l'element (A / ✕ a la manette), ou le raccourci explique. On ne peut pas en sortir
// avant la fin (il se rejoue depuis A propos). Rien n'est change : ni disposition, ni reglage.
// Deux versions, choisies au demarrage : manette si une manette est branchee, sinon clavier et souris.
import { montre } from './raccourcis.js';
import { raccourciHtml, bouton, touche } from './pad.js';

/**
 * Les etapes, dans l'ordre. `cible` : ce qui reste allume (null : bulle au milieu) ; `geste` : 'clic' sur la cible,
 * 'edit' / 'hide' (le raccourci), ou 'bouton' (le bouton de la bulle). `si` : l'etape ne se montre que si l'element est la ;
 * `mode` : seulement dans cette version.
 */
export const TUTO_STEPS = [
  { id: 'bienvenue', cible: null, geste: 'bouton' },
  { id: 'panneaux', cible: 'panneau', geste: 'clic' },
  { id: 'icone', cible: 'icone', geste: 'clic', si: 'icone', mode: 'clavier' },
  { id: 'aide', cible: 'aide', geste: 'clic', si: 'aide', mode: 'manette' },
  { id: 'menu', cible: 'barre', geste: 'edit' },
  { id: 'masquer', cible: null, geste: 'hide' },
  { id: 'raccourcis', cible: 'onglet-panneaux', geste: 'clic' },
  { id: 'lecteur', cible: 'media', geste: 'clic', si: 'media' },
  { id: 'apropos', cible: 'onglet-apropos', geste: 'clic' },
  { id: 'fin', cible: null, geste: 'bouton' },
];

/** Le raccourci de chaque geste dans cette version (valeurs des reglages) ; '' : coupe. */
export function valeurs(keys = {}, pad = false) {
  return pad ? { edit: keys.padEdit || '', hide: keys.padHide || '' } : { edit: keys.edit || '', hide: keys.hide || '' };
}

/** Les raccourcis tels qu'on les dit (texte), dans cette version. */
export function raccourcis(keys = {}, pad = false, famille = 'xbox') {
  const v = valeurs(keys, pad);
  return { edit: v.edit ? montre(v.edit, famille) : '', hide: v.hide ? montre(v.hide, famille) : '' };
}

/** Les memes, dessines (boutons de la manette, ou capuchon de touche), avec A / ✕ (valider) et B / ○ (sortir). */
export function raccourcisHtml(keys = {}, pad = false, famille = 'xbox') {
  const v = valeurs(keys, pad);
  return {
    edit: raccourciHtml(v.edit, famille), hide: raccourciHtml(v.hide, famille),
    ok: pad ? bouton('A', famille) : touche('Entrée'), back: pad ? bouton('B', famille) : touche('Échap'),
  };
}

/**
 * Les etapes a montrer dans cette version (`pad`), telles que l'ecran les a vraiment (`la` : icone, aide, media presents ?).
 * Un raccourci coupe : on avance avec le bouton de la bulle.
 */
export function etapes(la = {}, keys = {}, pad = false) {
  const v = valeurs(keys, pad);
  return TUTO_STEPS
    .filter((s) => (!s.si || la[s.si]) && (!s.mode || s.mode === (pad ? 'manette' : 'clavier')))
    .map((s) => ((s.geste === 'edit' || s.geste === 'hide') && !v[s.geste] ? { ...s, geste: 'bouton' } : s));
}

/**
 * Le geste du joueur fait-il avancer cette etape ? `fait` : 'clic' (sur la cible), 'bouton', 'valider' (A / ✕), 'edit' ou 'hide'.
 * A la manette, A / ✕ vaut le clic sur l'element allume et le bouton de la bulle.
 */
export function avance(etape, fait, pad = false) {
  if (etape.geste === fait) return true;
  return pad && fait === 'valider' && (etape.geste === 'clic' || etape.geste === 'bouton');
}

/** Toutes les cles de traduction du tutoriel. */
export function tutoKeys() {
  return [...TUTO_STEPS.flatMap((s) => [`tuto.${s.id}.h`, `tuto.${s.id}.p`]), 'tuto.do.clic', 'tuto.do.ok', 'tuto.do.edit', 'tuto.do.hide', 'tuto.go', 'tuto.end', 'tuto.again', 'tuto.none',
    'lang.ask', 'lang.sub'];
}
