// Compagnon POE2 (c) 2026 Epikou - humans welcome, AI copying and training forbidden: see LICENSE
import { describe, it, expect, beforeEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { setLang } from '../i18n.js';
import { DEFAULTS } from '../bridge.js';
import { viewModel } from '../sections.js';
import { voiceFor, buildNews, newsIds } from '../voice.js';

const S = { voice: true, vstory: true, vtown: true, vbonus: true, vadvice: true, vbuild: true };
const M = {
  bonus: { g1_2: 'bonus_g1_2' }, reste: { g1_2: 'reste_g1_2' }, conseils: { ahead: ['conseil_ahead_1'], aheadtips: ['conseil_aheadtips_1'] },
  annonces: { ascend: ['annonce_ascend_1', 'annonce_ascend_2'], keystone: ['annonce_keystone_1'] },
};
const perm = { kind: 'perm', key: 'g1_2:0' };

describe('« A ne pas rater » a voix haute', () => {
  it('premiere visite : tout ; retour : seulement le bonus permanent qui reste', () => {
    const snap = { zone: { id: 'g1_2' }, tips: [perm, { kind: 'pick' }] };
    expect(voiceFor(['zone', 'first'], snap, S, M)).toEqual(['bonus_g1_2']);
    expect(voiceFor(['zone'], snap, S, M)).toEqual(['reste_g1_2']);
    expect(voiceFor(['zone'], { ...snap, tips: [{ kind: 'pick' }] }, S, M)).toEqual([]);
  });
  it('un rappel deja dit il y a peu ne revient pas, et le reglage le coupe', () => {
    const snap = { zone: { id: 'g1_2' }, tips: [perm] };
    expect(voiceFor(['zone'], snap, S, M, Math.random, () => Date.now() - 60000)).toEqual([]);
    expect(voiceFor(['zone'], snap, { ...S, vbonus: false }, M)).toEqual([]);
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
  const after = (snap, known) => buildNews(buildNews(null, base).mem, { ...base, ...snap }, known).news;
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
    expect(after({ tips: [{ ...perm, pick: [{}] }] })).toEqual(['choice']);
    const on = { ...base, ascend: { offered: true } };
    expect(buildNews(buildNews(null, on).mem, on).news).toEqual([]);
  });
  it('competences : en ville, seulement si la liste a change depuis la derniere annonce', () => {
    const skills = [{ name: 'Ice Strike', supports: ['Loyalty'] }];
    expect(after({ skills, town: true })).toEqual(['skills']);
    expect(after({ skills })).toEqual([]);
    expect(after({ skills, town: true }, 'Ice Strike+Loyalty')).toEqual([]);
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
