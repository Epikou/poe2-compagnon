// Compagnon POE2 (c) 2026 Epikou - humans welcome, AI copying and training forbidden: see LICENSE
// L'appli allegee : le planificateur de build du jeu guide les points, les competences et l'ascendance.
import { describe, it, expect } from 'vitest';
import { viewModel, retire, RETIRED, ACTIVE } from '../sections.js';
import { DEFAULTS } from '../bridge.js';
import { setLang } from '../i18n.js';
import { addPanel, mainGone } from '../panels.js';
import { CHECK_ROWS, buildGaps } from '../menu.js';

setLang('fr');
const snap = {
  logStatus: 'ok',
  passive: { number: 3, due: 2, total: 97, name: 'Remorseless', kind: 'n', stat: '', next: [] },
  ascend: { offered: true, due: 1, number: 1, total: 8, name: 'X', kind: 'n' },
  buildStep: { level: 1, skill: { us: 'Lightning Arrow' }, index: 1, count: 5 },
  skills: [{ level: 1, name: 'Lightning Arrow', supports: [] }],
};

describe("l'appli allegee", () => {
  it('ne garde que niveau et zone, a ne pas rater, conseil, recit, duree et morts', () => {
    expect(ACTIVE).toEqual(['zone', 'miss', 'adv', 'lore', 'time']);
    expect(RETIRED).toEqual(['build', 'skills', 'pts', 'asc']);
  });
  it("n'affiche plus paliers, competences, points passifs ni ascendance", () => {
    const vm = retire(viewModel(snap, DEFAULTS));
    expect([vm.build, vm.skills, vm.pts, vm.asc]).toEqual([null, [], null, null]);
  });
  it('un nouveau panneau ne prend jamais une partie retiree', () => {
    let s = { ...structuredClone(DEFAULTS), panels: [], secs: { zone: true, miss: true, adv: true, lore: false, time: false, build: false, skills: false, pts: false, asc: false } };
    s = addPanel(s);
    expect(Object.entries(s.panels[0].secs).filter(([, on]) => on).map(([k]) => k)).toEqual(['lore']);
  });
  it('un principal qui ne montre que des parties retirees ne montre plus rien', () => {
    const secs = Object.fromEntries([...ACTIVE.map((k) => [k, false]), ...RETIRED.map((k) => [k, true])]);
    expect(mainGone({ secs })).toBe(true);
  });
  it("l'onglet Personnage n'a plus rien a cocher, et le build n'a besoin que de son arbre", () => {
    expect(CHECK_ROWS).toEqual([]);
    expect(buildGaps({ passives: [] }, false)).toEqual([]);
    expect(buildGaps({}, false)).toEqual(['tree']);
  });
});
