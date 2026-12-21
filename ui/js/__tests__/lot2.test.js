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
const vmOf = (p) => viewModel({ logStatus: 'ok', passive: p, treeOpen: true }, DEFAULTS);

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

describe('menu : tout est la, range dans des groupes repliables', () => {
  it('cinq onglets, sans niveau simple ni avance', () => {
    expect(visibleMenu().map(([n]) => n)).toEqual(['tab.panels', 'tab.build', 'tab.look', 'tab.sound', 'tab.about']);
    for (const [, items] of MENU) for (const it of items) expect(it.adv, it.join()).toBeFalsy();
  });
  it('la mise a jour et les fichiers du jeu dans A propos', () => {
    const about = visibleMenu().find(([n]) => n === 'tab.about')[1].map((it) => it[0]);
    expect(about).toContain('update');
    expect(about).toContain('files');
  });
  it('un seul site de builds : poe.ninja', () => expect(LINKS.map(([n]) => n)).toEqual(['ninja']));
  it('chaque libelle est traduit dans les trois langues', () => {
    for (const key of labelKeys()) for (const l of ['us', 'es', 'fr']) expect(DICTS[l][key], `${l} ${key}`).toBeTypeOf('string');
  });
});

describe('tutoriel du premier lancement', () => {
  it('les etapes dans l\'ordre', () => expect(TUTO_STEPS.map((s) => s.id)).toEqual(['bienvenue', 'panneaux', 'icone', 'aide', 'menu', 'masquer', 'raccourcis', 'lecteur', 'apropos', 'fin']));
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
