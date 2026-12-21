// Compagnon POE2 (c) 2026 Epikou - humans welcome, AI copying and training forbidden: see LICENSE
import { describe, it, expect } from 'vitest';
import { DEFAULTS } from '../bridge.js';
import { addPanel, removePanel, panelIds, shownIds, mainGone } from '../panels.js';

const S = (o = {}) => ({ ...structuredClone(DEFAULTS), x: 11, y: 22, panels: [], ...o });
const onSecs = (s) => Object.entries(s).filter(([, v]) => v).map(([k]) => k);

describe('zero panneau a un endroit', () => {
  it('retirer le principal seul : il ne montre plus rien et disparait de la liste', () => {
    const s = removePanel(S(), 0);
    expect(mainGone(s)).toBe(true);
    expect(onSecs(s.secs)).toEqual([]);
    expect(shownIds(s)).toEqual([]);
    expect(panelIds(s)).toEqual([0], 'la fenetre principale existe toujours, effacee');
  });
  it('retirer le principal quand il y en a d autres : le suivant prend sa place, tel quel', () => {
    let s = addPanel(S({ secs: { ...DEFAULTS.secs, lore: false } }));
    const second = s.panels[0];
    s = removePanel(s, 0);
    expect(s.panels).toEqual([]);
    expect([s.x, s.mode, onSecs(s.secs)]).toEqual([second.x, second.mode, onSecs(second.secs)]);
    expect(mainGone(s)).toBe(false);
  });
  it('« + » apres zero : le principal revient, a sa place, avec une section', () => {
    const s = addPanel(removePanel(S(), 0));
    expect(mainGone(s)).toBe(false);
    expect(s.panels).toEqual([]);
    expect(onSecs(s.secs).length).toBe(1);
    expect([s.x, s.y]).toEqual([11, 22]);
    expect(shownIds(s)).toEqual([0]);
  });
  it('un principal normal reste dans la liste', () => {
    expect(mainGone(S())).toBe(false);
    expect(shownIds(addPanel(S({ secs: { ...DEFAULTS.secs, lore: false } })))).toEqual([0, 1]);
  });
});

describe('un panneau sans rien a montrer', () => {
  const vide = { nothing: true, message: false, inFrame: false, focused: false };
  it("s'efface entierement, le principal comme les autres", async () => {
    const { blankPanel } = await import('../panels.js');
    expect(blankPanel({ ...vide, panel: 0, settings: S() })).toBe(true);
    expect(blankPanel({ ...vide, panel: 2, settings: S() })).toBe(true);
  });
  it('reste visible quand on le regle, en edition, ou pour un message', async () => {
    const { blankPanel } = await import('../panels.js');
    for (const o of [{ inFrame: true }, { focused: true }, { message: true, nothing: false }]) expect(blankPanel({ ...vide, panel: 0, settings: S(), ...o }), JSON.stringify(o)).toBe(false);
  });
  it('le principal retire reste efface, sauf pour un message', async () => {
    const { blankPanel } = await import('../panels.js');
    const gone = removePanel(S(), 0);
    expect(blankPanel({ ...vide, nothing: false, panel: 0, settings: gone })).toBe(true);
    expect(blankPanel({ ...vide, nothing: false, message: true, panel: 0, settings: gone })).toBe(false);
  });
});
