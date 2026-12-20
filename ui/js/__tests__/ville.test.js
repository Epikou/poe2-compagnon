// Compagnon POE2 (c) 2026 Epikou - humans welcome, AI copying and training forbidden: see LICENSE
import { describe, it, expect, beforeEach } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { setLang, DICTS } from '../i18n.js';
import { DEFAULTS } from '../bridge.js';
import { viewModel, secHtml, townSkills, SECTIONS } from '../sections.js';
import { buildGaps, DENS, isNinja, MENU } from '../menu.js';
import { PAD_KEYS, padKeysHtml } from '../pad.js';

beforeEach(() => setLang('fr'));
const skills = [{ level: 1, name: 'Ice Strike', supports: ['Loyalty'] }];
const buildStep = { level: 4, skill: { fr: 'Onde' }, detail: {}, index: 1, count: 2, skills: [] };
const snap = { character: { level: 6 }, tips: [], chapters: [], skills, buildStep, sessionSeconds: 60 };
const asc = { number: 1, total: 8, due: 2, name: 'Waking Dream', kind: 'n', stat: '', offered: true };
const passive = { number: 1, due: 1, total: 9, name: 'A', kind: 's', stat: '', next: [] };
const plein = { ...snap, ascend: asc, passive, advice: { code: 'behind1', n: 1 }, zone: { id: 'z', act: 1, level: 5, names: { fr: 'Ici' }, known: true }, tips: [{ kind: 'perm', key: 'z:0', text: { fr: 'a' }, reward: { fr: 'b' }, detail: {} }] };

describe('la densite decide partout, en ville comme en map', () => {
  it('chaque contenu se montre pareil aux deux endroits, dans chaque densite', () => {
    for (const name of SECTIONS) for (const dens of DENS) for (const o of [{ line: true }, { line: false }, { open: true }, { bubble: true }]) {
      const [ville, map] = [true, false].map((town) => secHtml(name, viewModel({ ...plein, town }, DEFAULTS), dens, o));
      expect(ville, `${name} ${dens}`).toEqual(map);
    }
  });
  it('les competences en barre : les memes aux deux endroits, seul le titre tombe en compact', () => {
    for (const dens of DENS) {
      const [ville, map] = [true, false].map((town) => townSkills(viewModel({ ...plein, town }, DEFAULTS), { mode: 'line', dens, secs: {} }));
      expect(ville).toBe(map);
      expect(ville).toContain('Loyalty');
      expect(ville.includes(DICTS.fr['skills.all']), dens).toBe(dens !== 'compact');
    }
  });
  it('un ancien reglage « ville ou map » ne change plus rien', () => {
    const vieux = { ...DEFAULTS, ['wh' + 'en']: Object.fromEntries(SECTIONS.map((s) => [s, 'town'])) };
    for (const town of [true, false]) expect(viewModel({ ...plein, town }, vieux)).toEqual(viewModel({ ...plein, town }, DEFAULTS));
  });
  it('plus aucune trace de cet ancien reglage dans les ecrans ni dans leurs textes', () => {
    for (const f of readdirSync('ui/js').filter((x) => x.endsWith('.js'))) {
      const code = readFileSync(`ui/js/${f}`, 'utf8');
      expect(code, f).not.toMatch(/\.when\b|['"`]when[.'"`]|\bwhen:\s*\{|isHere|nextWhen|someAway/);
    }
    for (const l of ['us', 'es', 'fr']) expect(Object.keys(DICTS[l]).filter((k) => k.startsWith('when.')), l).toEqual([]);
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
