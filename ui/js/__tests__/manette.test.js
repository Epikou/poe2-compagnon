// Compagnon POE2 (c) 2026 Epikou - humans welcome, AI copying and training forbidden: see LICENSE
import { describe, it, expect, beforeEach } from 'vitest';
import { setLang, t, DICTS } from '../i18n.js';
import { DEFAULTS } from '../bridge.js';
import { viewModel, secHtml, townSkills } from '../sections.js';
import { padFlat, padStart, padNext, padKeep, padIndex, helpHtml, helpKeys, padFamily, helpDens, HELP, GLYPHS } from '../pad.js';

beforeEach(() => setLang('fr'));

describe('manette : de bouton en bouton', () => {
  const lists = { 0: { x: 900, y: 10, keys: ['step-done#0', 'menu#0'] }, 2: { x: 20, y: 400, keys: ['voice#0', 'pt-done#0', 'menu#0'] } };
  const flat = padFlat(lists);
  it('parcourt les panneaux de gauche a droite, en boucle', () => {
    expect(flat.map((x) => `${x.id}:${x.key}`)).toEqual(['2:voice#0', '2:pt-done#0', '2:menu#0', '0:step-done#0', '0:menu#0']);
    expect(padNext(flat, flat[2], 1)).toEqual(flat[3]);
    expect(padNext(flat, flat[0], -1)).toEqual(flat[4]);
    expect(padNext([], null, 1)).toBe(null);
  });
  it('commence par le point passif, puis le palier, puis le recit, puis ce qui reste', () => {
    expect(padStart(flat).key).toBe('pt-done#0');
    expect(padStart(flat.filter((x) => x.key !== 'pt-done#0')).key).toBe('step-done#0');
    expect(padStart([{ id: 1, key: 'menu#0' }, { id: 1, key: 'voice#0' }]).key).toBe('voice#0');
    expect(padStart([{ id: 1, key: 'menu#0' }]).key).toBe('menu#0');
  });
  it('garde son bouton quand l\'affichage change, sinon prend celui qui suit', () => {
    expect(padKeep(flat, flat[1], 1)).toBe(flat[1]);
    const less = flat.filter((_, i) => i !== 1);
    expect(padKeep(less, flat[1], padIndex(flat, flat[1]))).toEqual(flat[2]);
    expect(padKeep([], flat[1], 1)).toBe(null);
  });
});

describe('aide manette', () => {
  it('compact : ni signe plus ni texte ; normal : les libelles', () => {
    const compact = helpHtml('game', 'ps', 'compact');
    expect(compact).not.toContain('+<');
    expect(compact).not.toContain(t('ph.menu'));
    expect(helpHtml('ctl', 'ps', 'normal')).toContain('Retour au jeu');
  });
  it('les symboles suivent la manette, sauf choix du joueur', () => {
    expect([padFamily('ps', 'auto'), padFamily('xbox', 'auto'), padFamily('ps', 'xbox'), padFamily('none', 'ps')]).toEqual(['ps', 'xbox', 'xbox', 'ps']);
    expect(GLYPHS.xbox.l3).toContain('LS');
    expect(GLYPHS.ps.l3).toContain('L3');
  });
  it('chaque contexte a sa densite', () => {
    expect(Object.keys(HELP).map((c) => helpDens(c, DEFAULTS))).toEqual(['compact', 'normal', 'normal']);
  });
  it('tous ses textes existent dans les trois langues', () => {
    for (const lang of ['us', 'es', 'fr']) for (const k of helpKeys()) expect(DICTS[lang][k], `${lang} ${k}`).toBeTruthy();
  });
});

describe('infos du build dans les sections existantes', () => {
  const base = { character: { level: 20 }, tips: [], chapters: [] };
  const asc = (offered) => ({ number: 3, total: 8, name: 'Waking Dream', kind: 'n', stat: 'Grants Skill', offered, undo: true });
  const ALWAYS = { ...DEFAULTS, when: { ...DEFAULTS.when, skills: 'both' } };
  const html = (snap, name, dens, o = {}) => secHtml(name, viewModel({ ...base, ...snap }, ALWAYS), dens, o);
  it('ascendance : proposee apres une epreuve seulement', () => {
    const on = html({ ascend: asc(true) }, 'pts', 'normal').html;
    expect(on).toContain('Waking Dream');
    expect(on).toContain('data-act="asc-done"');
    expect(on).toContain('data-act="asc-no"');
    expect(html({ ascend: asc(false) }, 'pts', 'normal').state).toBe('hide');
  });
  it('ascendance : visible en depliant les points passifs', () => {
    const passive = { number: 1, due: 1, total: 9, name: 'A', kind: 's', stat: '', next: [] };
    expect(html({ passive, ascend: asc(false) }, 'pts', 'normal').html).not.toContain('Waking Dream');
    const full = html({ passive, ascend: asc(false) }, 'pts', 'full').html;
    expect(full).toContain('Waking Dream');
    expect(full).not.toContain('asc-no');
  });
  it('point cle : signale, avec son effet', () => {
    const passive = { number: 1, due: 1, total: 9, name: 'Chaos Inoculation', kind: 'k', stat: 'Maximum Life is 1', next: [] };
    const out = html({ passive }, 'pts', 'normal').html;
    expect(out).toContain('Point clé');
    expect(out).toContain('Maximum Life is 1');
  });
  it('recompense de quete : le choix du build sur la meme ligne, ou rien', () => {
    const tip = { kind: 'perm', key: 'g3_4:0', text: { fr: 'Venin' }, reward: { fr: 'antivenin' }, detail: {} };
    expect(html({ tips: [{ ...tip, pick: [{ us: 'x', fr: '+25 % de mana' }] }] }, 'miss', 'normal').html).toContain('ton build prend : +25 % de mana');
    const plain = html({ tips: [tip] }, 'miss', 'normal').html;
    expect(plain).not.toContain('ton build prend');
    expect(plain).toContain('data-key="g3_4:0"');
  });
  const sk = (n) => Array.from({ length: n }, (_, i) => ({ level: 1, name: `Skill ${i + 1}`, supports: ['Loyalty'] }));
  const DENSITIES = ['compact', 'normal', 'full'];
  it('competences : en ville, toutes depliees dans chaque densite, en panneau comme en barre, sans fleche', () => {
    const town = { skills: sk(5), town: true };
    for (const dens of DENSITIES) {
      expect(html(town, 'skills', dens).html.match(/Loyalty/g), dens).toHaveLength(5);
      expect(html(town, 'skills', dens, { line: true }).state, dens).toBe('hide'); // en barre, tout est dans l'encart
      expect(html(town, 'skills', dens).html).not.toContain('data-act="skills"');
    }
    const vm = viewModel({ ...base, ...town }, DEFAULTS);
    expect(townSkills(vm, { mode: 'line', secs: {} }).match(/Loyalty/g)).toHaveLength(5);
    expect(townSkills(vm, { mode: 'panel', secs: {} })).toBe('');
    expect(townSkills(vm, { mode: 'line', secs: { skills: false } })).toBe('');
    expect(html({}, 'skills', 'full').state).toBe('hide');
  });
  it('competences : hors de la ville, une ligne compacte et « +N » ; la liste entiere en depliant', () => {
    const away = { skills: sk(5), town: false };
    for (const dens of DENSITIES) for (const line of [true, false]) {
      const out = line ? townSkills(viewModel({ ...base, ...away }, ALWAYS), { mode: 'line', dens, secs: {} }) : html(away, 'skills', dens).html;
      expect(out, `${dens} ${line}`).toContain('Skill 3');
      expect(out).not.toContain('Skill 4');
      expect(out).toContain('+2<');
    }
    expect(html({ skills: sk(3) }, 'skills', 'normal').html).not.toContain('+');
    expect(html(away, 'skills', 'full', { open: true }).html.match(/Loyalty/g)).toHaveLength(5);
    expect(html(away, 'skills', 'full', { bubble: true }).html.match(/Loyalty/g)).toHaveLength(5);
  });
  it('competences : hors de la ville, la ligne compacte est dans son encart, avec ou sans palier', () => {
    const buildStep = { level: 4, skill: { fr: 'Onde' }, detail: {}, index: 1, count: 2, skills: [] };
    const at = (x) => townSkills(viewModel({ ...base, skills: sk(5), ...x }, ALWAYS), { mode: 'line', secs: {} });
    expect(at({ buildStep })).toContain('+2<');
    expect(at({})).toContain('+2<');
  });
});
