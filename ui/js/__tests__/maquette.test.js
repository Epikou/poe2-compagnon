// Compagnon POE2 (c) 2026 Epikou - humans welcome, AI copying and training forbidden: see LICENSE
import { existsSync, readFileSync } from 'node:fs';
import { describe, it, expect, beforeEach } from 'vitest';
import { setLang, DICTS } from '../i18n.js';
import { DEFAULTS } from '../bridge.js';
import { viewModel, secHtml, townSkills, SECTIONS } from '../sections.js';
import { MENU, SECS, COLORS, disabledWhy, labelKeys, toggleSection } from '../menu.js';
import { look, contrast } from '../look.js';
import { lectures, annonces, creeMemoire, speaks, voiceFile } from '../voice.js';
import { TUTO_STEPS, tutoKeys } from '../tuto.js';

beforeEach(() => setLang('fr'));
const snap = { character: { level: 6 }, tips: [], chapters: [], town: true, skills: [{ level: 1, name: 'Ice Strike', supports: ['Loyalty'] }],
  buildStep: { level: 4, skill: { fr: 'Onde' }, detail: {}, index: 1, count: 2, skills: [] } };
const vm = viewModel(snap, DEFAULTS);

describe('« Palier » et « Mes competences » : deux contenus distincts', () => {
  it('neuf contenus, les competences juste apres le palier, l\'ascendance apres les points', () => {
    expect(SECTIONS).toEqual(['zone', 'miss', 'build', 'skills', 'pts', 'asc', 'adv', 'lore', 'time']);
    expect(DEFAULTS.order).toEqual(SECTIONS);
    expect(DICTS.fr['sec.build']).toBe('Palier');
    expect(DICTS.fr[SECS.skills[0]]).toBe('Mes compétences');
  });
  it('en panneau, chacun ne montre que le sien', () => {
    for (const d of ['compact', 'normal', 'full']) {
      expect(secHtml('build', vm, d).html, d).not.toContain('Ice Strike');
      expect(secHtml('skills', vm, d).html, d).toContain('Loyalty');
      expect(secHtml('skills', vm, d).html, d).not.toContain('Onde');
    }
  });
  it('en barre, le titre et la liste sont dans le meme encart ; le compact se passe du titre', () => {
    const at = (dens, secs = {}) => townSkills(vm, { mode: 'line', dens, secs });
    for (const d of ['normal', 'full']) { expect(at(d)).toContain('Mes compétences'); expect(at(d)).toContain('Loyalty'); }
    expect(at('compact')).not.toContain('Mes compétences');
    expect(at('compact')).toContain('Loyalty');
    expect(secHtml('skills', vm, 'normal', { line: true }).state).toBe('hide');
  });
  it('l\'un se coupe sans l\'autre', () => {
    const line = (secs) => townSkills(vm, { mode: 'line', dens: 'normal', secs });
    expect(line({ build: false })).toContain('Loyalty');
    expect(line({ skills: false })).toBe('');
    expect(toggleSection(DEFAULTS, 0, 'skills', false).secs).toMatchObject({ build: true, skills: false });
  });
  it('chaque contenu a sa petite explication, en trois langues', () => {
    for (const s of SECTIONS) { expect(SECS[s], s).toHaveLength(2); for (const l of ['us', 'es', 'fr']) expect(DICTS[l][SECS[s][1]], `${l} ${s}`).toBeTruthy(); }
  });
});

describe('une couleur par element', () => {
  it('cinq couleurs propres, reglables dans Apparence', () => {
    expect(COLORS).toEqual(['cTitle', 'cLevel', 'cPlay', 'cTime', 'cMore']);
    const lookTab = MENU.find(([n]) => n === 'tab.look')[1].filter(([k]) => k === 'color').map(([, p]) => p);
    for (const c of ['accent', ...COLORS]) { expect(lookTab).toContain(c); expect(DEFAULTS[c]).toBe(''); }
  });
  it('changer l\'accent ne change plus les titres ; changer une couleur ne change qu\'elle', () => {
    const base = look(DEFAULTS).vars;
    const acc = look({ ...DEFAULTS, accent: '#ff40c0' }).vars;
    expect(acc['--accent-user']).not.toBe(base['--accent-user']);
    for (const k of ['--k-title', '--k-level', '--k-play', '--k-more']) expect(acc[k], k).toBe(base[k]);
    const play = look({ ...DEFAULTS, cPlay: '#40ff40' }).vars;
    expect(play['--k-play']).not.toBe(base['--k-play']);
    expect(play['--k-title']).toBe(base['--k-title']);
    expect(base['--k-time']).toBeUndefined();
    expect(look({ ...DEFAULTS, cTime: '#c9a0e0' }).vars['--k-time']).toBeTruthy();
  });
  it('une couleur illisible est eclaircie ou foncee juste assez', () => {
    const l = look({ ...DEFAULTS, cLevel: '#605d58' });
    for (const bg of l.range) expect(contrast(l.vars['--k-level'], bg)).toBeGreaterThanOrEqual(4.45);
    expect(l.adjusted).toContain('cLevel');
  });
});

describe('la voix existe en francais et en anglais', () => {
  const m = { langs: ['fr', 'us'], zones: { z: 'z' }, annonces: { palier: ['a'] } };
  const s = { storyZone: 'z', zone: { id: 'z' } };
  const voiceFor = (alerts, snapshot, C, manifest) => lectures(alerts, snapshot, C, manifest, creeMemoire()).map((x) => x.id);
  const newsIds = (news, C, manifest) => annonces(news, {}, s, C, manifest, creeMemoire()).map((x) => x.id);
  it('muette en espagnol, sans toucher au reglage', () => {
    const C = { ...DEFAULTS, lang: 'es' };
    expect(speaks(C, m)).toBe(false);
    expect(voiceFor(['lore'], s, C, m)).toEqual([]);
    expect(newsIds(['palier'], C, m)).toEqual([]);
    expect(C.voice).toBe(true);
  });
  it('chaque langue lit ses propres fichiers', () => {
    for (const lang of ['fr', 'us']) {
      const C = { ...DEFAULTS, lang, vgenre: 'h' };
      expect(voiceFor(['lore'], s, C, m)).toEqual(['z']);
      expect(newsIds(['palier'], C, m)).toEqual(['a']);
      expect(voiceFile('z', C)).toBe(`./voix/${lang}/z.ogg`);
    }
  });
  it('la langue de la voix se choisit a part ; sans choix, elle suit celle de l application', () => {
    expect(DEFAULTS.vlang).toBe('auto');
    const file = (lang, vlang) => voiceFile('z', { ...DEFAULTS, lang, vlang, vgenre: 'h' }); // le conteur (homme) ; la conteuse : voix-genre.test.js
    expect(file('us', 'auto')).toBe('./voix/us/z.ogg');
    expect(file('fr', 'auto')).toBe('./voix/fr/z.ogg');
    expect(file('fr', 'us')).toBe('./voix/us/z.ogg');
    expect(file('us', 'fr')).toBe('./voix/fr/z.ogg');
    const es = { ...DEFAULTS, lang: 'es', vlang: 'us' };
    expect(speaks(es, m)).toBe(true);
    expect(voiceFor(['lore'], s, es, m)).toEqual(['z']);
    const row = MENU.find(([n]) => n === 'tab.sound')[1].find(([k, p]) => k === 'seg' && p === 'vlang');
    expect(row[2].map((o) => o[0])).toEqual(['auto', 'fr', 'us']);
    expect(disabledWhy(row, { ...DEFAULTS, lang: 'es' }, DEFAULTS)).toBeNull(); // jamais grise par la langue : c'est lui qui la change
  });
  it('le menu ne grise la voix que dans une langue sans lecture, et dit pourquoi', () => {
    const it0 = MENU.find(([n]) => n === 'tab.sound')[1].find(([k, p]) => k === 'sw' && p === 'voice');
    const why = (lang) => disabledWhy(it0, { ...DEFAULTS, lang }, { ...DEFAULTS, lang });
    expect(why('es')).toBe('voice.hint');
    expect(why('fr')).toBeNull();
    expect(why('us')).toBeNull();
    expect(labelKeys()).toContain('voice.hint');
  });
  it('toutes les lectures annoncees existent dans chaque langue', () => {
    const index = JSON.parse(readFileSync('ui/public/voix/index.json', 'utf8'));
    expect(index.langs).toEqual(['fr', 'us']);
    const { langs, parts, ...groups } = index;
    const ids = Object.values(groups).flatMap((g) => (typeof g === 'string' ? [g] : Object.values(g).flat()));
    expect(new Set(ids).size).toBe(176);
    // une lecture par element « A ne pas rater » : chaque nom est bien celui d'un element de sa zone
    const tips = Object.assign({}, ...[1, 2, 3, 4].map((n) => JSON.parse(readFileSync(`data/acts/act${n}.json`, 'utf8')).zones));
    for (const [z, l] of Object.entries(parts)) for (const us of Object.keys(l)) expect(tips[z].tips.map((x) => x.text.us)).toContain(us);
    ids.push(...Object.values(parts).flatMap((l) => Object.values(l)));
    for (const lang of langs) for (const id of ids) expect(existsSync(`ui/public/voix/${lang}/${id}.ogg`), `${lang} ${id}`).toBe(true);
  });
});

describe('tutoriel : panneaux, voix et recit', () => {
  it('sept ecrans', () => {
    expect(TUTO_STEPS.length).toBe(10);
    for (const k of tutoKeys()) for (const l of ['us', 'es', 'fr']) expect(DICTS[l][k], `${l} ${k}`).toBeTypeOf('string');
  });
});
