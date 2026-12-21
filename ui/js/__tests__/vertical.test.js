// Compagnon POE2 (c) 2026 Epikou - humans welcome, AI copying and training forbidden: see LICENSE
// Barre verticale : sa largeur se regle librement jusqu'au minimum, quelle que soit la largeur qu'avait la barre horizontale.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { zoomSize, MIN } from '../layout.js';
import { setIn, view } from '../panels.js';
import { DEFAULTS } from '../bridge.js';

describe('barre verticale', () => {
  it('passer en verticale (ou revenir en horizontale) oublie la largeur reglee pour l\'autre disposition', () => {
    const large = { ...structuredClone(DEFAULTS), mode: 'line', disp: 'h', lw: 1330 };
    expect(view(setIn(large, 0, 'disp', 'v'), 0).lw).toBe(0);
    const vert = { ...large, disp: 'v', lw: 260 };
    expect(view(setIn(vert, 0, 'disp', 'h'), 0).lw).toBe(0);
    // reclic sur la meme disposition : rien ne bouge
    expect(view(setIn(vert, 0, 'disp', 'v'), 0).lw).toBe(260);
  });
  it('le coin d\'une barre verticale descend jusqu\'au minimum, meme quand le texte est deja au plus petit', () => {
    const z = zoomSize({ fs: 20, lw: 1330, pw: 0, ph: 0 }, { width: 1330, height: 120 }, -1300, 0, { libre: true });
    expect(z.fs).toBe(10);
    expect(z.lw).toBe(MIN.line.w);
    // sans « libre » (barre horizontale), la largeur suit le texte retenu, comme avant
    expect(zoomSize({ fs: 20, lw: 1330, pw: 0, ph: 0 }, { width: 1330, height: 120 }, -1200, 0).lw).toBe(665);
  });
});

describe('barre verticale : largeur automatique', () => {
  const css = readFileSync('ui/css/overlay.css', 'utf8');
  it('colle au contenu (texte et cadre, rien de plus), au plus 22em ; une largeur reglee a la main l\'emporte', () => {
    expect(css).toMatch(/body\.line\.vert \.win,body\.line\.vert \.win\.art:not\(\.town\)\{height:auto!important;width:max-content;max-width:var\(--vw,22em\)\}/);
    expect(css).toContain('body.line.vert.wide .win{max-width:none}');
  });
  it('le coin d\'un panneau descend aussi jusqu\'au minimum', () => {
    expect(zoomSize({ fs: 12, lw: 0, pw: 420, ph: 0 }, { width: 420, height: 200 }, -400, 0, { libre: true }).pw).toBe(MIN.panel.w);
  });
});
