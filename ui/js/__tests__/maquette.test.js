// Compagnon POE2 (c) 2026 Epikou - humans welcome, AI copying and training forbidden: see LICENSE
import { describe, it, expect, beforeEach } from 'vitest';
import { setLang, DICTS } from '../i18n.js';
import { DEFAULTS } from '../bridge.js';
import { viewModel, secHtml, townSkills, SECTIONS } from '../sections.js';
import { MENU, SECS, COLORS, disabledWhy, labelKeys, toggleSection } from '../menu.js';
import { look, contrast } from '../look.js';
import { voiceFor, newsIds, speaks } from '../voice.js';
import { TUTO_STEPS, tutoKeys } from '../tuto.js';

beforeEach(() => setLang('fr'));
const snap = { character: { level: 6 }, tips: [], chapters: [], town: true, skills: [{ level: 1, name: 'Ice Strike', supports: ['Loyalty'] }],
  buildStep: { level: 4, skill: { fr: 'Onde' }, detail: {}, index: 1, count: 2, skills: [] } };
const vm = viewModel(snap, DEFAULTS);

describe('« Palier » et « Mes competences » : deux contenus distincts', () => {
  it('huit contenus, les competences juste apres le palier', () => {
    expect(SECTIONS).toEqual(['zone', 'miss', 'build', 'skills', 'pts', 'adv', 'lore', 'time']);
    expect(DEFAULTS.order).toEqual(SECTIONS);
    expect(DICTS.fr['sec.build']).toBe('Palier');
    expect(DICTS.fr[SECS.skills[0]]).toBe('Mes compétences');
  });
  it('en panneau, chacun ne montre que le sien', () => {
    for (const d of ['compact', 'normal', 'full']) {
      expect(secHtml('build', vm, d).html, d).not.toContain('Ice Strike');
      expect(secHtml('skills', vm, d).html, d).toContain('Loyalty');
      expect(secHtml('skills', vm, d).html, d).not.toContain('Onde');
    }
  });
  it('en barre, le titre et la liste sont dans le meme encart ; le compact se passe du titre', () => {
    const at = (dens, secs = {}) => townSkills(vm, { mode: 'line', dens, secs });
    for (const d of ['normal', 'full']) { expect(at(d)).toContain('Mes compétences'); expect(at(d)).toContain('Loyalty'); }
    expect(at('compact')).not.toContain('Mes compétences');
    expect(at('compact')).toContain('Loyalty');
    expect(secHtml('skills', vm, 'normal', { line: true }).state).toBe('hide');
  });
  it('l\'un se coupe sans l\'autre', () => {
    const line = (secs) => townSkills(vm, { mode: 'line', dens: 'normal', secs });
    expect(line({ build: false })).toContain('Loyalty');
    expect(line({ skills: false })).toBe('');
    expect(toggleSection(DEFAULTS, 0, 'skills', false).secs).toMatchObject({ build: true, skills: false });
  });
  it('chaque contenu a sa petite explication, en trois langues', () => {
    for (const s of SECTIONS) { expect(SECS[s], s).toHaveLength(2); for (const l of ['us', 'es', 'fr']) expect(DICTS[l][SECS[s][1]], `${l} ${s}`).toBeTruthy(); }
  });
});

describe('une couleur par element', () => {
  it('cinq couleurs propres, reglables dans Apparence', () => {
    expect(COLORS).toEqual(['cTitle', 'cLevel', 'cPlay', 'cTime', 'cMore']);
    const lookTab = MENU.find(([n]) => n === 'tab.look')[1].filter(([k]) => k === 'color').map(([, p]) => p);
    for (const c of ['accent', ...COLORS]) { expect(lookTab).toContain(c); expect(DEFAULTS[c]).toBe(''); }
  });
  it('changer l\'accent ne change plus les titres ; changer une couleur ne change qu\'elle', () => {
    const base = look(DEFAULTS).vars;
    const acc = look({ ...DEFAULTS, accent: '#ff40c0' }).vars;
    expect(acc['--accent-user']).not.toBe(base['--accent-user']);
    for (const k of ['--k-title', '--k-level', '--k-play', '--k-more']) expect(acc[k], k).toBe(base[k]);
    const play = look({ ...DEFAULTS, cPlay: '#40ff40' }).vars;
    expect(play['--k-play']).not.toBe(base['--k-play']);
    expect(play['--k-title']).toBe(base['--k-title']);
    expect(base['--k-time']).toBeUndefined();
    expect(look({ ...DEFAULTS, cTime: '#c9a0e0' }).vars['--k-time']).toBeTruthy();
  });
  it('une couleur illisible est eclaircie ou foncee juste assez', () => {
    const l = look({ ...DEFAULTS, cLevel: '#605d58' });
    for (const bg of l.range) expect(contrast(l.vars['--k-level'], bg)).toBeGreaterThanOrEqual(4.45);
    expect(l.adjusted).toContain('cLevel');
  });
});

describe('la voix n\'existe qu\'en francais', () => {
  const m = { lang: 'fr', zones: { z: 'z' }, annonces: { palier: ['a'] } };
  const s = { storyZone: 'z', zone: { id: 'z' } };
  it('muette dans une autre langue, sans toucher au reglage', () => {
    for (const lang of ['us', 'es']) {
      const C = { ...DEFAULTS, lang };
      expect(speaks(C, m)).toBe(false);
      expect(voiceFor(['lore'], s, C, m)).toEqual([]);
      expect(newsIds(['palier'], C, m)).toEqual([]);
      expect(C.voice).toBe(true);
    }
    expect(voiceFor(['lore'], s, { ...DEFAULTS, lang: 'fr' }, m)).toEqual(['z']);
  });
  it('le menu grise la voix et dit pourquoi', () => {
    const it0 = MENU.find(([n]) => n === 'tab.sound')[1].find(([k, p]) => k === 'sw' && p === 'voice');
    expect(disabledWhy(it0, DEFAULTS, DEFAULTS)).toBe('voice.hint');
    expect(disabledWhy(it0, { ...DEFAULTS, lang: 'fr' }, { ...DEFAULTS, lang: 'fr' })).toBeNull();
    expect(labelKeys()).toContain('voice.hint');
  });
});

describe('tutoriel : panneaux, voix et recit', () => {
  it('sept ecrans', () => {
    expect(TUTO_STEPS).toEqual(['welcome', 'layout', 'panels', 'menu', 'voice', 'pad', 'build']);
    for (const k of tutoKeys()) for (const l of ['us', 'es', 'fr']) expect(DICTS[l][k], `${l} ${k}`).toBeTypeOf('string');
  });
});
