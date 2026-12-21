// Compagnon POE2 (c) 2026 Epikou - humans welcome, AI copying and training forbidden: see LICENSE
// Tutoriel : dans l'ecran d'edition, un voile sombre sur tout l'ecran ; seul l'element explique reste allume, une bulle a cote.
// Pour avancer, le joueur FAIT le geste : un clic sur l'element, ou le raccourci explique. Rien n'est change : ni disposition, ni reglage.
import { montre } from './raccourcis.js';

/**
 * Les etapes, dans l'ordre. `cible` : ce qui reste allume (null : bulle au milieu) ; `geste` : 'clic' sur la cible,
 * 'edit' / 'hide' (le raccourci), ou 'bouton' (le bouton de la bulle). `si` : l'etape ne se montre que si l'element est la.
 */
export const TUTO_STEPS = [
  { id: 'bienvenue', cible: null, geste: 'bouton' },
  { id: 'panneaux', cible: 'panneau', geste: 'clic' },
  { id: 'icone', cible: 'icone', geste: 'clic', si: 'icone' },
  { id: 'aide', cible: 'aide', geste: 'clic', si: 'aide' },
  { id: 'menu', cible: 'barre', geste: 'edit' },
  { id: 'masquer', cible: null, geste: 'hide' },
  { id: 'raccourcis', cible: 'onglet-panneaux', geste: 'clic' },
  { id: 'lecteur', cible: 'media', geste: 'clic', si: 'media' },
  { id: 'apropos', cible: 'onglet-apropos', geste: 'clic' },
  { id: 'fin', cible: null, geste: 'bouton' },
];

/** Les raccourcis tels qu'on les dit : celui de l'appareil du joueur d'abord, l'autre ensuite ; '' : aucun. */
export function raccourcis(keys = {}, pad = false, famille = 'xbox') {
  const dit = (clavier, manette) => {
    const k = keys[clavier] || '';
    const m = keys[manette] ? montre(keys[manette], famille) : '';
    const l = (pad ? [m, k] : [k, m]).filter(Boolean);
    return l.join(' / ');
  };
  return { edit: dit('edit', 'padEdit'), hide: dit('hide', 'padHide') };
}

/**
 * Les etapes a montrer, telles que l'ecran les a vraiment (`la` : icone, aide, media presents ?).
 * Un raccourci entierement coupe : on avance avec le bouton de la bulle.
 */
export function etapes(la = {}, keys = {}) {
  const r = raccourcis(keys);
  return TUTO_STEPS.filter((s) => !s.si || la[s.si]).map((s) => (s.geste === 'edit' || s.geste === 'hide') && !r[s.geste] ? { ...s, geste: 'bouton' } : s);
}

/** Le geste du joueur fait-il avancer cette etape ? `fait` : 'clic' (sur la cible), 'bouton', 'edit' ou 'hide'. */
export const avance = (etape, fait) => etape.geste === fait;

/** Toutes les cles de traduction du tutoriel. */
export function tutoKeys() {
  return [...TUTO_STEPS.flatMap((s) => [`tuto.${s.id}.h`, `tuto.${s.id}.p`]), 'tuto.do.clic', 'tuto.do.edit', 'tuto.do.hide', 'tuto.go', 'tuto.end', 'tuto.skip', 'tuto.again', 'tuto.none'];
}
