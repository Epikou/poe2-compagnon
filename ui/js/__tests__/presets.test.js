// Compagnon POE2 (c) 2026 Epikou - humans welcome, AI copying and training forbidden: see LICENSE
import { describe, it, expect } from 'vitest';
import { applyPreset, PRESETS } from '../presets.js';
import { DEFAULTS } from '../bridge.js';
import { addPanel, PANEL_KEYS } from '../panels.js';

const freeze = (o) => { if (o && typeof o === 'object') { Object.values(o).forEach(freeze); Object.freeze(o); } return o; };
const ORDER = ['zone', 'miss', 'build', 'skills', 'pts', 'asc', 'adv', 'lore', 'time'];
const on = (secs) => ORDER.filter((s) => secs[s]);
// Un etat bien derange : tout ce qu'un prereglage doit remettre d'aplomb, et ce qu'il ne doit pas toucher.
const messy = () => freeze({
  ...structuredClone(DEFAULTS), theme: 'givre', lang: 'fr', svol: 12, voice: false, vvol: 33, evs: { ...DEFAULTS.evs, zone: 'carillon' }, accent: '#ff0000', fs: 18, scroll: false, hold: 20, peek: 3,
  mode: 'panel', rows: 3, dens: 'full', order: ['time', 'zone', 'lore', 'adv', 'pts', 'build', 'miss'], w: { miss: 300 }, lw: 900, pw: 777, ph: 333, x: 12, y: 34,
  panels: addPanel(addPanel(structuredClone(DEFAULTS))).panels,
});
const KEPT = ['theme', 'lang', 'svol', 'voice', 'vvol', 'evs', 'ev', 'accent', 'fs', 'scroll', 'hold', 'peek', 'bg', 'alpha', 'lock', 'ontop', 'pop', 'details', 'icons', 'autohide', 'advanced', 'tuto', 'buildSource', 'logPath'];

describe('applyPreset', () => {
  it('quatre prereglages', () => expect(PRESETS).toEqual(['discret', 'equilibre', 'complet', 'deux']));

  it('pur : ne modifie pas les reglages recus, et ne touche ni theme, ni sons, ni voix', () => {
    for (const name of PRESETS) {
      const before = messy();
      const out = applyPreset(before, name);
      expect(out).not.toBe(before);
      for (const k of KEPT) expect(out[k], `${name}.${k}`).toEqual(before[k]);
    }
  });

  it('discret : barre compacte, 7 contenus, centre-haut', () => {
    const s = applyPreset(messy(), 'discret');
    expect(s).toMatchObject({ mode: 'line', rows: 1, dens: 'compact', lw: 0, anchor: 'center', vanchor: 'top', x: null, y: null, w: {}, order: ORDER, panels: [] });
    expect(on(s.secs)).toEqual(['zone', 'miss', 'build', 'skills', 'pts', 'asc', 'adv']);
  });
  it('equilibre : la meme barre au cran normal', () => {
    const s = applyPreset(messy(), 'equilibre');
    expect(s).toMatchObject({ mode: 'line', rows: 1, dens: 'normal', lw: 0, anchor: 'center', vanchor: 'top', x: null, y: null, w: {}, order: ORDER, panels: [] });
    expect(on(s.secs)).toEqual(['zone', 'miss', 'build', 'skills', 'pts', 'asc', 'adv']);
  });
  it('complet : panneau etendu, les 9 contenus, droite-milieu', () => {
    const s = applyPreset(messy(), 'complet');
    expect(s).toMatchObject({ mode: 'panel', rows: 1, dens: 'full', pw: 420, ph: 0, anchor: 'right', vanchor: 'center', x: null, y: null, w: {}, order: ORDER, panels: [] });
    expect(on(s.secs)).toEqual(ORDER);
  });
  it('deux : une barre compacte et un seul panneau supplementaire, aucune section en double', () => {
    for (const start of [messy(), freeze(structuredClone(DEFAULTS))]) {
      const s = applyPreset(start, 'deux');
      expect(s).toMatchObject({ mode: 'line', rows: 1, dens: 'compact', lw: 0, anchor: 'center', vanchor: 'top', x: null, y: null, w: {}, order: ORDER });
      expect(on(s.secs)).toEqual(['zone', 'miss', 'adv']);
      expect(s.panels.length).toBe(1);
      const p = s.panels[0];
      expect(p).toMatchObject({ mode: 'panel', rows: 1, dens: 'normal', pw: 300, ph: 0, anchor: 'right', vanchor: 'center', x: null, y: null, w: {}, order: ORDER });
      expect(p.id).toBeGreaterThan(0);
      expect(on(p.secs)).toEqual(['build', 'skills', 'pts', 'asc', 'time']);
      for (const k of PANEL_KEYS) expect(p[k], k).not.toBeUndefined();
      expect(on(s.secs).filter((x) => p.secs[x])).toEqual([]);
    }
  });
  it('deux : reprend le premier panneau existant (meme numero, meme fenetre)', () => {
    const start = messy();
    expect(applyPreset(start, 'deux').panels[0].id).toBe(start.panels[0].id);
  });
  it('nom inconnu : reglages inchanges', () => {
    const before = messy();
    expect(applyPreset(before, 'pirate')).toEqual(before);
  });
  it('appliquer deux fois donne le meme resultat ; revenir a l etat garde restitue tout', () => {
    const before = messy();
    const once = applyPreset(before, 'deux');
    expect(applyPreset(once, 'deux')).toEqual(once);
    // « Annuler » : l'appelant garde simplement l'etat d'avant, que rien n'a modifie
    expect(before).toEqual(messy());
  });
});
