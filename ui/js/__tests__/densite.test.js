// Compagnon POE2 (c) 2026 Epikou - humans welcome, AI copying and training forbidden: see LICENSE
import { describe, it, expect, beforeEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { LINE_RATIO, lineRatio, lineHeight, clampSize, rowLayout, groupStarts, panelCols, expandStep, densOf } from '../layout.js';
import { viewModel, secHtml, peekTarget, gaugeIndex } from '../sections.js';
import { setLang, t, DICTS } from '../i18n.js';
import { DEFAULTS, invoke } from '../bridge.js';
import { PANEL_KEYS, addPanel, view, store } from '../panels.js';

const txt = (html) => String(html).replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&#39;/g, "'").replace(/\uFE0E/g, '').replace(/\s+/g, ' ').trim(); // FE0E : selecteur « glyphe de texte », invisible

// L'exemple du document : personnage 4, Le Val rouge (zone 6), 3 morts dont 2 ici.
const snap = (over = {}) => ({
  character: { level: 4 },
  zone: { id: 'g1_5', act: 1, level: 6, names: { us: 'Red Vale', fr: 'Le Val rouge' }, known: true },
  status: 'below',
  tips: [
    { kind: 'pick', text: { fr: 'Trois pierres' }, reward: { fr: 'artisan' }, detail: { fr: 'Les trois' } },
    { kind: 'perm', text: { fr: 'Beira de la Meute' }, reward: { fr: '+10 % froid' }, detail: { fr: 'Boss optionnel' } },
    { kind: 'pick', text: { fr: 'Coffre' }, reward: { fr: 'à ramasser' }, detail: { fr: '' } },
  ],
  buildStep: { level: 6, skill: { fr: 'Cloche tempête' }, detail: { fr: 'lie-la à Onde de givre' }, reached: false, index: 3, count: 14 },
  advice: { code: 'behind2', n: 2 },
  passive: { number: 12, total: 97, due: 3, name: 'Remorseless', kind: 'n', stat: '15% de dégâts', next: [{ name: 'Attack Speed', kind: 's', stat: '3%' }, { name: 'Armour', kind: 's', stat: '' }] },
  chapters: [{ title: { fr: 'Le campement' }, short: { fr: 'Tu arrives au campement.' }, long: { fr: 'Long.' } }],
  sessionSeconds: 42 * 60, sessionDeaths: 3, zoneDeaths: 2, logStatus: 'ok',
  ...over,
});
const SET = { mode: 'line', autohide: true };
const vmOf = (over, set = SET, ui) => viewModel(snap(over), set, ui);

describe('hauteur de ligne par cran', () => {
  it('la table des facteurs', () => {
    expect(LINE_RATIO).toEqual({ compact: 1.45, normal: 1.7, full: 2.65 });
    expect(lineRatio('compact')).toBe(1.45);
    expect(lineRatio('nimporte')).toBe(1.7);
    expect(densOf(undefined)).toBe('normal');
    expect(densOf('full')).toBe('full');
  });
  it('a 15 px : 22, 26 et 40 px', () => {
    expect(lineHeight(15, 'compact')).toBe(22);
    expect(lineHeight(15, 'normal')).toBe(26);
    expect(lineHeight(15, 'full')).toBe(40);
  });
  it('de 10 a 34 px : arrondi(texte x facteur)', () => {
    for (let fs = 10; fs <= 34; fs += 1) for (const d of ['compact', 'normal', 'full']) expect(Math.abs(lineHeight(fs, d) - fs * LINE_RATIO[d])).toBeLessThanOrEqual(0.5);
  });
  it('redimensionner en hauteur regle le texte selon le cran', () => {
    expect(clampSize('line', 500, 22, 15, 1, 'compact')).toMatchObject({ fs: 15, h: 22 });
    expect(clampSize('line', 500, 26, 15, 1, 'normal')).toMatchObject({ fs: 15, h: 26 });
    expect(clampSize('line', 500, 80, 15, 2, 'full')).toMatchObject({ fs: 15, h: 80 });
  });
  it('la feuille de style porte les trois crans', () => {
    const css = readFileSync(new URL('../../css/overlay.css', import.meta.url), 'utf8');
    expect(css).toMatch(/body\.d-compact[^{]*\{[^}]*--lr:1\.45/);
    expect(css).toMatch(/body\.d-normal[^{]*\{[^}]*--lr:1\.7/);
    expect(css).toMatch(/body\.d-full[^{]*\{[^}]*--lr:2\.65/);
    expect(css).toMatch(/tabular-nums/);
  });
});

describe('rowLayout : plancher par section', () => {
  it('quand la place manque, aucune section souple ne passe sous son minimum', () => {
    const b = rowLayout([100, 30, 300, 300], { rows: 1, avail: 221, rigid: [true, false, false, false], mins: [0, 22, 22, 22] });
    expect(b[0]).toBe(100);
    for (const i of [1, 2, 3]) expect(b[i]).toBeGreaterThanOrEqual(22);
  });
  it('sans minimum : comme avant', () => {
    expect(rowLayout([100, 60, 200, 300], { rows: 1, avail: 351, rigid: [true, false, false, false] })[1]).toBe(60);
  });
});

describe('panneau : groupes et colonnes', () => {
  it('un filet seulement entre les groupes [zone, time] [build, pts] [miss, adv, lore]', () => {
    expect(groupStarts(['zone', 'time', 'build', 'pts', 'miss', 'adv', 'lore'])).toEqual([false, false, true, false, true, false, false]);
    expect(groupStarts(['zone', 'miss', 'build', 'pts', 'adv'])).toEqual([false, true, true, false, true]);
    expect(groupStarts([])).toEqual([]);
  });
  it('deux colonnes a partir de 34 em', () => {
    expect(panelCols(520, 15)).toBe(2);
    expect(panelCols(510, 15)).toBe(2);
    expect(panelCols(500, 15)).toBe(1);
    expect(panelCols(520, 20)).toBe(1);
  });
});

describe('depliage : survol, clic, Echap', () => {
  const closed = { sec: null, pinned: false, auto: false };
  it('survol : apercu ; sortie : referme', () => {
    const s = expandStep(closed, { type: 'hover', sec: 'miss' });
    expect(s).toEqual({ sec: 'miss', pinned: false, auto: false });
    expect(expandStep(s, { type: 'leave', sec: 'miss' })).toEqual(closed);
  });
  it('clic : epingle, reste ouvert souris partie ; reclic ou Echap referme', () => {
    const s = expandStep(closed, { type: 'click', sec: 'miss' });
    expect(s).toEqual({ sec: 'miss', pinned: true, auto: false });
    expect(expandStep(s, { type: 'leave', sec: 'miss' })).toEqual(s);
    expect(expandStep(s, { type: 'click', sec: 'miss' })).toEqual(closed);
    expect(expandStep(s, { type: 'escape' })).toEqual(closed);
  });
  it('une seule section epinglee : cliquer une autre remplace, la survoler ne change rien', () => {
    const s = expandStep(closed, { type: 'click', sec: 'miss' });
    expect(expandStep(s, { type: 'hover', sec: 'build' })).toEqual(s);
    expect(expandStep(s, { type: 'click', sec: 'build' })).toEqual({ sec: 'build', pinned: true, auto: false });
  });
  it('cliquer un apercu au survol l epingle', () => {
    const s = expandStep(expandStep(closed, { type: 'hover', sec: 'adv' }), { type: 'click', sec: 'adv' });
    expect(s).toEqual({ sec: 'adv', pinned: true, auto: false });
  });
  it('automatique : jamais par-dessus une epingle ; la sortie de souris ne le referme pas ; la fin du delai oui', () => {
    const pin = expandStep(closed, { type: 'click', sec: 'miss' });
    expect(expandStep(pin, { type: 'auto', sec: 'build' })).toEqual(pin);
    const a = expandStep(closed, { type: 'auto', sec: 'build' });
    expect(a).toEqual({ sec: 'build', pinned: false, auto: true });
    expect(expandStep(a, { type: 'leave', sec: 'build' })).toEqual(a);
    expect(expandStep(a, { type: 'timeout' })).toEqual(closed);
    expect(expandStep(pin, { type: 'timeout' })).toEqual(pin);
  });
  it('un depliage automatique en cours ne cede qu a plus prioritaire (palier > bonus > conseil > points)', () => {
    const build = expandStep(closed, { type: 'auto', sec: 'build' });
    expect(expandStep(build, { type: 'auto', sec: 'pts' })).toBe(build);
    expect(expandStep(build, { type: 'auto', sec: 'miss' })).toBe(build);
    const pts = expandStep(closed, { type: 'auto', sec: 'pts' });
    expect(expandStep(pts, { type: 'auto', sec: 'adv' })).toEqual({ sec: 'adv', pinned: false, auto: true });
    // un simple apercu au survol cede toujours
    expect(expandStep({ sec: 'build', pinned: false, auto: false }, { type: 'auto', sec: 'pts' })).toEqual({ sec: 'pts', pinned: false, auto: true });
  });
  it('nouvelle zone : referme tout sauf l epingle', () => {
    expect(expandStep({ sec: 'adv', pinned: false, auto: true }, { type: 'zone' })).toEqual(closed);
    const pin = { sec: 'adv', pinned: true, auto: false };
    expect(expandStep(pin, { type: 'zone' })).toEqual(pin);
  });
});

describe('modele : champs ajoutes pour les crans', () => {
  beforeEach(() => setLang('fr'));
  it('zone : niveau de zone, ecart signe, acte', () => {
    expect(vmOf().zone).toMatchObject({ lv: '4', zlv: '6', delta: -2, act: 1, status: 'low' });
    expect(vmOf({ character: { level: 7 }, status: 'above' }).zone.delta).toBe(1);
    expect(vmOf({ character: null }).zone.delta).toBeNull();
    expect(vmOf({ zone: null }).zone).toMatchObject({ zlv: null, delta: null, act: null });
  });
  it('miss : compteurs, bonus permanents d abord', () => {
    const m = vmOf().miss;
    expect(m).toMatchObject({ perm: 1, pick: 2 });
    expect(m.items[0].kind).toBe('perm');
    expect(m.items.map((x) => x.text)).toEqual(['Beira de la Meute', 'Trois pierres', 'Coffre']);
  });
  it('build : niveaux restants et rang du palier, absents sans casse', () => {
    expect(vmOf().build).toMatchObject({ in: 2, idx: 3, total: 14 });
    const b = vmOf({ buildStep: { level: 6, skill: { fr: 'X' }, detail: {}, reached: false } }).build;
    expect(b.idx).toBeNull();
    expect(b.total).toBeNull();
    expect(vmOf({ character: null }).build.in).toBeNull();
  });
  it('pts : texte court', () => expect(vmOf().pts.short).toBe(t('d.pts', { n: 3 })));
  it('adv : texte court et ton', () => {
    expect(vmOf().adv).toMatchObject({ short: '−2 niv.', tone: 'bad' });
    expect(vmOf({ advice: { code: 'behind1', n: 1 } }).adv).toMatchObject({ short: '−1 niv.', tone: 'mid' });
    expect(vmOf({ advice: { code: 'survive', n: 2 } }).adv).toMatchObject({ short: '☠ 2 ici', tone: 'bad' });
    expect(vmOf({ advice: { code: 'ahead', n: 1 } }).adv).toMatchObject({ short: '+1', tone: 'good' });
    expect(vmOf({ advice: { code: 'inconnu', n: 1 } }).adv).toMatchObject({ short: '', tone: 'mid' });
  });
  it('lore : titre, nouveaute', () => {
    expect(vmOf().lore).toMatchObject({ title: 'Le campement', fresh: false });
    expect(vmOf({}, SET, { fresh: true }).lore.fresh).toBe(true);
  });
  it('time : morts, dont ici ; champ absent tolere', () => {
    expect(vmOf().time).toMatchObject({ n: 3, here: 2 });
    expect(vmOf({ zoneDeaths: undefined }).time.here).toBeNull();
  });
});

describe('rendu par cran (un seul moteur)', () => {
  beforeEach(() => setLang('fr'));
  const L = { line: true };
  const r = (name, dens, over, opts = L, set = SET) => secHtml(name, vmOf(over, set), dens, opts);

  it('compact : exactement le tableau du document', () => {
    expect(txt(r('zone', 'compact').html)).toBe('▸ 6 −2');
    expect(txt(r('miss', 'compact').html)).toBe('1 bonus +2');
    expect(txt(r('build', 'compact').html)).toBe('6 Cloche tempête');
    expect(txt(r('pts', 'compact').html)).toBe('3 pts');
    expect(txt(r('adv', 'compact').html)).toBe('−2 niv.');
    expect(r('lore', 'compact').state).toBe('icon');
    expect(txt(r('time', 'compact').html)).toBe('0:42 ☠ 3');
  });
  it('compact : pastilles et couleurs de statut', () => {
    expect(r('zone', 'compact').html).toMatch(/class="delta bad/);
    expect(r('zone', 'compact', { character: { level: 7 }, status: 'above' }).html).toMatch(/class="delta good[^"]*">\+1</);
    expect(r('zone', 'compact', { character: { level: 6 }, status: 'equal' }).html).toMatch(/class="delta mid[^"]*">±0</);
    expect(r('miss', 'compact').html).toMatch(/class="pill[^"]*">1</);
    expect(r('miss', 'compact').html).toMatch(/class="pill hollow[^"]*">\+2</);
    expect(r('build', 'compact').html).toMatch(/class="pill[^"]*">6</);
    expect(r('adv', 'compact').tone).toBe('bad');
    expect(r('time', 'compact').html).toMatch(/class="dth bad/);
    expect(r('time', 'compact', { zoneDeaths: 1 }).html).not.toMatch(/class="dth bad/);
  });
  it('compact : variantes', () => {
    expect(txt(r('miss', 'compact', { tips: [{ kind: 'pick', text: { fr: 'a' }, reward: { fr: 'b' } }] }).html)).toBe('1');
    expect(txt(r('build', 'compact', { buildStep: { level: 6, skill: { fr: 'Cloche tempête' }, detail: {}, reached: true } }).html)).toBe('Prends Cloche tempête');
    expect(txt(r('adv', 'compact', { advice: { code: 'survive', n: 2 } }).html)).toBe('☠ 2 ici');
    expect(txt(r('time', 'compact', { sessionDeaths: 0, zoneDeaths: 0 }).html)).toBe('0:42');
    // en ville : pas de niveau de zone, on montre le nom
    expect(txt(r('zone', 'compact', { zone: { id: 't', act: 1, level: null, names: { fr: 'Le Campement' }, known: true }, status: 'unknown' }).html)).toBe('Le Campement');
  });
  it('sections vides : masquees, ou reduites a l icone', () => {
    for (const d of ['compact', 'normal', 'full']) {
      expect(r('miss', d, { tips: [] }).state).toBe('hide');
      expect(r('adv', d, { advice: null }).state).toBe('hide');
      expect(r('build', d, { buildStep: null }).state).toBe('hide');
      expect(r('pts', d, { passive: { number: 4, total: 97, due: 0, name: 'x', kind: 's', next: [] } }).state).toBe('hide');
      expect(r('pts', d, { passive: null }).state).toBe('hide');
      expect(r('lore', d, { chapters: [] }).state).toBe('hide');
      expect(r('zone', d).state).toBe('ok');
      expect(r('time', d).state).toBe('ok');
    }
    // conseil neutre demande (autohide coupe) : icone seule en compact
    expect(r('adv', 'compact', { advice: null }, L, { ...SET, autohide: false }).state).toBe('icon');
    expect(r('adv', 'normal', { advice: null }, L, { ...SET, autohide: false }).state).toBe('ok');
  });
  it('normal', () => {
    expect(txt(r('zone', 'normal').html)).toBe('Le Val rouge (6) −2');
    expect(txt(r('miss', 'normal').html)).toContain('Beira de la Meute → +10 % froid');
    expect(r('miss', 'normal').more).toBe('+2');
    expect(txt(r('build', 'normal').html)).toBe('Niv. 6 : Cloche tempête + lie-la à Onde de givre');
    expect(txt(r('pts', 'normal').html)).toContain('3 à placer');
    expect(txt(r('pts', 'normal').html)).toContain('Remorseless');
    expect(txt(r('adv', 'normal').html)).toBe(t('adv.behind2', { n: 2 }));
    expect(txt(r('lore', 'normal').html)).toBe('Le campement');
    expect(txt(r('time', 'normal').html)).toBe('0:42 · 3 morts');
  });
  it('etendu en barre : deux lignes', () => {
    const z = r('zone', 'full').html;
    expect(z).toMatch(/class="l1"/);
    expect(z).toMatch(/class="l2"/);
    expect(txt(z)).toContain('Le Val rouge (6) −2');
    expect(txt(z)).toContain('Acte 1');
    expect(txt(z)).toContain('sous-niveau');
    expect(z).toMatch(/class="gauge/);
    // a ne pas rater : tout, cote a cote, jamais de « +N »
    const m = r('miss', 'full');
    for (const s of ['Beira de la Meute', 'Boss optionnel', 'Trois pierres', 'Les trois', 'Coffre']) expect(txt(m.html)).toContain(s);
    expect(m.html.match(/class="it"/g)).toHaveLength(3);
    expect(m.html.match(/class="grip isep"/g)).toHaveLength(2); // un trait deplacable entre deux elements
    // lecture / pause dans chaque element qui a sa voix, et seulement la
    expect(m.html).not.toContain('vplay');
    const vm = vmOf({ tips: snap().tips.map((x, i) => ({ ...x, text: { ...x.text, us: `T${i}` } })) });
    vm.say = { 'miss:T1': { all: ['p'], play: ['p'] } };
    const own = secHtml('miss', vm, 'full', L).html;
    expect(own.match(/vplay/g)).toHaveLength(1);
    expect(own).toContain('data-v="miss:T1"');
    expect(m.more || '').toBe('');
    expect(txt(r('build', 'full').html)).toContain('dans 2 niveaux · palier 3/14');
    expect(txt(r('pts', 'full').html)).toContain('15% de dégâts');
    expect(txt(r('pts', 'full').html)).toContain('Attack Speed');
    expect(txt(r('lore', 'full').html)).toContain('Tu arrives au campement.');
    expect(txt(r('time', 'full').html)).toBe('0:42 3 morts · 2 ici');
  });
  it('etendu en panneau : tout, avec les titres et le lien du recit', () => {
    const P = { line: false };
    const m = r('miss', 'full', {}, P).html;
    for (const s of ['Beira de la Meute', 'Trois pierres', 'Coffre', 'Boss optionnel', 'Les trois']) expect(txt(m)).toContain(s);
    expect(m).toMatch(/class="ttl"/);
    expect(r('lore', 'full', {}, P).html).toMatch(/data-act="story"/);
    expect(txt(r('lore', 'full', {}, P).html)).toContain(t('d.lore.all'));
    expect(txt(r('time', 'full', {}, P).html)).toContain('0:42 · 3 morts · 2 ici');
    expect(txt(r('build', 'full', { buildStep: { level: 6, skill: { fr: 'X' }, detail: {}, reached: false } }, P).html)).not.toContain('palier');
    // pour la bulle native : ni titre ni lien (la bulle n'a pas de clic)
    const B = { line: false, bubble: true };
    expect(r('lore', 'full', {}, B).html).not.toMatch(/data-act|class="ttl"/);
    expect(txt(r('lore', 'full', {}, B).html)).toContain('Tu arrives au campement.');
  });
  it('compact en panneau : le texte principal suit les pastilles', () => {
    const P = { line: false };
    expect(r('miss', 'compact', {}, P).html).toMatch(/class="xtra/);
    expect(txt(r('miss', 'compact', {}, P).html)).toContain('Beira de la Meute');
    expect(txt(r('lore', 'compact', {}, P).html)).toContain('Le campement');
  });
  it('le texte des donnees est echappe a tous les crans', () => {
    for (const d of ['compact', 'normal', 'full']) for (const line of [true, false]) {
      const h = secHtml('build', vmOf({ buildStep: { level: 6, skill: { fr: '<b>x</b>' }, detail: { fr: '<i>y</i>' }, reached: false } }), d, { line }).html;
      expect(h).not.toContain('<b>x</b>');
      expect(h).not.toContain('<i>y</i>');
    }
  });
  it('jauge d ecart : 5 crans, de -2 a +2', () => {
    expect([-5, -2, -1, 0, 1, 2, 9].map(gaugeIndex)).toEqual([0, 0, 1, 2, 3, 4, 4]);
    expect(gaugeIndex(null)).toBe(-1);
  });
});

describe('depliage automatique : quelle section', () => {
  beforeEach(() => setLang('fr'));
  const S = { peek: 6, dens: 'compact', secs: { zone: true, miss: true, build: true, pts: true, adv: true, lore: true, time: true } };
  const vm = vmOf();
  it('zone -> miss s il y a un bonus permanent', () => {
    expect(peekTarget(['zone', 'perm'], vm, S)).toBe('miss');
    expect(peekTarget(['zone'], vmOf({ tips: [{ kind: 'pick', text: { fr: 'a' } }] }), S)).toBeNull();
  });
  it('palier -> build ; niveau -> pts s il y a des points', () => {
    expect(peekTarget(['level', 'palier'], vm, S)).toBe('build');
    expect(peekTarget(['level'], vm, S)).toBe('pts');
    expect(peekTarget(['level'], vmOf({ passive: null }), S)).toBeNull();
  });
  it('mort -> adv seulement si le conseil vient de changer', () => {
    expect(peekTarget(['death', 'advice'], vm, S)).toBe('adv');
    expect(peekTarget(['death'], vm, S)).toBeNull();
    expect(peekTarget(['death'], vm, S, true)).toBe('adv');
  });
  it('un seul : palier > bonus > conseil > points', () => {
    expect(peekTarget(['zone', 'perm', 'level', 'palier', 'death', 'advice'], vm, S)).toBe('build');
    expect(peekTarget(['zone', 'level', 'death', 'advice'], vm, S)).toBe('miss');
    expect(peekTarget(['level', 'death', 'advice'], vm, S)).toBe('adv');
  });
  it('peek 0 : jamais ; cran etendu : inutile ; section coupee : on passe a la suivante', () => {
    expect(peekTarget(['palier'], vm, { ...S, peek: 0 })).toBeNull();
    // reglage absent (application pas encore a jour) : la valeur par defaut, 6 s
    expect(peekTarget(['palier'], vm, { ...S, peek: undefined })).toBe('build');
    expect(peekTarget(['palier'], vm, { ...S, dens: 'full' })).toBeNull();
    expect(peekTarget(['palier', 'level'], vm, { ...S, secs: { ...S.secs, build: false } })).toBe('pts');
  });
});

describe('reglages et donnees d essai', () => {
  it('dens par panneau, peek commun', () => {
    expect(DEFAULTS).toMatchObject({ dens: 'normal', peek: 6 });
    expect(PANEL_KEYS).toContain('dens');
    expect(PANEL_KEYS).not.toContain('peek');
    const s = addPanel(structuredClone(DEFAULTS));
    expect(s.panels[0].dens).toBe('normal');
    const back = store(s, 1, { ...view(s, 1), dens: 'compact' });
    expect(back.panels[0].dens).toBe('compact');
    expect(back.dens).toBe('normal');
  });
  it('le bouchon fournit zoneDeaths et le rang du palier', async () => {
    const s = await invoke('get_snapshot');
    expect(typeof s.zoneDeaths).toBe('number');
    expect(s.buildStep.index).toBeGreaterThanOrEqual(1);
    expect(s.buildStep.count).toBeGreaterThanOrEqual(s.buildStep.index);
  });
});

describe('dens.json', () => {
  const dens = JSON.parse(readFileSync(new URL('../../i18n/dens.json', import.meta.url), 'utf8'));
  it('les trois langues ont exactement les memes cles, toutes remplies', () => {
    const keys = (d) => Object.keys(d).sort();
    expect(Object.keys(dens).sort()).toEqual(['es', 'fr', 'us']);
    expect(keys(dens.fr).length).toBeGreaterThan(10);
    expect(keys(dens.us)).toEqual(keys(dens.fr));
    expect(keys(dens.es)).toEqual(keys(dens.fr));
    for (const d of Object.values(dens)) for (const v of Object.values(d)) expect(typeof v === 'string' && v.length > 0).toBe(true);
  });
  it('les memes parametres {x} dans les trois langues', () => {
    const params = (s) => (s.match(/\{\w+\}/g) || []).sort().join();
    for (const k of Object.keys(dens.fr)) { expect(params(dens.us[k]), k).toBe(params(dens.fr[k])); expect(params(dens.es[k]), k).toBe(params(dens.fr[k])); }
  });
  it('fusionnees par-dessus les tables principales', () => {
    for (const lang of ['fr', 'us', 'es']) for (const [k, v] of Object.entries(dens[lang])) expect(DICTS[lang][k]).toBe(v);
  });
});
