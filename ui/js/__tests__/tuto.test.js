// Compagnon POE2 (c) 2026 Epikou - humans welcome, AI copying and training forbidden: see LICENSE
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { TUTO_STEPS, etapes, avance, recule, raccourcis, raccourcisHtml, tutoKeys } from '../tuto.js';
import { DICTS } from '../i18n.js';
import { DEFAULTS } from '../bridge.js';

const src = (f) => readFileSync(`ui/js/${f}`, 'utf8');
const ed = () => src('edition.js');

describe('tutoriel a projecteur', () => {
  it('ne montre que ce qui est vraiment a l\'ecran', () => {
    const ids = (la, pad) => etapes(la, DEFAULTS.keys, pad).map((s) => s.id);
    expect(ids({ icone: true })).not.toContain('aide');
    expect(ids({ icone: true })).toContain('icone');
    expect(ids({ aide: true, media: true }, true)).toEqual(expect.arrayContaining(['aide', 'lecteur']));
    // manette branchee : la version manette (pas l'icone du clavier), sinon clavier et souris (pas l'aide manette)
    expect(ids({ aide: true, icone: true }, true)).not.toContain('icone');
    expect(ids({ aide: true, icone: true }, false)).not.toContain('aide');
    expect(ids({})).not.toContain('lecteur');
  });
  it('✕ (ou Entree, ou le bouton de la bulle) fait TOUJOURS avancer ; un clic sur l\'element allume aussi ; jamais besoin d\'un raccourci', () => {
    for (const pad of [false, true]) {
      const l = etapes({ icone: true, aide: true, media: true }, DEFAULTS.keys, pad);
      for (const s of l.filter((x) => x.geste !== 'build')) {
        expect(avance(s, 'valider', pad), `${s.id} ✕`).toBe(true);
        expect(avance(s, 'bouton', pad), `${s.id} bouton`).toBe(true);
        expect(avance(s, 'edit', pad), `${s.id} L3 + R3 / F2`).toBe(false);
        expect(avance(s, 'hide', pad), `${s.id} appui long / F3`).toBe(false);
      }
      expect(avance(l.find((s) => s.id === 'panneaux'), 'clic', pad)).toBe(true);
      expect(l.map((s) => s.geste)).not.toContain('edit');
      expect(l.map((s) => s.geste)).not.toContain('hide');
    }
    expect(TUTO_STEPS.map((s) => s.id)).not.toContain('masquer');
  });
  it('○ (ou Echap) revient d\'une etape, jamais avant la premiere ; a la question du build, ○ vaut « Non »', () => {
    expect(recule(3)).toBe(2);
    expect(recule(0)).toBe(0);
    const ed = src('edition.js');
    expect(ed).toContain('function rond() {\n  if (visite) { tutoRetour(); return; }');
    expect(ed).toMatch(/function tutoRetour\(\) \{\s*if \(!visite\) return;\s*if \(tutoReste\(\)\) return;/);
    const bloc = ed.slice(ed.indexOf('function touche(ev)'), ed.indexOf('function touche(ev)') + 900);
    expect(bloc).toContain("if (ev.key === 'Escape') { tutoRetour(); ev.preventDefault(); return; }");
  });
  it('L3 + R3 (ou F2) : le tutoriel montre le menu radial, et explique court = menu, long = masquer (F2 / F3 au clavier)', () => {
    const m = TUTO_STEPS.find((s) => s.id === 'menu');
    expect(m).toMatchObject({ cible: 'radial', geste: 'bouton' });
    for (const l of ['us', 'es', 'fr']) {
      expect(DICTS[l]['tuto.menu.p'], l).toContain('{edit}');
      expect(DICTS[l]['tuto.menu.p'], l).toContain('{hide}');
    }
    expect(DICTS.fr['tuto.menu.h']).toBe('Le menu radial');
    const ed = src('edition.js');
    expect(ed).toContain("if (nom === 'radial') return tutoRadial();");
    expect(ed).toContain('radialHtml({ pad: visite.pad, fam: padFamily(D.kind, e.S.hsym) })');
    expect(readFileSync('ui/edition.html', 'utf8')).toContain('id="tradial"');
  });
  it('les raccourcis tels que le joueur les a regles, ceux de la version jouee', () => {
    expect(raccourcis(DEFAULTS.keys, false).edit).toBe('F2');
    expect(raccourcis(DEFAULTS.keys, true, 'ps').hide).toBe('L3 + R3');
    expect(raccourcis({ edit: 'F7' }, false).edit).toBe('F7');
    // dessines : capuchon de touche au clavier, boutons a la manette
    const k = raccourcisHtml(DEFAULTS.keys, false);
    expect(k.edit).toContain('<kbd class="kc">F2</kbd>');
    const p = raccourcisHtml(DEFAULTS.keys, true, 'ps');
    expect(p.edit).toContain('<svg');
    expect(p.edit).not.toMatch(/START|BACK/);
    expect(p.ok).toContain('b-cross');
    expect(p.back).toContain('b-circle');
  });
  it('pas de sortie du tutoriel : ni « Passer », ni Echap ; ○ ne le quitte pas', () => {
    const ed = src('edition.js');
    expect(readFileSync('ui/edition.html', 'utf8')).not.toContain('tpasse');
    const bloc = ed.slice(ed.indexOf('function touche(ev)'), ed.indexOf('function touche(ev)') + 600);
    expect(bloc).not.toContain('tutoFin()');
  });
  it('textes dans les trois langues, sans changer la disposition', () => {
    for (const k of tutoKeys()) for (const l of ['us', 'es', 'fr']) expect(DICTS[l][k], `${l} ${k}`).toBeTypeOf('string');
    // Rien n'est enregistre d'autre que « vu » ; le tutoriel ne touche ni la disposition ni un reglage.
    const ed = src('edition.js');
    const bloc = ed.slice(ed.indexOf('// ---------- tutoriel ----------'), ed.indexOf('// ---------- habillage'));
    expect(bloc).not.toMatch(/save_settings|edit_save|note\(|diffuse\(|regle\(/);
    expect(bloc).toContain("invoke('tuto_seen')");
    expect(bloc).toContain("invoke('tuto_actif', { on: true })");
    expect(TUTO_STEPS[0].id).toBe('bienvenue');
  });
  it('une etape fait charger un build (onglet Personnages) ; on peut la passer, apres « Tu es sur ? »', () => {
    const b = TUTO_STEPS.find((s) => s.id === 'build');
    expect(b).toMatchObject({ cible: 'carte', geste: 'build' });
    expect(etapes({}, DEFAULTS.keys, true).map((s) => s.id)).toContain('build');
    expect(avance(b, 'build')).toBe(true);
    expect(avance(b, 'passe')).toBe(true);
    expect(avance(b, 'clic')).toBe(false);
    expect(avance(b, 'valider', true)).toBe(false);
    expect(avance(b, 'bouton')).toBe(false);
    // ✕ ou Entree a cette etape : « Tu es sur ? »
    expect(src('edition.js')).toContain("if (s.geste === 'build' && (fait === 'valider' || fait === 'bouton')) { tutoPasse(); return; }");
    for (const l of ['us', 'es', 'fr']) for (const k of ['tuto.skip', 'tuto.build.sure', 'tuto.build.yes', 'tuto.build.no', 'tuto.do.build']) expect(DICTS[l][k], `${l} ${k}`).toBeTypeOf('string');
    expect(DICTS.fr['tuto.build.sure']).toMatch(/^Tu es sûr \?/);
    const ed = src('edition.js');
    expect(ed).toContain("if (visite && (c === 'import_build' || c === 'use_default_build')) tutoGeste('build');");
    expect(readFileSync('ui/edition.html', 'utf8')).toContain('id="tskip"');
  });
  it('« Build en cours » est deplie a l\'etape du build (et le lien a coller aussi)', () => {
    expect(ed()).toContain("const enBuild = () => visite?.liste[visite.i]?.geste === 'build';");
    expect(ed()).toContain("payload: { tab: onglet, deplie: enBuild() ? DEPLIE_BUILD : [],");
    expect(ed()).toContain("const DEPLIE_BUILD = ['persos:build', 'persos:paste'];");
    expect(src('popup.js')).toContain('for (const k of payload.payload?.deplie || []) ouverts.add(k);');
  });
  it('« Tu es sur ? » : Oui ou Non se choisissent a la manette (stick ou croix), ✕ valide le bouton choisi, ○ = Non ; les boutons tiennent dans la bulle', () => {
    expect(ed()).toMatch(/listen\('edition-pad', \(ev\) => \{ if \(ev\.payload === 'back'\) rond\(\); else if \(\['left', 'right', 'up', 'down'\]\.includes\(ev\.payload\)\) tutoChoix\(\); \}\);/);
    expect(ed()).toContain("if (visite.sur && fait === 'valider') { (visite.oui ? $('#tskip') : $('#tgo')).click(); return; }");
    expect(readFileSync('src-tauri/src/manette.rs', 'utf8')).toContain('let _ = app.emit_to("edition", "edition-pad", name);');
    const css = readFileSync('ui/css/edition.css', 'utf8');
    expect(css).toContain('#tuto.sur .tb{flex-wrap:wrap}');
    expect(css).toContain('#tuto.sur .tb .act{flex:1 1 0;white-space:nowrap');
    expect(css).toContain('#tuto .tb .act.padcur');
  });
  it('a la manette : L3 + R3, appui court pour le menu, appui long pour masquer', () => {
    const p = raccourcisHtml(DEFAULTS.keys, true, 'ps');
    for (const l of ['us', 'es', 'fr']) for (const k of ['pk.court', 'pk.long']) expect(DICTS[l][k], `${l} ${k}`).toBeTruthy();
    expect(p.edit).toContain('class="appui"');
    expect(p.hide).toContain('class="appui"');
    expect(raccourcisHtml(DEFAULTS.keys, false).edit).not.toContain('appui');
  });
  it('Fontin : « Celle d\'avant » s\'appelle Compagnon', () => {
    for (const l of ['us', 'es', 'fr']) expect(DICTS[l]['police.avant']).toBe('Compagnon');
  });
  it('lecteur : replie, YouTube, la playlist, et une place par contexte', () => {
    expect(DEFAULTS.buildSource).toBe('none');
    expect(DEFAULTS.media).toMatchObject({ mini: true, src: 'yt', url: 'https://www.youtube.com/watch?v=hYvK824FQK8&list=PLQZuxG28VdTo', up: false, places: {} });
  });
});

describe('etape du build : deux zones mises en avant', () => {
  it('le champ « Importer en collant » et le lien poe.ninja respirent doucement, dans la couleur de surbrillance, le temps de l\'etape', () => {
    expect(ed()).toContain("const BRILLE_BUILD = ['paste', 'ninja'];");
    expect(ed()).toContain("brille: enBuild() ? BRILLE_BUILD : []");
    // en arrivant sur l'etape et en la quittant (ou a la fin du tutoriel), l'onglet est redemande
    expect(ed()).toContain('if (visite.brille !== enBuild()) { visite.brille = enBuild(); demandeCarte(); }');
    expect(ed()).toMatch(/function tutoArret\(\) \{\n  const brillait = !!visite\?\.brille;/);
    const pop = src('popup.js');
    expect(pop).toContain("brilles = new Set(payload.payload?.brille || []);");
    expect(pop).toContain("ta.dataset.brille = 'paste';");
    expect(pop).toContain('if (name === \'ninja\') b.dataset.brille = \'ninja\';');
    expect(pop).toContain("for (const n of root.querySelectorAll('[data-brille]')) n.classList.toggle('tuto-brille', brilles.has(n.dataset.brille));");
    const css = readFileSync('ui/css/popup.css', 'utf8');
    // Ca bouge nettement (1,4 s par cycle) ; !important : la regle « moins d'animations » de la fenetre (*{animation:none!important}) l'eteignait.
    expect(css).toMatch(/\.tuto-brille\{[^}]*animation:tuto-pouls 1\.4s ease-in-out infinite!important/);
    const pouls = css.slice(css.indexOf('@keyframes tuto-pouls'), css.indexOf('@keyframes tuto-pouls') + 600);
    expect(pouls).toContain('var(--hl)');
    expect(pouls).toMatch(/outline-offset:2px[\s\S]*outline-offset:7px/);
    // Windows « effets d'animation » coupes : le contour grandit quand meme (choix de l'auteur), aucune variante plus calme.
    expect(css).not.toMatch(/prefers-reduced-motion[^{]*\{\.tuto-brille/);
    expect(css).not.toMatch(/tuto-lueur/);
    expect(css).not.toMatch(/\.tuto-brille\{animation:none/);
  });
});

describe('le dernier ecran du tutoriel', () => {
  it('un mot chaleureux : bon grind dans Wraeclast, tes retours, et Ko-fi cliquable (le meme lien que « Soutiens les devs »)', () => {
    expect(DICTS.fr['tuto.fin.p']).toBe('Bon grind dans le monde de Wraeclast ! N\'hésite pas à nous faire tes retours et/ou à nous soutenir sur {kofi}.');
    for (const l of ['us', 'es', 'fr']) {
      expect(DICTS[l]['tuto.fin.p'], l).toContain('Wraeclast');
      expect(DICTS[l]['tuto.fin.p'], l).toContain('{kofi}');
      expect(DICTS[l]['tuto.fin.p'], l).not.toMatch(/campa/i);
    }
    const js = ed();
    expect(js).toContain('kofi: \'<button type="button" class="tkofi">Ko-fi</button>\'');
    expect(js).toContain("if (ev.target.closest?.('.tkofi')) invoke('open_link', { name: 'kofi' });");
  });
});
