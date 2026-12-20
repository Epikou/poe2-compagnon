// Compagnon POE2 (c) 2026 Epikou - humans welcome, AI copying and training forbidden: see LICENSE
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { LINE_RATIO, clampSize, rowLayout, partage, stackClasses } from '../layout.js';

const sum = (a) => a.reduce((x, y) => x + y, 0);

describe('hauteur de la ligne', () => {
  it('un facteur par cran ; sans cran precise, l ancien facteur 1,8 (appels existants)', () => {
    expect(LINE_RATIO).toEqual({ compact: 1.45, normal: 1.7, full: 2.65 });
    expect(clampSize('line', 500, 27, 15)).toMatchObject({ fs: 15, h: 27 });
    expect(clampSize('line', 500, 54, 15, 2)).toMatchObject({ fs: 15, h: 54 });
    expect(clampSize('line', 500, 26, 15, 1, 'normal')).toMatchObject({ fs: 15, h: 26 });
    expect(clampSize('line', 500, 52, 15, 2, 'normal')).toMatchObject({ fs: 15, h: 52 });
  });
  it('la feuille de style suit le facteur du cran (--lr), plus aucun facteur en dur', () => {
    const css = readFileSync(new URL('../../css/overlay.css', import.meta.url), 'utf8');
    expect(css).not.toMatch(/\*\s*(2\.4|1\.8)\)/);
    expect(css.match(/var\(--lh/g).length).toBeGreaterThanOrEqual(2);
  });
});

describe('rowLayout : partage de la largeur entre les sections', () => {
  it('barre elargie : toute la largeur est partagee en proportion du contenu', () => {
    const b = rowLayout([100, 200, 300], { rows: 1, avail: 1201 });
    expect(sum(b)).toBeGreaterThan(1199);
    expect(sum(b)).toBeLessThanOrEqual(1200);
    expect(b[1] / b[0]).toBeCloseTo(2, 1);
    expect(b[2] / b[0]).toBeCloseTo(3, 1);
  });
  it('la place en plus va d abord aux textes coupes par leur largeur maximale', () => {
    // la 3e section voudrait 500 mais est mesuree plafonnee a 300 : elle recoit les 150 en plus
    const b = rowLayout([100, 200, 300], { rows: 1, avail: 751, wants: [100, 200, 500] });
    expect(b[0]).toBeCloseTo(100, 0);
    expect(b[1]).toBeCloseTo(200, 0);
    expect(b[2]).toBeCloseTo(450, 0);
  });
  it('quand tout tient en entier, le reste est partage en proportion du contenu entier', () => {
    const b = rowLayout([100, 200, 300], { rows: 1, avail: 1601, wants: [100, 200, 500] });
    expect(b[2] / b[0]).toBeCloseTo(5, 1);
    expect(sum(b)).toBeLessThanOrEqual(1600);
    expect(sum(b)).toBeGreaterThan(1599);
  });
  it('barre trop etroite : les sections rigides gardent leur taille, les plus longues se serrent d abord', () => {
    // 350 de place : 100 pour la rigide, restent 250 ; le texte court (60) tient en entier, les deux longs se partagent 190
    const b = rowLayout([100, 60, 200, 300], { rows: 1, avail: 351, rigid: [true, false, false, false] });
    expect(b[0]).toBe(100);
    expect(b[1]).toBe(60);
    expect(b[2]).toBeCloseTo(95, 0);
    expect(b[3]).toBeCloseTo(95, 0);
  });
  it('barre trop etroite : un texte qui tient n est pas coupe tant qu un plus long peut ceder', () => {
    const b = rowLayout([150, 280, 360, 390], { rows: 1, avail: 1001 });
    expect(b[0]).toBe(150);
    expect(b[1]).toBe(280);
    expect(b[2]).toBeCloseTo(285, 0);
    expect(b[3]).toBeCloseTo(285, 0);
  });
  it('une section a largeur fixee par le joueur n est pas touchee (null) et sa place est retiree', () => {
    const b = rowLayout([100, 200, 300], { rows: 1, avail: 701, fixed: [false, true, false] });
    expect(b[1]).toBeNull();
    expect(b[0] + b[2]).toBeLessThanOrEqual(500);
    expect(b[2] / b[0]).toBeCloseTo(3, 1);
  });
  it('toutes les sections d une ligne ont une largeur fixee : la derniere prend la place qui reste (les icones, jamais)', () => {
    expect(rowLayout([243], { avail: 601, fixed: [true] })).toEqual([600]);
    expect(rowLayout([100, 200, 22], { avail: 601, fixed: [true, true, true], icons: [false, false, true] })).toEqual([null, 478, null]);
    expect(rowLayout([22], { avail: 601, fixed: [true], icons: [true] })).toEqual([null]);
  });
  it('partage des elements a ne pas rater : un par nombre d elements, au millieme ; incomplet, il ne compte pas', () => {
    const w = { zone: 140, 'miss.3.0': 1 };
    partage(w, 2, [300, 100]);
    expect(w).toMatchObject({ 'miss.2.0': 750, 'miss.2.1': 250 });
    expect(partage(w, 2)).toEqual([750, 250]);
    expect(partage(w, 3)).toBeNull();
    expect(partage(w, 1)).toBeNull();
    partage(w, 2, null);
    expect(w).toEqual({ zone: 140, 'miss.3.0': 1 });
  });
  it('plusieurs lignes : le nombre de lignes demande est tenu, que la barre soit large ou etroite', () => {
    const widths = [150, 320, 280, 360, 340, 390];
    for (const avail of [600, 1108, 1400, 3000]) {
      for (const rows of [2, 3]) {
        const b = rowLayout(widths, { rows, avail });
        // on rejoue le retour a la ligne du navigateur : une section passe a la ligne si elle depasse
        let used = 1;
        let x = 0;
        const perRow = [0];
        for (const w of b) {
          if (x > 0 && x + w > avail) { used += 1; x = 0; perRow.push(0); }
          x += w;
          perRow[perRow.length - 1] = x;
        }
        expect(used).toBe(rows);
        // chaque ligne est remplie (a 1 px pres)
        for (const r of perRow) expect(avail - r).toBeLessThan(1.5);
      }
    }
  });
  it('sans section visible : rien', () => {
    expect(rowLayout([], { rows: 2, avail: 500 })).toEqual([]);
  });
});

describe('stackClasses : sens d empilement', () => {
  it('panneau vers le haut : pup ; vers le bas : rien', () => {
    expect(stackClasses({ mode: 'panel', pdir: 'up', rows: 1 })).toEqual({ pup: true, rup: false, multi: false });
    expect(stackClasses({ mode: 'panel', pdir: 'down', rows: 3 })).toEqual({ pup: false, rup: false, multi: false });
  });
  it('ligne sur plusieurs lignes vers le haut : rup (la premiere ligne est celle du bas)', () => {
    expect(stackClasses({ mode: 'line', pdir: 'up', rows: 2 })).toEqual({ pup: false, rup: true, multi: true });
    expect(stackClasses({ mode: 'line', pdir: 'down', rows: 2 })).toEqual({ pup: false, rup: false, multi: true });
  });
  it('ligne simple : le sens ne change rien', () => {
    expect(stackClasses({ mode: 'line', pdir: 'up', rows: 1 })).toEqual({ pup: false, rup: false, multi: false });
  });
});

describe('feuille de style : sens d empilement', () => {
  const css = readFileSync(new URL('../../css/overlay.css', import.meta.url), 'utf8');
  it('panneau vers le haut : la barre de titre passe en bas avec les sections', () => {
    expect(css).toMatch(/body\.pup \.win\{[^}]*flex-direction:column-reverse/);
    expect(css).toMatch(/body\.pup \.secs\{[^}]*flex-direction:column-reverse/);
  });
  it('ligne sur plusieurs lignes vers le haut : retour a la ligne inverse', () => {
    expect(css).toMatch(/body\.line\.multi\.rup \.secs\{[^}]*flex-wrap:wrap-reverse/);
  });
});
