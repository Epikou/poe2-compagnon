// Compagnon POE2 (c) 2026 Epikou - humans welcome, AI copying and training forbidden: see LICENSE
import { describe, it, expect, beforeEach } from 'vitest';
import { setLang, DICTS } from '../i18n.js';
import { DEFAULTS } from '../bridge.js';
import { viewModel, secHtml, townSkills, isHere, SECTIONS } from '../sections.js';
import { nextWhen, WHEN, buildGaps, isNinja, MENU } from '../menu.js';
import { PAD_KEYS, padKeysHtml } from '../pad.js';

beforeEach(() => setLang('fr'));
const skills = [{ level: 1, name: 'Ice Strike', supports: ['Loyalty'] }];
const buildStep = { level: 4, skill: { fr: 'Onde' }, detail: {}, index: 1, count: 2, skills: [] };
const snap = { character: { level: 6 }, tips: [], chapters: [], skills, buildStep, sessionSeconds: 60 };
const vmOf = (town, when) => viewModel({ ...snap, town }, { ...DEFAULTS, when: { ...DEFAULTS.when, ...when } });

describe('contenu : en ville, en map ou les deux', () => {
  it('au depart : les competences en ville, tout le reste partout', () => {
    expect(DEFAULTS.when).toEqual({ ...Object.fromEntries(SECTIONS.map((s) => [s, 'both'])), skills: 'town' });
    expect(vmOf(true).skills).toHaveLength(1);
    expect(vmOf(false).skills).toHaveLength(0);
    expect(townSkills(vmOf(false), { mode: 'line', secs: {} })).toBe('');
  });
  it('regle : ville, map, les deux', () => {
    expect([true, false].map((town) => isHere('zone', town, { when: { zone: 'town' } }))).toEqual([true, false]);
    expect([true, false].map((town) => isHere('zone', town, { when: { zone: 'map' } }))).toEqual([false, true]);
    expect([true, false].map((town) => isHere('zone', town, {}))).toEqual([true, true]);
  });
  it('un contenu qui n\'est pas d\'ici s\'efface, et revient', () => {
    expect(secHtml('time', vmOf(false, { time: 'town' }), 'normal').state).toBe('hide');
    expect(secHtml('time', vmOf(true, { time: 'town' }), 'normal').state).not.toBe('hide');
  });
  it('palier et competences se reglent separement', () => {
    expect(secHtml('skills', vmOf(true, { build: 'map' }), 'normal').html).toContain('Loyalty');
    expect(secHtml('build', vmOf(true, { build: 'map' }), 'normal').state).toBe('hide');
    const onlyStep = secHtml('build', vmOf(false), 'normal').html;
    expect(onlyStep).toContain('Onde');
    expect(secHtml('skills', vmOf(false), 'normal').state).toBe('hide');
    expect(secHtml('build', vmOf(false, { build: 'town' }), 'normal').state).toBe('hide');
  });
  it('le panneau principal ne s\'efface que pour des contenus qu\'il montre', () => {
    const away = (secs) => viewModel({ ...snap, town: false }, { ...DEFAULTS, secs: { ...DEFAULTS.secs, ...secs } }).someAway;
    expect(away({ skills: true })).toBe(true);
    expect(away({ skills: false })).toBe(false);
  });
  it('le bouton passe par ses trois positions, en trois langues', () => {
    expect(nextWhen('both')).toBe('town');
    expect(nextWhen('town')).toBe('map');
    expect(nextWhen('map')).toBe('both');
    for (const l of ['us', 'es', 'fr']) for (const w of WHEN) for (const k of [`when.${w}`, `when.${w}.sub`]) expect(DICTS[l][k], `${l} ${k}`).toBeTruthy();
  });
});

describe('import : le lien poe.ninja d\'abord', () => {
  it('reconnait un lien poe.ninja', () => {
    expect(isNinja('https://poe.ninja/poe2/builds/x/character/a/b')).toBe(true);
    expect(isNinja('eNrtfVtz2zi27l9R')).toBe(false);
  });
  it('dit ce qui manque, seulement si quelque chose manque', () => {
    const full = { steps: 5, passives: 120, ascendancy: 8, skills: 7, quests: 5 };
    expect(buildGaps(full, false)).toEqual([]);
    expect(buildGaps({ ...full, steps: 0, skills: 0, ascendancy: 0, quests: 0 }, false)).toEqual(['skills', 'ascend', 'quests']);
    expect(buildGaps({ ...full, passives: 0 }, false)).toEqual(['tree']);
  });
  it('un personnage poe.ninja encore jeune n\'a pas d\'ascendance : ce n\'est pas un manque', () => {
    expect(buildGaps({ steps: 2, passives: 12, ascendancy: 0, skills: 2, quests: 0 }, true)).toEqual([]);
  });
  it('les textes conseillent le lien, pas le code', () => {
    for (const l of ['us', 'es', 'fr']) for (const k of ['find.hint', 'tuto.build.p']) {
      expect(DICTS[l][k], `${l} ${k}`).toMatch(/link|enlace|lien/i);
      expect(DICTS[l][k]).not.toMatch(/Path of Building/);
    }
  });
});

describe('touches de manette et soutien', () => {
  it('toutes les touches, dont L3 + R3, avec les symboles de la manette', () => {
    expect(PAD_KEYS.map(([keys]) => keys.join('+'))).toEqual(['back+start', 'lr', 'ok', 'no', 'l3+r3']);
    expect(padKeysHtml('ps')).toContain('L3');
    expect(padKeysHtml('xbox')).toContain('RS');
    for (const l of ['us', 'es', 'fr']) for (const [, k] of PAD_KEYS) expect(DICTS[l][k], `${l} ${k}`).toBeTruthy();
  });
  it('le lien Ko-fi est dans « A propos », meme en menu simple', () => {
    const about = MENU.find(([n]) => n === 'tab.about')[1];
    expect(about.find(([k]) => k === 'kofi')).toBeTruthy();
    expect(about.find(([k]) => k === 'kofi').adv).toBeUndefined();
  });
});
