// Compagnon POE2 (c) 2026 Epikou - humans welcome, AI copying and training forbidden: see LICENSE
// Corrections de la recette independante : repli de la barre, panneaux, prereglages, couleurs, titres.
import { describe, it, expect } from 'vitest';
import { rowLayout, rowsWidth, rowsWant, foldPlan, barLimit, MIN } from '../layout.js';
import { addPanel, addPanelWhy, view, panelIds, MAX_PANELS } from '../panels.js';
import { applyPreset, presetOf, tryPreset, undoPreset, confKey, PRESETS } from '../presets.js';
import { look, contrast, safeAccent, fitLightness, hueOf, TEXTURES, THEME } from '../look.js';
import { DEFAULTS } from '../bridge.js';
import { DICTS, setLang } from '../i18n.js';
import { tipHtml, secHtml, viewModel } from '../sections.js';
import { MENU, SECS, visibleMenu, labelKeys, settingPaths, disabledWhy, ANCHORS, FICHE } from '../menu.js';
import { TUTO_STEPS, tutoKeys } from '../tuto.js';

const base = () => structuredClone(DEFAULTS);
const ORDER = ['zone', 'miss', 'build', 'skills', 'pts', 'asc', 'adv', 'lore', 'time'];
const on = (secs) => ORDER.filter((s) => secs[s]);
const sum = (a) => a.reduce((x, y) => x + y, 0);

describe('I5 : repli de la barre quand la place manque', () => {
  // zone, miss, build, pts, adv, lore — largeurs [au cran choisi (plancher lisible), compact, icone]
  const W = [[190, 70, 40], [105, 60, 26], [105, 90, 22], [105, 70, 26], [105, 60, 22], [80, 22, 22]];
  const order = [5, 4, 1, 2, 3, 0]; // recit, conseil, astuces, build, points ; la zone en dernier
  const plan = (avail, rows = 1) => foldPlan(W, { avail, rows, order });
  it('assez de place : rien ne bouge', () => {
    expect(plan(2000)).toMatchObject({ levels: [0, 0, 0, 0, 0, 0], fits: true });
    expect(plan(sum(W.map((w) => w[0])))).toMatchObject({ levels: [0, 0, 0, 0, 0, 0], fits: true });
  });
  it('un peu juste : le recit passe en compact d\'abord, puis le conseil', () => {
    expect(plan(689).levels).toEqual([0, 0, 0, 0, 0, 1]);
    expect(plan(631).levels).toEqual([0, 0, 0, 0, 1, 1]);
  });
  it('toutes compactes avant la premiere icone ; la zone garde son nom jusqu\'au bout', () => {
    // toutes les autres en compact : 190 + 60 + 90 + 70 + 60 + 22 = 492
    expect(plan(492).levels).toEqual([0, 1, 1, 1, 1, 1]);
    // un pixel de moins : le recit n'y gagne rien, le conseil passe a l'icone — et la place qu'il rend revient aux points
    expect(plan(491).levels).toEqual([0, 1, 1, 0, 2, 1]);
    // toutes les autres en icone : 190 + 26 + 22 + 26 + 22 + 22 = 308
    // (le recit, deja reduit a son icone en compact, n'a plus rien a ceder : il reste au niveau 1)
    expect(plan(308).levels).toEqual([0, 2, 2, 2, 2, 1]);
    // la zone a cede : la place qu'elle libere revient aux dernieres repliees (points, puis build)
    expect(plan(300).levels).toEqual([1, 2, 1, 1, 2, 1]);
    expect(plan(187).levels).toEqual([2, 2, 2, 2, 2, 1]);
  });
  it('jamais moins que les icones : la largeur minimale de la barre est rendue', () => {
    const p = plan(120);
    expect(p.levels).toEqual([2, 2, 2, 2, 2, 1]);
    expect(p.fits).toBe(false);
    expect(p.min).toBe(40 + 26 + 22 + 26 + 22 + 22);
  });
  it('sur plusieurs lignes : le retour a la ligne evite le repli', () => {
    expect(plan(400, 1).levels).not.toEqual([0, 0, 0, 0, 0, 0]);
    expect(plan(400, 2)).toMatchObject({ levels: [0, 0, 0, 0, 0, 0], fits: true });
  });
  it('une etape qui ne gagne rien est sautee (section deja reduite a son icone)', () => {
    const p = foldPlan([[200, 200, 60], [22, 22, 22], [150, 80, 22]], { avail: 310, order: [1, 2, 0] });
    expect(p.levels).toEqual([0, 0, 1]);
  });
});

describe('I5 : rowLayout ne descend jamais sous le plancher d\'une section', () => {
  it('la place manque : les planchers sont tenus et la somme tient dans la barre', () => {
    const widths = [190, 260, 240, 262, 200];
    const mins = [190, 105, 105, 125, 105];
    const out = rowLayout(widths, { avail: 700, rigid: [true], mins });
    out.forEach((w, i) => expect(w, `section ${i}`).toBeGreaterThanOrEqual(mins[i] - 0.01));
    expect(sum(out)).toBeLessThanOrEqual(700);
    expect(sum(out)).toBeGreaterThan(690);
    expect(out[0]).toBe(190);
  });
  it('un texte court reste entier, les longs cedent d\'abord', () => {
    const out = rowLayout([60, 300, 300], { avail: 461, mins: [22, 22, 22] });
    expect(out[0]).toBe(60);
    expect(out[1]).toBeCloseTo(200, 0);
    expect(out[2]).toBeCloseTo(200, 0);
  });
});

describe('I4 : barre elargie — la place en plus va aux textes coupes', () => {
  it('assez de place pour tout : chaque section recoit au moins son texte entier', () => {
    const widths = [190, 262, 240, 262, 200];
    const wants = [190, 300, 240, 440, 200];
    const out = rowLayout(widths, { avail: 1800, wants });
    out.forEach((w, i) => expect(w, `section ${i}`).toBeGreaterThanOrEqual(wants[i]));
  });
});

describe('I4 : barre sur plusieurs lignes, largeur automatique', () => {
  it('la barre prend la largeur de sa ligne la plus longue en texte entier, sans changer le rangement', () => {
    // rangement sur 4 lignes d'apres les largeurs plafonnees : [150, 273] [240] [262] [200, 100]
    const widths = [150, 273, 240, 262, 200, 100];
    const wants = [150, 290, 240, 500, 310, 100];
    expect(rowsWidth(widths, 4)).toBe(423);
    expect(rowsWant(widths, wants, 4)).toBe(500);
    expect(rowsWant(widths, widths, 4)).toBe(423);
    expect(rowsWant([], [], 2)).toBe(0);
  });
});

describe('I6 : la barre ne depasse jamais l\'ecran', () => {
  it('largeur disponible de l\'ecran moins une marge', () => {
    expect(barLimit(1920)).toBeLessThan(1920);
    expect(barLimit(1920)).toBeGreaterThanOrEqual(1920 - 32);
    expect(barLimit(0)).toBe(Infinity);
    expect(barLimit(undefined)).toBe(Infinity);
    expect(barLimit(60)).toBe(MIN.line.w);
  });
  it('au-dela : memes regles de repli', () => {
    const W = [[700, 200, 80], [900, 150, 40], [900, 200, 40]];
    const p = foldPlan(W, { avail: barLimit(1920) - 20, order: [2, 1, 0] });
    expect(p.fits).toBe(true);
    expect(rowsWidth(p.levels.map((l, i) => W[i][l]), 1)).toBeLessThanOrEqual(barLimit(1920));
  });
});

describe('I9 : un nouveau panneau ne double jamais une section', () => {
  const shownSomewhere = (s, name) => panelIds(s).some((id) => view(s, id).secs[name]);
  it('il prend la premiere section affichee nulle part', () => {
    const s = addPanel(base()); // par defaut seule « time » n'est pas affichee
    expect(on(s.panels[0].secs)).toEqual(['time']);
    const t = addPanel({ ...base(), secs: { ...base().secs, build: false, adv: false } });
    expect(on(t.panels[0].secs)).toEqual(['build']);
    const u = addPanel(t);
    expect(on(u.panels[1].secs)).toEqual(['adv']);
  });
  it('plus aucune section libre : il prend « time » a son proprietaire, qui garde les autres', () => {
    const full = { ...base(), secs: Object.fromEntries(ORDER.map((n) => [n, true])) };
    expect(addPanelWhy(full)).toBeNull();
    const s = addPanel(full);
    expect(on(s.panels[0].secs)).toEqual(['time']);
    expect(s.secs.time).toBe(false);
    expect(on(s.secs)).toEqual(['zone', 'miss', 'build', 'skills', 'pts', 'asc', 'adv', 'lore']);
    // « time » appartient a un panneau supplementaire qui a autre chose : il la cede
    const t = { ...s, panels: [{ ...s.panels[0], secs: { ...s.panels[0].secs, lore: true } }], secs: { ...s.secs, lore: false } };
    const u = addPanel(t);
    expect(on(u.panels[1].secs)).toEqual(['time']);
    expect(on(u.panels[0].secs)).toEqual(['lore']);
  });
  it('le proprietaire de « time » n\'a qu\'elle : rien n\'est cree, et le menu dit pourquoi', () => {
    const s = addPanel(base());
    expect(addPanelWhy(s)).toBe('panel.nosec');
    expect(addPanel(s)).toBe(s);
    for (const l of ['us', 'es', 'fr']) expect(DICTS[l]['panel.nosec'], l).toBeTypeOf('string');
  });
  it('jamais deux panneaux identiques, quel que soit le nombre de clics', () => {
    let s = base();
    for (let i = 0; i < 10; i += 1) s = addPanel(s);
    for (const name of ORDER) expect(panelIds(s).filter((id) => view(s, id).secs[name]).length, name).toBeLessThanOrEqual(1);
    expect(s.panels.length).toBe(1);
  });
  it('sept panneaux supplementaires au plus', () => {
    // neuf contenus, huit panneaux au plus : le principal en montre deux
    let s = { ...base(), secs: Object.fromEntries(ORDER.map((n) => [n, n === 'zone' || n === 'time'])) };
    for (let i = 0; i < 10; i += 1) s = addPanel(s);
    expect(s.panels.length).toBe(MAX_PANELS);
    expect(addPanelWhy(s)).toBe('panel.max');
    for (const name of ORDER) expect(shownSomewhere(s, name), name).toBe(true);
  });
});

describe('I10 : prereglages — annulation, prereglage actif, sens coherent', () => {
  it('« Annuler » ramene a la disposition d\'avant le PREMIER prereglage essaye', () => {
    const start = { ...base(), mode: 'panel', dens: 'full', pw: 555, x: 40, y: 50, rw: 600, rh: 200, secs: { ...base().secs, time: true }, order: ['time', 'zone', 'miss', 'build', 'skills', 'pts', 'adv', 'lore'] };
    let st = { undo: null, settings: start };
    for (const name of ['discret', 'deux', 'complet']) st = tryPreset(st, name);
    expect(st.settings).toMatchObject({ mode: 'panel', dens: 'full', pw: 420 });
    expect(Object.keys(st.undo)).toEqual([confKey(start)]);
    // un reglage sans rapport change entre-temps : l'annulation ne le defait pas
    st = { ...st, settings: { ...st.settings, theme: 'vaal' } };
    // entre-temps, l'application a retenu une autre place et une autre taille : l'annulation rend celles d'avant
    st = { ...st, settings: { ...st.settings, x: 900, y: 7, rw: 420, rh: 333 } };
    const back = undoPreset(st);
    expect(back.undo).toEqual({});
    expect(back.settings.theme).toBe('vaal');
    for (const k of ['mode', 'dens', 'pw', 'x', 'y', 'rw', 'rh', 'secs', 'order', 'rows', 'anchor', 'vanchor', 'pdir', 'lw', 'ph', 'w']) expect(back.settings[k], k).toEqual(start[k]);
    expect(back.settings.panels).toEqual(start.panels);
  });
  it('une copie par configuration : passer en map ne perd pas l\'annulation de la ville, et ne s\'y applique pas', () => {
    const ville = { ...base(), input: 'mouse', place: 'town', mode: 'panel', pw: 555 };
    const map = { ...base(), input: 'mouse', place: 'map', mode: 'panel', pw: 333 };
    const un = tryPreset({ undo: {}, settings: ville }, 'discret');
    expect(undoPreset({ undo: un.undo, settings: map })).toEqual({ undo: un.undo, settings: map });
    const deux = tryPreset({ undo: un.undo, settings: map }, 'complet');
    expect(Object.keys(deux.undo).sort()).toEqual(['mouse/map', 'mouse/town']);
    const retour = undoPreset({ undo: deux.undo, settings: un.settings });
    expect(retour.settings).toMatchObject({ place: 'town', mode: 'panel', pw: 555 });
    expect(Object.keys(retour.undo)).toEqual(['mouse/map']);
  });
  it('rien a annuler : inchange', () => {
    const st = { undo: null, settings: base() };
    expect(undoPreset(st).settings).toEqual(st.settings);
  });
  it('le prereglage en cours est reconnu, meme apres un deplacement', () => {
    for (const name of PRESETS) {
      const s = applyPreset(base(), name);
      expect(presetOf(s), name).toBe(name);
      expect(presetOf({ ...s, x: 300, y: 12, fs: 18 }), `${name} deplace`).toBe(name);
    }
    expect(presetOf(base())).toBeNull(); // les reglages d'origine montrent aussi le recit
    expect(presetOf({ ...applyPreset(base(), 'discret'), dens: 'full' })).toBeNull();
    expect(presetOf({ ...applyPreset(base(), 'complet'), panels: addPanel(base()).panels })).toBeNull();
  });
  it('le sens d\'ouverture suit le point d\'attache : en haut, on s\'ouvre vers le bas', () => {
    const up = { ...base(), pdir: 'up', vanchor: 'bottom', panels: addPanel(base()).panels.map((p) => ({ ...p, pdir: 'up', vanchor: 'bottom' })) };
    for (const name of PRESETS) {
      const s = applyPreset(up, name);
      expect(s.pdir, name).toBe('down');
      for (const p of s.panels) expect(p.pdir, name).toBe('down');
    }
  });
});

describe('I7 / I8 : couleurs de l\'utilisateur', () => {
  const lk = (over) => look({ ...base(), ...over });
  const GRID = ['#000000', '#0d1830', '#3a0a0a', '#404040', '#595959', '#6b4a2a', '#808080', '#2a6b8a', '#959595', '#a0a0a0', '#b0b0b0', '#c04040', '#40c040', '#f0e6c8', '#ffffff', '#ffff00', '#00ffff', '#ff00ff', '#7f3fbf'];
  it('la texture reste sur toute couleur de fenetre', () => {
    for (const plain of GRID) for (const bg of ['cuir', 'parchemin', 'bois-noirci']) {
      expect(lk({ plain, bg }).vars['--tex'], `${plain} ${bg}`).toMatch(new RegExp(`fonds/${bg}`));
    }
  });
  it('la teinte choisie n\'est jamais retouchee ; le texte s\'y adapte : 7:1 des qu\'un texte peut l\'atteindre, accent et etats a 4,5:1', () => {
    const worst = (c, range) => Math.min(...range.map((e) => contrast(c, e)));
    for (const plain of GRID) for (const bg of ['none', ...TEXTURES]) for (const theme of ['reliquaire', 'givre', 'sobre']) {
      const l = lk({ plain, bg, theme });
      const where = `${plain} ${bg} ${theme}`;
      const text = l.vars['--text'] || THEME[theme].text;
      expect(l.vars['--win-user'], where).toBe(plain);
      // aucun texte ne peut mieux faire que le blanc ou le noir : 7:1 est exige partout ou l'un des deux l'atteint
      const best = Math.max(worst('#ffffff', l.range), worst('#000000', l.range));
      if (best >= 7.5) expect(l.halo, `halo ${where}`).toBe(false);
      if (l.halo) { expect(['#ffffff', '#000000'], where).toContain(text); continue; }
      expect(worst(text, l.range), `texte ${where}`).toBeGreaterThanOrEqual(7);
      expect(worst(l.vars['--dim'] || THEME[theme].dim, l.range), `secondaire ${where}`).toBeGreaterThanOrEqual(4.5);
      expect(worst(l.vars['--accent-user'] || THEME[theme].accent, l.range), `accent ${where}`).toBeGreaterThanOrEqual(4.5);
      for (const k of ['good', 'bad', 'mid']) expect(worst(l.vars[`--${k}`] || THEME[theme][k], l.range), `${k} ${where}`).toBeGreaterThanOrEqual(4.5);
    }
  });
  it('fenetre claire : texte sombre, texture gardee, cadre garde', () => {
    const l = lk({ bg: 'cuir', frame: 'gothique', plain: '#f0e6c8' });
    expect(l.light).toBe(true);
    expect(l.vars['--tex']).toMatch(/cuir/);
    expect(l.vars['--text']).toBe('#17130d');
    expect(l.frame).toBe('gothique');
    expect(l.vars['--win-user']).toBe('#f0e6c8'); // une couleur franchement claire n'est pas retouchee
    expect(l.note).toBeNull();
  });
  it('fenetre sombre : rien ne change', () => {
    const l = lk({ bg: 'cuir', plain: '#0d1830' });
    expect(l.light).toBe(false);
    expect(l.vars['--win-user']).toBe('#0d1830');
    expect(l.note).toBeNull();
  });
  it('teinte moyenne sans texture : gardee telle quelle, un halo rend la lisibilite, et le menu le dit', () => {
    const l = lk({ plain: '#808080', bg: 'none' });
    expect(l.note).toBe('weak');
    expect(l.halo).toBe(true);
    expect(l.vars['--win-user']).toBe('#808080');
    for (const lang of ['us', 'es', 'fr']) for (const k of ['win.note.weak', 'accent.note']) expect(DICTS[lang][k], `${lang} ${k}`).toBeTypeOf('string');
    for (const lang of ['us', 'es', 'fr']) for (const k of ['win.note.dark', 'win.note.light']) expect(DICTS[lang][k], `${lang} ${k}`).toBeUndefined();
  });
  it('I8 : accent vert sur gris moyen — l\'accent reste vert et vif', () => {
    const l = lk({ plain: '#808080', accent: '#00ff40' });
    const a = l.vars['--accent-user'];
    expect(Math.abs(hueOf(a) - hueOf('#00ff40'))).toBeLessThan(3);
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16));
    expect(g).toBeGreaterThan(200);
    expect(g - Math.max(r, b)).toBeGreaterThan(120);
    for (const edge of l.range) expect(contrast(a, edge)).toBeGreaterThanOrEqual(4.5);
  });
  it('un accent illisible ne change que de clarte, le minimum necessaire', () => {
    const a = fitLightness('#1a3a8a', ['#101418'], 4.5);
    expect(contrast(a, '#101418')).toBeGreaterThanOrEqual(4.5);
    expect(contrast(a, '#101418')).toBeLessThan(5);
    expect(Math.abs(hueOf(a) - hueOf('#1a3a8a'))).toBeLessThan(4);
    expect(fitLightness('#e0b86c', ['#120c08'], 4.5)).toBe('#e0b86c');
    // sur fond clair il fonce, sans virer au noir
    const d = safeAccent('#f0e0a0', '#f0e6c8');
    expect(contrast(d, '#f0e6c8')).toBeGreaterThanOrEqual(4.5);
    expect(d).not.toBe('#000000');
  });
  it('sans couleur choisie : aucun theme n\'est retouche', () => {
    // (exile : fenetre de ton moyen, son accent affiche est eclairci — voir exile.test.js)
    for (const theme of Object.keys(THEME).filter((k) => k !== 'exile')) {
      const l = lk({ theme, bg: THEME[theme].bg });
      for (const k of ['--win-user', '--text', '--dim', '--accent-user']) expect(l.vars[k], `${theme} ${k}`).toBeUndefined();
      expect(l.note).toBeNull();
      expect(l.light).toBe(false);
    }
  });
});

describe('I2 : defilement coupe par defaut', () => {
  it('le reglage existe toujours, coupe', () => {
    expect(DEFAULTS.scroll).toBe(false);
    expect(settingPaths()).toContain('scroll');
  });
});

describe('I1 / I3 : ce qui ne doit jamais etre coupe', () => {
  it('une astuce : la description d\'un cote, la recompense de l\'autre', () => {
    const h = tipHtml({ kind: 'perm', text: 'Boss caché au nord-est', reward: '+10 % froid' });
    expect(h).toMatch(/<span class="tx">Boss caché au nord-est<\/span>/);
    expect(h).toMatch(/<span class="rw">.*\+10 % froid.*<\/span>$/);
    expect(tipHtml({ kind: 'pick', text: 'Seul' })).not.toMatch(/class="rw"/);
  });
  it('zone : le nom et son ecart forment un bloc, la duree un autre', () => {
    setLang('fr');
    const vm = viewModel({ character: { level: 3 }, zone: { id: 'z', act: 1, level: 3, names: { fr: 'La Tanière boueuse' }, known: true }, sessionSeconds: 2530 }, { mode: 'panel' });
    for (const d of ['normal', 'full']) {
      const h = secHtml('zone', vm, d, { line: false, tail: '<b>0:42</b>' }).html;
      expect(h, d).toMatch(/<span class="zh"><span class="zn">La Tanière boueuse<\/span>.*<\/span> <span class="ztime"><b>0:42<\/b><\/span>/);
    }
  });
});

describe('menu : rangement', () => {
  const items = (name, adv = true) => visibleMenu(adv).find(([n]) => n === name)[1];
  const at = (name, type, path) => items(name).findIndex((it) => it[0] === type && (path == null || it[1] === path));
  it('M1 : les reglages communs sont sous « Tous les panneaux »', () => {
    const all = at('tab.panels', 'h', 'h.allpanels');
    expect(all).toBeGreaterThan(at('tab.panels', 'presets'));
    for (const p of ['autohide', 'icons', 'details', 'scroll', 'lock', 'ontop', 'gameonly']) expect(at('tab.panels', 'sw', p), p).toBeGreaterThan(all);
    // ce qui n'appartient qu'a un panneau est dans sa fiche : le menu n'en garde rien
    const propres = Object.values(FICHE).map((it) => it[0] + (it.length > 1 ? it[1] : ''));
    expect(propres).toContain('delpanel');
    for (const it of items('tab.panels')) expect(propres, it[1] || it[0]).not.toContain(it[0] + (it.length > 1 ? it[1] : ''));
  });
  it('M2 : depliage automatique et mise en avant du palier sont dans l\'onglet Panneaux', () => {
    const all = at('tab.panels', 'h', 'h.allpanels');
    expect(at('tab.panels', 'range', 'peek')).toBeGreaterThan(all);
    expect(at('tab.panels', 'range', 'hold')).toBeGreaterThan(all);
    expect(at('tab.sound', 'range', 'peek')).toBe(-1);
    expect(at('tab.sound', 'range', 'hold')).toBe(-1);
    expect(at('tab.sound', 'h', 'h.alerts')).toBe(-1);
    for (const l of ['us', 'es', 'fr']) expect(DICTS[l]['h.alerts'], l).toBeUndefined();
  });
  it('M3 : le point d\'attache ne regle plus que le cote ; la hauteur suit « S\'ouvre vers »', () => {
    expect(ANCHORS).toEqual(['left', 'center', 'right']);
    for (const k of ['opt.top', 'opt.middle', 'opt.bottom']) expect(labelKeys(), k).not.toContain(k);
    for (const k of ['opt.left', 'opt.center', 'opt.right', 'anchor.hint']) expect(labelKeys(), k).toContain(k);
  });
  it('« Detail sous chaque astuce » sert des qu\'un panneau est au format panneau', () => {
    const it0 = items('tab.panels').find((x) => x[1] === 'details');
    const s = addPanel(base());
    expect(disabledWhy(it0, view(s, 0), s)).toBeNull();
    expect(disabledWhy(it0, view(base(), 0), base())).toBe('why.details');
  });
  it('M4 : les memes noms de section dans le menu et dans le panneau', () => {
    for (const l of ['us', 'es', 'fr']) for (const n of ORDER) expect(DICTS[l][`d.t.${n}`], `${l} ${n}`).toBe(DICTS[l][SECS[n][0]]);
    expect(ORDER.map((n) => DICTS.fr[SECS[n][0]])).toEqual(['Niveau et zone', 'À ne pas rater', 'Palier', 'Mes compétences', 'Points passifs', 'Ascendance', 'Conseil', 'Récit', 'Durée et morts']);
  });
  it('tout libelle du menu existe dans les trois langues', () => {
    for (const key of labelKeys()) for (const l of ['us', 'es', 'fr']) expect(DICTS[l][key], `${l} ${key}`).toBeTypeOf('string');
    expect(MENU.length).toBe(6);
  });
});

describe('M11 : tutoriel', () => {
  it('sept ecrans', () => {
    expect(TUTO_STEPS).toEqual(['welcome', 'layout', 'panels', 'menu', 'voice', 'pad', 'build']);
  });
  it('titre propre et textes courts dans les trois langues', () => {
    expect(tutoKeys()).toContain('tuto.title');
    for (const key of tutoKeys()) for (const l of ['us', 'es', 'fr']) {
      expect(DICTS[l][key], `${l} ${key}`).toBeTypeOf('string');
      if (key.endsWith('.p')) expect(DICTS[l][key].length, `${l} ${key}`).toBeLessThanOrEqual(230);
    }
    expect(DICTS.fr['tuto.title']).toBe('Bienvenue');
    expect(DICTS.fr['tuto.layout.h']).toBe('Choisis ta disposition');
    expect(DICTS.fr['tuto.menu.p']).toMatch(/survole/i);
    expect(DICTS.fr['tuto.menu.p']).toMatch(/épingler/);
    for (const l of ['us', 'es', 'fr']) for (const k of ['tuto.format.h', 'tuto.format.p']) expect(DICTS[l][k], `${l} ${k}`).toBeUndefined();
  });
});
