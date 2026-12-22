// Compagnon POE2 (c) 2026 Epikou - humans welcome, AI copying and training forbidden: see LICENSE
import { describe, it, expect, beforeEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { setLang, t, DICTS } from '../i18n.js';
import { DEFAULTS } from '../bridge.js';
import { viewModel, secHtml, townSkills } from '../sections.js';
import { padFlat, padStart, padNext, padKeep, padIndex, helpHtml, helpKeys, padFamily, helpDens, HELP, GLYPHS, GEAR } from '../pad.js';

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
  it('en jeu : L3 + R3 suivi du rouage (le menu radial), rien d\'autre ; plus de Start + Select', () => {
    expect(HELP.game).toEqual([[['l3', 'r3'], 'gear', 'ph.menu']]);
    const n = helpHtml('game', 'ps', 'normal', DEFAULTS.keys);
    expect(n).toContain(t('ph.menu'));
    expect(n).not.toContain(t('ph.hide'));
    const c = helpHtml('game', 'ps', 'compact', DEFAULTS.keys);
    expect(c.match(/class="hi"/g)).toHaveLength(1);
    expect(c).toContain(GEAR);
    expect(HELP.radial).toBeTruthy();
    for (const l of ['us', 'es', 'fr']) for (const v of Object.values(DICTS[l])) expect(String(v)).not.toMatch(/Start \+ Select/);
  });
  it('un rouage redessine : au trait fin, huit dents regulieres, le meme partout (aide manette, poignee des panneaux)', () => {
    expect(GEAR).toMatch(/^<path d="M[\d. L]+Z" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"\/><circle cx="8" cy="8" r="2.3" fill="none" stroke="currentColor" stroke-width="1.3"\/>$/);
    expect(GEAR.match(/L/g)).toHaveLength(31); // 8 dents x 4 points
    const html = readFileSync('ui/overlay.html', 'utf8');
    expect(html).toContain(`<svg class="gear" viewBox="0 0 16 16">${GEAR}</svg>`);
    expect(html).not.toContain('M6.6 1h2.8');
    expect(readFileSync('ui/js/pad.js', 'utf8')).not.toContain('M6.600 1h2.800');
  });
  it('les symboles suivent la manette, sauf choix du joueur', () => {
    expect([padFamily('ps', 'auto'), padFamily('xbox', 'auto'), padFamily('ps', 'xbox'), padFamily('none', 'ps')]).toEqual(['ps', 'xbox', 'xbox', 'ps']);
    expect(GLYPHS.xbox.l3).toContain('LS');
    expect(GLYPHS.ps.l3).toContain('L3');
  });
  it('chaque contexte a sa densite', () => {
    expect(Object.keys(HELP).map((c) => helpDens(c, DEFAULTS))).toEqual(['compact', 'normal', 'normal', 'normal']);
  });
  it('tous ses textes existent dans les trois langues', () => {
    for (const lang of ['us', 'es', 'fr']) for (const k of helpKeys()) expect(DICTS[lang][k], `${lang} ${k}`).toBeTruthy();
  });
});

describe('infos du build dans les sections existantes', () => {
  const base = { character: { level: 20 }, tips: [], chapters: [] };
  const asc = (offered, due = 1) => ({ due, number: 3, total: 8, name: 'Waking Dream', kind: 'n', stat: 'Grants Skill', offered, undo: true });
  const html = (snap, name, dens, o = {}) => secHtml(name, viewModel({ treeOpen: true, ...base, ...snap }, DEFAULTS), dens, o);
  it('ascendance : proposee apres une epreuve seulement', () => {
    const on = html({ ascend: asc(true) }, 'asc', 'normal').html;
    expect(on).toContain('Waking Dream');
    expect(on).toContain('data-act="asc-done"');
    expect(on).toContain('data-act="asc-no"');
    for (const d of ['compact', 'normal', 'full']) expect(html({ ascend: asc(false) }, 'asc', d).state, d).toBe('hide');
    expect(html({}, 'asc', 'normal').state).toBe('hide');
  });
  it('ascendance : un contenu a part, jamais melange aux points passifs', () => {
    const passive = { number: 1, due: 1, total: 9, name: 'A', kind: 's', stat: '', next: [] };
    for (const offered of [true, false]) for (const d of ['compact', 'normal', 'full']) for (const o of [{}, { open: true }, { bubble: true }, { line: true }]) {
      expect(html({ passive, ascend: asc(offered) }, 'pts', d, o).html, d).not.toContain('Waking Dream');
    }
    expect(html({ passive, ascend: asc(true) }, 'asc', 'full').html).not.toContain('pt-done');
    expect(html({ ascend: asc(true) }, 'pts', 'normal').state).toBe('hide');
  });
  it('ascendance : le nombre de points a placer ; en compact, l\'essentiel seulement', () => {
    expect(html({ ascend: asc(true, 2) }, 'asc', 'normal').html).toContain(t('pts.due', { n: 2 }));
    expect(html({ ascend: asc(true) }, 'asc', 'full').html).toContain(t('d.t.asc'));
    const compact = html({ ascend: asc(true, 2) }, 'asc', 'compact').html;
    expect(compact).toContain('Waking Dream');
    expect(compact).not.toContain('data-act');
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
  it('competences : en ville comme en map, toutes depliees dans chaque densite, en panneau comme en barre', () => {
    for (const town of [true, false]) {
      const there = { skills: sk(5), town };
      const vm = viewModel({ ...base, ...there }, DEFAULTS);
      for (const dens of DENSITIES) {
        expect(html(there, 'skills', dens).html.match(/Loyalty/g), `${town} ${dens}`).toHaveLength(5);
        expect(html(there, 'skills', dens, { line: true }).state, dens).toBe('hide'); // en barre, tout est dans l'encart
        expect(townSkills(vm, { mode: 'line', dens, secs: {} }).match(/Loyalty/g), `${town} ${dens}`).toHaveLength(5);
      }
      expect(townSkills(vm, { mode: 'panel', secs: {} })).toBe('');
      expect(townSkills(vm, { mode: 'line', secs: { skills: false } })).toBe('');
    }
    expect(html({}, 'skills', 'full').state).toBe('hide');
  });
});
