// Compagnon POE2 (c) 2026 Epikou - humans welcome, AI copying and training forbidden: see LICENSE
// Les deux cotes de l'application parlent la meme langue : reglages par defaut, commandes et evenements.
import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { DEFAULTS } from '../bridge.js';
import { PANEL_KEYS } from '../panels.js';
import { HELP_KEYS } from '../edition-regles.js';
import { VOIX } from '../menu.js';

const rust = Object.fromEntries(readdirSync('src-tauri/src').filter((f) => f.endsWith('.rs')).map((f) => [f, readFileSync(`src-tauri/src/${f}`, 'utf8')]));
const pages = readdirSync('ui/js').filter((f) => f.endsWith('.js')).map((f) => readFileSync(`ui/js/${f}`, 'utf8')).join('\n');
const tout = Object.values(rust).join('\n');
const liste = (nom) => JSON.parse(rust['settings.rs'].match(new RegExp(`const ${nom}: \\[&str; \\d+\\] = (\\[[^\\]]*\\])`))[1]);

describe('les pages et l\'application', () => {
  it('ont les memes reglages par defaut', () => {
    const corps = rust['settings.rs'].match(/fn defaults\(\) -> Value \{\s*json!\((\{[\s\S]*?\n {4}\})\)/)[1];
    const voulu = JSON.parse(corps.replace('SECTIONS', JSON.stringify(liste('SECTIONS'))).replace('HIGHLIGHT', JSON.stringify(rust['settings.rs'].match(/const HIGHLIGHT: &str = "([^"]+)"/)[1])));
    expect(DEFAULTS).toEqual(voulu);
  });

  it('gardent les memes choses par panneau et pour l\'aide manette', () => {
    expect([...PANEL_KEYS].sort()).toEqual(liste('PANEL_KEYS').sort());
    expect([...HELP_KEYS].sort()).toEqual(liste('HELP_KEYS').sort());
  });

  it('connaissent les memes phrases a faire taire', () => {
    // Les annonces du build sont retirees du menu ; l'application les connait encore (reglages d'avant).
    const retirees = ['palier', 'keystone', 'skills', 'ascend'];
    expect(VOIX.flatMap(([, , parts]) => parts.map((p) => p[0])).sort()).toEqual(liste('VOICES').filter((v) => !retirees.includes(v)).sort());
  });

  it('toute commande appelee existe dans l\'application', () => {
    const connues = new Set([...rust['main.rs'].match(/generate_handler!\[([\s\S]*?)\]\)/)[1].matchAll(/::(\w+)/g)].map((m) => m[1]));
    const appelees = [...new Set([...pages.matchAll(/\binvoke\('(\w+)'/g)].map((m) => m[1]))];
    expect(appelees.length).toBeGreaterThan(30);
    expect(appelees.filter((c) => !connues.has(c))).toEqual([]);
  });

  it('tout evenement envoye par l\'application est ecoute, et tout evenement ecoute est envoye par quelqu\'un', () => {
    const envoyes = new Set([...tout.matchAll(/\.emit\(\s*"([\w-]+)"/g), ...tout.matchAll(/\.emit_to\(\s*[^,]+,\s*"([\w-]+)"/g)].map((m) => m[1]));
    const ecoutes = new Set([...pages.matchAll(/\blisten\('([\w-]+)'/g)].map((m) => m[1]));
    const entrePages = new Set([...pages.matchAll(/\bbroadcast\('([\w-]+)'/g)].map((m) => m[1]));
    expect(envoyes.size).toBeGreaterThan(15);
    expect([...envoyes].filter((e) => !ecoutes.has(e))).toEqual([]);
    expect([...ecoutes].filter((e) => !envoyes.has(e) && !entrePages.has(e))).toEqual([]);
  });
});
