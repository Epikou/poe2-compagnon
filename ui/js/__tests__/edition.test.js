// Compagnon POE2 (c) 2026 Epikou - humans welcome, AI copying and training forbidden: see LICENSE
import { describe, it, expect } from 'vitest';
import { DEFAULTS } from '../bridge.js';
import { DICTS, setLang, t } from '../i18n.js';
import { exemple } from '../exemple.js';
import { viewModel, SECTIONS } from '../sections.js';
import { menuOuvert, lieuPour, ancresChangees, conseils, autreLieu, confDe, depart, conf, poser, separe, resultat, bilan, dit, placeCss, placeAide, enReel, placeLibre, lignesDe, colle, glisse, etire, placeFiche, HELP_KEYS } from '../edition-regles.js';

const copie = (o) => JSON.parse(JSON.stringify(o));
const secs = (...on) => Object.fromEntries(SECTIONS.map((n) => [n, on.includes(n)]));
const panneau = (id, o = {}) => ({ id, dens: 'normal', mode: 'panel', rows: 1, pdir: 'down', disp: 'h', secs: secs('pts'), order: [...SECTIONS], fs: 15, anchor: 'left', vanchor: 'top', w: {}, pw: 300, ph: 0, lw: 0, x: 10, y: 20, rw: 308, rh: 101, ...o });
const aide = Object.fromEntries(HELP_KEYS.map((k) => [k, DEFAULTS[k]]));
const uneConf = (x, panels = [panneau(1)]) => ({ main: panneau(1, { mode: 'line', secs: secs('zone'), x }), panels, help: { ...aide } });
/** Configuration active a la racine, les trois autres en attente. */
function donnees() {
  const { id, ...main } = uneConf(101).main;
  return {
    settings: { ...copie(DEFAULTS), ...main, panels: [panneau(1), panneau(2, { secs: secs('lore') })], input: 'pad', place: 'map', perInput: true,
      confs: { 'pad/town': uneConf(102), 'mouse/town': uneConf(103), 'mouse/map': uneConf(104) } },
    place: 'map', pad: true, kind: 'xbox', screen: { x: 0, y: 0, w: 2560, h: 1440 }, scale: 1, id: 0,
  };
}
const faire = (o = {}) => { const d = donnees(); return depart({ ...d, ...o, settings: { ...d.settings, ...o.settings } }); };

describe('les quatre configurations', () => {
  it('au depart : celle qui est active, les autres attendent', () => {
    const e = faire();
    expect([e.input, e.place, e.S.x]).toEqual(['pad', 'map', 101]);
    expect(['pad/town', 'mouse/town', 'mouse/map'].map((k) => conf(e, ...k.split('/')).main.x)).toEqual([102, 103, 104]);
  });
  it('on ouvre sur l\'endroit et la commande du moment', () => {
    expect(faire({ place: 'town', pad: false }).S.x).toBe(103);
  });
  it('une configuration absente : le meme endroit avec l\'autre commande, sinon l\'active', () => {
    const e = faire({ settings: { confs: { 'mouse/town': uneConf(103) } } });
    expect([conf(e, 'pad', 'town').main.x, conf(e, 'mouse', 'map').main.x]).toEqual([103, 101]);
  });
  it('commande encore inconnue (installation neuve) : celle qui est branchee', () => {
    const e = faire({ pad: false, settings: { input: 'new', confs: {} } });
    expect([e.input, e.S.x]).toEqual(['mouse', 101]);
  });
  it('passer de l\'une a l\'autre garde ce qu\'on y a change', () => {
    const e = faire();
    e.S.x = 7;
    poser(e, 'mouse', 'town');
    expect([e.S.x, e.S.panels.length]).toEqual([103, 1]);
    poser(e, 'pad', 'map');
    expect([e.S.x, e.S.panels.length]).toEqual([7, 2]);
  });
  it('l\'aide manette fait partie de la configuration', () => {
    const e = faire();
    e.S.haide = false; e.S.gx = 55;
    poser(e, 'pad', 'town');
    expect([e.S.haide, e.S.gx]).toEqual([true, null]);
    poser(e, 'pad', 'map');
    expect([e.S.haide, e.S.gx]).toEqual([false, 55]);
  });
  it('« Pareil » : deux cles seulement, l\'autre commande est oubliee', () => {
    const e = faire();
    e.S.perInput = false;
    const r = resultat(e);
    expect([r.perInput, r.input, Object.keys(r.confs).sort()]).toEqual([false, 'pad', ['pad/map', 'pad/menu', 'pad/town']]);
  });
  it('separer de nouveau : l\'autre commande part d\'une copie', () => {
    const e = faire({ settings: { perInput: false, confs: { 'pad/town': uneConf(102) } } });
    e.S.perInput = true; separe(e); poser(e, 'mouse', 'town');
    expect(e.S.x).toBe(102);
    e.S.x = 1;
    expect(conf(e, 'pad', 'town').main.x).toBe(102);
    expect(Object.keys(resultat(e).confs).length).toBe(6);
  });
  it('sans separation, la commande branchee ne change rien a ce qu\'on voit', () => {
    const e = faire({ pad: false, settings: { perInput: false, confs: { 'pad/town': uneConf(102) } } });
    expect([e.input, e.S.x]).toEqual(['pad', 101]);
  });
  it('rien touche : chaque valeur revient exactement, meme apres avoir tout visite', () => {
    const d = donnees(); d.scale = 1.5; d.settings.x = -1911; d.settings.rw = 333;
    const avant = copie(d.settings);
    const e = depart(d);
    for (const k of ['mouse/town', 'pad/town', 'mouse/map', 'pad/map']) poser(e, ...k.split('/'));
    const r = resultat(e);
    expect(r.confs['pad/map']).toEqual(confDe(avant));
    for (const k of ['pad/town', 'mouse/town', 'mouse/map']) expect(r.confs[k]).toEqual(avant.confs[k]);
    expect([r.hl, r.hsym]).toEqual([avant.hl, avant.hsym]);
    expect(d.settings).toEqual(avant);
  });
});

describe('la disposition des menus du jeu', () => {
  it('ouverte quand un menu est ouvert ; absente, elle part de la map', () => {
    const e = faire({ place: 'menu' });
    expect([e.place, e.S.x]).toEqual(['menu', 101]);
    expect(conf(e, 'mouse', 'menu').main.x).toBe(104);
  });
  it('gardee a part, et enregistree avec les autres', () => {
    const e = faire({ settings: { confs: { 'pad/town': uneConf(102), 'mouse/town': uneConf(103), 'mouse/map': uneConf(104), 'pad/menu': uneConf(105) } } });
    poser(e, 'pad', 'menu');
    expect(e.S.x).toBe(105);
    e.S.x = 9;
    poser(e, 'pad', 'map');
    expect(resultat(e).confs['pad/menu'].main.x).toBe(9);
    expect(Object.keys(resultat(e).confs).sort()).toEqual(['mouse/map', 'mouse/menu', 'mouse/town', 'pad/map', 'pad/menu', 'pad/town']);
  });
  it('« copier » depuis un menu prend la map', () => expect(autreLieu('menu')).toBe('map'));
  it('nommee dans les trois langues', () => {
    for (const lang of ['fr', 'us', 'es']) { setLang(lang); expect(t('ed.menu')).not.toBe('ed.menu'); }
    setLang('fr');
    expect(dit([{ quoi: 'n', n: 1, ou: 'pad/menu' }], t, true)).toBe('Manette, menu : 1 panneau modifié');
  });
});

describe('bilan des changements', () => {
  const partir = (o) => { const e = faire(o); return [e, copie(e)]; };
  it('rien au depart, et rien quand on revient en arriere', () => {
    const [e, a] = partir();
    expect(bilan(e, a)).toEqual([]);
    e.S.x += 5; expect(bilan(e, a).length).toBe(1);
    e.S.x -= 5; expect(bilan(e, a)).toEqual([]);
  });
  it('compte les panneaux modifies, ajoutes, retires, l\'aide et les options, par configuration', () => {
    const [e, a] = partir();
    e.S.panels = [{ ...e.S.panels[0], fs: 20 }, panneau(5)]; e.S.gx = 4; e.S.hl = '#ff9d2e';
    poser(e, 'mouse', 'town'); e.S.dens = 'full';
    expect(bilan(e, a)).toEqual([
      { quoi: 'n', n: 1, ou: 'pad/map' }, { quoi: 'plus', n: 1, ou: 'pad/map' }, { quoi: 'moins', n: 1, ou: 'pad/map' }, { quoi: 'pad', n: 1, ou: 'pad/map' },
      { quoi: 'n', n: 1, ou: 'mouse/town' }, { quoi: 'gen', n: 1, ou: '' },
    ]);
  });
  it('se dit en une phrase, dans les trois langues', () => {
    const l = [{ quoi: 'n', n: 1, ou: 'pad/map' }, { quoi: 'plus', n: 2, ou: 'pad/map' }, { quoi: 'gen', n: 1, ou: '' }];
    setLang('fr');
    expect(dit(l, t, true)).toBe('Manette, map : 1 panneau modifié, ajouts : 2 · options changées');
    expect(dit(l.slice(0, 1), t, false)).toBe('Map : 1 panneau modifié');
    for (const c of ['us', 'es', 'fr']) { setLang(c); expect(dit(l, t, true)).not.toMatch(/ed\.|[{}]/); }
    setLang('us');
  });
  it('tous les textes existent dans les trois langues', () => {
    const cles = (c) => Object.keys(DICTS[c]).filter((k) => k.startsWith('ed.')).sort();
    expect(cles('us').length).toBeGreaterThan(30);
    expect(cles('fr')).toEqual(cles('us')); expect(cles('es')).toEqual(cles('us'));
  });
});

describe('places : pixels de l\'ecran et pixels de la page', () => {
  const A = { x: 0, y: 0, w: 2560, h: 1440 };
  it('deuxieme ecran, zoom de 150 % : aller et retour exacts', () => {
    const s = { x: 2560, y: -200, w: 3840, h: 2160 };
    const p = { x: 2560 + 301, y: 101, rw: 450, rh: 150, anchor: 'left', vanchor: 'top' };
    const c = placeCss(p, { w: 300, h: 100 }, s, 1.5);
    expect(c.x).toBeCloseTo(301 / 1.5, 6); expect(c.y).toBeCloseTo(301 / 1.5, 6);
    expect(enReel({ ...c, w: 300, h: 100 }, s, 1.5)).toEqual({ x: p.x, y: p.y, rw: 450, rh: 150 });
  });
  it('le contenu change de taille : le point d\'attache ne bouge pas', () => {
    const p = { x: 1000, y: 500, rw: 300, rh: 100, anchor: 'right', vanchor: 'bottom' };
    expect(placeCss(p, { w: 200, h: 60 }, A, 1)).toEqual({ x: 1100, y: 540 });
    expect(placeCss({ ...p, anchor: 'center' }, { w: 200, h: 60 }, A, 1)).toEqual({ x: 1050, y: 540 });
  });
  it('colle a un bord, il y reste, comme dans l\'application', () => {
    expect(placeCss({ x: 2260, y: 0, rw: 300, rh: 100, anchor: 'left', vanchor: 'bottom' }, { w: 400, h: 60 }, A, 1)).toEqual({ x: 2160, y: 0 });
  });
  it('place sans taille connue : telle quelle ; aucune place : rien', () => {
    expect(placeCss({ x: 12, y: 34, rw: null, rh: null, anchor: 'right' }, { w: 400, h: 60 }, A, 1)).toEqual({ x: 12, y: 34 });
    expect(placeCss({ x: null, y: null }, { w: 1, h: 1 }, A, 1)).toBeNull();
  });
  it('panneau sur un autre ecran : montre ici en entier, sans toucher a ses valeurs', () => {
    const p = { x: -1900, y: 5000, rw: 300, rh: 100, anchor: 'left', vanchor: 'top' }; const avant = copie(p);
    expect(placeCss(p, { w: 300, h: 100 }, A, 1)).toEqual({ x: 0, y: 1340 });
    expect(p).toEqual(avant);
  });
  it('a moitie sorti : montre la ou il est, 40 pixels au moins restent visibles', () => {
    expect(placeCss({ x: -100, y: 200, rw: 300, rh: 100, anchor: 'left' }, { w: 300, h: 100 }, A, 1)).toEqual({ x: -100, y: 200 });
    expect(placeCss({ x: -290, y: 200, rw: 300, rh: 100, anchor: 'left' }, { w: 300, h: 100 }, A, 1).x).toBe(-260);
  });
  it('l\'aide manette sans place : en haut, a droite en jeu et au milieu aux commandes', () => {
    expect(placeAide({}, 'game', { w: 200, h: 40 }, A, 1)).toEqual({ x: 2360, y: 0 });
    expect(placeAide({}, 'ctl', { w: 200, h: 40 }, A, 2)).toEqual({ x: 540, y: 0 });
    expect(placeAide({ gx: 5, gy: 6, grw: 200, grh: 40 }, 'game', { w: 200, h: 40 }, A, 1)).toEqual({ x: 5, y: 6 });
  });
  it('un panneau neuf va la ou c\'est libre', () => {
    const pris = [{ x: 0, y: 0, w: 600, h: 400 }];
    const p = placeLibre({ w: 300, h: 100 }, pris, { w: 1280, h: 720 });
    expect(p.y >= 400 || p.x >= 600).toBe(true);
    expect(placeLibre({ w: 300, h: 100 }, [{ x: 0, y: 0, w: 1280, h: 720 }], { w: 1280, h: 720 })).toEqual({ x: 40, y: 120 });
  });
});

describe('accroche', () => {
  const ecran = { w: 1600, h: 900 }; const r = { x: 104, y: 104, w: 200, h: 100 };
  const l = lignesDe(ecran, [{ x: 600, y: 300, w: 100, h: 50 }]);
  it('la ligne la plus proche, a 9 pixels au plus', () => {
    expect(colle([100, 205], [108, 200])).toEqual({ e: -5, l: 200 });
    expect(colle([100], [110])).toBeNull();
  });
  it('bords de l\'ecran et autres panneaux d\'abord, sinon la grille', () => {
    expect(glisse(r, 291, 0, l, { grille: 40 })).toMatchObject({ x: 400, gx: { l: 600 } });
    expect(glisse(r, 31, 0, l, { grille: 40 })).toMatchObject({ x: 120, y: 120, gx: null });
    expect(glisse(r, 600, 0, l, { grille: 40 })).toMatchObject({ x: 700, gx: { l: 700 } });
  });
  it('accroche coupee : exactement la souris, mais jamais hors de l\'ecran', () => {
    expect(glisse(r, 31, 7, l, { grille: 40, libre: true })).toMatchObject({ x: 135, y: 111, gx: null, gy: null });
    expect(glisse(r, -900, 5000, l, { grille: 40, libre: true })).toMatchObject({ x: 4, y: 796 });
  });
  it('le coin : largeur et hauteur ; en ligne, la hauteur suit la souris', () => {
    expect(etire(r, 290, 33, l, { grille: 40 })).toMatchObject({ dw: 296, dh: 36, gx: { l: 600 } });
    expect(etire(r, 290, 33, l, { grille: 40, ligne: true })).toMatchObject({ dh: 33, gy: null });
    expect(etire(r, 9000, 9000, l, { libre: true })).toMatchObject({ dw: 1292, dh: 692 });
  });
});

describe('la fiche a cote du panneau', () => {
  const ecran = { w: 1600, h: 900 }; const barre = { x: 442, y: 62, w: 716, h: 170 }; const f = { w: 348, h: 400 };
  const sur = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
  it('toujours a l\'ecran, sans cacher le panneau regle', () => {
    for (const o of [{ x: 0, y: 0, w: 300, h: 100 }, { x: 1300, y: 700, w: 300, h: 200 }, { x: 600, y: 820, w: 400, h: 80 }]) {
      const p = { ...placeFiche(o, f, barre, [], ecran), ...f };
      expect(sur(p, o)).toBe(false);
      expect(p.x >= 4 && p.y >= 4 && p.x + p.w <= 1596 && p.y + p.h <= 896).toBe(true);
    }
  });
  it('du cote ou elle cache le moins les autres', () => {
    const o = { x: 700, y: 400, w: 200, h: 100 };
    expect(placeFiche(o, f, barre, [{ x: 914, y: 300, w: 600, h: 500 }], ecran).x).toBeLessThan(700);
    expect(placeFiche(o, f, barre, [{ x: 100, y: 300, w: 590, h: 500 }], ecran).x).toBeGreaterThan(900);
  });
});

describe('contenu d\'exemple', () => {
  const C = { ...DEFAULTS, autohide: true };
  for (const lang of ['us', 'fr', 'es']) for (const town of [true, false]) it(`tout est rempli (${lang}, ${town ? 'ville' : 'map'})`, () => {
    setLang(lang);
    const vm = viewModel(exemple(lang, town), C);
    expect(vm.message).toBeNull();
    expect(vm.zone.name).toBeTruthy();
    expect([vm.miss.items.length, vm.skills.length > 0, vm.build.reached, vm.pts.due, vm.asc.due]).toEqual([2, true, true, 2, 2]);
    expect(vm.adv.code).toBe('survive'); expect(vm.lore.short).toBeTruthy(); expect(vm.time.n).toBe(2);
    setLang('us');
  });
  it('neuf a chaque appel, la langue peut etre omise', () => {
    const a = exemple('fr', true); a.tips.length = 0;
    expect(exemple('fr', true).tips.length).toBe(2);
    expect([exemple(true).town, exemple().town, exemple('us', true).zone.id]).toEqual([true, false, 'g1_town']);
    for (const x of exemple().tips) expect(Object.keys(x.text)).toEqual(['us', 'fr', 'es']);
  });
});

describe('le pont, dans une iframe du mode edition', () => {
  it('tout passe par la fenetre du mode edition', async () => {
    const { vi } = await import('vitest');
    vi.resetModules();
    const vus = [];
    const win = { parent: { HOTE: { invoke: async (w, c, a) => { vus.push([w === win, c, a]); return 5; }, emit: async (e, p) => vus.push([e, p]), listen: (w, e) => vus.push([w === win, e]) } } };
    globalThis.window = win;
    try {
      const b = await import('../bridge.js');
      expect([b.inTauri, b.inFrame]).toEqual([true, true]);
      expect(await b.invoke('get_settings', { a: 1 })).toBe(5);
      await b.broadcast('x', 2); await b.listen('y', () => {});
      expect(vus).toEqual([[true, 'get_settings', { a: 1 }], ['x', 2], [true, 'y']]);
    } finally { delete globalThis.window; vi.resetModules(); }
  });
});

describe('supprimer le dernier panneau en edition', () => {
  const avant = (o = {}) => ({ ...copie(DEFAULTS), anchor: 'left', vanchor: 'top', panels: [], ...o });
  it('le principal retire ne fait pas planter le redessin', () => {
    const n = { ...avant(), secs: secs() };
    expect(() => ancresChangees(avant(), n)).not.toThrow();
    expect(ancresChangees(avant(), n)).toEqual([]);
  });
  it('un cote change est toujours vu, sur le principal comme sur un autre', () => {
    const prec = avant({ panels: [panneau(2)] });
    const n = { ...prec, vanchor: 'bottom', panels: [panneau(2, { anchor: 'right' })] };
    expect(ancresChangees(prec, n)).toEqual([0, 2]);
  });
});

describe('les zones conseillees des menus du jeu', () => {
  it("seulement dans l'onglet Menu", () => {
    expect(conseils('menu').length).toBeGreaterThan(3);
    expect([conseils('town'), conseils('map')]).toEqual([[], []]);
  });
  it("des rectangles dans l'ecran, en part de sa taille, qui ne se chevauchent pas", () => {
    const z = conseils('menu');
    for (const r of z) { expect(r.x >= 0 && r.y >= 0 && r.x + r.w <= 1 && r.y + r.h <= 1 && r.w > 0 && r.h > 0, JSON.stringify(r)).toBe(true); }
    const croise = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
    z.forEach((a, i) => z.slice(i + 1).forEach((b) => expect(croise(a, b), JSON.stringify([a, b])).toBe(false)));
  });
  it("la colonne de gauche va du bord jusqu'au panneau du personnage ; plus rien le long du bord droit", () => {
    const z = conseils('menu');
    expect(z.some((r) => r.x <= 0.003 && r.x + r.w >= 0.047 && r.y <= 0.138 && r.y + r.h >= 0.887)).toBe(true);
    expect(z.filter((r) => r.x + r.w > 0.96 && r.y < 0.866 && r.y + r.h > 0.245)).toEqual([]);
  });
  it('laissent libre la droite du bandeau du haut, ou le jeu a un element', () => {
    const r = { x: 0.58, y: 0.112, w: 0.2375, h: 0.019 };
    expect(conseils('menu').filter((z) => z.x < r.x + r.w && r.x < z.x + z.w && z.y < r.y + r.h && r.y < z.y + z.h)).toEqual([]);
  });
  it("laissent libre le centre de l'ecran, ou le jeu montre ses menus", () => {
    expect(conseils('menu').some((r) => r.x < 0.5 && r.x + r.w > 0.5 && r.y < 0.5 && r.y + r.h > 0.5)).toBe(false);
  });
});

describe('le lieu Menu : manette seulement', () => {
  it('au clavier, le jeu ne signale pas ses menus : pas de disposition Menu', () => {
    expect(menuOuvert('pad', true)).toBe(true);
    expect(menuOuvert('mouse', true)).toBe(false);
    expect(menuOuvert('mouse', false)).toBe(true); // « Pareil » : une disposition commune, la manette s'en sert
  });
  it('passer au clavier depuis Menu ramene en ville', () => {
    expect(lieuPour('menu', 'mouse', true)).toBe('town');
    expect(lieuPour('menu', 'pad', true)).toBe('menu');
    expect(lieuPour('map', 'mouse', true)).toBe('map');
  });
  it('le libelle dit « manette seulement », dans chaque langue', () => {
    for (const lang of ['fr', 'us', 'es']) { setLang(lang); for (const k of ['ed.menu.pad', 'ed.menu.btn']) expect(t(k)).not.toBe(k); }
    setLang('fr');
  });
});

describe('contenu du mode edition', () => {
  it('montre le vrai contenu du jeu partie par partie, l\'exemple dans chaque partie vide', async () => {
    const { contenuEdition } = await import('../edition-regles.js');
    const { exemple } = await import('../exemple.js');
    const plein = { ...exemple('fr', false), zone: { id: 'g1_5', names: { fr: 'Terrains de chasse' } }, town: false, tips: [{ kind: 'pick', text: 'vrai' }] };
    expect(contenuEdition(plein, 'fr', true)).toEqual(plein);
    expect(contenuEdition(plein, 'fr', true)).not.toBe(plein);
    const vrai = { zone: { id: 'g1_5', names: { fr: 'Terrains de chasse' } }, town: false, tips: [], passive: null, chapters: [], currentChapter: null, skills: [{ level: 1, name: 'Vraie', supports: [] }] };
    const c = contenuEdition(vrai, 'fr', true);
    expect(c.zone.id).toBe('g1_5');
    expect(c.skills[0].name).toBe('Vraie');
    expect(c.tips).toEqual(exemple('fr', false).tips);
    expect(c.passive.name).toBe('Projectile Damage');
    expect([c.chapters.length, c.currentChapter]).toEqual([1, 0]);
    expect(vrai.tips).toEqual([]);
    expect(contenuEdition(null, 'fr', true).zone.id).toBe('g1_town');
    expect(contenuEdition({ zone: null }, 'fr', false).zone.id).toBe('g1_12');
  });
});

describe('accroche fine', () => {
  it('une grille extra fine, et on se deplace toujours sur elle, quelle que soit la grille affichee', async () => {
    const R = await import('../edition-regles.js');
    const fs = await import('node:fs');
    expect(R.PAS).toBe(10);
    expect(fs.readFileSync(new URL('../../edition.html', import.meta.url), 'utf8')).toContain('data-v="10" data-t="g10"');
    const lignes = { ecran: { w: 1920, h: 1080 }, vx: [], vy: [] };
    expect(R.glisse({ x: 100, y: 100, w: 200, h: 80 }, 13, 7, lignes, { grille: R.PAS })).toMatchObject({ x: 110, y: 110 });
  });
  it('un panneau descend jusqu\'a 90 x 24', async () => {
    const { clampSize } = await import('../layout.js');
    expect(clampSize('panel', 10, 10, 15)).toMatchObject({ w: 90, h: 24 });
  });
});

describe('fiche du panneau', () => {
  it('contenu et plus de reglages deplies au depart, la fiche a la hauteur de son contenu', async () => {
    const fs = await import('node:fs');
    const src = fs.readFileSync(new URL('../popup.js', import.meta.url), 'utf8');
    // Les groupes se replient ; ce qui est deplie est retenu pendant la seance.
    expect(src).toContain("const RETENU = 'menu-ed:ouverts';");
    expect(src).toMatch(/Math\.min\(kind === 'fiche' \|\| kind === 'carte' \? Infinity : MENU_MAX,/);
  });
});

describe('la transparence du fond, dans le mode edition', () => {
  it('la barre du mode edition prend la transparence de son apparence (fond et cadre), comme les panneaux', async () => {
    const { readFileSync } = await import('node:fs');
    const ed = readFileSync('ui/js/edition.js', 'utf8');
    const habille = ed.slice(ed.indexOf('function habille()'), ed.indexOf('function vide()'));
    for (const k of ['alpha', 'calpha']) expect(habille, k).toContain(`barre.style.setProperty('--${k}', (V.${k} ?? 100) / 100);`);
    const css = readFileSync('ui/css/edition.css', 'utf8');
    expect(css).toMatch(/#barre>\.bgl\{[^}]*opacity:var\(--alpha,1\)/);
    expect(css).toMatch(/#barre:not\(\.art\)::after\{[^}]*opacity:var\(--calpha,1\)/);
  });
});
