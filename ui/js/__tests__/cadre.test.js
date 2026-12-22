// Compagnon POE2 (c) 2026 Epikou - humans welcome, AI copying and training forbidden: see LICENSE
import { describe, it, expect } from 'vitest';
import { existsSync } from 'node:fs';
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
    const lignes = MENU.flatMap(([, items]) => items).filter((it) => it.si && it[1] !== 'vgenre'); // vgenre : voix-genre.test.js
    expect(lignes.length).toBe(CHOIX.length + 1);
    expect(lignes.every((it) => it.si({ frame: ART }) && !it.si({ frame: 'tresse' }) && !it.si({ frame: ART, theme: 'sobre' }))).toBe(true);
    for (const [k] of CHOIX) expect(settingPaths()).toContain(k);
    for (const d of Object.values(DICTS)) for (const k of labelKeys().filter((x) => /^art\.|^opt\.art|^frame\./.test(x))) expect(d[k], k).toBeTruthy();
  });
});
