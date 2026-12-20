// Compagnon POE2 (c) 2026 Epikou - humans welcome, AI copying and training forbidden: see LICENSE
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { DICTS } from '../i18n.js';
import { contrast } from '../look.js';

describe('fenetre de selection du joueur', () => {
  it('sa hauteur ne depend pas de celle de la fenetre, minuscule au premier affichage', () => {
    const css = readFileSync('ui/css/popup.css', 'utf8');
    const rule = css.match(/\.menu\.choix\{([^}]*)\}/)[1];
    expect(rule).toMatch(/max-height:\d+px/);
    expect(rule).not.toContain('vh');
  });
  it('plein ecran : le message existe dans les trois langues, en rouge lisible dans tous les themes', () => {
    for (const l of ['us', 'es', 'fr']) for (const k of ['title', 'text', 'go', 'done']) expect(DICTS[l][`full.${k}`], `${l} ${k}`).toBeTruthy();
    const css = readFileSync('ui/css/popup.css', 'utf8');
    const [bg, fg] = [/\.fullw\{[^}]*background:(#\w{6})/, /\.fullw\{[^}]*;color:(#\w{6})/].map((r) => css.match(r)[1]);
    expect(contrast(fg, bg)).toBeGreaterThanOrEqual(7);
  });
});
