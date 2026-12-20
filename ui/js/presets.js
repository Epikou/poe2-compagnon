// Compagnon POE2 (c) 2026 Epikou - humans welcome, AI copying and training forbidden: see LICENSE
// Prereglages d'affichage : ecrivent une fois la forme des panneaux, rien n'est memorise.
// Tout le reste (theme, sons, voix, effets...) n'est jamais touche.
import { addPanel, PANEL_KEYS } from './panels.js';

export const PRESETS = ['discret', 'equilibre', 'complet', 'deux'];
const ORDER = ['zone', 'miss', 'build', 'skills', 'pts', 'asc', 'adv', 'lore', 'time'];
const secs = (on) => Object.fromEntries(ORDER.map((s) => [s, on.includes(s)]));

/** Forme commune a tout panneau regle par un prereglage : ordre commun, place et largeurs remises a zero. */
const shape = (over) => ({ rows: 1, order: [...ORDER], w: {}, x: null, y: null, rw: null, rh: null, ...over });
// Le sens d'ouverture suit le point d'attache : accroche en haut (ou au milieu), on s'ouvre vers le bas.
const BAR = { mode: 'line', lw: 0, anchor: 'center', vanchor: 'top', pdir: 'down' };
const SIDE = { mode: 'panel', ph: 0, anchor: 'right', vanchor: 'center', pdir: 'down' };
const MAIN7 = ['zone', 'miss', 'build', 'skills', 'pts', 'asc', 'adv'];

const MAIN = {
  discret: () => shape({ ...BAR, dens: 'compact', secs: secs(MAIN7) }),
  equilibre: () => shape({ ...BAR, dens: 'normal', secs: secs(MAIN7) }),
  complet: () => shape({ ...SIDE, dens: 'full', pw: 420, secs: secs(ORDER) }),
  deux: () => shape({ ...BAR, dens: 'compact', secs: secs(['zone', 'miss', 'adv']) }),
};

/** Les reglages apres application du prereglage `name`. Fonction pure ; nom inconnu : copie inchangee. */
export function applyPreset(settings, name) {
  const base = structuredClone(settings);
  if (!MAIN[name]) return base;
  const out = { ...base, ...MAIN[name](), panels: [] };
  if (name !== 'deux') return out;
  // Le panneau supplementaire : on reprend le premier s'il existe (meme numero, donc meme fenetre), sinon on le cree.
  const first = (base.panels || [])[0] || addPanel({ ...out, secs: secs(['zone']), panels: [] }).panels[0];
  out.panels = [{ ...first, ...shape({ ...SIDE, dens: 'normal', pw: 300, lw: 0, secs: secs(['build', 'skills', 'pts', 'asc', 'time']) }) }];
  return out;
}

/** Ce qui fait la forme d'un panneau, sans sa place ni sa taille de texte : assez pour reconnaitre un prereglage. */
const SHAPE = ['mode', 'dens', 'rows'];
const sameShape = (a, b) => SHAPE.every((k) => a[k] === b[k]) && ORDER.every((s) => !!a.secs?.[s] === !!b.secs?.[s]);

/** Le prereglage que ces reglages appliquent encore (deplacer ou changer la taille du texte ne le defait pas), ou null. */
export function presetOf(settings) {
  for (const name of PRESETS) {
    const want = applyPreset(settings, name);
    const have = settings.panels || [];
    if (sameShape(settings, want) && have.length === want.panels.length && want.panels.every((p, i) => sameShape(have[i], p))) return name;
  }
  return null;
}

/** La configuration que montrent ces reglages : sa commande et son endroit. */
export const confKey = (settings) => `${settings.input}/${settings.place}`;
/**
 * Essai d'un prereglage depuis le menu. `state` = { undo, settings } ; `undo` garde, pour chaque configuration, la disposition d'avant
 * le PREMIER essai (les suivants ne l'ecrasent pas), jusqu'a l'annulation ou la fermeture du menu.
 */
export function tryPreset(state, name) {
  return { undo: { [confKey(state.settings)]: structuredClone(state.settings), ...state.undo }, settings: applyPreset(state.settings, name) };
}

/** « Annuler » : la disposition gardee pour cette configuration revient (forme du panneau principal et panneaux supplementaires) ; rien d'autre ne change. */
export function undoPreset(state) {
  const { [confKey(state.settings)]: avant, ...undo } = state.undo || {};
  if (!avant) return { undo, settings: state.settings };
  const out = { ...state.settings, panels: structuredClone(avant.panels || []) };
  for (const k of PANEL_KEYS) out[k] = structuredClone(avant[k]);
  return { undo, settings: out };
}
