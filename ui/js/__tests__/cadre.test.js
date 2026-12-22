// Compagnon POE2 (c) 2026 Epikou - humans welcome, AI copying and training forbidden: see LICENSE
import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { CHOIX, choixDe, inverse, mesures, moulure, pieces } from '../cadre.js';
import { DEFAULTS } from '../bridge.js';
import { look, ART, LOOK_VARS } from '../look.js';
import { MENU, settingPaths, labelKeys } from '../menu.js';
import { DICTS } from '../i18n.js';

const existe = (f) => existsSync(new URL(`../../public/art/cadre-artistique/${f}.webp`, import.meta.url));
const tous = CHOIX.reduce((l, [k, vals]) => l.flatMap((e) => vals.map((v) => ({ ...e, [k]: v }))), [{}]);
const noms = (C, W = 600, H = 46) => pieces(C, mesures(C), W, H).pieces.map((p) => p.f);

describe('cadre artistique', () => {
  it('choix de depart : ceux de l\'application ; une valeur inconnue y revient', () => {
    expect(DEFAULTS).toMatchObject(choixDe({}));
    expect(choixDe({ artTaille: 'immense', artOr: 'complet' })).toMatchObject({ artTaille: 'normale', artOr: 'complet' });
  });
  it('chaque combinaison a toutes ses images, sans chevauchement a la largeur minimale', () => {
    for (const C of tous) {
      const m = mesures(C);
      const { pieces: all } = pieces(C, m, m.min, 46);
      for (const p of [moulure(C), ...all.map((x) => x.f)]) expect(existe(p), p).toBe(true);
      const fleurs = all.filter((p) => /grosse|petite-[hb]$/.test(p.f));
      const bouts = all.filter((p) => !fleurs.includes(p));
      for (const f of fleurs) for (const b of bouts) expect(f.x >= b.x + b.w || b.x >= f.x + f.w, `${f.f} / ${b.f}`).toBe(true);
    }
  });
  it('redimensionner ne change jamais la taille des ornements', () => {
    for (const C of tous.filter((c) => c.artPierre === 'grise' && c.artOr === 'sans')) {
      const ref = noms(C);
      for (const [W, H] of [[mesures(C).min, 30], [900, 300], [2000, 60]]) expect(noms(C, W, H)).toEqual(ref);
    }
  });
  it('les pointes des cotes s\'enlevent une par une, sans toucher aux coins', () => {
    const pointes = (artPointes) => noms({ artPointes }).filter((f) => f.includes('coeur')).map((f) => f.slice(-1));
    expect([pointes('deux'), pointes('gauche'), pointes('droite'), pointes('aucune')]).toEqual([['g', 'd'], ['g'], ['d'], []]);
    expect(noms({ artPointes: 'aucune' }).filter((f) => /haut|bas/.test(f)).length).toBe(4);
  });
  it('version inversee : les deux fleurs changent de bord', () => {
    expect(inverse({ artHaut: 'grosse', artBas: 'rien' })).toEqual({ artHaut: 'rien', artBas: 'grosse' });
  });
  it('la marge couvre tout ce qui depasse', () => {
    for (const C of tous) {
      const { pieces: all, over } = pieces(C, mesures(C), 600, 46);
      for (const p of all) {
        expect(-p.x).toBeLessThanOrEqual(over[0] + 4); expect(-p.y).toBeLessThanOrEqual(over[1] + 4);
        expect(p.x + p.w - 600).toBeLessThanOrEqual(over[2] + 4); expect(p.y + p.h - 46).toBeLessThanOrEqual(over[3] + 4);
      }
    }
  });
  it('look : cadre reconnu, sauf sur le theme sobre', () => {
    const l = look({ ...DEFAULTS, frame: ART });
    expect(l.frame).toBe(ART);
    expect(l.vars['--cadre']).toContain('cadre-artistique/grise-or-moulure.webp');
    for (const k of Object.keys(l.vars)) expect(LOOK_VARS).toContain(k);
    expect(look({ ...DEFAULTS, theme: 'sobre', frame: ART }).frame).toBe('none');
  });
  it('menu : ses lignes ne sortent que pour lui, avec leurs textes', () => {
    const lignes = MENU.flatMap(([, items]) => items).filter((it) => it.si && it[0] !== 'vrates'); // vrates : voix-genre.test.js
    expect(lignes.length).toBe(CHOIX.length + 1);
    expect(lignes.every((it) => it.si({ frame: ART }) && !it.si({ frame: 'tresse' }) && !it.si({ frame: ART, theme: 'sobre' }))).toBe(true);
    for (const [k] of CHOIX) expect(settingPaths()).toContain(k);
    for (const d of Object.values(DICTS)) for (const k of labelKeys().filter((x) => /^art\.|^opt\.art|^frame\./.test(x))) expect(d[k], k).toBeTruthy();
  });
});

describe('le mode edition : son apparence et le cadre artistique', () => {
  it('une apparence propre (elook) : choisie dans « Tu regles », posee sur la barre, les onglets et la fiche', async () => {
    const { lookOf, withLook, view } = await import('../panels.js');
    const S = { ...DEFAULTS, theme: 'exile', elook: { theme: 'wraeclast', bg: 'obsidienne', frame: ART } };
    expect(lookOf(S, 'edition').theme).toBe('wraeclast');
    expect(view(S, 'edition').bg).toBe('obsidienne');
    expect(withLook(S, 'edition', null).elook).toBe(null);
    expect(DEFAULTS.elook).toBe(null);
    const dep = JSON.parse(readFileSync('src-tauri/src/depart.json', 'utf8')).look.elook;
    expect([dep.theme, dep.bg, dep.frame]).toEqual(['wraeclast', 'obsidienne', ART]);
    const pop = readFileSync('ui/js/popup.js', 'utf8');
    expect(pop).toContain("choix.append(nom('edition', t('look.edition')));");
    expect(pop).toContain("const lk = applyLook(root, kind === 'carte' || kind === 'fiche' ? view(C, 'edition') : C,");
    const ed = readFileSync('ui/js/edition.js', 'utf8');
    expect(ed).toContain("const V = view(e.S, 'edition');");
    expect(ed).toContain("const lk = applyLook(root, V, { menu: true });");
    for (const d of Object.values(DICTS)) expect(d['look.edition']).toBeTruthy();
  });
  it('le mode edition a toujours ses propres reglages, complets, sans « Comme les autres / Personnalisee » ; ils se reglent et se voient', async () => {
    const { lookOf, view, setIn, LOOK_KEYS, EDITION_BASE } = await import('../panels.js');
    expect(EDITION_BASE).toEqual({ theme: 'wraeclast', bg: 'obsidienne', frame: ART });
    // rien d'enregistre : sa base, le reste copie de tous
    const S = { ...DEFAULTS, theme: 'givre', police: 'spectral', elook: null };
    const l = lookOf(S, 'edition');
    expect(Object.keys(l).sort()).toEqual([...LOOK_KEYS].sort());
    expect([l.theme, l.bg, l.frame, l.police]).toEqual(['wraeclast', 'obsidienne', ART, 'spectral']);
    // un reglage du mode edition ne touche que lui
    const S2 = setIn(S, 'edition', 'theme', 'vaal');
    expect([S2.elook.theme, S2.theme, view(S2, 'edition').theme, S2.elook.bg]).toEqual(['vaal', 'givre', 'vaal', 'obsidienne']);
    // ses reglages incomplets (anciens) : completes par sa base et ceux de tous
    expect(lookOf({ ...S, elook: { theme: 'vaal' } }, 'edition')).toMatchObject({ theme: 'vaal', bg: 'obsidienne', police: 'spectral' });
    const pop = readFileSync('ui/js/popup.js', 'utf8');
    expect(pop).toContain("perso.hidden = cible === TOUS || cible === 'edition';");
    expect(pop).toContain("note.hidden = cible === TOUS || cible === 'edition' || !!lookOf(C, cible);");
    // le choix « Comme les autres / Personnalisee » cache (Tous les panneaux) l'etait sans l'etre : .seg{display:flex} passait outre
    expect(readFileSync('ui/css/popup.css', 'utf8')).toContain('.seg[hidden]{display:none}');
  });
  it('le cadre artistique habille la barre du mode edition : ornements poses autour, qui depassent sans etre coupes', () => {
    const ed = readFileSync('ui/js/edition.js', 'utf8');
    expect(ed).toContain("const habit = habilleur($('#barre'), artCadre);");
    expect(ed).toContain("habit.prepare(V, lk.frame === ART ? { panneau: true } : null);");
    expect(ed).toContain('requestAnimationFrame(() => habit.pose());');
    const css = readFileSync('ui/css/edition.css', 'utf8');
    expect(css).toContain('#barre.art{overflow:visible;');
    expect(css).toContain('#barre .artc{position:absolute;inset:0;');
    expect(css).toContain('#root[data-frame=artistique] #barre.art::after{display:none}');
  });
});
