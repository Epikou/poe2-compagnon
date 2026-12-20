// Compagnon POE2 (c) 2026 Epikou - humans welcome, AI copying and training forbidden: see LICENSE
// Fenetre « journal introuvable » : la vraie page choix.js, sur un petit faux document (pas de jsdom ici).
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import textes from '../../i18n/journal.json';

let app, doc, root;

class Noeud {
  constructor(tag) {
    this.tagName = tag.toUpperCase(); this.enfants = []; this.className = ''; this.textContent = ''; this.value = ''; this.disabled = false;
    this.style = { setProperty() {} };
    const cls = () => this.className.split(' ').filter(Boolean);
    this.classList = {
      contains: (c) => cls().includes(c),
      toggle: (c, on) => { this.className = [...cls().filter((x) => x !== c), ...(on ? [c] : [])].join(' '); },
    };
  }
  append(...l) { this.enfants.push(...l); }
  appendChild(e) { this.enfants.push(e); }
  replaceChildren(...l) { this.enfants = l; }
  setAttribute() {}
  scrollIntoView() {}
  select() {}
  focus() { doc.activeElement = this; this.onfocus?.(); }
  click() { if (!this.disabled) return this.onclick?.(); }
  getBoundingClientRect() { return { width: 440, height: 250 }; }
  tous() { return this.enfants.flatMap((e) => [e, ...e.tous()]); }
}
const trouver = (cls) => root.tous().find((e) => e.classList.contains(cls));
const champ = () => root.tous().find((e) => e.tagName === 'INPUT');
const appels = (cmd) => app.appels.filter((a) => a[0] === cmd);
const touche = (key, target = doc.activeElement) => { const e = { key, target, preventDefault: vi.fn() }; doc.ecoute.keydown(e); return e; };
const attendre = () => vi.advanceTimersByTimeAsync(20);
const envoyer = async (ev, payload) => { app.ecoute[ev]({ payload }); await attendre(); };
const allume = () => root.tous().filter((e) => e.classList.contains('padcur')).map((e) => e.textContent);

beforeEach(async () => {
  vi.useFakeTimers();
  vi.resetModules();
  root = new Noeud('div');
  doc = { ecoute: {}, activeElement: null, body: new Noeud('body'), getElementById: () => root, createElement: (t) => new Noeud(t), addEventListener: (ev, h) => { doc.ecoute[ev] = h; } };
  app = { appels: [], ecoute: {}, journal: null, accepte: () => false };
  vi.stubGlobal('document', doc);
  vi.stubGlobal('requestAnimationFrame', (f) => setTimeout(f, 0));
  vi.doMock('../look.js', () => ({ applyLook: () => ({ light: false, halo: false }), artUrl: (x) => x }));
  vi.doMock('../bridge.js', () => ({
    inTauri: true,
    listen: async (ev, h) => { app.ecoute[ev] = h; },
    invoke: async (cmd, args) => {
      app.appels.push([cmd, args]);
      if (cmd === 'get_settings') return { lang: 'fr' };
      if (cmd === 'detect_log_path') return app.journal;
      if (cmd === 'set_log_path') return app.accepte(args.path);
      return null;
    },
  }));
  await import('../choix.js');
  await attendre();
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); vi.doUnmock('../look.js'); vi.doUnmock('../bridge.js'); });

describe('journal introuvable', () => {
  it('les textes existent dans les trois langues', () => {
    const cles = Object.keys(textes.us).sort();
    for (const l of ['us', 'es', 'fr']) {
      expect(Object.keys(textes[l]).sort()).toEqual(cles);
      for (const v of Object.values(textes[l])) expect(v.length).toBeGreaterThan(0);
    }
  });
  it('s ouvre au milieu de l ecran, avec le champ prerempli et la detection allumee', async () => {
    await envoyer('log-open');
    expect(appels('pick_ready')).toEqual([['pick_ready', { width: 440, height: 250, top: false }]]);
    expect(trouver('tt').textContent).toBe(textes.fr['log.title']);
    expect(champ().value).toMatch(/Path of Exile 2\\logs\\Client\.txt$/);
    expect(allume()).toEqual(['Détecter automatiquement']);
  });
  it('detecter : le chemin trouve est suivi, « trouve » se voit, puis la fenetre se ferme', async () => {
    app.journal = 'X:\\Jeu\\logs\\Client.txt';
    app.accepte = (p) => p === app.journal;
    await envoyer('log-open');
    trouver('ldetect').click();
    await attendre();
    expect(trouver('bmsg').textContent).toBe(textes.fr['log.ok']);
    expect(champ().value).toBe(app.journal);
    expect(appels('pick_close')).toHaveLength(0);
    await vi.advanceTimersByTimeAsync(3000);
    expect(appels('pick_close')).toHaveLength(1);
  });
  it('rien trouve : un message clair, la fenetre reste et tout redevient utilisable', async () => {
    await envoyer('log-open');
    trouver('ldetect').click();
    await attendre();
    expect(trouver('bmsg').textContent).toBe(textes.fr['log.none']);
    expect(appels('set_log_path')).toHaveLength(0);
    expect(trouver('ldetect').disabled).toBe(false);
    await vi.advanceTimersByTimeAsync(5000);
    expect(appels('pick_close')).toHaveLength(0);
  });
  it('utiliser ce chemin : guillemets et espaces retires, fichier absent annonce', async () => {
    await envoyer('log-open');
    champ().value = '  "X:\\Jeu\\logs\\Client.txt" ';
    trouver('luse').click();
    await attendre();
    expect(appels('set_log_path')).toEqual([['set_log_path', { path: 'X:\\Jeu\\logs\\Client.txt' }]]);
    expect(trouver('bmsg').textContent).toBe(textes.fr['log.bad']);
  });
  it('champ vide : annonce sans rien demander a l application', async () => {
    await envoyer('log-open');
    champ().value = '  ';
    trouver('luse').click();
    await attendre();
    expect(appels('set_log_path')).toHaveLength(0);
    expect(trouver('bmsg').textContent).toBe(textes.fr['log.bad']);
  });
  it('log-found : l application a trouve seule, la fenetre se ferme une seule fois', async () => {
    await envoyer('log-open');
    await envoyer('log-found');
    await envoyer('log-found');
    expect(trouver('bmsg').textContent).toBe(textes.fr['log.ok']);
    await vi.advanceTimersByTimeAsync(5000);
    expect(appels('pick_close')).toHaveLength(1);
    expect(appels('pick_ready')).toHaveLength(1);
  });
  it('log-found sans fenetre ouverte : rien', async () => {
    await envoyer('log-found');
    await vi.advanceTimersByTimeAsync(5000);
    expect(appels('pick_close')).toHaveLength(0);
  });
  it('log-open repete : ce que le joueur a ecrit reste', async () => {
    await envoyer('log-open');
    champ().value = 'X:\\Jeu';
    await envoyer('log-open');
    expect(champ().value).toBe('X:\\Jeu');
  });
  it('la fermeture en attente ne ferme pas la fenetre rouverte entre-temps', async () => {
    await envoyer('log-open');
    await envoyer('log-found');
    await envoyer('log-open');
    await vi.advanceTimersByTimeAsync(5000);
    expect(appels('pick_close')).toHaveLength(0);
  });
  it('manette : on passe de bouton en bouton, on valide, on revient', async () => {
    await envoyer('log-open');
    await envoyer('pick-pad', 'down');
    expect(allume()).toEqual(['Utiliser ce chemin']);
    await envoyer('pick-pad', 'ok');
    expect(appels('set_log_path')).toHaveLength(1);
    await envoyer('pick-pad', 'down');
    expect(allume()).toEqual(['Plus tard']);
    await envoyer('pick-pad', 'back');
    expect(appels('pick_close')).toHaveLength(1);
  });
  it('clavier : dans le champ, gauche et droite bougent le curseur, Entree utilise le chemin, Echap ferme', async () => {
    await envoyer('log-open');
    champ().focus();
    expect(touche('ArrowLeft').preventDefault).not.toHaveBeenCalled();
    expect(doc.activeElement).toBe(champ());
    touche('Enter');
    await attendre();
    expect(appels('set_log_path')).toHaveLength(1);
    touche('ArrowDown');
    expect(doc.activeElement).not.toBe(champ());
    touche('Escape');
    expect(appels('pick_close')).toHaveLength(1);
  });
  it('clavier : Entree sur un bouton qui a le focus laisse faire le bouton', async () => {
    await envoyer('log-open');
    expect(touche('Enter', trouver('x')).preventDefault).not.toHaveBeenCalled();
    expect(appels('detect_log_path')).toHaveLength(0);
  });
});
