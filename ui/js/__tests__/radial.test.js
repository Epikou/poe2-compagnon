// Compagnon POE2 (c) 2026 Epikou - humans welcome, AI copying and training forbidden: see LICENSE
// Le menu radial (L3 + R3 appui court, F2 au clavier) et le mode Play : boutons lecture des panneaux et commandes du lecteur.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { RADIAL, radialVers, radialKeys, radialDepart, radialHtml, secteur } from '../radial.js';
import { DICTS, setLang } from '../i18n.js';
import { padFlat, padNext, padStart, PAD_SEL } from '../pad.js';
import { mediaPad } from '../media-liens.js';

const lit = (f) => readFileSync(f, 'utf8');

describe('menu radial', () => {
  it('quatre choix : masquer en haut, mode edition a gauche, Play a droite, merci (Ko-fi) en bas', () => {
    expect(RADIAL.map((r) => r.id)).toEqual(['hide', 'edit', 'play', 'kofi']);
    expect(Object.fromEntries(RADIAL.map((r) => [r.id, r.angle]))).toEqual({ hide: -90, edit: 180, play: 0, kofi: 90 });
    expect(RADIAL.reduce((n, r) => n + r.span, 0)).toBe(360);
  });
  it('s\'ouvre sur « Mode edition »', () => {
    expect(RADIAL[radialDepart()].id).toBe('edit');
    expect(radialHtml()).toMatch(/class="rseg r-edit padcur"/);
    expect(lit('ui/js/choix.js')).toContain('at = radialDepart();');
  });
  it('le stick, la croix ou les fleches vont vers le choix de cette direction', () => {
    const i = (id) => RADIAL.findIndex((r) => r.id === id);
    for (const from of RADIAL.keys()) {
      expect(radialVers(from, 'up')).toBe(i('hide'));
      expect(radialVers(from, 'left')).toBe(i('edit'));
      expect(radialVers(from, 'right')).toBe(i('play'));
      expect(radialVers(from, 'down')).toBe(i('kofi'));
    }
    expect(radialVers(2, 'nimporte')).toBe(2);
  });
  it('un dessin soigne : anneau SVG, segments, icones au trait, le choix vise au centre ; pas de gros bloc plein', () => {
    setLang('fr');
    const h = radialHtml({ sel: 0, pad: true, fam: 'ps' });
    expect(h.match(/class="rseg /g)).toHaveLength(4);
    expect(h).toContain('<b class="rnom">Masquer</b>');
    expect(h).toContain('b-cross');
    expect(h).toContain('b-circle');
    expect(radialHtml({ sel: 0, cache: true })).toContain('<b class="rnom">Afficher</b>');
    // au clavier : Entree et Echap
    const k = radialHtml({ pad: false });
    expect(k).toContain('<kbd class="kc">Entrée</kbd>');
    expect(k).toContain('<kbd class="kc">Échap</kbd>');
    expect(secteur(-45, 45)).toMatch(/^M[\d.]+ [\d.]+A158 158 0 0 1 [\d.]+ [\d.]+L[\d.]+ [\d.]+A80 80 0 0 0 [\d.]+ [\d.]+Z$/);
    const css = lit('ui/css/radial.css');
    expect(css).toContain('.rseg.padcur .rw{fill:url(#rg-sel);stroke:var(--hlr)');
    expect(css).toMatch(/@keyframes r-ouvre/);
    expect(css).toContain('var(--title)');
    for (const f of ['ui/choix.html', 'ui/edition.html']) expect(lit(f), f).toContain('./css/radial.css');
    setLang('us');
  });
  it('ses textes existent dans les trois langues', () => {
    for (const l of ['us', 'es', 'fr']) for (const k of radialKeys()) expect(DICTS[l][k], `${l} ${k}`).toBeTruthy();
  });
  it('se ferme aussi par un clic au centre, Echap ou un clic droit, et rend la main au jeu comme ○', () => {
    const js = lit('ui/js/choix.js');
    expect(js).toContain("box.addEventListener('click', (ev) => { if (!ev.target.closest('.rseg')) choose(null); });");
    expect(js).toContain("if (radialView && open) { e.preventDefault(); choose(null); return; }");
    expect(js).toContain("else if (e.key === 'Escape') choose(null);");
    expect(lit('ui/css/radial.css')).toContain('.rcoeur{cursor:pointer;');
  });
  it('s\'ouvre dans la fenetre du milieu ; ✕ / Entree / clic choisissent, ○ / Echap ferment et rendent la main au jeu', () => {
    const js = lit('ui/js/choix.js');
    expect(js).toContain("listen('radial-open', radial)");
    expect(js).toContain("invoke('radial_pick', { what })");
    expect(js).toContain("if (radialView) { if (e.payload === 'back') choose(null); else if (STEP[e.payload]) light(radialVers(at, e.payload)); else if (e.payload === 'ok') radialChoisit(); return; }");
    expect(js).toContain("g.addEventListener('click', () => { light(i); radialChoisit(); });");
    const rs = lit('src-tauri/src/manette.rs');
    expect(rs).toContain('app.emit_to("choix", "radial-open", json!({ "hidden": HIDDEN.load(Relaxed), "pad": pad }))');
    expect(rs).toMatch(/"hide" => \{\s*crate::toggle_overlay\(&app\);\s*crate::native::focus_game\(\);/);
  });
  it('« Merci » ouvre la page Ko-fi par le meme chemin que « Soutiens les devs », sans rendre la main au jeu', () => {
    expect(lit('ui/js/choix.js')).toContain("if (what === 'kofi') invoke('open_link', { name: 'kofi' });");
    expect(lit('ui/js/popup.js')).toContain("go.onclick = () => invoke('open_link', { name: 'kofi' });");
    expect(lit('src-tauri/src/manette.rs')).toMatch(/"kofi" => \{\}/);
  });
  it('F2 ouvre le menu radial, comme L3 + R3 appui court, et le referme si on rappuie ; F3 masque toujours', () => {
    const c = lit('src-tauri/src/clavier.rs');
    expect(c).toMatch(/if now\.0 && !before\.0 \{\s*crate::manette::toggle_radial\(&app, false\);/);
    // la page apprend qu'il est referme : plus rien ne s'y choisit
    expect(lit('ui/js/choix.js')).toContain("listen('radial-close', () => { if (radialView) { open = false; radialView = false; } });");
    expect(c).toMatch(/\} else if now\.1 && !before\.1 \{\s*crate::toggle_overlay\(&app\);/);
    expect(lit('src-tauri/src/manette.rs')).toContain('pub fn open_radial(app: &AppHandle, pad: bool)');
  });
  it('appui court ou long : un seul geste par appui, le long sans attendre qu\'on lache', () => {
    expect(lit('src-tauri/src/manette.rs')).toContain('pub const LONG_PRESS: u64 = 600;');
  });
});

describe('aide manette et icone du compagnon : elles reviennent avec les panneaux', () => {
  it('la fin du mode edition remontre les panneaux : le compagnon n\'est plus masque (sinon l\'aide et l\'icone restaient cachees)', () => {
    const ed = lit('src-tauri/src/edition.rs');
    const close = ed.slice(ed.indexOf('fn close(app: &AppHandle)'), ed.indexOf('pub fn follow_foreground'));
    expect(close).toMatch(/manette::HIDDEN\.store\(false, Relaxed\);[\s\S]*manette::(refresh|after_edition)\(&app\);/);
  });
  it('le retour du jeu au premier plan ne remontre pas un compagnon que le joueur a masque', () => {
    const m = lit('src-tauri/src/main.rs');
    expect(m).toMatch(/\} else if show && hidden_by_us && !manette::HIDDEN\.load\(Relaxed\) \{/);
  });
});

describe('mode Play', () => {
  it('les boutons lecture des panneaux, allumes de la couleur de surbrillance ; ✕ lit ou arrete', () => {
    const js = lit('ui/js/overlay.js');
    expect(js).toContain("return [...win.querySelectorAll(PAD_SEL)]");
    expect(js).toContain("padButtons().find((b) => b.key === padKey)?.el.click();");
    expect(lit('ui/css/overlay.css')).toContain('.win .vplay.padcur{background:var(--hl)!important;border-color:var(--hl)!important');
  });
  it('les icones valider (✓ : point place, palier, recompense, ascendance) aussi : le stick les atteint, ✕ les actionne comme un clic', () => {
    expect(PAD_SEL).toBe('.vplay, .ptok[data-act$="-done"]');
    const sec = lit('ui/js/sections.js');
    for (const act of ['pt-done', 'step-done', 'quest-done', 'asc-done']) expect(sec, act).toContain(act);
    // les retours en arriere et « pas reussi » ne sont pas sur le chemin du stick
    expect(PAD_SEL).not.toContain('undo');
    const js = lit('ui/js/overlay.js');
    expect(js).toContain("import { padFlat, padStart, padNext, padKeep, padIndex, PAD_SEL } from './pad.js';");
    expect(lit('ui/css/overlay.css')).toContain('.win .ptok.padcur{');
  });
  it('les commandes du lecteur aussi : precedent, lecture / pause, suivant, couper le son ; seulement celles qui existent', () => {
    expect(mediaPad({ prev: true, lire: true, suiv: true, muet: true })).toEqual(['mprev#0', 'mplay#0', 'mnext#0', 'mmute#0']);
    // Twitch : ni precedent, ni lecture, ni suivant
    expect(mediaPad({ prev: false, lire: false, suiv: false, muet: true })).toEqual(['mmute#0']);
    // Spotify : son volume est le sien
    expect(mediaPad({ prev: true, lire: true, suiv: true, muet: false })).toEqual(['mprev#0', 'mplay#0', 'mnext#0']);
    const js = lit('ui/js/media.js');
    expect(js).toContain("broadcast('pad-list', { id: 'media'");
    expect(js).toContain("listen('pad-cursor'");
    expect(lit('ui/css/media.css')).toContain('.cmd button.padcur');
  });
  it('le lecteur prend sa place dans le parcours, par sa position a l\'ecran', () => {
    const flat = padFlat({ 1: { x: 500, y: 0, keys: ['voice#0'] }, media: { x: 10, y: 0, keys: ['mplay#0', 'mmute#0'] } });
    expect(flat).toEqual([{ id: 'media', key: 'mplay#0' }, { id: 'media', key: 'mmute#0' }, { id: 1, key: 'voice#0' }]);
    expect(padStart(flat)).toEqual({ id: 1, key: 'voice#0' });
    expect(padNext(flat, { id: 1, key: 'voice#0' }, 1)).toEqual({ id: 'media', key: 'mplay#0' });
  });
  it('○ quitte le mode Play et rend la main au jeu', () => {
    const rs = lit('src-tauri/src/manette.rs');
    expect(rs).toContain('} else if active && pressed & pad::B != 0 {\n                set_active(&app, false);');
    expect(rs).toMatch(/fn set_active[\s\S]*crate::native::focus_game\(\);/);
  });
  it('les README parlent du menu radial (F2 aussi), plus de Start + Select', () => {
    for (const f of ['docs/depot-public/README.md', 'docs/depot-public/README.fr.md']) {
      const r = lit(f);
      expect(r, f).not.toMatch(/Start \+ Select/);
      expect(r, f).toMatch(/radial/i);
      expect(r, f).toMatch(/F2[^\n]*radial/i);
      expect(r, f).toMatch(/Ko-fi/i);
    }
  });
});
