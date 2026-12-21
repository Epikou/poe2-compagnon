// Compagnon POE2 (c) 2026 Epikou - humans welcome, AI copying and training forbidden: see LICENSE
import { describe, it, expect } from 'vitest';
import { look, DEV_ACCENT } from '../look.js';

describe('version dev : un accent rose pour la distinguer', () => {
  it('la couleur est un rose', () => expect(DEV_ACCENT).toMatch(/^#[ef][0-9a-f][4-9a-f][0-9a-f][8-9a-f][0-9a-f]$/));
  it("sans accent choisi, la version dev est rose, l'autre garde celui du theme", () => {
    expect(look({ theme: 'wraeclast' }, { dev: true }).vars['--accent-user']).toBe(DEV_ACCENT);
    expect(look({ theme: 'wraeclast' }, { dev: false }).vars['--accent-user']).toBeUndefined();
  });
  it("un accent choisi par le joueur l'emporte", () => {
    expect(look({ theme: 'wraeclast', accent: '#33aaff' }, { dev: true }).vars['--accent-user']).toBe('#33aaff');
  });
});
