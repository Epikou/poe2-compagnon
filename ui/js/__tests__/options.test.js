// Compagnon POE2 (c) 2026 Epikou - humans welcome, AI copying and training forbidden: see LICENSE
import { describe, it, expect } from 'vitest';
import { rowsWidth, clampSize } from '../layout.js';
import { isLight, look } from '../look.js';
import { travelMs } from '../marquee.js';
import { SOUNDS, tones } from '../sound.js';
import { DEFAULTS } from '../bridge.js';

describe('rowsWidth : largeur qui range les sections sur N lignes', () => {
  it('une ligne : la somme', () => expect(rowsWidth([100, 200, 50], 1)).toBe(350));
  it('deux lignes : la plus petite largeur qui tient en deux', () => {
    expect(rowsWidth([100, 100, 100, 100], 2)).toBe(200);
    expect(rowsWidth([100, 200, 50], 2)).toBe(250); // [100] [200,50] demanderait 250 ; [100,200] [50] demande 300
  });
  it('jamais plus etroit que la section la plus large', () => expect(rowsWidth([400, 50, 50], 3)).toBe(400));
  it('plus de lignes que de sections, ou rien', () => {
    expect(rowsWidth([120, 80], 4)).toBe(120);
    expect(rowsWidth([], 2)).toBe(0);
  });
});

describe('clampSize sur plusieurs lignes', () => {
  it('la hauteur se partage entre les lignes', () => {
    // hauteur de ligne = texte x 1,8 (LINE_RATIO, avant 2,4) : 54 px = deux lignes de 15, ou une seule de 30
    expect(clampSize('line', 500, 54, 15, 2)).toMatchObject({ fs: 15 });
    expect(clampSize('line', 500, 54, 15)).toMatchObject({ fs: 30 });
  });
});

describe('fond uni', () => {
  it('clair ou sombre', () => {
    expect(isLight('#ffffff')).toBe(true);
    expect(isLight('#f0e6c8')).toBe(true);
    expect(isLight('#0c0c0c')).toBe(false);
    expect(isLight('#203a5c')).toBe(false);
    expect(isLight('pas une couleur')).toBe(false);
  });
  it('variables : rien sans couleur, texte sombre sur fond clair', () => {
    const vars = (plain) => look({ theme: 'reliquaire', bg: 'none', plain }).vars;
    expect(vars('')['--win-user']).toBeUndefined();
    expect(vars('#203a5c')).toMatchObject({ '--win-user': '#203a5c' });
    // fenetre sombre : le texte reste clair (au plus un peu eclairci pour tenir 7:1), fenetre tres sombre : il n'est pas touche
    expect(vars('#203a5c')['--text'] || '#f3ead9').toMatch(/^#f[0-9a-f]e[0-9a-f]d[0-9a-f]$/);
    expect(vars('#101c2c')['--text']).toBeUndefined();
    expect(vars('#f0e6c8')).toMatchObject({ '--win-user': '#f0e6c8', '--text': expect.any(String), '--dim': expect.any(String) });
    expect(vars('red;x')['--win-user']).toBeUndefined();
  });
});

describe('defilement', () => {
  it('rien si le texte tient, sinon une duree proportionnelle avec un minimum', () => {
    expect(travelMs(0)).toBe(0);
    expect(travelMs(3)).toBe(0);
    expect(travelMs(20)).toBe(1500);
    expect(travelMs(280)).toBe(10000);
  });
});

describe('sons', () => {
  it('quatre sons, chacun avec une version grave pour les mauvaises nouvelles', () => {
    expect(SOUNDS).toEqual(['bip', 'cloche', 'goutte', 'carillon']);
    for (const s of SOUNDS) {
      const good = tones(s, false);
      const bad = tones(s, true);
      expect(good.length).toBeGreaterThan(0);
      expect(bad[0].freq).toBeLessThan(good[0].freq);
      for (const n of [...good, ...bad]) expect(n.at + n.dur).toBeLessThanOrEqual(1.2);
    }
    expect(tones('inconnu', false)).toEqual(tones('bip', false));
  });
  it('les nouveaux reglages ont une valeur par defaut', () => {
    expect(DEFAULTS).toMatchObject({ pdir: 'down', rows: 1, scroll: false, gameonly: true });
  });
});
