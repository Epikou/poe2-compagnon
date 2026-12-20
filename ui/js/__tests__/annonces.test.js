// Compagnon POE2 (c) 2026 Epikou - humans welcome, AI copying and training forbidden: see LICENSE
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { setLang } from '../i18n.js';
import { DEFAULTS } from '../bridge.js';
import { viewModel } from '../sections.js';
import { lectures, annonces, buildNews, creeMemoire, sectionVoices, knownIds } from '../voice.js';

const S = { voice: true, vstory: true, vtown: true, vbonus: true, vadvice: true, vbuild: true };
const M = {
  bonus: { g1_2: 'bonus_g1_2' }, reste: { g1_2: 'reste_g1_2' }, conseils: { ahead: ['conseil_ahead_1'], aheadtips: ['conseil_aheadtips_1'] },
  annonces: { ascend: ['annonce_ascend_1', 'annonce_ascend_2'], keystone: ['annonce_keystone_1'] },
};
const perm = { kind: 'perm', key: 'g1_2:0' };
const connue = (plus = {}) => creeMemoire(JSON.stringify({ '': { 'zone:g1_2': 1, ...plus } }));
const voiceFor = (alerts, snap, s, m, memo = creeMemoire()) => lectures(alerts, snap, s, m, memo).map((x) => x.id);
const newsIds = (news, s, m, rand) => annonces(news, {}, {}, s, m, creeMemoire(), Date.now(), rand).map((x) => x.id);

describe('« A ne pas rater » a voix haute', () => {
  it('premiere visite : tout ; retour : seulement le bonus permanent qui reste', () => {
    const snap = { zone: { id: 'g1_2' }, tips: [perm, { kind: 'pick' }] };
    expect(voiceFor(['zone', 'first'], snap, S, M)).toEqual(['bonus_g1_2']);
    expect(voiceFor(['zone'], snap, S, M, connue())).toEqual(['reste_g1_2']);
    expect(voiceFor(['zone'], { ...snap, tips: [{ kind: 'pick' }] }, S, M, connue())).toEqual([]);
  });
  it('une zone sans bonus permanent : lue a la premiere visite seulement, et son bouton reste', () => {
    const snap = { zone: { id: 'g1_2' }, tips: [{ kind: 'pick' }] };
    expect(voiceFor(['zone', 'first'], snap, S, M)).toEqual(['bonus_g1_2']);
    expect(voiceFor(['zone'], snap, S, M, connue())).toEqual([]);
    expect(voiceFor(['zone', 'first'], { ...snap, tips: [] }, S, M)).toEqual([]);
    expect(sectionVoices(snap, S, M).miss.play).toEqual(['bonus_g1_2']);
    expect(sectionVoices({ ...snap, tips: [] }, S, M).miss).toBeUndefined();
  });
  it('chaque element a son bouton s il a sa voix ; la lecture de toute la zone les met tous en pause', () => {
    const T = (us, kind = 'pick') => ({ kind, text: { us } });
    const m = { ...M, parts: { g1_2: { A: 'part_g1_2_0', B: 'part_g1_2_3' } } };
    const says = (tips) => sectionVoices({ zone: { id: 'g1_2' }, tips }, S, m);
    const deux = says([T('A', 'perm'), T('B'), T('C')]);
    expect(deux['miss:A']).toEqual({ all: ['part_g1_2_0', 'bonus_g1_2', 'reste_g1_2'], play: ['part_g1_2_0'] });
    expect(deux['miss:B']).toEqual({ all: ['part_g1_2_3', 'bonus_g1_2'], play: ['part_g1_2_3'] });
    expect(deux['miss:C']).toBeUndefined();
    expect(knownIds(['part_g1_2_3', 'part_g9_0'], m)).toEqual(['part_g1_2_3']);
    // zone a un seul element : sa voix est celle de la zone
    expect(sectionVoices({ zone: { id: 'g1_2' }, tips: [T('A')] }, S, M)['miss:A'].play).toEqual(['bonus_g1_2']);
  });
  it('un rappel deja dit il y a peu ne revient pas, et le reglage le coupe', () => {
    const snap = { zone: { id: 'g1_2' }, tips: [perm] };
    const parfois = { ...S, vrep: { vbonus: 'some' } };
    expect(voiceFor(['zone'], snap, parfois, M, connue({ 'bonus:g1_2': Date.now() - 60000 }))).toEqual([]);
    expect(voiceFor(['zone'], snap, parfois, M, connue({ 'bonus:g1_2': Date.now() - 31 * 60000 }))).toEqual(['reste_g1_2']);
    expect(voiceFor(['zone'], snap, { ...S, vbonus: false }, M, connue())).toEqual([]);
  });
  it('« inutile de tout nettoyer » : precise s il reste des choses a ne pas rater, a la voix et a l ecran', () => {
    setLang('fr');
    const snap = (tips) => ({ zone: { id: 'x' }, tips, chapters: [], advice: { code: 'ahead', n: 2 } });
    expect(voiceFor(['advice'], snap([perm]), S, M)).toEqual(['conseil_aheadtips_1']);
    expect(voiceFor(['advice'], snap([]), S, M)).toEqual(['conseil_ahead_1']);
    const tip = { kind: 'pick', text: { fr: 'a' }, reward: { fr: 'b' }, detail: {} };
    expect(viewModel(snap([tip]), DEFAULTS).adv.text).toContain('À ne pas rater');
    expect(viewModel(snap([]), DEFAULTS).adv.text).not.toContain('À ne pas rater');
  });
});

describe('annonces du build', () => {
  const base = { character: { name: 'A', level: 10 }, zone: { id: 'z' }, tips: [], skills: [] };
  const after = (snap) => buildNews(buildNews(null, base).mem, { ...base, ...snap }).news;
  it('rien au premier etat, ni au changement de personnage', () => {
    const full = { ...base, ascend: { offered: true } };
    expect(buildNews(null, full).news).toEqual([]);
    expect(buildNews(buildNews(null, base).mem, { ...full, character: { name: 'B', level: 10 } }).news).toEqual([]);
  });
  it('annonce chaque chose quand elle apparait, une fois', () => {
    expect(after({ ascend: { offered: true } })).toEqual(['ascend']);
    expect(after({ passive: { kind: 'k', due: 1, number: 4, name: 'CI' } })).toEqual(['keystone']);
    expect(after({ passive: { kind: 'k', due: 0, number: 4, name: 'CI' } })).toEqual([]);
    expect(after({ passive: { kind: 'n', due: 1, number: 4, name: 'X' } })).toEqual([]);
    expect(after({ buildStep: { level: 10, index: 2 } })).toEqual(['palier']);
    expect(after({ buildStep: { level: 11, index: 2 } })).toEqual([]);
    // le meme numero dans un autre build n'est pas le meme palier
    const palier = (level, us) => buildNews(null, { ...base, buildStep: { level, index: 6, skill: { us } } }).mem.palier;
    expect(new Set([palier(8, 'Ice Strike'), palier(9, 'Ice Strike'), palier(8, 'Bell')]).size).toBe(3);
    expect(after({ tips: [{ ...perm, pick: [{}] }] })).toEqual(['choice']);
    const on = { ...base, ascend: { offered: true } };
    expect(buildNews(buildNews(null, on).mem, on).news).toEqual([]);
  });
  it('competences : en ville, et seulement une liste jamais annoncee', () => {
    const skills = [{ name: 'Ice Strike', supports: ['Loyalty'] }];
    expect(after({ skills, town: true })).toEqual(['skills']);
    expect(after({ skills })).toEqual([]);
    const m = { annonces: { skills: ['annonce_skills_1'] } };
    const mem = buildNews(null, { ...base, skills, town: true }).mem;
    const dites = (memo, vu = mem) => annonces(['skills'], vu, base, S, m, memo);
    const [une] = dites(creeMemoire());
    const memo = creeMemoire();
    for (const k of une.cles) memo.note('A', k, 1);
    expect(dites(memo)).toEqual([]);
    expect(dites(memo, { ...mem, skills: 'Ice Strike+Autre' })).toHaveLength(1);
  });
  it('une phrase par annonce ; coupees par leur reglage', () => {
    expect(newsIds(['ascend', 'keystone', 'inconnu'], S, M, () => 0.99)).toEqual(['annonce_ascend_2', 'annonce_keystone_1']);
    expect(newsIds(['ascend'], { ...S, vbuild: false }, M)).toEqual([]);
    expect(newsIds(['ascend'], { ...S, voice: false }, M)).toEqual([]);
  });
});

describe('lectures livrees', () => {
  const index = JSON.parse(readFileSync('ui/public/voix/index.json', 'utf8'));
  it('chaque annonce et le conseil precise ont leurs voix', () => {
    for (const k of ['ascend', 'keystone', 'palier', 'skills', 'choice']) expect(index.annonces[k], k).toHaveLength(3);
    expect(index.conseils.aheadtips).toHaveLength(3);
  });
  it('chaque zone qui a des choses a ne pas rater est lue ; chaque bonus permanent a son rappel', () => {
    for (const act of [1, 2, 3, 4]) {
      const { zones } = JSON.parse(readFileSync(`data/acts/act${act}.json`, 'utf8'));
      for (const [id, z] of Object.entries(zones)) {
        if (z.tips?.length) expect(index.bonus[id], id).toBeTruthy();
        if (z.tips?.some((x) => x.kind === 'perm')) expect(index.reste[id], id).toBeTruthy();
      }
    }
  });
});
