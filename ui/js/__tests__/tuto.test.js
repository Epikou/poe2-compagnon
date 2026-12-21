// Compagnon POE2 (c) 2026 Epikou - humans welcome, AI copying and training forbidden: see LICENSE
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { TUTO_STEPS, etapes, avance, raccourcis, tutoKeys } from '../tuto.js';
import { DICTS } from '../i18n.js';
import { DEFAULTS } from '../bridge.js';

const src = (f) => readFileSync(`ui/js/${f}`, 'utf8');

describe('tutoriel a projecteur', () => {
  it('ne montre que ce qui est vraiment a l\'ecran', () => {
    const ids = (la) => etapes(la, DEFAULTS.keys).map((s) => s.id);
    expect(ids({ icone: true })).not.toContain('aide');
    expect(ids({ icone: true })).toContain('icone');
    expect(ids({ aide: true, media: true })).toEqual(expect.arrayContaining(['aide', 'lecteur']));
    expect(ids({ aide: true })).not.toContain('icone');
    expect(ids({})).not.toContain('lecteur');
  });
  it('on avance seulement en faisant le geste : clic sur l\'element, ou le raccourci explique', () => {
    const l = etapes({ icone: true }, DEFAULTS.keys);
    const menu = l.find((s) => s.id === 'menu');
    expect(avance(menu, 'edit')).toBe(true);
    expect(avance(menu, 'clic')).toBe(false);
    expect(avance(l.find((s) => s.id === 'masquer'), 'hide')).toBe(true);
    expect(avance(l.find((s) => s.id === 'panneaux'), 'clic')).toBe(true);
    expect(avance(l.find((s) => s.id === 'panneaux'), 'bouton')).toBe(false);
  });
  it('un raccourci coupe : le bouton de la bulle fait avancer', () => {
    const l = etapes({}, { edit: '', hide: 'F3', padEdit: '', padHide: '' });
    expect(l.find((s) => s.id === 'menu').geste).toBe('bouton');
    expect(l.find((s) => s.id === 'masquer').geste).toBe('hide');
  });
  it('les raccourcis tels que le joueur les a regles, ceux de son appareil d\'abord', () => {
    expect(raccourcis(DEFAULTS.keys, false).edit).toBe('F2 / Menu + View');
    expect(raccourcis(DEFAULTS.keys, true, 'ps').hide).toBe('L3 + R3 / F3');
    expect(raccourcis({ edit: 'F7' }, false).edit).toBe('F7');
  });
  it('textes dans les trois langues, sans changer la disposition', () => {
    for (const k of tutoKeys()) for (const l of ['us', 'es', 'fr']) expect(DICTS[l][k], `${l} ${k}`).toBeTypeOf('string');
    for (const l of ['us', 'es', 'fr']) expect(DICTS[l]['tuto.menu.p']).toContain('{edit}');
    // Rien n'est enregistre d'autre que « vu » ; le tutoriel ne touche ni la disposition ni un reglage.
    const ed = src('edition.js');
    const bloc = ed.slice(ed.indexOf('// ---------- tutoriel ----------'), ed.indexOf('// ---------- habillage'));
    expect(bloc).not.toMatch(/save_settings|edit_save|note\(|diffuse\(|regle\(/);
    expect(bloc).toContain("invoke('tuto_seen')");
    expect(TUTO_STEPS[0].id).toBe('bienvenue');
  });
  it('Fontin : « Celle d\'avant » s\'appelle Compagnon', () => {
    for (const l of ['us', 'es', 'fr']) expect(DICTS[l]['police.avant']).toBe('Compagnon');
  });
  it('lecteur : replie, YouTube, la playlist, et une place par contexte', () => {
    expect(DEFAULTS.media).toMatchObject({ mini: true, src: 'yt', url: 'https://www.youtube.com/watch?v=hYvK824FQK8&list=PLQZuxG28VdTo', up: false, places: {} });
  });
});
