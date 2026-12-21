// Compagnon POE2 (c) 2026 Epikou - humans welcome, AI copying and training forbidden: see LICENSE
import { describe, it, expect } from 'vitest';
import { reorder, clampSize, isLongPress } from '../layout.js';

describe('reorder', () => {
  it('place avant ou apres la cible', () => {
    expect(reorder(['zone', 'miss', 'build'], 'build', 'zone', false)).toEqual(['build', 'zone', 'miss']);
    expect(reorder(['zone', 'miss', 'build'], 'zone', 'build', true)).toEqual(['miss', 'build', 'zone']);
    expect(reorder(['zone', 'miss', 'build'], 'zone', 'miss', true)).toEqual(['miss', 'zone', 'build']);
  });
  it('deposer sur soi-meme ou sur un inconnu ne change rien', () => {
    expect(reorder(['zone', 'miss', 'build'], 'miss', 'miss', true)).toEqual(['zone', 'miss', 'build']);
    expect(reorder(['zone', 'miss'], 'pirate', 'miss', true)).toEqual(['zone', 'miss']);
    expect(reorder(['zone', 'miss'], 'zone', 'pirate', true)).toEqual(['zone', 'miss']);
  });
});

describe('clampSize', () => {
  it('ligne : largeur mini 90, texte entre 10 et 34', () => {
    expect(clampSize('line', 10, 5, 15)).toMatchObject({ w: 90, fs: 10 });
    expect(clampSize('line', 500, 400, 15).fs).toBe(34);
    // hauteur de ligne = texte x 1,8 (LINE_RATIO, avant 2,4) : 27 px de haut donnent un texte de 15
    expect(clampSize('line', 500, 27, 15)).toMatchObject({ w: 500, fs: 15 });
  });
  it('panneau : mini 90 x 24, texte inchange', () => {
    expect(clampSize('panel', 50, 20, 15)).toMatchObject({ w: 90, h: 24, fs: 15 }); // un panneau peut devenir petit
    expect(clampSize('panel', 420, 300, 15)).toMatchObject({ w: 420, h: 300 });
  });
});

describe('isLongPress', () => {
  it('a partir de 350 ms', () => {
    expect(isLongPress(0, 349)).toBe(false);
    expect(isLongPress(0, 350)).toBe(true);
  });
});

describe('zoom au coin', () => {
  it('tout grandit ensemble : texte et largeur dans la meme proportion, la disposition ne change pas', async () => {
    const { zoomSize } = await import('../layout.js');
    const r = { width: 200, height: 100 };
    // doubler la largeur : tout double
    expect(zoomSize({ fs: 15, lw: 200, pw: 0, ph: 0 }, r, 200, 0)).toEqual({ fs: 30, lw: 400, pw: 0, ph: 0 });
    // le mouvement le plus grand l'emporte (ici la hauteur, de moitie)
    expect(zoomSize({ fs: 20, lw: 0, pw: 300, ph: 0 }, r, 10, -50)).toEqual({ fs: 10, lw: 0, pw: 150, ph: 0 });
    // largeur automatique (0) : elle reste automatique, le texte suffit a tout agrandir
    expect(zoomSize({ fs: 15, lw: 0, pw: 0, ph: 0 }, r, 100, 0).lw).toBe(0);
    // bornes du texte : 10 a 34 px, la largeur suit la taille reellement retenue
    expect(zoomSize({ fs: 30, lw: 300, pw: 0, ph: 0 }, r, 400, 0)).toEqual({ fs: 34, lw: 340, pw: 0, ph: 0 });
  });
  it('le zoom grossit aussi les largeurs de partie reglees a la main', async () => {
    const { zoomSize } = await import('../layout.js');
    const z = zoomSize({ fs: 10, lw: 180, pw: 0, ph: 0, w: { zone: 165 } }, { width: 200, height: 100 }, 200, 0);
    expect(z.fs).toBe(20);
    expect(z.w).toEqual({ zone: 330 });
  });
});
