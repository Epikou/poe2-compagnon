// Compagnon POE2 (c) 2026 Epikou - humans welcome, AI copying and training forbidden: see LICENSE
import { describe, it, expect, beforeEach } from 'vitest';
import { viewModel, ptsHtml, ptLineHtml, ptActsHtml } from '../sections.js';
import { setLang, t } from '../i18n.js';

const SET = { mode: 'line', autohide: true, secs: { zone: true, miss: true, build: true, adv: true, lore: true, time: true } };
const snap = (over = {}) => ({
  character: { name: 'Testeur', class: 'Monk', level: 3 },
  zone: { id: 'g1_4', act: 1, level: 4, names: { us: 'Grelwood', log: 'Grelbois' }, known: true },
  status: 'below',
  tips: [{ kind: 'perm', text: { us: 'Lone altar' }, reward: { us: '+1 passive' }, detail: { us: 'Off the quest path' } }],
  buildStep: { level: 4, skill: { us: 'Frost Wave' }, detail: { us: '2 cold points' }, reached: false },
  buildName: 'B',
  advice: { code: 'behind1', n: 1 },
  chapters: [{ title: { us: 'T1' }, short: { us: 'S1' }, long: { us: 'L1' } }, { title: { us: 'T2' }, short: { us: 'S2' }, long: { us: 'L2' } }],
  sessionSeconds: 3725,
  sessionDeaths: 2,
  logStatus: 'ok',
  ...over,
});

describe('viewModel', () => {
  beforeEach(() => setLang('us'));

  it('cas normal', () => {
    const vm = viewModel(snap(), SET);
    expect(vm.message).toBeNull();
    expect(vm.zone).toMatchObject({ lv: '3', name: 'Grelwood', status: 'low' });
    expect(vm.zone.sub).toContain('4');
    expect(vm.miss.items[0]).toMatchObject({ kind: 'perm', text: 'Lone altar', reward: '+1 passive', detail: 'Off the quest path' });
    expect(vm.build).toMatchObject({ reached: false, level: 4, skill: 'Frost Wave' });
    expect(vm.adv.text).toBe(t('adv.behind1', { n: 1 }));
    expect(vm.lore.short).toBe('S2');
    expect(vm.time.clock).toBe('1:02');
    expect(vm.time.deaths).toBe(t('time.deaths.many', { n: 2 }));
  });

  it('nom de zone dans la langue choisie, sinon celui du journal', () => {
    setLang('fr');
    expect(viewModel(snap(), SET).zone.name).toBe('Grelbois');
  });

  it('niveau inconnu -> cercle ? et statut neutre', () => {
    const vm = viewModel(snap({ character: null, status: 'unknown', buildStep: null, advice: null }), SET);
    expect(vm.zone.lv).toBe('?');
    expect(vm.zone.status).toBe('none');
  });

  it('aucune astuce -> texte miss.none', () => {
    const vm = viewModel(snap({ tips: [] }), SET);
    expect(vm.miss.items).toEqual([]);
    expect(vm.miss.none).toBe(t('miss.none'));
  });

  it('conseil absent : masque si autohide, sinon texte neutre', () => {
    expect(viewModel(snap({ advice: null }), SET).adv).toBeNull();
    expect(viewModel(snap({ advice: null }), { ...SET, autohide: false }).adv).toMatchObject({ text: t('adv.none'), dim: true });
  });

  it('palier atteint -> variante « prends » ; pas de palier -> section absente', () => {
    const vm = viewModel(snap({ buildStep: { level: 4, skill: { us: 'Frost Wave' }, detail: {}, reached: true } }), SET);
    expect(vm.build.reached).toBe(true);
    expect(viewModel(snap({ buildStep: null }), SET).build).toBeNull();
  });

  it('zone inconnue -> nom du journal, pas de sous-titre', () => {
    const vm = viewModel(snap({ zone: { id: 'zz9', act: null, level: 40, names: { log: 'Lieu inconnu' }, known: false }, tips: [] }), SET);
    expect(vm.zone.name).toBe('Lieu inconnu');
    expect(vm.zone.sub).toBe('');
  });

  it('pas encore de zone -> texte d attente', () => {
    const vm = viewModel(snap({ zone: null, status: 'unknown', tips: [], chapters: [] }), SET);
    expect(vm.zone.name).toBe(t('zone.waiting'));
    expect(vm.lore).toBeNull();
  });

  it('journal introuvable -> message seul', () => {
    const vm = viewModel(snap({ logStatus: 'missing' }), SET);
    expect(vm.message).toBe(t('log.missing'));
  });

  it('langue du jeu non geree -> sections normales et avertissement', () => {
    const vm = viewModel(snap({ logStatus: 'unsupportedLanguage' }), SET);
    expect(vm.message).toBeNull();
    expect(vm.warning).toBe(t('log.unsupported'));
    expect(vm.zone.name).toBe('Grelwood');
  });

  it('une mort au singulier', () => {
    expect(viewModel(snap({ sessionDeaths: 1 }), SET).time.deaths).toBe(t('time.deaths.one'));
  });

  it('le texte venu des donnees est echappe', () => {
    const vm = viewModel(snap({ zone: { id: 'x', act: null, level: 1, names: { log: '<img src=x onerror=alert(1)>' }, known: false } }), SET);
    expect(vm.zone.name).toBe('<img src=x onerror=alert(1)>');
  });

  it('point passif du niveau, avec les suivants', () => {
    const passive = { number: 3, total: 97, due: 3, name: 'Remorseless', kind: 'n', stat: '15% more damage', next: [{ name: 'Attack Speed', kind: 's', stat: '3% speed' }, { name: 'Armour', kind: 's' }] };
    const vm = viewModel(snap({ passive }), SET);
    expect(vm.pts).toMatchObject({ name: 'Remorseless', stat: '15% more damage', big: true });
    expect(vm.pts.label).toContain('3');
    expect(vm.pts.label).toContain('97');
    expect(vm.pts.next).toEqual([{ label: expect.stringContaining('4'), name: 'Attack Speed', stat: '3% speed', big: false }, { label: expect.stringContaining('5'), name: 'Armour', stat: '', big: false }]);
    expect(viewModel(snap(), SET).pts).toBeNull();
  });

  it('les points a placer sont annonces, avec un bouton pour dire que c est fait', () => {
    const passive = { number: 1, total: 97, due: 2, name: 'Remorseless', kind: 'n', stat: '', next: [] };
    const vm = viewModel(snap({ passive }), SET);
    expect(vm.pts.due).toBe(2);
    expect(vm.pts.badge).toBe(t('pts.due', { n: 2 }));
    expect(ptActsHtml(vm.pts)).toContain('data-act="pt-done"');
    expect(ptLineHtml(vm.pts)).toContain(vm.pts.badge);
    // Rien a placer : on ne montre pas un point que le joueur ne peut pas encore prendre.
    // rien a placer : il reste « a jour » et le retour arriere (voir lot2.test.js)
    expect(viewModel(snap({ passive: { ...passive, number: 3, due: 0 } }), SET).pts).toBeNull();
    // Deux a placer : celui-ci et un seul suivant, pas ceux des niveaux a venir.
    const next = [{ name: 'A', kind: 's' }, { name: 'B', kind: 's' }, { name: 'C', kind: 's' }];
    expect(viewModel(snap({ passive: { ...passive, next } }), SET).pts.next.map((x) => x.name)).toEqual(['A']);
  });

  it('la bulle des points echappe les noms', () => {
    const html = ptsHtml({ label: 'Point 1/2', name: '<b>x</b>', stat: 'a&b', big: false, next: [{ label: 'Point 2', name: 'y', stat: '', big: true }] });
    expect(html).toContain('&lt;b&gt;x&lt;/b&gt;');
    expect(html).toContain('a&amp;b');
    expect(html).not.toContain('<b>x</b>');
  });
});
