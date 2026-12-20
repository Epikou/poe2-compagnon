// Compagnon POE2 (c) 2026 Epikou - humans welcome, AI copying and training forbidden: see LICENSE
// Theme « Exile » par defaut, couleur de fenetre respectee, lecture de l'histoire par chapitre et par acte, surbrillance d'un panneau.
import { describe, it, expect, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { THEME, TEXTURES, LOOK_VARS, look, contrast, themePatch } from '../look.js';
import { DEFAULTS } from '../bridge.js';
import { DICTS } from '../i18n.js';
import { chapterVoice, actOf, storyActs, knownIds, storyButtons, hostVoice } from '../voice.js';
import { focusTarget, labelKeys } from '../menu.js';

const base = () => structuredClone(DEFAULTS);
const lk = (over, opts) => look({ ...base(), ...over }, opts);
const worst = (c, range) => Math.min(...range.map((e) => contrast(c, e)));

describe('theme Exile : les valeurs du client', () => {
  it('accent 155 152 146, fenetre 96 93 88, fond muraille, cadre tresse', () => {
    expect(THEME.exile).toMatchObject({ accent: '#9b9892', fond: '#605d58', bg: 'muraille', frame: 'tresse' });
  });
  it('installation neuve : Exile, muraille, tresse, texture a 100, aucune transparence, couleurs du theme', () => {
    expect(DEFAULTS).toMatchObject({ theme: 'exile', bg: 'muraille', frame: 'tresse', texo: 100, alpha: 100, plain: '', accent: '' });
  });
  it('choisir un theme pose tout son ensemble : fond, cadre, accent et fenetre du theme', () => {
    expect(themePatch('exile')).toEqual({ theme: 'exile', bg: 'muraille', frame: 'tresse', accent: '', plain: '' });
    expect(themePatch('givre')).toEqual({ theme: 'givre', bg: 'ardoise', frame: 'tresse', accent: '', plain: '' });
    expect({ ...base(), accent: '#ff0000', plain: '#00ff00', ...themePatch(DEFAULTS.theme) }).toEqual(base());
  });
  it('la feuille des jetons porte la fenetre et l\'accent du theme', () => {
    const css = readFileSync(new URL('../../css/jetons.css', import.meta.url), 'utf8');
    expect(css).toMatch(/\[data-theme=exile\]\{--t-fond:#605d58;--t-accent:#9b9892;/);
  });
  it('la fenetre du theme s\'affiche telle quelle ; texte a 7:1, secondaire et accent a 4,5:1 sur le fond reel (barre et reglages)', () => {
    for (const opts of [undefined, { menu: true }]) {
      const l = lk({}, opts);
      expect(l.vars['--win-user']).toBeUndefined(); // --t-fond (#605d58) reste la teinte
      expect(l.light).toBe(false);
      expect(l.note).toBeNull();
      expect(worst(l.vars['--text'] || THEME.exile.text, l.range)).toBeGreaterThanOrEqual(7);
      expect(worst(l.vars['--dim'] || THEME.exile.dim, l.range)).toBeGreaterThanOrEqual(4.5);
      expect(worst(l.vars['--accent-user'], l.range)).toBeGreaterThanOrEqual(4.5);
      for (const k of ['good', 'bad', 'mid']) expect(worst(l.vars[`--${k}`] || THEME.exile[k], l.range), k).toBeGreaterThanOrEqual(4.5);
    }
  });
  it('l\'accent du client ne passe pas sur ce fond : eclairci du minimum, meme teinte, et le menu le sait', () => {
    const l = lk({});
    const shown = l.vars['--accent-user'];
    expect(shown).not.toBe('#9b9892');
    expect(l.accentNote).toBe(true);
    expect(worst(shown, l.range)).toBeLessThan(4.8);
    expect(l.vars['--on-accent']).toBe('#140d06');
  });
  it('les surfaces pleines (bulle, cartes) ne depassent jamais ce que le texte supporte', () => {
    const l = lk({});
    const surface = l.vars['--surface'];
    expect(surface).toMatch(/^#[0-9a-f]{6}$/);
    expect(contrast(l.vars['--text'] || THEME.exile.text, surface)).toBeGreaterThanOrEqual(7);
    expect(LOOK_VARS).toContain('--surface');
  });
});

describe('couleur de fenetre choisie : jamais retouchee', () => {
  const GRID = ['#000000', '#0d1830', '#3a0a0a', '#404040', '#595959', '#605d58', '#6b4a2a', '#808080', '#2a6b8a', '#959595', '#a0a0a0', '#b0b0b0', '#c04040', '#40c040', '#f0e6c8', '#ffffff', '#ffff00', '#7f3fbf'];
  it('la teinte posee est exactement celle choisie, sur tous les fonds et tous les themes', () => {
    for (const plain of GRID) for (const bg of ['none', ...TEXTURES]) for (const theme of Object.keys(THEME)) {
      expect(lk({ plain, bg, theme }).vars['--win-user'], `${plain} ${bg} ${theme}`).toBe(plain);
    }
  });
  it('c\'est le texte qui s\'adapte : 7:1 quand un texte peut l\'atteindre, sinon le plus lisible possible (blanc ou noir) et un halo', () => {
    for (const plain of GRID) for (const bg of ['none', ...TEXTURES]) for (const theme of ['reliquaire', 'exile', 'sobre']) {
      const l = lk({ plain, bg, theme });
      const where = `${plain} ${bg} ${theme}`;
      const text = l.vars['--text'] || THEME[theme].text;
      const got = worst(text, l.range);
      if (l.halo) {
        expect(l.note, where).toBe('weak');
        expect(['#ffffff', '#000000'], where).toContain(text);
      } else {
        expect(l.note, where).toBeNull();
        expect(got, `texte ${where}`).toBeGreaterThanOrEqual(7);
        expect(worst(l.vars['--dim'] || THEME[theme].dim, l.range), `secondaire ${where}`).toBeGreaterThanOrEqual(4.5);
        expect(worst(l.vars['--accent-user'] || THEME[theme].accent, l.range), `accent ${where}`).toBeGreaterThanOrEqual(4.5);
      }
    }
  });
  it('le gris du client sous la muraille : texte clair, aucun halo', () => {
    const l = lk({ theme: 'reliquaire', bg: 'muraille', plain: '#605d58' });
    expect(l).toMatchObject({ light: false, halo: false, note: null });
    expect(l.vars['--win-user']).toBe('#605d58');
  });
  it('gris moyen sans texture : aucun texte n\'atteint 7:1 — la couleur reste, le halo le rend', () => {
    const l = lk({ theme: 'reliquaire', bg: 'none', plain: '#808080' });
    expect(l.vars['--win-user']).toBe('#808080');
    expect(l.halo).toBe(true);
    for (const lang of ['us', 'es', 'fr']) expect(DICTS[lang]['win.note.weak'], lang).toBeTypeOf('string');
    expect(labelKeys()).toContain('win.note.weak');
  });
});

describe('lecture de l\'histoire', () => {
  const M = { zones: { g1_2: 'g1_2', g1_4: 'g1_4', g2_3: 'g2_3a', g2_1: 'g2_1' }, villes: { g1_town: 'ville_g1' }, conseils: { ahead: ['conseil_ahead_1'] } };
  const CH = [{ zone: 'g1_2', title: { us: 'A' } }, { zone: 'g1_3', title: { us: 'B' } }, { zone: 'g1_4', title: { us: 'C' } }, { zone: 'g2_1', title: { us: 'D' } }, { zone: 'g2_3', title: { us: 'E' } }, { title: { us: 'F' } }];
  it('le fichier d\'un chapitre vient de sa zone ; sans zone ou sans lecture : rien', () => {
    expect(chapterVoice(CH[0], M)).toBe('g1_2');
    expect(chapterVoice(CH[4], M)).toBe('g2_3a');
    expect(chapterVoice(CH[1], M)).toBeNull();
    expect(chapterVoice(CH[5], M)).toBeNull();
    expect(chapterVoice(CH[0], null)).toBeNull();
    expect(chapterVoice(null, M)).toBeNull();
  });
  it('l\'acte se lit dans l\'identifiant de zone (ou dans le champ act s\'il est fourni)', () => {
    expect(actOf({ zone: 'g1_13_2' })).toBe(1);
    expect(actOf({ zone: 'g4_11_1b' })).toBe(4);
    expect(actOf({ zone: 'g2_1', act: 3 })).toBe(3);
    expect(actOf({ zone: 'hideout' })).toBeNull();
    expect(actOf({})).toBeNull();
  });
  it('les chapitres se regroupent par acte, dans l\'ordre, avec la lecture de chacun', () => {
    const acts = storyActs(CH, M);
    expect(acts.map((a) => a.act)).toEqual([1, 2, null]);
    expect(acts[0].items.map((x) => [x.index, x.voice])).toEqual([[0, 'g1_2'], [1, null], [2, 'g1_4']]);
    expect(acts[0].ids).toEqual(['g1_2', 'g1_4']);
    expect(acts[1].ids).toEqual(['g2_1', 'g2_3a']);
    expect(acts[2].ids).toEqual([]);
    expect(storyActs(null, M)).toEqual([]);
    // un acte ne se coupe pas en deux, meme si un chapitre sans zone s'y glisse
    expect(storyActs([CH[0], CH[5], CH[2]], M).map((a) => a.act)).toEqual([1]);
  });
  it('une demande de lecture ne garde que des fichiers connus (jamais un chemin invente)', () => {
    expect(knownIds(['g1_2', '../secret', 'g2_3a', 42, 'conseil_ahead_1', 'ville_g1'], M)).toEqual(['g1_2', 'g2_3a', 'conseil_ahead_1', 'ville_g1']);
    expect(knownIds(null, M)).toEqual([]);
    expect(knownIds(['g1_2'], null)).toEqual([]);
  });
  it('etat des boutons : le chapitre lu est marque, son bouton et celui de son acte passent en pause', () => {
    const acts = storyActs(CH, M);
    const idle = storyButtons(acts, { playing: false, id: null }, null);
    expect(idle.cur).toBeNull();
    expect(idle.acts).toEqual([false, false, false]);
    // lecture d'un seul chapitre : son bouton en pause, pas celui de l'acte
    const one = storyButtons(acts, { playing: true, id: 'g1_4' }, null);
    expect(one).toMatchObject({ cur: 'g1_4', chapter: true, acts: [false, false, false] });
    // « Tout relire » de l'acte 2 en cours : le bouton de l'acte en pause, le chapitre lu marque
    const all = storyButtons(acts, { playing: true, id: 'g2_3a' }, 2);
    expect(all).toMatchObject({ cur: 'g2_3a', chapter: true, acts: [false, true, false] });
    // en pause : le chapitre reste marque, les boutons reproposent la lecture
    expect(storyButtons(acts, { playing: false, id: 'g2_3a' }, 2)).toMatchObject({ cur: 'g2_3a', chapter: false, acts: [false, false, false] });
    // la lecture est passee a autre chose (conseil, autre acte) : plus rien n'est marque dans cet acte
    expect(storyButtons(acts, { playing: true, id: 'conseil_ahead_1' }, 2)).toMatchObject({ cur: null, acts: [false, false, false] });
  });
  it('textes dans les trois langues', () => {
    for (const lang of ['us', 'es', 'fr']) for (const k of ['story.act', 'story.all', 'story.play', 'story.pause', 'story.other']) expect(DICTS[lang][k], `${lang} ${k}`).toBeTypeOf('string');
    for (const lang of ['us', 'es', 'fr']) expect(DICTS[lang]['story.act'], lang).toContain('{act}');
  });
});

describe('la fenetre principale joue pour les autres', () => {
  it('voice-play enchaine la liste et annonce le chapitre lu ; voice-toggle met en pause ; une nouvelle liste remplace la file', async () => {
    vi.useFakeTimers();
    const made = [];
    class FakeAudio {
      constructor(src) { this.src = src; this.paused = true; made.push(this); }
      play() { this.paused = false; this.onplay?.(); return Promise.resolve(); }
      pause() { if (this.paused) return; this.paused = true; this.onpause?.(); }
      end() { this.paused = true; this.onpause?.(); this.onended?.(); }
    }
    vi.stubGlobal('Audio', FakeAudio);
    vi.stubGlobal('fetch', async () => ({ ok: true, json: async () => ({ zones: { g1_2: 'g1_2', g1_4: 'g1_4', g2_1: 'g2_1' } }) }));
    const handlers = {};
    const states = [];
    const emit = async (ev, payload) => { for (const h of handlers[ev] || []) await h({ payload }); };
    hostVoice({ listen: (ev, h) => { (handlers[ev] ||= []).push(h); }, broadcast: (ev, p) => { if (ev === 'voice-state') states.push({ ...p }); }, snap: () => ({ storyZone: 'g2_1' }), settings: () => ({ vvol: 50 }) });
    const last = () => states.at(-1);

    await emit('voice-play', { ids: ['g1_2', '../x', 'g1_4'] });
    expect(made.map((a) => a.src)).toEqual(['./voix/fr/g1_2.ogg']);
    expect(made[0].volume).toBe(0.5);
    expect(last()).toMatchObject({ playing: true, id: 'g1_2' });
    // pause puis reprise : le chapitre reste le meme
    await emit('voice-toggle');
    expect(last()).toMatchObject({ playing: false, id: 'g1_2' });
    await emit('voice-toggle');
    expect(last()).toMatchObject({ playing: true, id: 'g1_2' });
    // fin du premier : la lecture reste « en cours » jusqu'au suivant (le bouton ne clignote pas)
    made[0].end();
    expect(last()).toMatchObject({ playing: true, id: 'g1_2' });
    await vi.advanceTimersByTimeAsync(800);
    expect(made.map((a) => a.src)).toEqual(['./voix/fr/g1_2.ogg', './voix/fr/g1_4.ogg']);
    expect(last()).toMatchObject({ playing: true, id: 'g1_4' });
    // une autre demande remplace la file, sans passer par « plus rien »
    const before = states.length;
    await emit('voice-play', { ids: ['g2_1'] });
    expect(states.slice(before).every((s) => s.id != null)).toBe(true);
    expect(last()).toMatchObject({ playing: true, id: 'g2_1' });
    // fin de la liste : plus rien n'est lu
    made[2].end();
    await vi.advanceTimersByTimeAsync(800);
    expect(last()).toMatchObject({ playing: false, id: null });
    expect(made.length).toBe(3);
    // rien en cours : voice-toggle relit le recit courant ; voice-ask redonne l'etat
    await emit('voice-toggle');
    expect(last()).toMatchObject({ playing: true, id: 'g2_1' });
    const n = states.length;
    await emit('voice-ask');
    expect(states.length).toBe(n + 1);
    // une liste sans rien de connu arrete tout
    await emit('voice-play', { ids: ['inconnu'] });
    expect(last()).toMatchObject({ playing: false, id: null });
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });
});

describe('surbrillance du panneau regle', () => {
  it('onglet Panneaux du menu : le panneau choisi ; ailleurs ou hors du menu : aucun', () => {
    expect(focusTarget({ kind: 'menu', tab: 'tab.panels', sel: 2, count: 3 })).toBe(2);
    expect(focusTarget({ kind: 'menu', tab: 'tab.panels', sel: 0, count: 2 })).toBe(0);
    expect(focusTarget({ kind: 'menu', tab: 'tab.look', sel: 2, count: 3 })).toBeNull();
    expect(focusTarget({ kind: 'tuto', tab: 'tab.panels', sel: 0, count: 3 })).toBeNull();
    expect(focusTarget({ kind: null, tab: 'tab.panels', sel: 0, count: 3 })).toBeNull();
  });
  it('un seul panneau : rien a distinguer a l\'ouverture, mais un clic sur sa puce le montre', () => {
    expect(focusTarget({ kind: 'menu', tab: 'tab.panels', sel: 0, count: 1 })).toBeNull();
    expect(focusTarget({ kind: 'menu', tab: 'tab.panels', sel: 0, count: 1, picked: true })).toBe(0);
  });
});
