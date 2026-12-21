// Compagnon POE2 (c) 2026 Epikou - humans welcome, AI copying and training forbidden: see LICENSE
// Police du texte : Fontin embarquee (par defaut), celle d'avant, Spectral ; generale et par panneau.
import { describe, expect, it } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { POLICES, policeOf, applyLook } from '../look.js';
import { APPARENCE, LOOK_KEYS } from '../menu.js';
import { LOOK_KEYS as PANEL_LOOK } from '../panels.js';
import { DEFAULTS } from '../bridge.js';

const lit = (f) => readFileSync(f, 'utf8');

describe('police', () => {
  it('Fontin par defaut, une valeur inconnue y revient', () => {
    expect(POLICES).toEqual(['fontin', 'avant', 'spectral']);
    expect(DEFAULTS.police).toBe('fontin');
    expect([policeOf({}), policeOf({ police: 'comic' }), policeOf({ police: 'avant' })]).toEqual(['fontin', 'fontin', 'avant']);
  });
  it('se choisit dans Apparence > Texte et suit l\'apparence personnalisee d\'un panneau', () => {
    const i = APPARENCE.findIndex((l) => l[0] === 'grp' && l[1] === 'texte');
    expect(APPARENCE[i + 1].slice(0, 2)).toEqual(['seg', 'police']);
    expect(LOOK_KEYS).toContain('police');
    expect(PANEL_LOOK).toContain('police');
  });
  it('est posee en data-police sur l\'element du theme', () => {
    const el = { dataset: {}, style: { setProperty() {}, removeProperty() {} } };
    applyLook(el, { theme: 'exile', police: 'spectral' });
    expect(el.dataset.police).toBe('spectral');
  });
  it('Fontin est embarquee telle quelle, avec la licence et la mention de l\'auteur pres du @font-face', () => {
    for (const f of ['Regular', 'Italic', 'Bold', 'SmallCaps']) expect(existsSync(`ui/public/art/polices/Fontin-${f}.ttf`)).toBe(true);
    expect(existsSync('ui/public/art/polices/LICENCE-fontin.txt')).toBe(true);
    const css = lit('ui/public/art/polices/polices.css');
    expect(css).toContain('/* A font by Jos Buivenga (exljbris) -> www.exljbris.com */');
    expect(css).toMatch(/font-family:"Fontin SC".*Fontin-SmallCaps\.ttf/);
    const j = lit('ui/css/jetons.css');
    expect(j).toContain('[data-police=fontin]');
    expect(j).not.toContain('local("Fontin');
    for (const f of ['overlay', 'aide', 'popup', 'edition', 'choix']) expect(lit(`ui/js/${f}.js`)).not.toContain('12px "Fontin SC"');
  });
});

describe('affichage du mode edition, fondus, credits', () => {
  it('surbrillance « aucune » et voile sombre : dans le menu Affichage, retenus avec les reglages', () => {
    const html = lit('ui/edition.html');
    expect(html).toContain('<div class="seg" id="vl">');
    const js = lit('ui/js/edition.js');
    expect(js).toContain("[...COULEURS, 'none']");
    expect(js).toContain("regle({ voile: v === '1' })");
    expect(js).toContain("E.classList.toggle('sans-hl', hl === 'none')");
    expect(DEFAULTS.voile).toBe(true);
    const css = lit('ui/css/edition.css');
    expect(css).toContain('#ecran.sans-voile #voile,#ecran.pipette #voile{opacity:0');
  });
  it('la pipette d\'un selecteur de couleur efface le voile le temps du choix', () => {
    const p = lit('ui/js/popup.js');
    expect(p).toContain("input.onclick = () => broadcast('pipette', true);");
    expect(p).toContain("broadcast('pipette', false)");
    expect(lit('ui/js/edition.js')).toContain("pipette: (on) => { E.classList.toggle('pipette', !!on); }");
  });
  it('un clic sur l\'aide manette, en jeu, ouvre le mode edition', () => {
    expect(lit('ui/js/aide.js')).toContain("if (!inFrame && e.button === 0) invoke('edit_start', { id: 0 })");
  });
  it('quatre fonds en fondu, masques en CSS, sur les panneaux seulement', async () => {
    const { BGS, FONDUS, look } = await import('../look.js');
    expect(BGS.slice(1, 5)).toEqual(['ombre-g', 'ombre-d', 'ombre-h', 'ombre-b']);
    expect(FONDUS['ombre-g']).toBe('left');
    expect(look({ theme: 'exile', bg: 'ombre-g' }).vars['--fondu']).toMatch(/^linear-gradient\(to left,#000 30%/);
    expect(look({ theme: 'exile', bg: 'ombre-g' }, { menu: true }).vars['--fondu']).toBe('none');
    expect(look({ theme: 'exile', bg: 'pierre' }).vars['--fondu']).toBe('none');
    expect(lit('ui/css/overlay.css')).toContain('mask-image:var(--fondu,none)');
  });
  it('Fontin est mentionnee dans les credits, dans les trois langues', () => {
    for (const l of ['fr', 'us', 'es']) expect(JSON.parse(lit(`ui/i18n/${l}.json`))['credits.fontin']).toMatch(/Jos Buivenga.*exljbris\.com/);
    expect(lit('data/CREDITS.md')).toContain("Fontin © Jos Buivenga (exljbris) — embarquée avec la permission de l'auteur");
  });
});
