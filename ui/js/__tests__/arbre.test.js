// Compagnon POE2 (c) 2026 Epikou - humans welcome, AI copying and training forbidden: see LICENSE
import { describe, it, expect } from 'vitest';
import { viewModel, peekTarget } from '../sections.js';
import { DEFAULTS } from '../bridge.js';
import { setLang } from '../i18n.js';

setLang('fr');
const passive = { number: 3, due: 2, total: 97, name: 'Remorseless', kind: 'n', stat: '15%', next: [{ name: 'A', kind: 's', stat: '' }] };
const vmOf = (over) => viewModel({ logStatus: 'ok', passive, ...over }, DEFAULTS);

describe('points passifs : seulement quand il y en a a placer', () => {
  it("des points a placer : le panneau, menu ouvert ou non (c'est la disposition qui decide ou)", () => {
    expect(vmOf({ treeOpen: true }).pts).toMatchObject({ name: 'Remorseless', due: 2 });
    expect(vmOf({ treeOpen: false }).pts).toMatchObject({ name: 'Remorseless', due: 2 });
  });
  it('rien a placer : rien, meme le menu ouvert ; pas de « prochain point »', () => {
    expect(vmOf({ treeOpen: true, passive: { ...passive, due: 0 } }).pts).toBeNull();
  });
  it("l'ouverture d'un menu deplie le panneau des points s'il y en a a placer", () => {
    const S = { peek: 6, dens: 'compact', secs: { pts: true } };
    expect(peekTarget(['tree'], vmOf({ treeOpen: true }), S)).toBe('pts');
    expect(peekTarget(['tree'], vmOf({ treeOpen: true, passive: { ...passive, due: 0 } }), S)).toBeNull();
  });
});
