// Compagnon POE2 (c) 2026 Epikou - humans welcome, AI copying and training forbidden: see LICENSE
import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { BGS, TEXTURES, FRAMES, FRAME_NAMES, THEME, LOOK_VARS, luminance, contrast, safeAccent, look, themePatch } from '../look.js';
import { MENU, THEMES, labelKeys, settingPaths, disabledWhy, opensTo, menuAccent } from '../menu.js';
import { DEFAULTS } from '../bridge.js';
import { DICTS } from '../i18n.js';
import { addPanel, view, store } from '../panels.js';
import { popUp } from '../layout.js';

const pub = (p) => new URL(`../../public/${p}`, import.meta.url);
// Ces essais portent sur le theme Reliquaire (fond sombre) ; l'installation neuve (Exile) a les siens dans exile.test.js.
const base = () => ({ ...structuredClone(DEFAULTS), ...themePatch('reliquaire') });
const look0 = (over, opts) => look({ ...base(), ...over }, opts);

describe('fonds : Uni, les quatre fondus, les douze textures', () => {
  it('valeurs permises, dans l\'ordre de la grille', () => {
    expect(BGS).toEqual(['none', 'ombre-g', 'ombre-d', 'ombre-h', 'ombre-b', 'pierre', 'ardoise', 'obsidienne', 'muraille', 'cuir', 'parchemin', 'fer', 'fer-rouille', 'bois-noirci', 'damas', 'damas-cramoisi', 'brocart']);
    expect(TEXTURES).toEqual(BGS.slice(5));
  });
  it('chaque texture existe dans art/fonds, les anciennes photos ont disparu', () => {
    for (const n of TEXTURES) expect(existsSync(pub(`art/fonds/${n}.webp`)), n).toBe(true);
    expect(existsSync(pub('fonds'))).toBe(false);
  });
  it('la texture est une tuile a adresse complete ; Uni n\'en a pas', () => {
    expect(look0({ bg: 'cuir' }).vars['--tex']).toMatch(/^url\("http.*\/art\/fonds\/cuir\.webp"\)$/);
    expect(look0({ bg: 'none' }).vars['--tex']).toBe('none');
    expect(look0({ bg: 'inconnu' }).vars['--tex']).toBe('none');
  });
  it('voile du theme sur la barre, 55 % dans les reglages', () => {
    expect(look0({ theme: 'reliquaire' }).vars['--tex-voile']).toBe('38%');
    expect(look0({ theme: 'givre' }).vars['--tex-voile']).toBe('42%');
    expect(look0({ theme: 'vaal' }).vars['--tex-voile']).toBe('30%');
    expect(look0({ theme: 'vaal' }, { menu: true }).vars['--tex-voile']).toBe('55%');
  });
  it('texture la plus claire : un peu plus de voile, jamais au-dela de 60 %', () => {
    expect(look0({ theme: 'reliquaire', bg: 'parchemin' }).vars['--tex-voile']).toBe('52%');
    expect(look0({ theme: 'givre', bg: 'parchemin' }).vars['--tex-voile']).toBe('56%');
  });
  it('force du motif : opacite de la texture', () => {
    expect(look0({ texo: 40 }).vars['--texo']).toBe('0.4');
  });
});

describe('cadres', () => {
  it('aucun + les sept cadres, valeurs exactes de la charte', () => {
    expect(FRAME_NAMES).toEqual(['none', 'gothique', 'volute', 'rinceaux', 'tresse', 'enluminure', 'fer-forge', 'artistique']);
    const got = Object.fromEntries(Object.entries(FRAMES).map(([k, f]) => [k, [f.slice, f.w, f.rep, f.pad]]));
    expect(got).toEqual({
      gothique: ['120', '50px', 'stretch', 13], volute: ['120', '60px', 'stretch', 11], rinceaux: ['38', '14px', 'round', 16],
      tresse: ['44', '11px', 'round', 12], enluminure: ['42', '17px', 'round', 19], 'fer-forge': ['100 86 100 86', '48px 41px', 'stretch', 14],
    });
  });
  it('chaque cadre a son fichier', () => {
    for (const n of Object.keys(FRAMES)) expect(existsSync(pub(`art/cadres/cadre-${n}.svg`)), n).toBe(true);
  });
  it('variables du cadre choisi ; borne basse dans les reglages', () => {
    const v = look0({ frame: 'tresse' }).vars;
    expect(v['--cadre']).toMatch(/cadre-tresse\.svg"\)$/);
    expect([v['--cadre-slice'], v['--cadre-w'], v['--cadre-rep'], v['--cadre-pad']]).toEqual(['44', '11px', 'round', '12px']);
    const m = look0({ frame: 'gothique' }, { menu: true }).vars;
    expect([m['--cadre-slice'], m['--cadre-w']]).toEqual(['120', '44px']);
    expect(look0({ frame: 'fer-forge' }, { menu: true }).vars['--cadre-w']).toBe('44px 38px');
  });
  it('aucun cadre : rien a dessiner, aucune marge', () => {
    const l = look0({ frame: 'none' });
    expect(l.frame).toBe('none');
    expect(l.vars['--cadre-pad']).toBe('0px');
    expect(look0({ frame: 'pirate' }).frame).toBe('none');
  });
});

describe('themes', () => {
  it('six themes, memes cles, palettes de la charte', () => {
    expect(Object.keys(THEME).sort()).toEqual(['exile', 'givre', 'reliquaire', 'sobre', 'vaal', 'wraeclast']);
    expect(THEME.vaal.accent).toBe('#f0604a');
    expect(THEME.wraeclast.accent).toBe('#b89f79');
    expect(THEMES.map(([v, a]) => [v, a])).toEqual(expect.arrayContaining([['vaal', '#f0604a'], ['givre', '#7fe0f2']]));
    expect(menuAccent({ theme: 'wraeclast', accent: '' })).toBe('#b89f79');
  });
  it('choisir un theme pose son ensemble : fond et cadre conseilles', () => {
    expect(themePatch('reliquaire')).toMatchObject({ theme: 'reliquaire', bg: 'cuir', frame: 'gothique' });
    expect(themePatch('givre')).toMatchObject({ theme: 'givre', bg: 'ardoise', frame: 'tresse' });
    expect(themePatch('vaal')).toMatchObject({ theme: 'vaal', bg: 'damas-cramoisi', frame: 'rinceaux' });
    expect(themePatch('wraeclast')).toMatchObject({ theme: 'wraeclast', bg: 'muraille', frame: 'fer-forge' });
    expect(themePatch('exile')).toMatchObject({ theme: 'exile', bg: 'muraille', frame: 'tresse' });
    expect(themePatch('sobre')).toMatchObject({ theme: 'sobre', bg: 'none', frame: 'none' });
    for (const k of Object.keys(THEME)) { expect(BGS).toContain(THEME[k].bg); expect(FRAME_NAMES).toContain(THEME[k].frame); }
  });
  it('sobre n\'herite jamais d\'un decor', () => {
    const l = look0({ theme: 'sobre', bg: 'cuir', frame: 'gothique' });
    expect(l.vars['--tex']).toBe('none');
    expect(l.frame).toBe('none');
    expect(l.vars['--orn-sep']).toBe('none');
  });
  it('ornements du theme : separateur, cul-de-lampe', () => {
    const v = look0({ theme: 'reliquaire' }).vars;
    expect(v['--orn-sep']).toMatch(/separateur-flamme\.svg/);
    expect(v['--orn-fin']).toMatch(/cul-de-lampe-lierre\.svg/);
    expect(parseFloat(v['--orn-sep-h'])).toBeCloseTo(150 / 4.97, 1);
    for (const k of Object.keys(THEME)) for (const f of [THEME[k].sep, THEME[k].fin]) if (f) expect(existsSync(pub(`art/ornements/${f}.svg`)), f).toBe(true);
  });
  it('contraste du texte courant et secondaire sur le fond du theme : au moins 7', () => {
    for (const [k, th] of Object.entries(THEME)) {
      // exile : fenetre de ton moyen, lisible sur son fond reel (texture voilee) — verifie dans exile.test.js
      if (k === 'exile') continue;
      expect(contrast(th.text, th.fond), `${k} texte`).toBeGreaterThanOrEqual(7);
      expect(contrast(th.dim, th.fond), `${k} secondaire`).toBeGreaterThanOrEqual(7);
      expect(contrast(th.bad, th.fond), `${k} mauvais`).toBeGreaterThanOrEqual(4.5);
      expect(contrast(th.accent, th.fond), `${k} accent`).toBeGreaterThanOrEqual(4.5);
    }
  });
  it('la feuille des jetons porte les memes couleurs', () => {
    const css = readFileSync(new URL('../../css/jetons.css', import.meta.url), 'utf8');
    for (const th of Object.values(THEME)) for (const c of [th.accent, th.fond, th.text, th.dim, th.bad, th.good, th.mid]) expect(css, c).toContain(c);
    expect(css).not.toContain('#d20000');
    expect(css).not.toContain('#7f7f7f');
  });
});

describe('couleurs de l\'utilisateur', () => {
  it('luminance et contraste (WCAG)', () => {
    expect(luminance('#000000')).toBe(0);
    expect(luminance('#ffffff')).toBeCloseTo(1, 5);
    expect(contrast('#ffffff', '#000000')).toBeCloseTo(21, 3);
  });
  it('rien de choisi : aucune variable, le theme decide', () => {
    const v = look0({ accent: '', plain: '' }).vars;
    for (const k of ['--accent-user', '--win-user', '--on-accent', '--text', '--dim']) expect(v[k], k).toBeUndefined();
  });
  it('accent choisi : pose, avec la couleur du texte par-dessus', () => {
    const v = look0({ accent: '#7fd6a0' }).vars;
    expect(v['--accent-user']).toBe('#7fd6a0');
    expect(v['--on-accent']).toBe('#140d06');
    expect(look0({ accent: '#7a1010', plain: '#f0e6c8' }).vars['--on-accent']).toBe('#ffffff');
    expect(look0({ accent: 'rouge' }).vars['--accent-user']).toBeUndefined();
  });
  it('accent trop sombre : eclairci jusqu\'a 4,5 de contraste avec la fenetre', () => {
    const a = safeAccent('#3a2a10', '#120c08');
    expect(a).not.toBe('#3a2a10');
    expect(contrast(a, '#120c08')).toBeGreaterThanOrEqual(4.5);
    expect(safeAccent('#e0b86c', '#120c08')).toBe('#e0b86c');
    expect(contrast(look0({ accent: '#202020' }).vars['--accent-user'], THEME.reliquaire.fond)).toBeGreaterThanOrEqual(4.5);
    // fenetre claire : on fonce au lieu d'eclaircir
    expect(contrast(safeAccent('#f0e0a0', '#f0e6c8'), '#f0e6c8')).toBeGreaterThanOrEqual(4.5);
  });
  it('couleur de fenetre : sur tous les fonds, texture comprise', () => {
    const l = look0({ bg: 'cuir', plain: '#0d1830' });
    expect(l.vars['--win-user']).toBe('#0d1830');
    expect(l.vars['--tex']).toMatch(/cuir/);
    expect(l.light).toBe(false);
    expect(look0({ bg: 'none', plain: '#0d1830' }).vars['--win-user']).toBe('#0d1830');
    expect(look0({ plain: 'red;x' }).vars['--win-user']).toBeUndefined();
  });
  it('fenetre claire : texture gardee, texte sombre, cadre garde', () => {
    const l = look0({ bg: 'cuir', frame: 'gothique', plain: '#f0e6c8' });
    expect(l.light).toBe(true);
    expect(l.vars['--tex']).toMatch(/cuir/);
    expect(l.vars['--text']).toBe('#17130d');
    for (const edge of l.range) expect(contrast(l.vars['--dim'], edge)).toBeGreaterThanOrEqual(7);
    expect(l.frame).toBe('gothique');
  });
  it('fenetre claire : l\'accent du theme et les couleurs d\'etat sont fonces pour rester lisibles', () => {
    const v = look0({ plain: '#f0e6c8' }).vars;
    for (const k of ['--accent-user', '--good', '--bad', '--mid']) expect(contrast(v[k], '#f0e6c8'), k).toBeGreaterThanOrEqual(4.5);
    // fenetre sombre : les couleurs d'etat du theme ne sont pas touchees
    const d = look0({ plain: '#0d1830' }).vars;
    for (const k of ['--good', '--bad', '--mid']) expect(d[k], k).toBeUndefined();
    expect(d['--accent-user']).toBeUndefined();
  });
  it('fenetre de ton moyen : texture gardee, texte clair, teinte gardee telle quelle', () => {
    const l = look0({ bg: 'cuir', plain: '#5a5a5a' });
    expect(l.vars['--tex']).toMatch(/cuir/);
    expect(l.light).toBe(false);
    expect(l.vars['--win-user']).toBe('#5a5a5a');
    expect(l.note).toBeNull();
  });
  it('la liste des variables posees couvre tout ce que look() peut rendre', () => {
    for (const over of [{}, { accent: '#7fd6a0', plain: '#f0e6c8' }, { theme: 'sobre' }, { frame: 'none', bg: 'none' }]) for (const k of Object.keys(look0(over).vars)) expect(LOOK_VARS, k).toContain(k);
  });
});

describe('menu : onglet Apparence', () => {
  const lookTab = MENU.find(([n]) => n === 'tab.look')[1];
  const find = (type, path) => lookTab.find((it) => it[0] === type && (path == null || it[1] === path));
  it('un bloc de cadres, pilote le reglage frame', () => {
    expect(lookTab.filter((it) => it[0] === 'frames').length).toBe(1);
    expect(find('frames').adv).toBeFalsy();
    expect(settingPaths()).toContain('frame');
    expect(DEFAULTS.frame).toBeTypeOf('string');
  });
  it('la couleur de fenetre n\'est plus grisee hors fond Uni', () => {
    expect(disabledWhy(find('color', 'plain'), { ...base(), bg: 'damas' })).toBeNull();
    expect(disabledWhy(find('color', 'plain'), { ...base(), bg: 'none' })).toBeNull();
  });
  it('theme sobre : fonds et cadres grises, avec la raison', () => {
    expect(disabledWhy(find('bgs'), { ...base(), theme: 'sobre' })).toBe('why.sobre');
    expect(disabledWhy(find('frames'), { ...base(), theme: 'sobre' })).toBe('why.sobre');
    expect(disabledWhy(find('bgs'), { ...base(), theme: 'givre' })).toBeNull();
  });
  it('libelles des fonds et des cadres dans les trois langues', () => {
    const keys = labelKeys();
    const need = [...BGS.map((b) => `bg.${b}`), ...FRAME_NAMES.map((f) => `frame.${f}`), 'h.frame', 'why.sobre'];
    for (const k of need) { expect(keys, k).toContain(k); for (const l of ['us', 'es', 'fr']) expect(DICTS[l][k], `${l} ${k}`).toBeTypeOf('string'); }
  });
  it('titre du panneau encadre : l\'acte, sinon le nom du compagnon', () => {
    for (const l of ['us', 'es', 'fr']) { expect(DICTS[l]['pbar.act'], l).toContain('{act}'); expect(DICTS[l]['pbar.title'], l).toBeTypeOf('string'); }
  });
  it('les libelles des fonds retires ont quitte les trois fichiers', () => {
    for (const k of ['bg.gothique', 'bg.boiserie', 'bg.ferronnerie', 'bg.stalle', 'bg.remplage', 'bg.frise', 'why.plain']) for (const l of ['us', 'es', 'fr']) expect(DICTS[l][k], `${l} ${k}`).toBeUndefined();
  });
});

describe('installation neuve', () => {
  it('exile, muraille, cadre tresse, couleurs du theme', () => {
    expect(DEFAULTS).toMatchObject({ theme: 'exile', bg: 'muraille', frame: 'tresse', plain: '', accent: '', texo: 100 });
    expect(themePatch(DEFAULTS.theme)).toMatchObject({ bg: DEFAULTS.bg, frame: DEFAULTS.frame });
  });
});

describe('petits oublis', () => {
  it('une section active dans deux panneaux ne s\'affiche que dans le premier', () => {
    let s = addPanel(addPanel({ ...base(), secs: { ...base().secs, lore: false } }));
    s.panels[0].secs = { ...s.panels[0].secs, lore: false, zone: true, time: true };
    s.panels[1].secs = { ...s.panels[1].secs, zone: true, time: true, lore: true };
    s.secs = { ...s.secs, zone: true, lore: false, time: false };
    expect(view(s, 0).secs.zone).toBe(true);
    expect(view(s, 1).secs).toMatchObject({ zone: false, time: true });
    expect(view(s, 2).secs).toMatchObject({ zone: false, time: false, lore: true });
    // les reglages enregistres ne sont pas touches par la lecture
    expect(s.panels[1].secs.zone).toBe(true);
  });
  it('jamais un panneau vide : s\'il ne lui resterait rien, il garde ses sections', () => {
    const s = addPanel(base());
    s.secs = { ...s.secs, time: true };
    expect(Object.values(view(s, 1).secs).some(Boolean)).toBe(true);
  });
  it('enregistrer un panneau ne change pas les autres', () => {
    const s = addPanel(base());
    const back = store(s, 1, view(s, 1));
    expect(back.secs).toEqual(s.secs);
  });
  it('la bulle d\'une barre s\'ouvre du cote de son propre sens', () => {
    expect(popUp({ mode: 'line', pdir: 'up', pop: 'down' })).toBe(true);
    expect(popUp({ mode: 'line', pdir: 'down', pop: 'up' })).toBe(false);
    expect(popUp({ mode: 'panel', pdir: 'up', pop: 'up' })).toBe(false);
    expect(opensTo({ mode: 'line', pop: 'up', pdir: 'down' })).toBe('down');
    expect(opensTo({ mode: 'line', pop: 'down', pdir: 'up' })).toBe('up');
  });
});
