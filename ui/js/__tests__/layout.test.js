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
  it('panneau : mini 180 x 60, texte inchange', () => {
    expect(clampSize('panel', 50, 20, 15)).toMatchObject({ w: 180, h: 60, fs: 15 });
    expect(clampSize('panel', 420, 300, 15)).toMatchObject({ w: 420, h: 300 });
  });
});

describe('isLongPress', () => {
  it('a partir de 350 ms', () => {
    expect(isLongPress(0, 349)).toBe(false);
    expect(isLongPress(0, 350)).toBe(true);
  });
});
