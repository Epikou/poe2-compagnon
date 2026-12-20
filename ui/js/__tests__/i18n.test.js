// Compagnon POE2 (c) 2026 Epikou - humans welcome, AI copying and training forbidden: see LICENSE
import { describe, it, expect, beforeEach } from 'vitest';
import { setLang, t, pick, DICTS } from '../i18n.js';

describe('pick', () => {
  it('prend la langue courante', () => {
    setLang('fr');
    expect(pick({ us: 'Clearfell', fr: 'La Clairière' })).toBe('La Clairière');
  });
  it('retombe sur le nom du journal, puis sur us', () => {
    setLang('es');
    expect(pick({ us: 'Clearfell', fr: 'La Clairière' }, 'El Claro')).toBe('El Claro');
    expect(pick({ us: 'Clearfell', fr: 'La Clairière' })).toBe('Clearfell');
  });
  it('retombe sur la premiere valeur, et supporte le vide', () => {
    setLang('us');
    expect(pick({ fr: 'Seul' })).toBe('Seul');
    expect(pick({})).toBe('');
    expect(pick(undefined)).toBe('');
  });
});

describe('t', () => {
  beforeEach(() => setLang('us'));
  it('remplace les parametres', () => {
    expect(t('adv.behind2', { n: 3 })).toContain('3');
    expect(t('adv.behind2', { n: 3 })).not.toContain('{n}');
  });
  it('cle absente en es -> us ; absente partout -> la cle', () => {
    setLang('es');
    const saved = DICTS.es['miss.none'];
    delete DICTS.es['miss.none'];
    expect(t('miss.none')).toBe(DICTS.us['miss.none']);
    DICTS.es['miss.none'] = saved;
    expect(t('cle.inexistante')).toBe('cle.inexistante');
  });
  it('langue inconnue -> us', () => {
    setLang('de');
    expect(t('miss.none')).toBe(DICTS.us['miss.none']);
  });
});

describe('fichiers de langue', () => {
  it('every key exists in the three languages', () => {
    const keys = (d) => Object.keys(d).sort();
    expect(keys(DICTS.es)).toEqual(keys(DICTS.us));
    expect(keys(DICTS.fr)).toEqual(keys(DICTS.us));
    for (const d of Object.values(DICTS)) for (const v of Object.values(d)) expect(typeof v === 'string' && v.length > 0).toBe(true);
  });
});
