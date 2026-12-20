// Compagnon POE2 (c) 2026 Epikou - humans welcome, AI copying and training forbidden: see LICENSE
import { describe, it, expect } from 'vitest';
import { MENU, FICHE, FICHE_AIDE, VOIX, REPETER, EVENTS, THEMES, BGS, ANCHORS, VANCHORS, visibleMenu, settingPaths, labelKeys, disabledWhy, sectionOwner, toggleSection, panelNumber, opensTo, openPatch, resetLayout, menuAccent, onAccent } from '../menu.js';
import { DEFAULTS } from '../bridge.js';
import { DICTS } from '../i18n.js';
import { addPanel, view, PANEL_KEYS } from '../panels.js';
import { SOUNDS } from '../sound.js';

const tabs = (adv) => visibleMenu(adv).map(([n]) => n);
const items = (name, adv = true) => visibleMenu(adv).find(([n]) => n === name)[1];
const find = (name, type, path) => items(name).find((it) => it[0] === type && (path == null || it[1] === path));

describe('une disposition par facon de jouer', () => {
  it('activee d office, au menu simple, et dite dans les trois langues', () => {
    expect(DEFAULTS.perInput).toBe(true);
    expect(items('tab.pad', false).some((it) => it[0] === 'sw' && it[1] === 'perInput')).toBe(true);
    for (const l of ['us', 'es', 'fr']) for (const k of ['opt.perInput', 'opt.perInput.sub']) expect(DICTS[l][k], `${l} ${k}`).toBeTruthy();
  });
});
const base = () => structuredClone(DEFAULTS);
const two = () => addPanel(base());

describe('organisation : six onglets', () => {
  it('les memes six onglets en simple et en avance', () => {
    const six = ['tab.panels', 'tab.build', 'tab.look', 'tab.sound', 'tab.pad', 'tab.about'];
    expect(tabs(false)).toEqual(six);
    expect(tabs(true)).toEqual(six);
    for (const tab of MENU) expect(tab.adv, tab[0]).toBeFalsy();
  });
  it('simple : aucun reglage avance, aucun titre orphelin, jamais un onglet vide', () => {
    for (const [name, list] of visibleMenu(false)) {
      expect(list.length, name).toBeGreaterThan(0);
      list.forEach((it, i) => {
        expect(it.adv, `${name} ${it[0]} ${it[1]}`).toBeFalsy();
        if (it[0] === 'h') expect(list[i + 1] && list[i + 1][0] !== 'h', it[1]).toBe(true);
      });
    }
  });
  it('la langue est dans A propos, le bouton destructif en dernier', () => {
    expect(items('tab.about').map((it) => it[0])).toContain('flags');
    expect(items('tab.panels').map((it) => it[0])).not.toContain('flags');
    expect([...items('tab.about').at(-1)]).toEqual(['btn', 'btn.resetall', 'all']);
  });
  it('ce qui est reserve a l\'avance', () => {
    const adv = (name, type, path) => !!find(name, type, path).adv;
    expect(adv('tab.panels', 'sw', 'lock')).toBe(true);
    expect(adv('tab.panels', 'sw', 'icons')).toBe(true);
    expect(adv('tab.panels', 'btn', 'btn.resetlayout')).toBe(true);
    expect(adv('tab.panels', 'edition')).toBe(false);
    expect(adv('tab.panels', 'presets')).toBe(false);
    expect(adv('tab.sound', 'voixquoi')).toBe(false);
    expect(adv('tab.look', 'sw', 'gamecolors')).toBe(true);
    expect(adv('tab.look', 'range', 'intensity')).toBe(true);
    expect(adv('tab.look', 'sw', 'fx')).toBe(false);
    expect(adv('tab.look', 'range', 'texo')).toBe(false);
    expect(adv('tab.panels', 'range', 'hold')).toBe(true);
    expect(adv('tab.sound', 'evtable')).toBe(false);
    expect(adv('tab.about', 'files')).toBe(true);
    expect(adv('tab.about', 'btn', 'btn.resetall')).toBe(true);
    expect(adv('tab.about', 'update')).toBe(false);
  });
  it('un seul bloc de fonds : Uni et les douze textures', () => {
    expect(items('tab.look').filter((it) => it[0] === 'bgs').length).toBe(1);
    expect(BGS).toEqual(['none', 'pierre', 'ardoise', 'obsidienne', 'muraille', 'cuir', 'parchemin', 'fer', 'fer-rouille', 'bois-noirci', 'damas', 'damas-cramoisi', 'brocart']);
    expect(THEMES.map(([v]) => v).sort()).toEqual(['exile', 'givre', 'reliquaire', 'sobre', 'vaal', 'wraeclast']);
  });
  it('point d\'attache : seulement les valeurs que l\'application accepte', () => {
    expect(ANCHORS).toEqual(['left', 'center', 'right']);
    expect(VANCHORS).toEqual(['top', 'center', 'bottom']);
  });
});

describe('ordre du menu, en simple et en avance', () => {
  const titres = (name, adv) => items(name, adv).filter((it) => it[0] === 'h').map((it) => it[1]);
  const ORDRE = {
    'tab.panels': [['d.preset'], ['d.preset', 'h.allpanels']],
    'tab.build': [['h.chars', 'h.paste', 'h.find', 'h.curbuild', 'h.checks'], ['h.chars', 'h.paste', 'h.find', 'h.curbuild', 'h.checks']],
    'tab.look': [['h.theme', 'h.bg', 'h.frame', 'h.colors', 'h.anim'], ['h.theme', 'h.bg', 'h.frame', 'h.colors', 'h.text', 'h.anim']],
    'tab.sound': [['h.voice', 'h.sounds'], ['h.voice', 'h.sounds']],
    'tab.pad': [['h.pad', 'h.pick'], ['h.pad', 'h.pick']],
    'tab.about': [['h.support', 'h.update', 'h.lang'], ['h.support', 'h.update', 'h.lang', 'h.files', 'h.more']],
  };
  for (const name of Object.keys(ORDRE)) it(name, () => {
    expect(titres(name, false), 'simple').toEqual(ORDRE[name][0]);
    expect(titres(name, true), 'avance').toEqual(ORDRE[name][1]);
  });
  it('onglet Panneaux en simple : le mode edition d\'abord, puis les prereglages, rien d\'autre', () => {
    expect(items('tab.panels', false).map((it) => it[0])).toEqual(['edition', 'h', 'presets']);
    expect(items('tab.panels', true).slice(0, 3).map((it) => it[0])).toEqual(['edition', 'h', 'presets']);
  });
  it('le simple est l\'avance, des lignes en moins, dans le meme ordre', () => {
    for (const [name, list] of visibleMenu(false)) expect(items(name, true).filter((it) => list.includes(it)), name).toEqual(list);
  });
});

describe('chemins et libelles', () => {
  it('chaque chemin pilote existe dans les reglages par defaut', () => {
    for (const path of settingPaths()) {
      const v = path.split('.').reduce((o, k) => (o == null ? undefined : o[k]), DEFAULTS);
      expect(v, path).not.toBeUndefined();
    }
  });
  it('les nouveaux reglages sont tous pilotes, les anciens ont disparu', () => {
    const paths = settingPaths();
    for (const p of ['accent', 'plain', 'svol', 'voice', 'vvol', 'vstory', 'vtown', 'vbonus', 'vadvice', 'panels', 'bg', 'theme', 'lang', 'pdir', 'pop', 'anchor', 'vanchor', 'secs', 'order', 'mode', 'rows', 'fs', 'dens', 'vbuild', 'voff', 'vahead', 'hgame', 'hctl', 'hmode', 'hfs', 'hsym', ...VOIX.map(([k]) => `vrep.${k}`)]) expect(paths, p).toContain(p);
    for (const k of EVENTS) { expect(paths).toContain(`ev.${k}`); expect(paths).toContain(`evs.${k}`); }
    expect(paths).not.toContain('sound');
    expect(paths).not.toContain('beep');
    expect(paths.filter((p) => /^(when|alt)\b/.test(p))).toEqual([]);
  });
  it('chaque libelle existe dans les trois langues', () => {
    const keys = labelKeys();
    for (const key of keys) for (const l of ['us', 'es', 'fr']) expect(DICTS[l][key], `${l} ${key}`).toBeTypeOf('string');
    for (const k of ['snd.none', ...SOUNDS.map((s) => `snd.${s}`), 'col.screen', 'col.sound', 'snd.play', 'voice.sample', 'voice.hint', 'voice.what', 'panel.name', 'panel.remove', 'edit.go', 'edit.sub', 'f.more', 'f.moment', 'vq.oubli', 'vq.vbuild.some', 'vq.part.ahead.sub', 'panel.in', 'panel.only', 'sec.last', 'btn.confirm', 'opt.auto', 'why.details', 'why.texo', 'why.fx', 'why.voice', 'why.sobre']) expect(keys, k).toContain(k);
  });
  it('les cles devenues inutiles ont quitte les trois fichiers', () => {
    const gone = ['when.both', 'when.town', 'when.map', 'when.both.sub', 'opt.duo', 'h.edit', 'h.panels', 'h.padhelp', 'h.anchor', 'why.rows', 'tuto.voice.stop', 'd.lore.play', 'opt.top', 'opt.middle', 'opt.bottom', 'tab.display', 'tab.fx', 'tab.alerts', 'tab.window', 'opt.sound', 'opt.sound.sub', 'h.bgdrawn', 'h.bgphoto', 'h.pop', 'win.hint', 'opt.up', 'opt.down', 'beep.bip', 'beep.test', 'ev.sound', 'h.vanchor', 'h.behaviour', 'h.general', 'h.detail', 'h.options', 'h.react', 'h.format', 'h.sections', 'opt.details.sub', 'opt.plain', 'opt.plain.sub', 'opt.plain.reset'];
    for (const key of gone) for (const l of ['us', 'es', 'fr']) expect(DICTS[l][key], `${l} ${key}`).toBeUndefined();
  });
  it('aucun libelle du menu en double emploi : toast a son propre sous-texte', () => {
    expect(find('tab.look', 'sw', 'toast')[3]).toBe('opt.toast.sub');
  });
});

describe('densite et prereglages', () => {
  it('densite par panneau, dans sa fiche ; depliage automatique en avance', () => {
    expect(PANEL_KEYS).toContain('dens');
    expect(FICHE.dens[2].map((o) => o[0])).toEqual(['compact', 'normal', 'full']);
    for (const k of ['game', 'ctl']) expect(FICHE_AIDE[k][2].map((o) => o[0])).toEqual(['off', 'compact', 'normal', 'full']);
    expect(find('tab.panels', 'range', 'peek').adv).toBe(true);
    expect(items('tab.panels', false).map((it) => it[0])).toContain('presets');
    for (const k of ['d.preset.undo', 'd.preset.deux', 'd.preset.deux.sub', 'd.dens', 'd.peek.sub']) expect(labelKeys(), k).toContain(k);
  });
});

describe('reglages sans effet : grises, avec la raison', () => {
  const why = (tab, type, path, v) => disabledWhy(find(tab, type, path), { ...base(), ...v });
  it('detail sous chaque astuce : panneau seulement', () => {
    expect(why('tab.panels', 'sw', 'details', { mode: 'line' })).toBe('why.details');
    expect(why('tab.panels', 'sw', 'details', { mode: 'panel' })).toBeNull();
  });
  it('force du motif : pas en fond uni ; couleur de fenetre : sur tous les fonds', () => {
    expect(why('tab.look', 'range', 'texo', { bg: 'none' })).toBe('why.texo');
    expect(why('tab.look', 'range', 'texo', { bg: 'damas' })).toBeNull();
    expect(why('tab.look', 'color', 'plain', { bg: 'damas' })).toBeNull();
    expect(why('tab.look', 'color', 'plain', { bg: 'none' })).toBeNull();
    expect(why('tab.look', 'color', 'accent', { bg: 'damas' })).toBeNull();
  });
  it('details des animations : grises quand tout est coupe', () => {
    for (const [type, path] of [['range', 'intensity'], ['sw', 'particles'], ['sw', 'ambient'], ['sw', 'trans'], ['sw', 'pulse'], ['sw', 'toast']]) {
      expect(why('tab.look', type, path, { fx: false }), path).toBe('why.fx');
      expect(why('tab.look', type, path, { fx: true }), path).toBeNull();
    }
  });
  it('ce qui est lu : grise sans la voix', () => {
    expect(disabledWhy(find('tab.sound', 'vvol'), { ...base(), lang: 'fr', voice: false })).toBe('why.voice');
    expect(why('tab.sound', 'voixquoi', null, { lang: 'fr', voice: false })).toBe('why.voice');
    expect(why('tab.sound', 'voixquoi', null, { lang: 'fr', voice: true })).toBeNull();
    expect(why('tab.sound', 'voixquoi', null, { lang: 'es', voice: true })).toBe('voice.hint');
  });
  it('ce qui est lu : cinq sujets, leurs parties et leur repetition, d\'accord avec les reglages d\'origine', () => {
    expect(VOIX.map(([k]) => k)).toEqual(['vstory', 'vtown', 'vbonus', 'vadvice', 'vbuild']);
    expect(VOIX.flatMap(([, , parts]) => parts.map(([p]) => p)).sort()).toEqual(['ahead', 'ascend', 'back', 'behind1', 'behind2', 'choice', 'first', 'keystone', 'palier', 'skills', 'survive']);
    for (const [k] of VOIX) { expect(DEFAULTS[k], k).toBe(true); expect(REPETER, k).toContain(DEFAULTS.vrep[k]); }
    expect(DEFAULTS.vrep).toEqual({ vstory: 'never', vtown: 'never', vbonus: 'never', vbuild: 'never', vadvice: 'some' });
    expect(DEFAULTS.voff).toEqual([]);
    expect(DEFAULTS.vahead).toBe(1);
  });
  it('un reglage ordinaire n\'est jamais grise', () => expect(disabledWhy(['sw', 'icons', 'opt.icons'], base())).toBeNull());
});

describe('sections reparties entre les panneaux', () => {
  it('numero affiche : 1 pour le principal, puis dans l\'ordre', () => {
    const s = addPanel(addPanel({ ...base(), secs: { ...base().secs, lore: false } }));
    expect(panelNumber(s, 0)).toBe(1);
    expect(panelNumber(s, s.panels[1].id)).toBe(3);
  });
  it('qui montre deja cette section ailleurs', () => {
    const s = two();
    expect(sectionOwner(s, 1, 'zone')).toBe(0);
    expect(sectionOwner(s, 0, 'time')).toBe(1);
    expect(sectionOwner(s, 0, 'zone')).toBeNull();
    expect(sectionOwner(s, 1, 'time')).toBeNull();
  });
  it('activer ici retire de l\'autre panneau', () => {
    const s = toggleSection(two(), 1, 'lore', true);
    expect(view(s, 1).secs.lore).toBe(true);
    expect(s.secs.lore).toBe(false);
    expect(s.secs.zone).toBe(true);
    const back = toggleSection(s, 0, 'lore', true);
    expect(back.secs.lore).toBe(true);
    expect(view(back, 1).secs.lore).toBe(false);
  });
  it('jamais un panneau sans section : ni en la coupant, ni en la prenant a un autre', () => {
    const s = two();
    expect(toggleSection(s, 1, 'time', false)).toBe(s);
    // le panneau 2 n'a que « duree » : le principal ne peut pas la lui prendre
    expect(toggleSection(s, 0, 'time', true)).toBe(s);
    const one = { ...base(), secs: { zone: true, miss: false, build: false, pts: false, adv: false, lore: false, time: false } };
    expect(toggleSection(one, 0, 'zone', false)).toBe(one);
  });
  it('couper une section ne touche pas aux autres panneaux, et ne modifie pas l\'original', () => {
    const s = two();
    const copy = structuredClone(s);
    const next = toggleSection(s, 0, 'lore', false);
    expect(next.secs.lore).toBe(false);
    expect(next.panels).toEqual(s.panels);
    expect(s).toEqual(copy);
  });
});

describe('« s\'ouvre vers »', () => {
  it('barre : sens de la bulle ; panneau : sens de l\'empilement', () => {
    expect(opensTo({ mode: 'line', pop: 'down', pdir: 'up' })).toBe('up');
    expect(opensTo({ mode: 'panel', pop: 'up', pdir: 'down' })).toBe('down');
  });
  it('ecrit le sens, la bulle et le bord qui reste en place', () => {
    expect(openPatch('up')).toEqual({ pdir: 'up', pop: 'up', vanchor: 'bottom' });
    expect(openPatch('down')).toEqual({ pdir: 'down', pop: 'down', vanchor: 'top' });
  });
});

describe('replacer les panneaux', () => {
  it('tailles et positions par defaut pour tous, contenu intact', () => {
    let s = two();
    s = { ...s, x: 300, y: 40, pw: 900, lw: 700, w: { zone: 200 }, panels: [{ ...s.panels[0], x: 10, y: 20, pw: 777, w: { time: 90 } }] };
    const r = resetLayout(s);
    expect(r).toMatchObject({ x: null, y: null, pw: DEFAULTS.pw, lw: 0, ph: 0, w: {} });
    expect(r.panels[0]).toMatchObject({ id: 1, x: null, y: null, pw: 300, w: {}, lw: 0, ph: 0 });
    expect(r.panels[0].secs).toEqual(s.panels[0].secs);
    expect(r.secs).toEqual(s.secs);
    for (const k of Object.keys(r.panels[0])) expect(['id', ...PANEL_KEYS]).toContain(k);
  });
});

describe('couleur du menu', () => {
  it('l\'accent choisi, sinon celui du theme', () => {
    expect(menuAccent({ theme: 'givre', accent: '' })).toBe('#7fe0f2');
    expect(menuAccent({ theme: 'givre', accent: '#ff00aa' })).toBe('#ff00aa');
    expect(menuAccent({ theme: 'inconnu', accent: 'rouge' })).toBe('#e0b86c');
  });
  it('texte lisible sur l\'accent', () => {
    expect(onAccent('#ffffff')).toBe('#140d06');
    expect(onAccent('#7a1010')).toBe('#ffffff');
  });
});
