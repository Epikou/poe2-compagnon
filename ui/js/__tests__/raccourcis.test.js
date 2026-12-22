// Compagnon POE2 (c) 2026 Epikou - humans welcome, AI copying and training forbidden: see LICENSE
// Raccourcis (F2, F3, combinaisons de la manette), icone jaune du compagnon, bascule manette / clavier, champ de source du lecteur.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { nomTouche, combinaison, doublon, montre, BOUTONS, MANETTE } from '../raccourcis.js';
import { DEFAULTS } from '../bridge.js';
import { MENU } from '../menu.js';

const lit = (f) => readFileSync(f, 'utf8');

describe('raccourcis', () => {
  it('F2 ouvre le mode edition, F3 masque ; a la manette L3 + R3 seul (court : menu radial, long : masquer), plus de Start + Select', () => {
    expect(DEFAULTS.keys).toEqual({ edit: 'F2', hide: 'F3', padHide: 'L3+R3' });
    expect(MANETTE).toEqual(['padHide']);
    for (const f of ['ui/js/bridge.js', 'src-tauri/src/settings.rs', 'src-tauri/src/depart.json', 'src-tauri/src/manette.rs']) expect(lit(f).split('#[cfg(test)]')[0], f).not.toMatch(/START\+BACK|padEdit|pad_edit/);
  });
  it('lit la touche comme l\'application : F1-F24, lettre, chiffre, quelques touches nommees ; le reste est refuse', () => {
    expect(nomTouche({ key: 'F2', code: 'F2' })).toBe('F2');
    expect(nomTouche({ key: 'F24', code: 'F24' })).toBe('F24');
    expect(nomTouche({ key: 'z', code: 'KeyW' })).toBe('Z');
    expect(nomTouche({ key: '&', code: 'Digit1' })).toBe('1');
    expect(nomTouche({ key: 'Home', code: 'Home' })).toBe('HOME');
    for (const k of ['Shift', 'Control', 'Escape', 'Enter', ' ', 'Tab']) expect(nomTouche({ key: k, code: k }), k).toBeNull();
  });
  it('une combinaison de manette, c\'est deux boutons, dans l\'ordre de l\'application', () => {
    expect(combinaison(['BACK', 'START'])).toBe('START+BACK');
    expect(combinaison(['R3', 'L3', 'A'])).toBe('L3+R3');
    expect(combinaison(['A'])).toBeNull();
    expect(BOUTONS).toEqual(lit('src-tauri/src/settings.rs').match(/PAD_BUTTONS: \[&str; 16\] = \[([^\]]+)\]/)[1].split(',').map((s) => s.trim().replace(/"/g, '')));
  });
  it('refuse les doublons, appareil par appareil', () => {
    const k = { edit: 'F2', hide: 'F3', padHide: 'L3+R3' };
    expect(doublon(k, 'hide', 'F2')).toBe('edit');
    expect(doublon(k, 'edit', 'F2')).toBeNull();
    expect(doublon(k, 'padHide', 'L3+R3')).toBeNull();
    expect(doublon(k, 'hide', '')).toBeNull();
  });
  it('montre les boutons de la manette du joueur', () => {
    expect(montre('START+BACK', 'ps')).toBe('Options + Create');
    expect(montre('L3+R3', 'xbox')).toBe('L3 + R3');
    expect(montre('F2', 'ps')).toBe('F2');
  });
  it('se reglent dans le groupe « Raccourcis » de l\'onglet Panneaux, avec l\'icone du compagnon', () => {
    const items = MENU.find(([n]) => n === 'tab.panels')[1];
    const i = items.findIndex((it) => it[0] === 'grp' && it[1] === 'keys');
    expect(i).toBeGreaterThan(0);
    expect(items[i + 1]).toEqual(['raccourcis']);
    expect(items[i + 2].slice(0, 2)).toEqual(['sw', 'icone.on']);
    const pop = lit('ui/js/popup.js');
    expect(pop).toContain("if (ev.key === 'Escape') { stop(); dit(''); return; }");
    expect(pop).toContain("invoke('pad_held')");
    expect(lit('ui/js/edition.js')).toContain("carte.f.contentDocument?.body.classList.contains('capture')) return;");
  });
  it('l\'application lit F2, F3 et les combinaisons reglees ; jamais pendant l\'edition, rien n\'est envoye au jeu', () => {
    const c = lit('src-tauri/src/clavier.rs');
    expect(c).toMatch(/if !crate::edition::editing\(\) \{\s*if now\.0 && !before\.0 \{\s*crate::manette::toggle_radial\(&app, false\);\s*\} else if now\.1 && !before\.1 \{\s*crate::toggle_overlay\(&app\);/);
    expect(c).not.toMatch(/SendInput|keybd_event|SetWindowsHookEx|GetKeyboardState|ToUnicode/);
    const m = lit('src-tauri/src/manette.rs');
    expect(m).toContain('let sticks = if capturing() { 0 } else { combo(&app) };');
  });
});

describe('bascule manette / clavier et souris', () => {
  it('les touches de jeu et les boutons de la manette, bloques dans la boutique et quand le clavier du jeu est ouvert', () => {
    const c = lit('src-tauri/src/clavier.rs');
    expect(c).toContain("pub const PLAY_KEYS: [char; 8] = [' ', 'Z', 'Q', 'S', 'D', 'W', 'A', 'E'];");
    expect(lit('src-tauri/src/main.rs')).toContain('clavier::from_log(log.shop, log.virtual_keyboards);');
    expect(lit('src-tauri/src/manette.rs')).toContain('crate::clavier::pad_pressed();');
    expect(lit('crates/core/src/logline.rs')).toContain('b.starts_with("Core::OpenVirtualKeyboard called").then_some(LogEvent::VirtualKeyboard)');
  });
});

describe('icone du compagnon', () => {
  it('plus de roue sur les panneaux ; l\'icone jaune ouvre le mode edition', () => {
    expect(lit('ui/css/overlay.css')).toContain('.handle{display:none!important}');
    const js = lit('ui/js/icone.js');
    expect(js).toContain("ico.addEventListener('click', () => { if (!inFrame) invoke('edit_start', { id: 0 }); });");
    expect(lit('ui/css/icone.css')).toContain('#ffd23f');
    expect(lit('vite.config.js')).toContain("icone: resolve('ui/icone.html')");
  });
  it('au clavier et a la souris seulement ; elle se deplace et se redimensionne dans le mode edition, sans fiche', () => {
    const ed = lit('ui/js/edition.js');
    expect(ed).toContain("const iconeOn = () => e.S.icone?.on !== false && (separees() ? e.input === 'mouse' : !D.pad);");
    expect(ed).toContain("if (id !== 'icone' && (sel !== id || !fiche?.on)) ouvreFiche(id);");
    expect(ed).toContain("'icone-taille': (n) =>");
    expect(lit('src-tauri/src/icone.rs')).toContain('s.icone.on && !pad');
    expect(JSON.parse(lit('src-tauri/capabilities/default.json')).windows).toContain('icone');
  });
});

describe('lecteur : la source a la volee', () => {
  it('un petit champ et un choix de source, caches en mini-barre ; le clavier n\'est prete que le temps de taper', () => {
    const html = lit('ui/media.html');
    expect(html).toContain('<form class="source" id="source" autocomplete="off">');
    expect(lit('ui/css/media.css')).toContain('body.mini .source,body.apercu .source{display:none}');
    const js = lit('ui/js/media.js');
    expect(js).toContain("garde({ src, url });");
    expect(js).toContain("invoke('media_keyboard', { on })");
    expect(lit('src-tauri/src/media.rs')).toContain('crate::native::focus_game();');
  });
});

describe('fiche d\'un panneau et transparences du lecteur', () => {
  it('la fiche s\'elargit, ne defile jamais de gauche a droite, et les notes passent sous la ligne', () => {
    const css = lit('ui/css/popup.css');
    expect(css).toContain('.menu.fiche{width:480px}');
    expect(css).toContain('.fiche .pane{overflow-x:hidden}');
    expect(css).toContain('.fiche .row{flex-wrap:wrap;row-gap:4px}');
    expect(css).toContain('.row>small.note:not([hidden]){flex:1 0 100%;order:3;');
    expect(css).toContain('.fiche .thumbs.t3{grid-template-columns:repeat(3,minmax(0,1fr))}');
    // la note d'une couleur : une marque ⓘ a place reservee (menu2.test.js)
    expect(lit('ui/js/popup.js')).toContain('row.append(span, ctl(input, auto));');
    // une fiche tres haute se pose sous la barre et defile
    expect(lit('ui/js/edition.js')).toContain('if (dessous >= 240) { top = Math.round(b.bottom + 6); h = Math.min(h, dessous); }');
  });
  it('le lecteur et l\'aide manette ont les trois transparences (fond, cadre, bordure), apparence propre comprise', () => {
    for (const [f, propre] of [['ui/js/media.js', 'M.look'], ['ui/js/aide.js', 'C.hlook']]) {
      const js = lit(f);
      expect(js).toContain(`const V = { ...C, ...(${propre} || {}) };`);
      for (const k of ['alpha', 'calpha', 'balpha']) expect(js, `${f} ${k}`).toContain(`win.style.setProperty('--${k}', (V.${k} ?? 100) / 100);`);
    }
  });
});
