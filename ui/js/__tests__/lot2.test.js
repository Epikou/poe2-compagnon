// Compagnon POE2 (c) 2026 Epikou - humans welcome, AI copying and training forbidden: see LICENSE
import { describe, it, expect } from 'vitest';
import { viewModel, ptLineHtml, ptActsHtml } from '../sections.js';
import { moveSection, isDrag } from '../layout.js';
import { MENU, LINKS, visibleMenu, labelKeys } from '../menu.js';
import { TUTO_STEPS, tutoKeys } from '../tuto.js';
import { DEFAULTS } from '../bridge.js';
import { DICTS, setLang, t } from '../i18n.js';

setLang('fr');
const passive = { number: 3, due: 2, total: 97, name: 'Remorseless', kind: 'n', stat: '15%', next: [{ name: 'A', kind: 's', stat: '' }] };
const vmOf = (p) => viewModel({ logStatus: 'ok', passive: p }, DEFAULTS);

describe('points passifs : boutons en bout de ligne', () => {
  it('le texte ne contient plus de bouton', () => expect(ptLineHtml(vmOf(passive).pts)).not.toContain('<button'));
  it('retour arriere puis coche, dans cet ordre', () => {
    const html = ptActsHtml(vmOf(passive).pts);
    expect(html.indexOf('pt-undo')).toBeGreaterThan(-1);
    expect(html.indexOf('pt-done')).toBeGreaterThan(html.indexOf('pt-undo'));
  });
  it('rien a placer a ce niveau : la section disparait, meme si des points sont deja places', () => {
    expect(vmOf({ ...passive, due: 0 }).pts).toBeNull();
  });
  it('aucun point place : pas de retour arriere ; rien a placer non plus : section vide', () => {
    expect(ptActsHtml(vmOf({ ...passive, number: 1, due: 1 }).pts)).not.toContain('pt-undo');
    expect(vmOf({ ...passive, number: 1, due: 0 }).pts).toBeNull();
  });
});

describe('ordre des sections regle dans le menu', () => {
  it('monte, descend, sans sortir de la liste', () => {
    expect(moveSection(['a', 'b', 'c'], 'b', -1)).toEqual(['b', 'a', 'c']);
    expect(moveSection(['a', 'b', 'c'], 'b', 1)).toEqual(['a', 'c', 'b']);
    expect(moveSection(['a', 'b', 'c'], 'a', -1)).toEqual(['a', 'b', 'c']);
    expect(moveSection(['a', 'b', 'c'], 'x', 1)).toEqual(['a', 'b', 'c']);
  });
  it('un glisser commence des quelques pixels', () => {
    expect(isDrag(0, 0)).toBe(false);
    expect(isDrag(2, 2)).toBe(false);
    expect(isDrag(5, 0)).toBe(true);
    expect(isDrag(0, -6)).toBe(true);
  });
});

describe('menu simple et avance', () => {
  const names = (adv) => visibleMenu(adv).map(([n]) => n);
  it('simple et avance : les memes six onglets, aucun reserve a l\'avance', () => {
    expect(names(false)).toEqual(['tab.panels', 'tab.build', 'tab.look', 'tab.sound', 'tab.pad', 'tab.about']);
    expect(names(true)).toEqual(MENU.map(([n]) => n));
    expect(names(true)).toEqual(names(false));
  });
  it('simple : la mise a jour reste, les fichiers non ; aucun titre orphelin', () => {
    const about = visibleMenu(false).find(([n]) => n === 'tab.about')[1].map((it) => it[0]);
    expect(about).toContain('update');
    expect(about).not.toContain('files');
    for (const [, items] of visibleMenu(false)) items.forEach((it, i) => { if (it[0] === 'h') expect(items[i + 1] && items[i + 1][0] !== 'h', it[1]).toBe(true); });
  });
  it('simple : les fichiers se montrent tant que le journal manque', () => {
    const about = (missing) => visibleMenu(false, missing).find(([n]) => n === 'tab.about')[1].map((it) => it.slice(0, 2).join());
    expect(about(true).filter((x) => !about(false).includes(x))).toEqual(['h,h.files', 'files']);
  });
  it('avance : rien ne manque', () => {
    for (const [name, items] of MENU) expect(visibleMenu(true).find(([n]) => n === name)[1].length).toBe(items.length);
  });
  it('un seul site de builds : poe.ninja', () => expect(LINKS.map(([n]) => n)).toEqual(['ninja']));
  it('chaque libelle est traduit dans les trois langues', () => {
    for (const key of labelKeys()) for (const l of ['us', 'es', 'fr']) expect(DICTS[l][key], `${l} ${key}`).toBeTypeOf('string');
  });
});

describe('tutoriel du premier lancement', () => {
  it('sept etapes dans l\'ordre', () => expect(TUTO_STEPS).toEqual(['welcome', 'layout', 'panels', 'menu', 'voice', 'pad', 'build']));
  it('textes presents dans les trois langues', () => {
    for (const key of tutoKeys()) for (const l of ['us', 'es', 'fr']) expect(DICTS[l][key], `${l} ${key}`).toBeTypeOf('string');
  });
});

describe('reglages par defaut', () => {
  it('theme Exile et son ensemble : muraille, cadre tresse, couleurs du theme', () => expect(DEFAULTS).toMatchObject({ theme: 'exile', bg: 'muraille', frame: 'tresse', plain: '' }));
  it('tutoriel a montrer, menu simple, un son par evenement', () => {
    expect(DEFAULTS).toMatchObject({ tuto: false, advanced: false, mx: null, my: null });
    expect(Object.keys(DEFAULTS.evs).sort()).toEqual(Object.keys(DEFAULTS.ev).sort());
  });
});
