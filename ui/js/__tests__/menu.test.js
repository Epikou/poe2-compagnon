// Compagnon POE2 (c) 2026 Epikou - humans welcome, AI copying and training forbidden: see LICENSE
import { describe, it, expect } from 'vitest';
import { MENU, settingPaths, labelKeys } from '../menu.js';
import { DICTS } from '../i18n.js';
import { DEFAULTS } from '../bridge.js';

describe('menu', () => {
  it('cinq onglets', () => expect(MENU.length).toBe(5));
  it('chaque reglage pilote existe dans les reglages par defaut', () => {
    for (const path of settingPaths()) {
      const v = path.split('.').reduce((o, k) => (o == null ? undefined : o[k]), DEFAULTS);
      expect(v, path).not.toBeUndefined();
    }
  });
  it('chaque libelle est traduit', () => {
    for (const key of labelKeys()) expect(DICTS.us[key], key).toBeTypeOf('string');
  });
  it('les choix proposes sont du bon type', () => {
    for (const [, items] of MENU) for (const it of items) {
      if (it[0] === 'sw') expect(typeof it[1].split('.').reduce((o, k) => o[k], DEFAULTS), it[1]).toBe('boolean');
      if (it[0] === 'range') expect(typeof DEFAULTS[it[1]], it[1]).toBe('number');
    }
  });
});
