// Compagnon POE2 (c) 2026 Epikou - humans welcome, AI copying and training forbidden: see LICENSE
// En francais, chaque type de voix a la sienne (la conteuse ou le conteur), et chaque voix sa vitesse.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { voiceFiles, voiceFile, typeDe, genreDe, VG_BASE, BASE_VITESSE, vitesseFichier, volumeFichier, creeEcoute, EXEMPLES } from '../voice.js';
import { DEFAULTS } from '../bridge.js';
import { MENU, VOIX, settingPaths, labelKeys } from '../menu.js';
import { DICTS } from '../i18n.js';

const depart = () => JSON.parse(readFileSync('src-tauri/src/depart.json', 'utf8')).look;
const FR = (vg, vrate) => ({ lang: 'fr', vlang: 'auto', vg: { ...VG_BASE, ...vg }, vrate: { f: 1, h: 1, ...vrate } });

describe('une voix par type, en francais', () => {
  it('reglages de base : recit et ville en homme ; a ne pas rater, conseils et annonces du build en femme ; annonces du build allumees', () => {
    expect(VG_BASE).toEqual({ vstory: 'h', vtown: 'h', vbonus: 'f', vadvice: 'f', vbuild: 'f' });
    expect(DEFAULTS.vg).toEqual(VG_BASE);
    expect(DEFAULTS.vrate).toEqual({ f: 1, h: 1 });
    expect(DEFAULTS.vbuild).toBe(true);
    expect('vgenre' in DEFAULTS).toBe(false);
    const look = depart();
    expect(look.vg).toEqual(VG_BASE);
    expect(look.vrate).toEqual({ f: 1, h: 1 });
    expect(look.vbuild).toBe(true);
    expect('vgenre' in look).toBe(false);
  });
  it('le type d\'une lecture se lit dans son nom ; les passages d\'un element « A ne pas rater » (part_) suivent « A ne pas rater »', () => {
    expect(['g1_1', 'part_g1_4_0', 'ville_g1_town', 'bonus_g1_11', 'reste_g1_11', 'annonce_choice_1', 'conseil_ahead_1', 'annonce_ascend_1'].map(typeDe))
      .toEqual(['vstory', 'vbonus', 'vtown', 'vbonus', 'vbonus', 'vbonus', 'vadvice', 'vbuild']);
    // chaque fichier livre a un type connu ; aucun ne tombe par defaut dans le recit sans etre un recit
    for (const f of readdirSync('ui/public/voix/fr')) {
      const id = f.replace('.ogg', '');
      if (typeDe(id) === 'vstory') expect(id, id).toMatch(/^(g\d+_[\da-z_]+|tuto)$/);
    }
  });
  it('chaque type prend sa voix : femme (fr-f, puis l\'homme si le fichier manque) ou homme (fr)', () => {
    const s = FR();
    expect(voiceFiles('g1_1', s)).toEqual(['./voix/fr/g1_1.ogg']);
    expect(voiceFiles('ville_g1_town', s)).toEqual(['./voix/fr/ville_g1_town.ogg']);
    expect(voiceFiles('bonus_g1_11', s)).toEqual(['./voix/fr-f/bonus_g1_11.ogg', './voix/fr/bonus_g1_11.ogg']);
    expect(voiceFile('conseil_ahead_1', s)).toBe('./voix/fr-f/conseil_ahead_1.ogg');
    expect(voiceFile('annonce_ascend_1', s)).toBe('./voix/fr-f/annonce_ascend_1.ogg');
    expect(voiceFile('g1_1', FR({ vstory: 'f' }))).toBe('./voix/fr-f/g1_1.ogg');
    expect(voiceFile('part_g1_4_0', FR({ vbonus: 'f', vstory: 'h' }))).toBe('./voix/fr-f/part_g1_4_0.ogg');
    expect(voiceFile('part_g1_4_0', FR({ vbonus: 'h', vstory: 'f' }))).toBe('./voix/fr/part_g1_4_0.ogg');
    // reglage absent ou abime : celui de base
    expect(genreDe('bonus_g1_11', { lang: 'fr' })).toBe('f');
    expect(genreDe('g1_1', { lang: 'fr', vg: { vstory: 'x' } })).toBe('h');
    // le tutoriel reste en voix d'homme
    expect(voiceFiles('tuto', FR({ vstory: 'f' }))).toEqual(['./voix/fr/tuto.ogg']);
    // l'anglais n'a qu'une voix
    expect(voiceFiles('bonus_g1_11', { ...s, lang: 'us' })).toEqual(['./voix/us/bonus_g1_11.ogg']);
    expect(readFileSync('ui/js/voice.js', 'utf8')).toMatch(/a\.onerror = repli;/);
  });
  it('vitesse reelle = base de la voix x reglette : 1x pour le joueur vaut 0,90 (femme) et 1,08 (homme) ; la hauteur ne change pas', () => {
    expect(BASE_VITESSE).toEqual({ f: 0.9, h: 1.08 });
    const s = FR({}, { f: 1.1, h: 0.9 });
    expect(vitesseFichier('./voix/fr-f/bonus_g1_11.ogg', FR())).toBeCloseTo(0.9);
    expect(vitesseFichier('./voix/fr/g1_1.ogg', FR())).toBeCloseTo(1.08);
    expect(vitesseFichier('./voix/fr-f/bonus_g1_11.ogg', s)).toBeCloseTo(0.99);
    expect(vitesseFichier('./voix/fr/g1_1.ogg', s)).toBeCloseTo(0.972);
    // le repli sur l'homme prend la vitesse de l'homme
    expect(vitesseFichier('./voix/fr/bonus_g1_11.ogg', s)).toBeCloseTo(0.972);
    expect(vitesseFichier('./voix/us/g1_1.ogg', s)).toBe(1);
    // reglette hors bornes : ramenee
    expect(vitesseFichier('./voix/fr/g1_1.ogg', FR({}, { h: 5 }))).toBeCloseTo(1.08 * 1.1);
    const js = readFileSync('ui/js/voice.js', 'utf8');
    expect(js).toContain('a.preservesPitch = true;');
    expect(js).toMatch(/export function vitesse\(settings\)/);
    expect(readFileSync('ui/js/overlay.js', 'utf8')).toContain('vitesse(C);');
  });
  it('le menu : Femme / Homme et un exemple par type, cinq types (annonces du build revenues), deux reglettes ; plus de choix global', () => {
    expect(VOIX.map(([cat]) => cat)).toEqual(['vstory', 'vtown', 'vbonus', 'vadvice', 'vbuild']);
    const son = MENU.find(([n]) => n === 'tab.sound')[1];
    expect(son.some((x) => x[1] === 'vgenre')).toBe(false);
    const r = son.find((x) => x[0] === 'vrates');
    expect(r.si({ lang: 'fr', vlang: 'auto' })).toBe(true);
    expect(r.si({ lang: 'us', vlang: 'auto' })).toBe(false);
    expect(r.si({ lang: 'us', vlang: 'fr' })).toBe(true);
    expect(settingPaths()).toEqual(expect.arrayContaining(['vrate.f', 'vrate.h', ...VOIX.map(([c]) => `vg.${c}`)]));
    expect(EXEMPLES).toEqual({ vstory: 'g1_1', vtown: 'ville_g1_town', vbonus: 'bonus_g1_11', vadvice: 'conseil_ahead_1', vbuild: 'annonce_ascend_1' });
    for (const id of Object.values(EXEMPLES)) expect(readFileSync(`ui/public/voix/fr/${id}.ogg`).length, id).toBeGreaterThan(0);
    const pop = readFileSync('ui/js/popup.js', 'utf8');
    expect(pop).toContain("item(['range', `vrate.${g}`, `opt.vrate.${g}`, 0.9, 1.1, 0.02, '×'])");
    for (const l of ['fr', 'us', 'es']) for (const k of [...labelKeys(), 'opt.vrate.f', 'opt.vrate.h', 'vrate.def', 'vq.ex', 'voix.stop', 'vgenre.f', 'vgenre.h']) expect(DICTS[l][k], `${l} ${k}`).toBeTypeOf('string');
  });
});

/** Un faux lecteur audio : ce que l'ecoute lui demande. */
class FauxAudio {
  constructor(src) { this.src = src; this.paused = true; this.currentTime = 0; this.loop = false; FauxAudio.tous.push(this); }
  play() { this.paused = false; return Promise.resolve(); }
  pause() { this.paused = true; }
  removeAttribute(k) { if (k === 'src') this.src = ''; }
  addEventListener() {}
}
FauxAudio.tous = [];

describe('l\'ecoute d\'un exemple : lecture / arret', () => {
  it('▶ joue l\'exemple du type, ■ l\'arrete et revient au debut (pas de pause)', () => {
    FauxAudio.tous = [];
    const e = creeEcoute(FauxAudio);
    const s = { ...FR(), vvol: 50 };
    e.bascule('vbonus', s);
    const a = FauxAudio.tous[0];
    expect(a.src).toBe('./voix/fr-f/bonus_g1_11.ogg');
    expect([a.paused, a.volume, a.preservesPitch, a.playbackRate]).toEqual([false, 0.5, true, 0.9]);
    expect(e.joue()).toBe('vbonus');
    e.bascule('vbonus', s);
    expect([a.paused, a.currentTime, e.joue()]).toEqual([true, 0, null]);
  });
  it('changer la voix pendant l\'ecoute bascule aussitot sur la nouvelle ; la reglette change la vitesse en direct', () => {
    FauxAudio.tous = [];
    const e = creeEcoute(FauxAudio);
    e.bascule('vstory', FR());
    expect(FauxAudio.tous[0].src).toBe('./voix/fr/g1_1.ogg');
    e.suit(FR({ vstory: 'f' }));
    expect(FauxAudio.tous[0].paused).toBe(true);
    expect(FauxAudio.tous[1].src).toBe('./voix/fr-f/g1_1.ogg');
    expect(FauxAudio.tous[1].paused).toBe(false);
    e.suit(FR({ vstory: 'f' }, { f: 1.1 }));
    expect(FauxAudio.tous).toHaveLength(2);
    expect(FauxAudio.tous[1].playbackRate).toBeCloseTo(0.99);
    // une autre voix que celle ecoutee : rien ne bouge
    e.suit(FR({ vstory: 'f', vbonus: 'h' }, { f: 1.1 }));
    expect(FauxAudio.tous).toHaveLength(2);
    // un autre type : il remplace le premier
    e.bascule('vtown', FR({ vstory: 'f' }));
    expect(FauxAudio.tous[1].paused).toBe(true);
    expect(e.joue()).toBe('vtown');
    e.stop();
    expect(e.joue()).toBe(null);
  });
});

describe('les ecoutes ne bouclent plus, une seule a la fois ; la vitesse de chaque voix a la sienne', () => {
  it('l\'exemple joue une fois : a la fin, le bouton revient a ▶ (l\'ecoute previent la fenetre)', () => {
    FauxAudio.tous = [];
    let fins = 0;
    const e = creeEcoute(FauxAudio, () => { fins += 1; });
    e.bascule('vstory', FR());
    const a = FauxAudio.tous[0];
    expect(a.loop).toBe(false);
    a.onended();
    expect([e.joue(), a.paused, a.currentTime, fins]).toEqual([null, true, 0, 1]);
    // la fin d'un ancien exemple ne coupe pas celui qui l'a remplace
    e.bascule('vtown', FR());
    e.bascule('vbonus', FR());
    FauxAudio.tous[1].onended();
    expect(e.joue()).toBe('vbonus');
    expect(readFileSync('ui/js/voice.js', 'utf8')).not.toMatch(/\.loop = true/);
  });
  it('▶ a cote de chaque reglette de vitesse : un exemple dans cette voix, a la vitesse de la reglette, qui suit en direct', () => {
    FauxAudio.tous = [];
    const e = creeEcoute(FauxAudio);
    e.bascule('vrate.f', FR({ vstory: 'h' }, { f: 1.1 }));
    expect(FauxAudio.tous[0].src).toBe('./voix/fr-f/g1_1.ogg');
    expect(FauxAudio.tous[0].playbackRate).toBeCloseTo(0.99);
    // la voix du recit ne compte pas : c'est la conteuse qu'on regle
    e.suit(FR({ vstory: 'f' }, { f: 0.9 }));
    expect(FauxAudio.tous).toHaveLength(1);
    expect(FauxAudio.tous[0].playbackRate).toBeCloseTo(0.81);
    e.bascule('vrate.h', FR({ vstory: 'f' }));
    expect(FauxAudio.tous[0].paused).toBe(true);
    expect(FauxAudio.tous[1].src).toBe('./voix/fr/g1_1.ogg');
    expect(FauxAudio.tous[1].playbackRate).toBeCloseTo(1.08);
    expect(e.joue()).toBe('vrate.h');
    const pop = readFileSync('ui/js/popup.js', 'utf8');
    expect(pop).toContain('ecouteBouton(`vrate.${g}`, `vrate.ex.${g}`)');
    for (const l of ['fr', 'us', 'es']) for (const k of ['vrate.ex.f', 'vrate.ex.h']) expect(DICTS[l][k], `${l} ${k}`).toBeTypeOf('string');
  });
});

describe('le volume de chaque voix, ramene au meme niveau percu', () => {
  const gains = JSON.parse(readFileSync('ui/public/voix/gains.json', 'utf8'));
  it('la table des gains couvre chaque lecture des deux voix ; aucun gain ne depasse 1 (le volume HTML plafonne a 1)', () => {
    for (const d of ['fr', 'fr-f']) for (const f of readdirSync(`ui/public/voix/${d}`)) expect(gains[`${d}/${f.replace('.ogg', '')}`], `${d}/${f}`).toBeGreaterThan(0);
    expect(Math.max(...Object.values(gains))).toBeLessThanOrEqual(1);
    const med = (d) => { const v = Object.entries(gains).filter(([k]) => k.startsWith(`${d}/`)).map(([, x]) => x).sort((a, b) => a - b); return v[v.length >> 1]; };
    // la conteuse, plus basse, est moins attenuee que le conteur
    expect(med('fr-f')).toBeGreaterThan(med('fr'));
    const py = readFileSync('tools/volume_voix.py', 'utf8');
    expect(py.startsWith('# Compagnon POE2 (c) 2026 Epikou')).toBe(true);
    expect(py).not.toMatch(/[A-Z]:[\\/]/);
  });
  it('volume reel = reglette de la voix qui lit vraiment x gain du fichier ; l\'ancien volume unique vaut pour les deux', () => {
    const g = { 'fr-f/g1_1': 0.8, 'fr/g1_1': 0.5 };
    const s = { ...FR(), vvol: { f: 50, h: 100 } };
    expect(volumeFichier('./voix/fr-f/g1_1.ogg', s, g)).toBeCloseTo(0.4);
    expect(volumeFichier('./voix/fr/g1_1.ogg', s, g)).toBeCloseTo(0.5);
    // gain inconnu : 1 ; ancien reglage (un nombre) : pour les deux ; absent : 80
    expect(volumeFichier('./voix/fr/g9.ogg', s, g)).toBeCloseTo(1);
    expect(volumeFichier('./voix/fr-f/g1_1.ogg', { vvol: 30 }, g)).toBeCloseTo(0.24);
    expect(volumeFichier('./voix/fr/g9.ogg', {}, {})).toBeCloseTo(0.8);
    // l'anglais suit le volume du conteur
    expect(volumeFichier('./voix/us/g9.ogg', s, {})).toBeCloseTo(1);
  });
  it('reglages de base : un volume par voix', () => {
    expect(DEFAULTS.vvol).toEqual({ f: 80, h: 80 });
    expect(depart().vvol).toEqual({ f: 90, h: 90 });
  });
  it('le menu : « Volume de la conteuse » et « Volume du conteur », chacun avec ▶ / ■ ; plus de volume unique', () => {
    const son = MENU.find(([n]) => n === 'tab.sound')[1];
    expect(son.some((x) => x[0] === 'vvol')).toBe(false);
    expect(son.some((x) => x[0] === 'vvols')).toBe(true);
    expect(settingPaths()).toEqual(expect.arrayContaining(['vvol.f', 'vvol.h']));
    const pop = readFileSync('ui/js/popup.js', 'utf8');
    expect(pop).toContain("item(['range', `vvol.${g}`, `opt.vvol.${g}`, 0, 100, 5, '%'])");
    expect(pop).toContain('ecouteBouton(`vvol.${g}`, `vvol.ex.${g}`)');
    for (const l of ['fr', 'us', 'es']) for (const k of ['opt.vvol.f', 'opt.vvol.h', 'vvol.ex.f', 'vvol.ex.h']) expect(DICTS[l][k], `${l} ${k}`).toBeTypeOf('string');
    expect(DICTS.fr['opt.vvol.f']).toBe('Volume de la conteuse');
    expect(DICTS.fr['opt.vvol.h']).toBe('Volume du conteur');
  });
  it('▶ du volume d\'une voix : le recit dans cette voix, a son volume, qui suit la reglette en direct ; joue une fois', () => {
    FauxAudio.tous = [];
    const e = creeEcoute(FauxAudio);
    e.bascule('vvol.f', { ...FR({ vstory: 'h' }), vvol: { f: 50, h: 100 } });
    const a = FauxAudio.tous[0];
    expect(a.src).toBe('./voix/fr-f/g1_1.ogg');
    expect(a.loop).toBe(false);
    expect(a.volume).toBeLessThanOrEqual(0.5);
    const v = a.volume;
    e.suit({ ...FR({ vstory: 'h' }), vvol: { f: 25, h: 100 } });
    expect(FauxAudio.tous).toHaveLength(1);
    expect(a.volume).toBeCloseTo(v / 2);
    e.bascule('vvol.h', { ...FR({ vstory: 'f' }), vvol: { f: 25, h: 100 } });
    expect(FauxAudio.tous[1].src).toBe('./voix/fr/g1_1.ogg');
  });
});

describe('dans la page : chaque lecture prend la voix, la vitesse et le volume de son type', () => {
  const M = { langs: ['fr', 'us'], tuto: 'tuto', zones: { g1_1: 'g1_1' }, villes: {}, bonus: { g1_4: 'bonus_g1_4' }, reste: {}, conseils: { ahead: ['conseil_ahead_1'] }, annonces: {}, parts: { g1_4: { A: 'part_g1_4_0' } } };
  let joues; let voice;
  beforeEach(async () => {
    vi.useFakeTimers();
    joues = [];
    vi.stubGlobal('fetch', async (u) => ({ ok: true, json: async () => (String(u).includes('gains') ? { 'fr-f/g1_1': 0.5 } : M) }));
    vi.stubGlobal('Audio', class {
      constructor(src) { this.src = src; this.paused = true; joues.push(this); }
      async play() { this.paused = false; }
      pause() { this.paused = true; }
    });
    vi.resetModules();
    voice = await import('../voice.js');
    await voice.loadVoice();
  });
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

  it('▶ d\'un panneau : la voix de femme quand le type est regle sur Femme (recit, et passage d\'un element a ne pas rater)', async () => {
    await voice.playList(['g1_1'], FR({ vstory: 'f' }));
    expect(joues.at(-1).src).toBe('./voix/fr-f/g1_1.ogg');
    expect(joues.at(-1).playbackRate).toBeCloseTo(0.9);
    await voice.playList(['part_g1_4_0'], FR({ vstory: 'h', vbonus: 'f' }));
    expect(joues.at(-1).src).toBe('./voix/fr-f/part_g1_4_0.ogg');
  });
  it('reprendre apres une pause, la voix ayant change entre-temps : la lecture repart dans la nouvelle voix', async () => {
    await voice.playList(['g1_1'], FR({ vstory: 'h' }));
    const a = joues.at(-1);
    a.pause();
    await voice.toggleStory({ storyZone: 'g1_1' }, FR({ vstory: 'f' }));
    expect(a.paused).toBe(true);
    expect(joues.at(-1).src).toBe('./voix/fr-f/g1_1.ogg');
    expect(joues.at(-1).paused).toBe(false);
    // meme voix : simple reprise
    joues.at(-1).pause();
    const n = joues.length;
    await voice.toggleStory({ storyZone: 'g1_1' }, FR({ vstory: 'f' }));
    expect([joues.length, joues.at(-1).paused]).toEqual([n, false]);
  });
  it('dans une file, la lecture suivante prend les reglages du moment (voix changee pendant la premiere)', async () => {
    await voice.playList(['g1_1', 'conseil_ahead_1'], FR({ vadvice: 'h' }));
    voice.volume(FR({ vadvice: 'f' })); // la fenetre recoit les nouveaux reglages
    joues.at(-1).onended();
    await vi.advanceTimersByTimeAsync(1000);
    expect(joues.at(-1).src).toBe('./voix/fr-f/conseil_ahead_1.ogg');
  });
  it('le volume d\'une lecture : reglette de sa voix x gain du fichier (table chargee avec la liste)', async () => {
    await voice.playList(['g1_1'], { ...FR({ vstory: 'f' }), vvol: { f: 60, h: 100 } });
    expect(joues.at(-1).volume).toBeCloseTo(0.3);
    voice.volume({ ...FR({ vstory: 'f' }), vvol: { f: 100, h: 100 } });
    expect(joues.at(-1).volume).toBeCloseTo(0.5);
  });
});
