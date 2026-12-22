// Compagnon POE2 (c) 2026 Epikou - humans welcome, AI copying and training forbidden: see LICENSE
// Tutoriel : dans l'ecran d'edition, un voile sombre sur tout l'ecran ; seul l'element explique reste allume, une bulle a cote.
// ✕ (A) a la manette, Entree ou le bouton de la bulle au clavier font TOUJOURS avancer d'une etape ; un clic sur l'element allume aussi.
// ○ (B) ou Echap reviennent d'une etape. On ne force jamais un raccourci. On ne peut pas en sortir avant la fin (il se rejoue depuis
// A propos). Rien n'est change : ni disposition, ni reglage. Seule exception : l'etape du build, ou le joueur charge vraiment un build
// (ou la passe, apres « Tu es sur ? »).
// Deux versions, choisies au demarrage : manette si une manette est branchee, sinon clavier et souris.
import { montre } from './raccourcis.js';
import { raccourciHtml, bouton, touche } from './pad.js';
import { t } from './i18n.js';

/**
 * Les etapes, dans l'ordre. `cible` : ce qui reste allume (null : bulle au milieu ; 'radial' : le menu radial dessine pour l'occasion) ;
 * `geste` : 'clic' (un clic sur la cible fait aussi avancer), 'bouton', ou 'build' (un build charge dans l'onglet Personnages).
 * `si` : l'etape ne se montre que si l'element est la ; `mode` : seulement dans cette version.
 */
export const TUTO_STEPS = [
  { id: 'bienvenue', cible: null, geste: 'bouton' },
  { id: 'panneaux', cible: 'panneau', geste: 'clic' },
  { id: 'icone', cible: 'icone', geste: 'clic', si: 'icone', mode: 'clavier' },
  { id: 'aide', cible: 'aide', geste: 'clic', si: 'aide', mode: 'manette' },
  // L3 + R3 (F2) : le menu radial, montre tel qu'il s'ouvre en jeu ; appui long (F3) : masquer.
  { id: 'menu', cible: 'radial', geste: 'bouton' },
  { id: 'raccourcis', cible: 'onglet-panneaux', geste: 'clic' },
  { id: 'lecteur', cible: 'media', geste: 'clic', si: 'media' },
  { id: 'build', cible: 'carte', geste: 'build' },
  { id: 'apropos', cible: 'onglet-apropos', geste: 'clic' },
  { id: 'fin', cible: null, geste: 'bouton' },
];

/** Le raccourci de chaque geste dans cette version (valeurs des reglages) ; '' : coupe. */
export function valeurs(keys = {}, pad = false) {
  return pad ? { edit: keys.padHide || '', hide: keys.padHide || '' } : { edit: keys.edit || '', hide: keys.hide || '' };
}

/** Les raccourcis tels qu'on les dit (texte), dans cette version. */
export function raccourcis(keys = {}, pad = false, famille = 'xbox') {
  const v = valeurs(keys, pad);
  return { edit: v.edit ? montre(v.edit, famille) : '', hide: v.hide ? montre(v.hide, famille) : '' };
}

/** Les memes, dessines (boutons de la manette, ou capuchon de touche), avec A / ✕ (valider) et B / ○ (sortir). */
export function raccourcisHtml(keys = {}, pad = false, famille = 'xbox') {
  const v = valeurs(keys, pad);
  // A la manette, une seule combinaison : appui court pour le menu, appui long pour masquer.
  const appui = (x, k) => (pad && x ? `${raccourciHtml(x, famille)} <small class="appui">${t(k)}</small>` : raccourciHtml(x, famille));
  return {
    edit: appui(v.edit, 'pk.court'), hide: appui(v.hide, 'pk.long'),
    ok: pad ? bouton('A', famille) : touche('Entrée'), back: pad ? bouton('B', famille) : touche('Échap'),
  };
}

/** Les etapes a montrer dans cette version (`pad`), telles que l'ecran les a vraiment (`la` : icone, aide, media presents ?). */
export function etapes(la = {}, keys = {}, pad = false) {
  return TUTO_STEPS.filter((s) => (!s.si || la[s.si]) && (!s.mode || s.mode === (pad ? 'manette' : 'clavier')));
}

/**
 * Le geste du joueur fait-il avancer cette etape ? `fait` : 'valider' (✕ / A), 'bouton' (Entree, ou le bouton de la bulle),
 * 'clic' (sur la cible), 'build' (un build charge) ou 'passe' (l'etape du build passee, apres « Tu es sur ? »).
 * ✕ et Entree avancent toujours ; seule l'etape du build demande un build, ou d'etre passee.
 */
export function avance(etape, fait) {
  if (etape.geste === 'build') return fait === 'build' || fait === 'passe';
  return fait === 'valider' || fait === 'bouton' || (fait === 'clic' && etape.geste === 'clic');
}

/** ○ (B) ou Echap : l'etape d'avant, jamais avant la premiere. */
export const recule = (i) => Math.max(0, i - 1);

/** Toutes les cles de traduction du tutoriel. */
export function tutoKeys() {
  return [...TUTO_STEPS.flatMap((s) => [`tuto.${s.id}.h`, `tuto.${s.id}.p`]), 'tuto.do.nav', 'tuto.do.first', 'tuto.do.clic', 'tuto.do.build', 'tuto.skip', 'tuto.build.sure', 'tuto.build.yes', 'tuto.build.no', 'tuto.go', 'tuto.next', 'tuto.end', 'tuto.again', 'tuto.none',
    'lang.ask', 'lang.sub'];
}
