// Compagnon POE2 (c) 2026 Epikou - humans welcome, AI copying and training forbidden: see LICENSE
import { describe, it, expect } from 'vitest';
import { DEFAULTS } from '../bridge.js';
import { soundFor } from '../alerts.js';
import { view, store, setIn, addPanel, removePanel, panelIds, PANEL_KEYS } from '../panels.js';
import { lectures, creeMemoire } from '../voice.js';

describe('un son par evenement', () => {
  const S = { svol: 70, evs: { zone: 'carillon', death: 'none' } };
  it('rend le son choisi, rien si « aucun », absent ou volume a zero', () => {
    expect(soundFor('zone', S)).toBe('carillon');
    expect(soundFor('death', S)).toBeNull();
    expect(soundFor('level', S)).toBeNull();
    expect(soundFor('zone', { ...S, svol: 0 })).toBeNull();
  });
  it('par defaut : aucun son, plus d\'interrupteur general', () => {
    expect(Object.values(DEFAULTS.evs).every((v) => v === 'none')).toBe(true);
    expect(DEFAULTS.sound).toBeUndefined();
    expect(DEFAULTS).toMatchObject({ svol: 70, accent: '', voice: true, vvol: { f: 80, h: 80 }, vstory: true, vtown: true, vbonus: true, vadvice: true, panels: [] });
  });
});

describe('plusieurs panneaux', () => {
  const base = { ...structuredClone(DEFAULTS), theme: 'givre' };
  it('le panneau principal lit et ecrit a la racine', () => {
    expect(view(base, 0)).toMatchObject({ mode: 'line', theme: 'givre', panelId: 0 });
    expect(store(base, 0, { ...view(base, 0), mode: 'panel', fs: 20 })).toMatchObject({ mode: 'panel', fs: 20 });
  });
  // un nouveau panneau ne prend qu'une section affichee nulle part : on en libere une de plus que « time »
  const roomy = { ...base, secs: { ...base.secs, lore: false } };
  it('un nouveau panneau : numero libre, format panneau, une seule section', () => {
    const s = addPanel(addPanel(roomy));
    expect(panelIds(s)).toEqual([0, 1, 2]);
    expect(s.panels[0]).toMatchObject({ id: 1, mode: 'panel' });
    expect(Object.values(s.panels[0].secs).filter(Boolean).length).toBe(1);
    for (const k of PANEL_KEYS) expect(s.panels[0][k], k).not.toBeUndefined();
  });
  it('un panneau supplementaire a ses propres reglages de forme, et partage le reste', () => {
    let s = addPanel(base);
    s = setIn(s, 1, 'secs.pts', true);
    s = setIn(s, 1, 'theme', 'vaal');
    expect(s.panels[0].secs.pts).toBe(true);
    expect(s.secs.pts).toBe(DEFAULTS.secs.pts);
    expect(s.theme).toBe('vaal');
    expect(view(s, 1)).toMatchObject({ mode: 'panel', theme: 'vaal', panelId: 1 });
    const back = store(s, 1, { ...view(s, 1), pw: 300, theme: 'sobre' });
    expect(back.panels[0].pw).toBe(300);
    expect(back.pw).toBe(DEFAULTS.pw);
    expect(back.theme).toBe('vaal'); // un panneau n'ecrit que sa forme
  });
  it('supprimer : le numero disparait, les autres restent ; un panneau inconnu retombe sur le principal', () => {
    const s = removePanel(addPanel(addPanel(roomy)), 1);
    expect(panelIds(s)).toEqual([0, 2]);
    expect(view(s, 9).panelId).toBe(0);
    expect(panelIds(removePanel(s, 0))).toEqual([0], 'le suivant prend la place du principal');
  });
  it('un panneau par contenu : quatre panneaux supplementaires au plus avec cinq contenus', () => {
    let s = { ...base, secs: { ...base.secs, miss: false, build: false, pts: false, adv: false, lore: false } };
    for (let i = 0; i < 10; i++) s = addPanel(s);
    expect(s.panels.length).toBe(4);
  });
});

describe('voix du conteur : quoi lire', () => {
  const M = { zones: { g1_2: 'g1_2', g2_3: 'g2_3a' }, villes: { g1_town: 'ville_g1_town' }, bonus: { g1_2: 'bonus_g1_2' }, conseils: { survive: ['conseil_survive_1', 'conseil_survive_2'] } };
  const S = { voice: true, vstory: true, vtown: true, vbonus: true, vadvice: true };
  const snap = (id, extra = {}) => ({ zone: { id }, storyZone: id, tips: [{ kind: 'perm' }], ...extra });
  const voiceFor = (alerts, sn, s, m, rand, memo = creeMemoire()) => lectures(alerts, sn, s, m, memo, Date.now(), rand).map((x) => x.id);
  it('nouvelle zone : le recit puis le bonus', () => expect(voiceFor(['zone', 'first', 'lore'], snap('g1_2'), S, M)).toEqual(['g1_2', 'bonus_g1_2']));
  it('deux zones au meme recit partagent le fichier', () => expect(voiceFor(['zone', 'first', 'lore'], snap('g2_3'), S, M)).toEqual(['g2_3a']));
  it('zone deja visitee, tout entendu : rien', () => {
    const memo = creeMemoire(JSON.stringify({ '': { 'zone:g1_2': 1, 'recit:g1_2': 1, 'bonus:g1_2': 1 } }));
    expect(voiceFor(['zone'], snap('g1_2'), S, M, undefined, memo)).toEqual([]);
  });
  it('premiere arrivee en ville', () => expect(voiceFor(['zone', 'first'], { zone: { id: 'g1_town' }, storyZone: 'g1_1', tips: [] }, S, M)).toEqual(['ville_g1_town']));
  it('conseil : une variante au hasard', () => {
    const sn = snap('g1_2', { advice: { code: 'survive', n: 2 } });
    expect(voiceFor(['death', 'advice'], sn, S, M, () => 0)).toEqual(['conseil_survive_1']);
    expect(voiceFor(['death', 'advice'], sn, S, M, () => 0.99)).toEqual(['conseil_survive_2']);
    expect(voiceFor(['advice'], snap('g1_2', { advice: { code: 'inconnu' } }), S, M)).toEqual([]);
  });
  it('chaque type se coupe, et l\'interrupteur general coupe tout', () => {
    expect(voiceFor(['first', 'lore'], snap('g1_2'), { ...S, vstory: false }, M)).toEqual(['bonus_g1_2']);
    expect(voiceFor(['first', 'lore'], snap('g1_2'), { ...S, vbonus: false }, M)).toEqual(['g1_2']);
    expect(voiceFor(['first', 'lore'], snap('g1_2'), { ...S, voice: false }, M)).toEqual([]);
    expect(voiceFor(['first', 'lore'], snap('g1_2'), S, null)).toEqual([]);
  });
});

describe('corrections de relecture', () => {
  it('enregistrer la forme d\'un panneau ne lui retire pas une section masquee par un doublon', async () => {
    let s = addPanel({ ...structuredClone(DEFAULTS) });
    s = { ...s, secs: { ...s.secs, build: true }, panels: [{ ...s.panels[0], secs: { ...s.panels[0].secs, build: true } }] };
    const C = view(s, 1);
    expect(C.secs.build).toBe(false); // deja montree par le principal
    const back = store(s, 1, { ...C, pw: 333 });
    expect(back.panels[0].secs.build).toBe(true);
    expect(store(s, 1, { ...C, secs: { ...C.secs, time: false, pts: true } }).panels[0].secs).toMatchObject({ pts: true, time: false, build: true });
  });
  it('l\'extrait de voix prend une lecture qui existe, meme sans recit', async () => {
    const { sampleId } = await import('../voice.js');
    expect(sampleId({ zones: {}, villes: { g1_town: 'ville_g1_town' } })).toBe('ville_g1_town');
    expect(sampleId({ zones: { g1_2: 'g1_2' }, villes: { a: 'b' } })).toBe('g1_2');
    expect(sampleId(null)).toBeNull();
  });
});

describe('relire le recit', () => {
  it('le fichier du recit courant, meme si la lecture automatique des recits est coupee', async () => {
    const { storyId } = await import('../voice.js');
    const M = { zones: { g1_2: 'g1_2', g2_3: 'g2_3a' } };
    expect(storyId({ storyZone: 'g2_3' }, M)).toBe('g2_3a');
    expect(storyId({ storyZone: 'g9_9' }, M)).toBeNull();
    expect(storyId(null, M)).toBeNull();
    expect(storyId({ storyZone: 'g1_2' }, null)).toBeNull();
  });
});
