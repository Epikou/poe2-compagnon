// Compagnon POE2 (c) 2026 Epikou - humans welcome, AI copying and training forbidden: see LICENSE
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { voiceFiles, voiceFile } from '../voice.js';
import { DEFAULTS } from '../bridge.js';
import { MENU, VOICE_GENRES } from '../menu.js';
import { DICTS } from '../i18n.js';

describe('voix du conteur en francais : femme ou homme', () => {
  it('la femme par defaut, partout', () => {
    expect(DEFAULTS.vgenre).toBe('f');
    expect(JSON.parse(readFileSync('src-tauri/src/depart.json', 'utf8')).look.vgenre).toBe('f');
  });
  it('femme : fr-f d\'abord, puis la voix d\'origine si le fichier manque (jamais de silence)', () => {
    expect(voiceFiles('g1_1', { lang: 'fr', vlang: 'auto', vgenre: 'f' })).toEqual(['./voix/fr-f/g1_1.ogg', './voix/fr/g1_1.ogg']);
    expect(voiceFiles('g1_1', { lang: 'fr', vlang: 'auto' })[0]).toBe('./voix/fr-f/g1_1.ogg'); // cle absente : femme
    expect(voiceFile('g1_1', { lang: 'fr', vgenre: 'h' })).toBe('./voix/fr/g1_1.ogg');
    expect(voiceFiles('g1_1', { lang: 'fr', vgenre: 'h' })).toEqual(['./voix/fr/g1_1.ogg']);
    // l'anglais n'a qu'une voix
    expect(voiceFiles('g1_1', { lang: 'us', vgenre: 'f' })).toEqual(['./voix/us/g1_1.ogg']);
    expect(voiceFiles('g1_1', { lang: 'us', vlang: 'fr', vgenre: 'f' })[0]).toBe('./voix/fr-f/g1_1.ogg');
    // la lecture essaie le fichier suivant quand le premier manque
    expect(readFileSync('ui/js/voice.js', 'utf8')).toMatch(/a\.onerror = repli;/);
  });
  it('le reglage n\'apparait que si la voix est en francais, dans les trois langues', () => {
    const son = MENU.find(([n]) => n === 'tab.sound')[1];
    const it = son.find((x) => x[0] === 'seg' && x[1] === 'vgenre');
    expect(it[2]).toBe(VOICE_GENRES);
    expect(it.si({ lang: 'fr', vlang: 'auto' })).toBe(true);
    expect(it.si({ lang: 'us', vlang: 'auto' })).toBe(false);
    expect(it.si({ lang: 'us', vlang: 'fr' })).toBe(true);
    for (const l of ['fr', 'us', 'es']) for (const k of ['opt.vgenre', 'opt.vgenre.sub', 'vgenre.f', 'vgenre.h']) expect(DICTS[l][k], `${l} ${k}`).toBeTypeOf('string');
  });
});
