// Compagnon POE2 (c) 2026 Epikou - humans welcome, AI copying and training forbidden: see LICENSE
// La voix automatique : ce qu'elle lit, a partir de quand, et ce qu'elle garde en memoire.
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { lectures, annonces, creeMemoire, suiviExtrait, RYTHME } from '../voice.js';
import { DEFAULTS } from '../bridge.js';

const M = {
  langs: ['fr', 'us'], zones: { z1: 'recit_z1' }, villes: { v1: 'ville_v1' }, bonus: { z1: 'bonus_z1' }, reste: { z1: 'reste_z1' },
  conseils: { survive: ['c_survive'], behind2: ['c_behind2'], behind1: ['c_behind1'], ahead: ['c_ahead'], aheadtips: ['c_aheadtips'] },
  annonces: { palier: ['a_palier'], keystone: ['a_keystone'], skills: ['a_skills'], ascend: ['a_ascend'], choice: ['a_choice'] },
};
// « Zone trop facile » et les annonces du build sont coupees de base : les essais les remettent pour les entendre.
const S = (plus = {}) => ({ ...structuredClone(DEFAULTS), lang: 'fr', voff: [], vbuild: true, ...plus });
const PERM = [{ kind: 'perm', key: 'z1:0' }];
const etat = (plus = {}) => ({ character: { name: 'Ana', level: 10 }, zone: { id: 'z1' }, storyZone: 'z0', tips: [], skills: [], ...plus });
const T0 = 1800000000000;
const ids = (list) => list.map((x) => x.id);
const dit = (alerts, snap, s, memo = creeMemoire(), now = T0) => ids(lectures(alerts, snap, s, M, memo, now, () => 0));
const annonce = (news, s, memo = creeMemoire(), mem = {}, now = T0) => ids(annonces(news, mem, etat(), s, M, memo, now, () => 0));
const garde = (sujets, who = 'Ana') => creeMemoire(JSON.stringify({ [who]: sujets }));

describe('parties coupees une a une', () => {
  it('a ne pas rater : l\'arrivee et le retour se coupent separement', () => {
    const snap = etat({ tips: PERM });
    const vu = () => garde({ 'zone:z1': 1 });
    expect(dit(['zone'], snap, S())).toEqual(['bonus_z1']);
    expect(dit(['zone'], snap, S({ voff: ['first'] }))).toEqual([]);
    expect(dit(['zone'], snap, S({ voff: ['back'] }))).toEqual(['bonus_z1']);
    expect(dit(['zone'], snap, S(), vu())).toEqual(['reste_z1']);
    expect(dit(['zone'], snap, S({ voff: ['back'] }), vu())).toEqual([]);
    expect(dit(['zone'], snap, S({ voff: ['first'] }), vu())).toEqual(['reste_z1']);
  });
  it('chaque conseil se coupe seul', () => {
    for (const code of ['survive', 'behind2', 'behind1', 'ahead']) {
      const snap = etat({ advice: { code, n: 3 } });
      expect(dit(['advice'], snap, S()), code).toEqual([`c_${code}`]);
      expect(dit(['advice'], snap, S({ voff: [code] })), code).toEqual([]);
      expect(dit(['advice'], snap, S({ voff: ['survive', 'behind2', 'behind1', 'ahead'].filter((x) => x !== code) })), code).toEqual([`c_${code}`]);
    }
  });
  it('chaque annonce du build se coupe seule ; la recompense a choisir suit « A ne pas rater »', () => {
    for (const k of ['palier', 'keystone', 'skills', 'ascend', 'choice']) {
      expect(annonce([k], S()), k).toEqual([`a_${k}`]);
      expect(annonce([k], S({ voff: [k] })), k).toEqual([]);
    }
    expect(annonce(['choice', 'palier'], S({ vbuild: false }))).toEqual(['a_choice']);
    expect(annonce(['choice', 'palier'], S({ vbonus: false }))).toEqual(['a_palier']);
  });
  it('tout son sujet coupe, ou la voix coupee : rien', () => {
    const snap = etat({ storyZone: 'z1', tips: PERM });
    expect(dit(['zone'], snap, S())).toEqual(['recit_z1', 'bonus_z1']);
    expect(dit(['zone'], snap, S({ vstory: false }))).toEqual(['bonus_z1']);
    expect(dit(['zone'], snap, S({ voice: false }))).toEqual([]);
  });
});

describe('« zone trop facile » : a partir de l\'avance choisie', () => {
  const avance = (n, vahead) => dit(['advice'], etat({ advice: { code: 'ahead', n } }), S({ vahead }));
  it('se tait en dessous du seuil, parle des qu\'il est atteint', () => {
    expect(avance(1, 1)).toEqual(['c_ahead']);
    expect(avance(2, 3)).toEqual([]);
    expect(avance(3, 3)).toEqual(['c_ahead']);
    expect(avance(7, 8)).toEqual([]);
    expect(avance(8, 8)).toEqual(['c_ahead']);
  });
  it('le seuil ne touche pas les autres conseils', () => {
    for (const code of ['behind1', 'behind2', 'survive']) expect(dit(['advice'], etat({ advice: { code, n: 1 } }), S({ vahead: 8 })), code).toEqual([`c_${code}`]);
  });
});

describe('repetition', () => {
  const regle = (cat, mode) => S({ vrep: { ...DEFAULTS.vrep, [cat]: mode } });
  const CAS = [
    ['vstory', 'recit:z1', ['lore'], etat({ storyZone: 'z1' }), 'recit_z1'],
    ['vtown', 'ville:v1', ['zone'], etat({ zone: { id: 'v1' } }), 'ville_v1'],
    ['vbonus', 'bonus:z1', ['zone'], etat({ tips: PERM }), 'bonus_z1'],
  ];
  for (const [cat, sujet, alerts, snap, id] of CAS) it(`${cat} : jamais, parfois, toujours`, () => {
    const il = (ms) => garde({ [sujet]: T0 - ms });
    expect(dit(alerts, snap, regle(cat, 'never'))).toEqual([id]);
    expect(dit(alerts, snap, regle(cat, 'never'), il(RYTHME[cat] * 1000))).toEqual([]);
    expect(dit(alerts, snap, regle(cat, 'some'))).toEqual([id]);
    expect(dit(alerts, snap, regle(cat, 'some'), il(RYTHME[cat] - 1000))).toEqual([]);
    expect(dit(alerts, snap, regle(cat, 'some'), il(RYTHME[cat] + 1000))).toEqual([id]);
    expect(dit(alerts, snap, regle(cat, 'always'), il(1))).toEqual([id]);
  });
  it('conseils : « parfois » vaut pour tous ensemble, « jamais » pour ce conseil dans cette zone', () => {
    const snap = etat({ advice: { code: 'behind1', n: 1 } });
    expect(dit(['advice'], snap, regle('vadvice', 'some'), garde({ vadvice: T0 - 60000 }))).toEqual([]);
    expect(dit(['advice'], snap, regle('vadvice', 'some'), garde({ vadvice: T0 - 601000 }))).toEqual(['c_behind1']);
    expect(dit(['advice'], snap, regle('vadvice', 'never'), garde({ vadvice: 1, 'conseil:behind1:z1': 1 }))).toEqual([]);
    expect(dit(['advice'], snap, regle('vadvice', 'never'), garde({ vadvice: 1, 'conseil:behind1:z9': 1 }))).toEqual(['c_behind1']);
  });
  it('annonces : une fois par palier, pas une fois pour toutes', () => {
    const memo = garde({ 'palier:2': 1 });
    expect(annonce(['palier'], S(), memo, { palier: '2' })).toEqual([]);
    expect(annonce(['palier'], S(), memo, { palier: '3' })).toEqual(['a_palier']);
  });
  it('une horloge reculee ne fait pas taire la voix pour toujours', () => {
    expect(dit(['lore'], etat({ storyZone: 'z1' }), regle('vstory', 'some'), garde({ 'recit:z1': T0 + 10 * RYTHME.vstory }))).toEqual(['recit_z1']);
  });
});

describe('memoire', () => {
  it('par personnage : un nouveau personnage reentend tout', () => {
    const memo = garde({ 'recit:z1': 1 }, 'Ana');
    const snap = (name) => etat({ storyZone: 'z1', character: { name, level: 1 } });
    expect(dit(['lore'], snap('Ana'), S(), memo)).toEqual([]);
    expect(dit(['lore'], snap('Bob'), S(), memo)).toEqual(['recit_z1']);
  });
  it('se garde et se relit a l\'identique', () => {
    const memo = creeMemoire();
    memo.note('Ana', 'recit:z1', 12);
    memo.note('__proto__', 'x', 3);
    const relue = creeMemoire(memo.texte());
    expect(relue.quand('Ana', 'recit:z1')).toBe(12);
    expect(relue.quand('Ana', 'recit:z2')).toBe(-Infinity);
    expect(relue.quand('Bob', 'recit:z1')).toBe(-Infinity);
  });
  it('un texte abime ne casse rien, et le bon reste', () => {
    for (const bad of ['', '{', 'null', '3', '[]', '"a"', '{"Ana":null}', '{"Ana":5}', '{"Ana":{"a":"b","c":null}}']) {
      const memo = creeMemoire(bad);
      expect(memo.quand('Ana', 'a'), bad).toBe(-Infinity);
      expect(() => memo.note('Ana', 'a', 1), bad).not.toThrow();
    }
    expect(creeMemoire('{"Ana":{"a":"b","c":7}}').quand('Ana', 'c')).toBe(7);
  });
});

describe('dans la page', () => {
  let joues; let dernier; let boite; let voice;
  const pages = async () => { vi.resetModules(); return import('../voice.js'); };
  const avance = (ms = 1000) => vi.advanceTimersByTimeAsync(ms);
  const arrive = { alerts: ['zone', 'lore'], snap: etat({ storyZone: 'z1', tips: PERM }) };
  beforeEach(async () => {
    vi.useFakeTimers({ now: T0 });
    joues = [];
    boite = new Map();
    vi.stubGlobal('localStorage', { getItem: (k) => boite.get(k) ?? null, setItem: (k, v) => boite.set(k, String(v)), removeItem: (k) => boite.delete(k) });
    vi.stubGlobal('fetch', async () => ({ ok: true, json: async () => M }));
    vi.stubGlobal('Audio', class {
      constructor(src) { this.src = src; this.paused = true; }
      async play() { this.paused = false; joues.push(this.src.split('/').at(-1).replace('.ogg', '')); dernier = this; }
      pause() { this.paused = true; }
    });
    voice = await pages();
  });
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

  it('ce qui a ete entendu est garde, et relu au lancement suivant', async () => {
    voice.garderMemoire();
    await voice.speak(arrive.alerts, arrive.snap, S());
    await avance();
    expect(joues).toEqual(['recit_z1']);
    dernier.onended();
    await avance();
    expect(joues).toEqual(['recit_z1', 'bonus_z1']);
    expect(Object.keys(JSON.parse(boite.get('voix-memo')).Ana).sort()).toEqual(['bonus:z1', 'recit:z1', 'vbonus', 'vstory', 'zone:z1']);
    // l'application redemarre : le recit est deja lu, il ne reste que le rappel (le meme sujet que le bonus, deja dit)
    voice = await pages();
    voice.garderMemoire();
    joues.length = 0;
    await voice.speak(arrive.alerts, arrive.snap, S());
    await avance(5000);
    expect(joues).toEqual([]);
  });
  it('une lecture coupee avant de commencer reste due', async () => {
    voice.garderMemoire();
    await voice.speak(arrive.alerts, arrive.snap, S());
    await avance(); // le recit joue, le bonus attend
    voice.stopVoice();
    const ana = JSON.parse(boite.get('voix-memo')).Ana;
    expect(ana['recit:z1']).toBeTruthy();
    expect(ana['bonus:z1']).toBeUndefined();
  });
  it('« Tout reentendre » vide la memoire, sur le disque aussi', async () => {
    voice.garderMemoire();
    await voice.speak(arrive.alerts, arrive.snap, S());
    await avance();
    voice.stopVoice();
    voice.oublier();
    expect(boite.has('voix-memo')).toBe(false);
    joues.length = 0;
    await voice.speak(arrive.alerts, arrive.snap, S());
    await avance();
    expect(joues).toEqual(['recit_z1']);
  });
  it('une page qui ne joue pas la voix n\'ecrit jamais la memoire', async () => {
    await voice.speak(arrive.alerts, arrive.snap, S());
    await avance();
    voice.oublier();
    expect(boite.size).toBe(0);
    boite.set('voix-memo', '{"Ana":{"x":1}}');
    voice.oublier();
    expect(boite.get('voix-memo')).toBe('{"Ana":{"x":1}}');
  });
  it('memoire abimee ou stockage refuse : la voix parle quand meme', async () => {
    boite.set('voix-memo', '{oups');
    voice.garderMemoire();
    await voice.speak(arrive.alerts, arrive.snap, S());
    await avance();
    expect(joues).toEqual(['recit_z1']);
    const non = () => { throw new Error('refuse'); };
    vi.stubGlobal('localStorage', { getItem: non, setItem: non, removeItem: non });
    voice = await pages();
    voice.garderMemoire();
    joues.length = 0;
    await voice.speak(arrive.alerts, arrive.snap, S());
    await avance();
    expect(joues).toEqual(['recit_z1']);
    expect(() => voice.oublier()).not.toThrow();
  });
  it('un clic sur un bouton ne compte pas comme deja lu', async () => {
    voice.garderMemoire();
    await voice.playList(['recit_z1'], S());
    await avance();
    expect(joues).toEqual(['recit_z1']);
    expect(boite.size).toBe(0);
  });
  it('les annonces du build sont retirees : le palier ne se dit plus', async () => {
    voice.garderMemoire();
    const avant = etat();
    const apres = etat({ buildStep: { level: 10, index: 2 } });
    await voice.tellNews(avant, S());
    await voice.speak(['lore'], etat({ storyZone: 'z1' }), S());
    await avance();
    await voice.tellNews(apres, S());
    await avance();
    expect(joues).toEqual(['recit_z1']);
    dernier.onended();
    await avance();
    expect(joues).toEqual(['recit_z1']);
    await voice.tellNews(avant, S());
    await voice.tellNews(apres, S());
    await avance(3000);
    expect(joues).toEqual(['recit_z1']);
  });

  const heard = () => JSON.parse(boite.get('voix-memo') || '{}');
  const debut = (name, alerts = ['zone', 'first', 'lore']) => [alerts, etat({ storyZone: 'z1', character: { name, level: 1 } })];
  it('un personnage enfin nomme garde ce qu\'il a entendu sans nom ; le suivant repart de rien', async () => {
    voice.garderMemoire();
    await voice.tellNews(debut('')[1], S());
    await voice.speak(...debut(''), S());
    await avance();
    expect(joues).toEqual(['recit_z1']);
    await voice.tellNews(debut('Ana')[1], S());
    expect(heard()['']).toBeUndefined();
    expect(heard().Ana['recit:z1']).toBeTruthy();
    await voice.tellNews(debut('')[1], S());
    await voice.speak(...debut(''), S());
    await avance();
    expect(joues).toEqual(['recit_z1', 'recit_z1']);
  });
  it('une lecture en attente suit le personnage quand il est nomme', async () => {
    voice.garderMemoire();
    await voice.tellNews(debut('')[1], S());
    await voice.speak(...debut(''), S());
    await voice.tellNews(debut('Ana')[1], S());
    await avance();
    expect(heard()['']).toBeUndefined();
    expect(heard().Ana['recit:z1']).toBeTruthy();
  });
  it('personnage recree sous le meme nom : sa premiere visite d\'une zone deja notee remet sa memoire a zero', async () => {
    boite.set('voix-memo', JSON.stringify({ Ana: { 'zone:z1': 1, 'recit:z1': 1, 'recit:z2': 1 }, Bob: { 'recit:z1': 1 } }));
    voice.garderMemoire();
    await voice.speak(...debut('Ana', ['zone', 'lore']), S());
    await avance();
    expect(joues).toEqual([]);
    await voice.speak(...debut('Ana'), S());
    await avance();
    expect(joues).toEqual(['recit_z1']);
    expect(heard().Ana['recit:z2']).toBeUndefined();
    expect(heard().Bob).toEqual({ 'recit:z1': 1 });
  });
  it('« trop facile » : dit quand l\'avance atteint le seuil sans changer de zone, une fois', async () => {
    const av = (n, id = 'z1') => etat({ zone: { id }, advice: { code: 'ahead', n } });
    const s = S({ vahead: 3, vrep: { ...DEFAULTS.vrep, vadvice: 'always' } });
    for (const x of [av(2), av(3), av(4)]) { await voice.tellNews(x, s); await avance(); dernier?.onended?.(); await avance(); }
    expect(joues).toEqual(['c_ahead']);
    // dans une autre zone, l'alerte de l'application s'en charge
    await voice.tellNews(av(2), s);
    await voice.tellNews(av(3, 'z2'), s);
    await avance();
    expect(joues).toEqual(['c_ahead']);
  });
  it('une lecture remplacee avant d\'avoir commence ne touche plus a l\'etat', async () => {
    const etats = [];
    let refuse;
    const Vrai = globalThis.Audio;
    vi.stubGlobal('Audio', class extends Vrai {
      play() { if (!refuse) return new Promise((_, non) => { refuse = non; }); return super.play(); }
    });
    voice.onVoiceState((playing) => etats.push(playing));
    await voice.playList(['recit_z1'], S());
    await voice.playList(['bonus_z1', 'reste_z1'], S());
    refuse(new Error('coupee'));
    await avance(1);
    dernier.pause();
    dernier.onpause();
    expect(etats.at(-1)).toBe(false);
  });
});

describe('extrait lance depuis les reglages', () => {
  it('seul un extrait lance par un clic est coupe a la fermeture', () => {
    const x = suiviExtrait();
    expect(x.ferme('g1_1')).toBe(false); // le recit automatique, meme fichier que l'extrait
    x.lance('g1_1');
    x.etat('autre'); // l'etat d'avant arrive encore
    x.etat('g1_1');
    expect(x.ferme('g1_1')).toBe(true);
    expect(x.ferme('g1_1')).toBe(false);
  });
  it('fini ou remplace, il n\'est plus a nous', () => {
    const x = suiviExtrait();
    for (const apres of [null, 'g1_5']) {
      x.lance('g1_1');
      x.etat('g1_1');
      x.etat(apres);
      x.etat('g1_1');
      expect(x.ferme('g1_1')).toBe(false);
    }
  });
});
