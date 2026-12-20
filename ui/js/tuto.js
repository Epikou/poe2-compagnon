// Compagnon POE2 (c) 2026 Epikou - humans welcome, AI copying and training forbidden: see LICENSE
// Tutoriel du premier lancement : sept ecrans courts.

import { PAD_KEYS } from './pad.js';

export const TUTO_STEPS = ['welcome', 'layout', 'panels', 'menu', 'voice', 'pad', 'build'];

/** Toutes les cles de traduction du tutoriel. */
export function tutoKeys() {
  return ['tuto.title', ...TUTO_STEPS.flatMap((s) => [`tuto.${s}.h`, `tuto.${s}.p`]), 'tuto.build.site', 'tuto.voice.play', 'tuto.voice.stop', 'tuto.voice.lore', 'tuto.panels.add', 'tuto.panels.add.sub', 'tuto.panels.mode.sub', 'tuto.panels.dir.sub', 'tuto.panels.less', 'tuto.panels.hover', 'voice.hint', 'voice.ok', 'kofi.h', 'kofi.p', 'kofi.go', ...PAD_KEYS.map(([, k]) => k), 'tuto.next', 'tuto.back', 'tuto.done', 'tuto.skip', 'tuto.again'];
}
