// Compagnon POE2 (c) 2026 Epikou - humans welcome, AI copying and training forbidden: see LICENSE
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { MENU, FICHE, FICHE_AIDE, VOIX, REPETER, EVENTS, THEMES, BGS, ANCHORS, VANCHORS, visibleMenu, settingPaths, labelKeys, disabledWhy, sectionOwner, toggleSection, panelNumber, opensTo, openPatch, resetLayout, menuAccent, onAccent } from '../menu.js';
import { DEFAULTS } from '../bridge.js';
import { DICTS } from '../i18n.js';
import { addPanel, view, PANEL_KEYS } from '../panels.js';
import { SOUNDS } from '../sound.js';

const tabs = () => visibleMenu().map(([n]) => n);
const items = (name) => visibleMenu().find(([n]) => n === name)[1];
const find = (name, type, path) => items(name).find((it) => it[0] === type && (path == null || it[1] === path));

describe('une disposition par facon de jouer', () => {
  it('activee d office, choisie dans la barre du mode edition (plus de doublon dans le menu)', () => {
    expect(DEFAULTS.perInput).toBe(true);
    for (const [, list] of MENU) expect(list.some((it) => it[1] === 'perInput'), 'perInput').toBe(false);
  });
});
const base = () => structuredClone(DEFAULTS);
const two = () => addPanel(base());
/** Les groupes d'un onglet : [id, titre, lignes du premier niveau, lignes de « Plus »]. */
const groupes = (name) => {
  const out = [];
  for (const it of items(name)) {
    if (it[0] === 'grp') out.push({ id: it[1], titre: it[2], un: [], plus: null });
    else if (it[0] === 'plus') out.at(-1).plus = [];
    else (out.at(-1).plus || out.at(-1).un).push(it);
  }
  return out;
};
const dans = (name, type, path) => {
  for (const g of groupes(name)) {
    if (g.un.some((it) => it[0] === type && (path == null || it[1] === path))) return [g.id, 1];
    if (g.plus?.some((it) => it[0] === type && (path == null || it[1] === path))) return [g.id, 2];
  }
  return null;
};

describe('organisation : cinq onglets dans la barre du mode edition', () => {
  it('Panneaux, Personnages, Apparence, Sons et voix, A propos ; plus d\'onglet Manette', () => {
    expect(tabs()).toEqual(['tab.panels', 'tab.build', 'tab.look', 'tab.sound', 'tab.about']);
  });
  it('chaque onglet commence par un groupe, et chaque groupe a au moins une ligne', () => {
    for (const [name, list] of MENU) {
      expect(list[0][0], name).toBe('grp');
      for (const g of groupes(name)) expect(g.un.length, `${name} ${g.id}`).toBeGreaterThan(0);
    }
  });
  it('la langue est dans A propos, le bouton destructif en dernier, au second niveau', () => {
    expect(dans('tab.about', 'flags')).toEqual(['lang', 1]);
    expect(dans('tab.panels', 'flags')).toBe(null);
    expect([...items('tab.about').at(-1)]).toEqual(['btn', 'btn.resetall', 'all']);
    expect(dans('tab.about', 'btn', 'btn.resetall')).toEqual(['div', 2]);
  });
  it('l\'essentiel au premier niveau, le reste dans « Plus de reglages »', () => {
    expect(dans('tab.panels', 'sw', 'ontop')).toEqual(['tous', 1]);
    expect(dans('tab.panels', 'sw', 'icons')).toEqual(['tous', 2]);
    expect(dans('tab.panels', 'btn', 'btn.resetlayout')).toEqual(['tous', 2]);
    expect(dans('tab.panels', 'presets')).toBe(null); // retires
    expect(dans('tab.sound', 'voixquoi')).toEqual(['voix', 2]);
    expect(dans('tab.sound', 'evtable')).toEqual(['sons', 2]);
    expect(dans('tab.look', 'sw', 'fx')).toEqual(['anim', 1]);
    expect(dans('tab.look', 'range', 'intensity')).toEqual(['anim', 2]);
    expect(dans('tab.look', 'range', 'texo')).toEqual(['fond', 1]);
    expect(dans('tab.look', 'range', 'alpha')).toEqual(['fond', 1]); // un « Plus de reglages » d'une seule ligne : affichee directement
    expect(dans('tab.look', 'color', 'cTitle')).toEqual(['coul', 2]);
    expect(dans('tab.build', 'sw', 'pickstart')).toEqual(['chars', 1]);
    expect(dans('tab.about', 'autostart')).toEqual(['maj', 1]);
  });
  it('retires : le mode edition (on y est), detail sous chaque astuce, duree de mise en avant du palier', () => {
    expect(dans('tab.panels', 'edition')).toBe(null);
    expect(dans('tab.panels', 'sw', 'details')).toBe(null);
    expect(dans('tab.panels', 'range', 'hold')).toBe(null);
  });
  it('un seul bloc de fonds : Uni, les quatre fondus et les douze textures', () => {
    expect(items('tab.look').filter((it) => it[0] === 'bgs').length).toBe(1);
    expect(BGS).toEqual(['none', 'ombre-g', 'ombre-d', 'ombre-h', 'ombre-b', 'pierre', 'ardoise', 'obsidienne', 'muraille', 'cuir', 'parchemin', 'fer', 'fer-rouille', 'bois-noirci', 'damas', 'damas-cramoisi', 'brocart']);
    expect(THEMES.map(([v]) => v).sort()).toEqual(['exile', 'givre', 'reliquaire', 'sobre', 'vaal', 'wraeclast']);
  });
  it('point d\'attache : seulement les valeurs que l\'application accepte', () => {
    expect(ANCHORS).toEqual(['left', 'center', 'right']);
    expect(VANCHORS).toEqual(['top', 'center', 'bottom']);
  });
});

describe('ordre des groupes', () => {
  const ORDRE = {
    'tab.panels': ['tous', 'keys'],
    'tab.build': ['chars', 'build', 'paste'],
    'tab.look': ['theme', 'fond', 'cadre', 'coul', 'texte', 'anim'],
    'tab.sound': ['voix', 'sons'],
    'tab.about': ['lang', 'maj', 'fich', 'kofi', 'div'],
  };
  for (const name of Object.keys(ORDRE)) it(name, () => expect(groupes(name).map((g) => g.id)).toEqual(ORDRE[name]));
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
    for (const p of ['accent', 'plain', 'svol', 'voice', 'vvol.f', 'vvol.h', 'vstory', 'vtown', 'vbonus', 'vadvice', 'panels', 'bg', 'theme', 'lang', 'secs', 'order', 'mode', 'rows', 'dens', 'voff', 'vahead', 'hgame', 'hctl', 'hmode', 'hsym', 'media.src', 'media.url', 'media.vol', ...VOIX.map(([k]) => `vrep.${k}`)]) expect(paths, p).toContain(p);
    for (const k of EVENTS) { expect(paths).toContain(`ev.${k}`); expect(paths).toContain(`evs.${k}`); }
    expect(paths).not.toContain('sound');
    expect(paths).not.toContain('beep');
    expect(paths.filter((p) => /^(when|alt)\b/.test(p))).toEqual([]);
  });
  it('chaque libelle existe dans les trois langues', () => {
    const keys = labelKeys();
    for (const key of keys) for (const l of ['us', 'es', 'fr']) expect(DICTS[l][key], `${l} ${key}`).toBeTypeOf('string');
    for (const k of ['snd.none', ...SOUNDS.map((s) => `snd.${s}`), 'col.screen', 'col.sound', 'snd.play', 'vvol.ex.f', 'vvol.ex.h', 'voice.hint', 'voice.what', 'panel.name', 'panel.remove', 'f.more', 'vq.oubli', 'vq.part.ahead.sub', 'panel.in', 'panel.only', 'sec.last', 'btn.confirm', 'opt.auto', 'why.texo', 'why.fx', 'why.voice', 'why.sobre']) expect(keys, k).toContain(k);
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
    expect(dans('tab.panels', 'range', 'peek')).toEqual(['tous', 2]);
    expect(items('tab.panels').map((it) => it[0])).not.toContain('presets');
    for (const k of ['d.dens', 'd.peek.sub']) expect(labelKeys(), k).toContain(k);
  });
});

describe('reglages sans effet : grises, avec la raison', () => {
  const why = (tab, type, path, v) => disabledWhy(find(tab, type, path), { ...base(), ...v });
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
    expect(disabledWhy(find('tab.sound', 'vvols'), { ...base(), lang: 'fr', voice: false })).toBe('why.voice');
    expect(why('tab.sound', 'voixquoi', null, { lang: 'fr', voice: false })).toBe('why.voice');
    expect(why('tab.sound', 'voixquoi', null, { lang: 'fr', voice: true })).toBeNull();
    expect(why('tab.sound', 'voixquoi', null, { lang: 'es', voice: true })).toBe('voice.hint');
  });
  it('ce qui est lu : cinq sujets, leurs parties et leur repetition, d\'accord avec les reglages d\'origine', () => {
    // Les annonces du build sont revenues dans la liste, allumees de base (le planificateur du jeu guide deja).
    expect(VOIX.map(([k]) => k)).toEqual(['vstory', 'vtown', 'vbonus', 'vadvice', 'vbuild']);
    expect(VOIX.flatMap(([, , parts]) => parts.map(([p]) => p)).sort()).toEqual(['ahead', 'ascend', 'back', 'behind1', 'behind2', 'choice', 'first', 'keystone', 'palier', 'skills', 'survive']);
    for (const [k] of VOIX) { expect(DEFAULTS[k], k).toBe(true); expect(REPETER, k).toContain(DEFAULTS.vrep[k]); }
    expect(DEFAULTS.vrep).toEqual({ vstory: 'never', vtown: 'never', vbonus: 'never', vbuild: 'never', vadvice: 'never' });
    expect(DEFAULTS.voff).toEqual(['ahead']); // zone trop facile : coupee de base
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

describe('retours de la version rose', () => {
  const src = (f) => readFileSync(`ui/js/${f}`, 'utf8');
  it('deplies a l\'ouverture : langue, mes personnages, theme, voix du conteur, forme', () => {
    expect(src('popup.js')).toContain("export const OUVERTS = ['apropos:lang', 'persos:chars', 'look:theme', 'son:voix', 'f:forme'];");
  });
  it('les voix essayees dans le menu jouent dans le mode edition', () => {
    expect(src('edition.js')).toMatch(/emit: async \(ev, p\) => \{ if \(ev\.startsWith\('voice-'\)\) voix\(ev, p\);/);
  });
  it('le tutoriel rejoue depuis A propos se joue dans l\'edition, puis y revient', () => {
    expect(src('popup.js')).toContain("b.onclick = () => broadcast('tuto-start', null);");
    expect(src('edition.js')).toContain("'tuto-start': () => tutoStart(false),");
    expect(src('edition.js')).toContain("onglet = 'apropos'; demandeCarte(); etatBarre();");
  });
});

describe('couleurs : la note « clarte ajustee » ne bouge rien', () => {
  it('une marque ⓘ a place reservee a cote du libelle (infobulle), jamais une ligne de texte qui pousse la disposition', () => {
    const js = readFileSync('ui/js/popup.js', 'utf8');
    expect(js).toContain("const note = el('i', 'info cnote', 'ⓘ');");
    expect(js).toContain("note.classList.toggle('vu', !!texte);");
    expect(js).not.toContain("const note = el('small', 'note');");
    const css = readFileSync('ui/css/popup.css', 'utf8');
    // la place est toujours prise : visible ou non, la ligne garde sa forme
    expect(css).toContain('.cnote{visibility:hidden;');
    expect(css).toContain('.cnote.vu{visibility:visible;');
  });
});
