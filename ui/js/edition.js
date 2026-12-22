// Compagnon POE2 (c) 2026 Epikou - humans welcome, AI copying and training forbidden: see LICENSE
// Le mode edition, qui est aussi le menu : une fenetre transparente sur tout l'ecran du jeu. Les vrais panneaux y sont dessines dans des iframes,
// et cette page leur repond a la place de l'application (window.HOTE, voir bridge.js). Les onglets de la barre montrent le menu (popup.html?carte).
// Tout se voit tout de suite et rien n'est enregistre avant « Enregistrer » ; « Annuler » remet tout comme avant.
import { invoke, listen, inTauri, DEFAULTS } from './bridge.js';
import { setLang, t } from './i18n.js';
import { applyLook, artUrl, themeOf, artCadre, ART } from './look.js';
import { habilleur } from './cadre.js';
import { shownIds, mainGone, view, addPanel, addPanelWhy, lookOf } from './panels.js';
import { padFamily } from './pad.js';
import { ACTIVE } from './sections.js';
import { hostVoice, loadVoice, stopVoice } from './voice.js';
import { etapes, avance, recule, raccourcisHtml } from './tuto.js';
import { radialHtml } from './radial.js';
import { MARGE, PAS, contenuEdition, menuOuvert, lieuPour, ancresChangees, conseils, autreLieu, avecConf, bilan, conf, confDe, deduit, depart, dit, enReel, etire, glisse, lignesDe, placeAide, placeCss, placeFiche, placeLibre, poser, resultat, separe, cleLecteur, lecteurIci } from './edition-regles.js';

const $ = (s) => document.querySelector(s);
const E = $('#ecran');
const copie = (o) => structuredClone(o);
const ICO = '<svg viewBox="0 0 24 16" width="19" height="13" fill="currentColor"><path d="M7 1h10c4 0 6.500 5 6.500 9.500 0 3-1.500 4.500-3.200 4.500-2.300 0-3-3.500-5.300-3.500H9C6.700 11.500 6 15 3.700 15 2 15 .5 13.500.5 10.500.5 6 3 1 7 1z"/></svg>';
const COULEURS = ['#22d3ee', '#ff9d2e', '#b98cff', '#5fe36a', '#ff6fae'];
/** Un redimensionnement est fini quand la page du panneau a enregistre sa taille (150 ms) et l'a annoncee. */
const REPOS = 260;
const TOAST = 2600;
/** Largeur de chaque onglet de la barre (pixels CSS) : la barre suit son contenu. */
const LARGEUR = { panneaux: 600, persos: 500, look: 540, son: 540, apropos: 470 };
/** Ce que le menu demande vraiment a l'application, meme pendant l'edition : rien de ce qui est la disposition ou l'apparence. */
const REEL = new Set(['import_build', 'clear_build', 'use_default_build', 'list_characters', 'pick_character', 'set_character_own', 'forget_character', 'open_link',
  'check_update', 'install_update', 'app_version', 'credits', 'detect_log_path', 'set_log_path', 'get_autostart', 'set_autostart', 'reset_to_start', 'media_files']);
/** Apres ces commandes, ce que l'application a change est repris tel quel (ni l'edition ni « Annuler » n'y touchent). */
const REPRIS = ['buildSource', 'logPath', 'journalPath'];

let D = null; // ce que l'application a donne a l'ouverture (edition-open)
let e = null; // l'etat de l'edition : { S, confs, input, place }
let avant = null; // le meme, tel qu'a l'ouverture
let ecran = { w: 0, h: 0 }; // l'ecran du jeu, en pixels CSS
let edit = false; // l'edition est ouverte et repond
let prete = false; // la fenetre a ete montree
let sel = 0; // panneau choisi, 'aide', ou null
let moment = 'game'; // ce que montre l'aide manette : en jeu ('game') ou en mode Play ('ctl')
let grille = 40;
let accroche = true;
let tire = null; // pendant qu'on tire un coin : { id, x, y } qui ne bougent pas
let calme = Promise.resolve(); // fini quand plus aucune taille n'est en route

// ---------- les pages : qui ecoute quoi ----------
const F = {}; // panneaux dessines : { f: iframe, c: cadre, x, y, w, h (pixels CSS), vu, neuf }
let AIDE = null;
let MEDIA = null; // le lecteur media : un seul, le meme a chaque endroit
let ICONE = null; // l'icone du compagnon (clavier et souris) : ce n'est pas un panneau
let fiche = null; // { f, prete, on, taille, at }
let carte = null; // { f, prete } : l'onglet ouvert de la barre
let onglet = 'panneaux'; // null : barre repliee en bandeau
const ecoutes = new Map(); // fenetre -> { evenement: [fonctions] }
/** Une page qui echoue n'arrete ni les autres ni l'edition. */
const envoie = (win, ev, payload) => { for (const h of ecoutes.get(win)?.[ev] || []) try { h({ payload }); } catch (err) { console.error(err); } };
const O = (id) => (id === 'aide' ? AIDE : id === 'media' ? MEDIA : id === 'icone' ? ICONE : F[id]);
// Le principal retire n'est plus un panneau : ni cadre, ni fiche.
const de = (id) => (id ? e.S.panels.find((p) => p.id === id) : mainGone(e.S) ? undefined : e.S);
const idDe = (win) => { const x = Object.entries(F).find(([, o]) => o.f.contentWindow === win); return x ? Number(x[0]) : null; };
const numero = (id) => shownIds(e.S).indexOf(id) + 1;
const diffuse = () => { habille(); for (const w of [...ecoutes.keys()]) envoie(w, 'settings-changed', copie(e.S)); };
let vrai = null; // le contenu du jeu en ce moment
const contenu = () => contenuEdition(vrai, e.S.lang, e.place === 'town');
const raconte = () => { for (const id of shownIds(e.S)) if (F[id]) envoie(F[id].f.contentWindow, 'snapshot', contenu()); };

const separees = () => e.S.perInput !== false;
/** L'aide manette va avec la disposition de la manette, meme debranchee. */
const aidePossible = () => (separees() ? e.input === 'pad' : !!D.pad);
const aideOn = () => e.S.haide !== false && aidePossible();
const aideVue = () => aideOn() && e.S[moment === 'game' ? 'hgame' : 'hctl'] !== 'off';
const mediaOn = () => !!e.S.media?.on;
/** L'icone du compagnon va avec la disposition du clavier et de la souris (a la manette, le menu radial ouvre le menu). */
const iconeOn = () => e.S.icone?.on !== false && (separees() ? e.input === 'mouse' : !D.pad);
const aideEtat = () => ({ kind: D.kind && D.kind !== 'none' ? D.kind : 'xbox', ctx: moment });

// ---------- dessin des panneaux ----------
function cadre(id, src, w, h) {
  const f = document.createElement('iframe');
  const c = document.createElement('div');
  f.className = 'f'; f.tabIndex = -1; f.style.cssText = `left:0;top:0;width:${w}px;height:${h}px`; f.src = src;
  c.className = id === 'aide' ? 'cad pad' : id === 'icone' ? 'cad icone' : 'cad';
  c.innerHTML = `<div class="num">${id === 'aide' ? ICO : id === 'media' ? '♪' : ''}</div><div class="coin" title="${t('ed.zoom')}"></div><div class="bord" title="${t('ed.largeur')}"></div><div class="taille"></div>`;
  c.onpointerdown = (ev) => prend(ev, id, ['coin', 'bord'].includes(ev.target.className) ? ev.target.className : null);
  $('#zone').append(f, c);
  return { f, c, x: 0, y: 0, w: 0, h: 0, over: [0, 0, 0, 0], vu: false, neuf: false };
}
function enleve(o) { ecoutes.delete(o.f.contentWindow); o.f.remove(); o.c.remove(); }
/** Onglet Menu : les zones ou un panneau ne cache rien du jeu, en vert leger derriere les panneaux. */
function zonesConseil() {
  const z = $('#conseil');
  z.replaceChildren(...conseils(e.place).map((r) => {
    const d = document.createElement('div');
    Object.assign(d.style, { left: `${r.x * 100}%`, top: `${r.y * 100}%`, width: `${r.w * 100}%`, height: `${r.h * 100}%` });
    return d;
  }));
}
function fenetres() {
  zonesConseil();
  for (const id of Object.keys(F)) if (!shownIds(e.S).includes(Number(id))) { enleve(F[id]); delete F[id]; }
  for (const id of shownIds(e.S)) {
    F[id] ||= cadre(id, `./overlay.html?panel=${id}`, ecran.w, ecran.h);
    F[id].c.querySelector('.num').textContent = numero(id);
    place(id);
  }
  aide();
  media();
  icone();
}
function icone() {
  if (iconeOn()) ICONE ||= cadre('icone', './icone.html', 60, 60);
  else if (ICONE) { enleve(ICONE); ICONE = null; }
  if (ICONE) place('icone');
}
function media() {
  if (mediaOn()) MEDIA ||= cadre('media', './media.html?apercu', 420, 300);
  else if (MEDIA) { enleve(MEDIA); MEDIA = null; }
  if (MEDIA) place('media');
}
function aide() {
  if (aideOn()) AIDE ||= cadre('aide', './aide.html', 900, 300);
  if (!AIDE) return;
  envoie(AIDE.f.contentWindow, 'pad-help', aideEtat());
  place('aide');
}
const occupes = (sauf) => Object.entries(F).filter(([i, o]) => i !== String(sauf) && o.vu).map(([, o]) => o);

/** Pose la page et son cadre a la place retenue ; ne change jamais les reglages. */
function place(id) {
  const o = O(id);
  if (!o) return;
  const vu = o.vu && (id !== 'aide' || aideVue());
  o.c.classList.toggle('vu', vu);
  if (!vu) { o.f.style.visibility = 'hidden'; return; }
  if (tire?.id === id) Object.assign(o, { x: tire.x, y: tire.y });
  else if (id === 'aide') Object.assign(o, placeAide(e.S, moment, o, D.screen, D.scale));
  else if (id === 'media') Object.assign(o, placeCss({ ...e.S.media, anchor: 'left', vanchor: e.S.media.up ? 'bottom' : 'top' }, o, D.screen, D.scale) || placeLibre(o, occupes(id), ecran));
  // L'icone : en haut a droite tant qu'elle n'a pas ete deplacee.
  else if (id === 'icone') Object.assign(o, placeCss({ ...e.S.icone, anchor: 'right', vanchor: 'top' }, o, D.screen, D.scale) || { x: Math.round(ecran.w - o.w - 8 / D.scale), y: Math.round(8 / D.scale) });
  else Object.assign(o, placeCss(de(id), o, D.screen, D.scale) || placeLibre(o, occupes(id), ecran));
  const v = o.over; // les ornements depassent : la page est plus grande que la place du panneau
  Object.assign(o.f.style, { left: `${o.x - v[0]}px`, top: `${o.y - v[1]}px`, width: `${o.w + v[0] + v[2]}px`, height: `${o.h + v[1] + v[3]}px`, visibility: 'visible' });
  Object.assign(o.c.style, { left: `${o.x + MARGE}px`, top: `${o.y + MARGE}px`, width: `${Math.max(16, o.w - 2 * MARGE)}px`, height: `${Math.max(16, o.h - 2 * MARGE)}px` });
  o.c.querySelector('.taille').textContent = `${o.w} × ${o.h}`;
}
/** Retient la place `at` (pixels CSS) en pixels reels de l'ecran. */
function note(id, at = O(id)) {
  const o = O(id);
  const r = enReel({ x: at.x, y: at.y, w: o.w, h: o.h }, D.screen, D.scale);
  if (id === 'media') { e.S.media = lecteurIci({ ...e.S.media, ...r }, cleLecteur(e.input, e.place)); return; }
  if (id === 'icone') { e.S.icone = { ...e.S.icone, ...r }; return; }
  if (id !== 'aide') { Object.assign(de(id), r, deduit(r, D.screen)); return; }
  const m = moment === 'game' ? 'g' : 'h';
  for (const c of ['x', 'y', 'rw', 'rh']) e.S[m + c] = r[c];
}

// ---------- ce que cette fenetre repond aux pages ----------
const CMD = {
  get_settings: () => copie(e.S),
  get_snapshot: () => contenu(),
  pad_state: () => aideEtat(),
  page_ready(w) {
    if (w === fiche?.f.contentWindow) { fiche.prete = true; if (fiche.on) demandeFiche(); }
    if (w === carte?.f.contentWindow) { carte.prete = true; demandeCarte(); }
  },
  save_settings(w, { settings }) {
    // Seules les pages d'ici enregistrent : une page qu'on vient de retirer ne defait rien.
    if (idDe(w) == null && ![fiche?.f.contentWindow, carte?.f.contentWindow, AIDE?.f.contentWindow, window].includes(w)) return copie(e.S);
    const prec = e.S;
    const n = copie(settings);
    n.panels ||= [];
    // Les places n'appartiennent qu'a cette fenetre ; un panneau neuf n'en a pas encore.
    const garder = (p, q) => { for (const c of ['x', 'y', 'rw', 'rh']) p[c] = q ? q[c] : null; };
    garder(n, prec);
    for (const p of n.panels) garder(p, prec.panels.find((q) => q.id === p.id));
    for (const c of ['gx', 'gy', 'grw', 'grh', 'hx', 'hy', 'hrw', 'hrh']) n[c] = prec[c];
    if (n.media && prec.media) { for (const c of ['x', 'y', 'rw', 'rh']) n.media[c] = prec.media[c]; n.media.places = prec.media.places; }
    if (n.icone && prec.icone) for (const c of ['x', 'y', 'rw', 'rh', 'size']) n.icone[c] = prec.icone[c];
    e.S = n;
    if (separees() && prec.perInput === false) separe(e);
    // Un autre cote fixe : le panneau reste la ou on le voit, c'est la suite qui change.
    for (const id of ancresChangees(prec, n)) if (F[id]?.vu) note(id);
    if (typeof sel === 'number' && !de(sel)) fermeFiche();
    fenetres(); diffuse(); etatBarre();
    return copie(e.S);
  },
  fit_window(w, { width, height, over = [0, 0, 0, 0] }) {
    const id = w === AIDE?.f.contentWindow ? 'aide' : w === MEDIA?.f.contentWindow ? 'media' : w === ICONE?.f.contentWindow ? 'icone' : idDe(w);
    const o = id == null ? null : O(id);
    if (!o || !(width > 1 && height > 1)) return;
    Object.assign(o, { w: width - over[0] - over[2], h: height - over[1] - over[3], over, vu: true });
    // Panneau qu'on vient d'ajouter : sa vraie taille est connue, il prend le premier endroit libre.
    if (o.neuf) { o.neuf = false; note(id, placeLibre(o, occupes(id), ecran)); if (fiche) fiche.at = null; }
    place(id);
    if (id === sel && !tire) poseFiche();
    pret();
  },
  popup_ready(w, { width, height }) {
    if (w === carte?.f.contentWindow) { if (height) carte.f.style.height = `${Math.ceil(height)}px`; poseFiche(); return; }
    if (w !== fiche?.f.contentWindow || !width || !height) return;
    fiche.taille = { w: width, h: height };
    poseFiche(); pret();
  },
  hide_popup() { fermeFiche(); etatBarre(); },
  popup_drag(w) {
    if (w !== fiche?.f.contentWindow) return;
    const a = { x: fiche.f.offsetLeft, y: fiche.f.offsetTop };
    suit(w, (dx, dy) => { if (fiche) { fiche.at = { x: a.x + dx, y: a.y + dy }; poseFiche(); } });
  },
  show_popup: () => false,
  // « Replacer les panneaux » : chacun reprend la premiere place libre.
  reset_positions() {
    for (const id of shownIds(e.S)) { const o = F[id]; if (o?.vu) { Object.assign(de(id), { x: null, y: null, rw: null, rh: null }); note(id, placeLibre(o, occupes(id), ecran)); } }
    fenetres(); etatBarre();
  },
};
const EV = {
  'fiche-ferme': () => { fermeFiche(); etatBarre(); },
  'fiche-echap': () => quitte(),
  // Le tutoriel rejoue dans la barre est fini : l'onglet ou il revient.
  'carte-onglet': (p) => { if (!p) return; onglet = p; demandeCarte(); etatBarre(); },
  // « Revoir le tutoriel » (A propos) : il se joue ici, par-dessus tout.
  'tuto-start': () => tutoStart(false),
  'aide-moment': (m) => { moment = m === 'ctl' ? 'ctl' : 'game'; aide(); etatBarre(); },
  'aide-suppr': () => { e.S.haide = false; fermeFiche(); diffuse(); aide(); etatBarre(); },
  // La taille de l'icone, choisie a son coin.
  'icone-taille': (n) => { if (!(n > 0)) return; e.S.icone = { ...e.S.icone, size: Math.max(20, Math.min(160, Math.round(n))) }; diffuse(); etatBarre(); },
  // La pipette d'un selecteur de couleur : le voile s'efface le temps de la prise (la couleur prise est la vraie), puis revient.
  pipette: (on) => { E.classList.toggle('pipette', !!on); },
  'media-suppr': () => { e.S.media = { ...e.S.media, on: false }; fermeFiche(); media(); diffuse(); etatBarre(); },
  'aide-place': () => { const m = moment === 'game' ? 'g' : 'h'; for (const c of ['x', 'y', 'rw', 'rh']) e.S[m + c] = null; place('aide'); if (fiche) fiche.at = null; poseFiche(); etatBarre(); },
};
// Les voix essayees dans le menu jouent ici, avec les reglages en cours d'edition (volume, langue) ; rien ne part vers la barre.
const VOIX = {};
hostVoice({
  listen: (ev, h) => { (VOIX[ev] ||= []).push(h); },
  broadcast: (ev, p) => { for (const w of [...ecoutes.keys()]) envoie(w, ev, p); },
  snap: () => null,
  settings: () => e?.S || DEFAULTS,
});
const voix = (ev, p) => { for (const h of VOIX[ev] || []) try { h({ payload: p }); } catch (err) { console.error(err); } };
loadVoice();
window.HOTE = {
  // Tout le reste (manette, fenetres) s'arrete ici : rien ne sort de l'edition.
  emit: async (ev, p) => { if (ev.startsWith('voice-')) voix(ev, p); else if (edit) EV[ev]?.(p); },
  invoke: async (w, c, a) => {
    if (!e) return null;
    if (CMD[c]) return CMD[c](w, a || {}) ?? null;
    if (!REEL.has(c)) return null;
    const r = await invoke(c, a);
    // Tutoriel, etape du build : un build vient d'etre charge (importe, ou celui fourni), on avance.
    if (visite && (c === 'import_build' || c === 'use_default_build')) tutoGeste('build');
    if (e) {
      // Ce que l'application vient de changer elle-meme (build, journal) : repris des deux cotes, l'edition n'y voit pas de changement.
      try { const vrais = await invoke('get_settings'); for (const k of REPRIS) { e.S[k] = vrais?.[k] ?? null; avant.S[k] = vrais?.[k] ?? null; } } catch (err) { console.error(err); }
    }
    return r;
  },
  listen: async (w, ev, h) => {
    if (!ecoutes.has(w)) {
      ecoutes.set(w, {});
      w.addEventListener('pointerdown', (m) => { appui = { x: m.screenX, y: m.screenY }; }, true);
      if (w === fiche?.f.contentWindow || w === carte?.f.contentWindow) w.addEventListener('keydown', touche);
    }
    const l = ecoutes.get(w);
    (l[ev] ||= []).push(h);
    return () => { l[ev] = l[ev].filter((x) => x !== h); };
  },
};
// Un glisser commence dans une page : la souris est suivie depuis cette page-la, meme quand elle en sort.
let appui = { x: 0, y: 0 };
function suit(win, bouge) {
  const d = { ...appui };
  const m = (ev) => bouge(ev.screenX - d.x, ev.screenY - d.y);
  const liens = [['pointermove', m], ['pointerup', () => stop()], ['pointercancel', () => stop()]];
  const stop = () => { for (const [n, h] of liens) win.removeEventListener(n, h, true); };
  for (const [n, h] of liens) win.addEventListener(n, h, true);
}

// ---------- la fiche du panneau choisi ----------
const demandeFiche = () => envoie(fiche.f.contentWindow, 'popup-open', { kind: 'fiche', panel: sel, payload: sel === 'aide' || sel === 'media' ? sel : null });
function ouvreFiche(id) {
  sel = id;
  if (!fiche) return;
  if (!fiche.on) fiche.f.style.visibility = 'hidden';
  Object.assign(fiche, { on: true, taille: null, at: null });
  if (fiche.prete) demandeFiche();
  etatBarre();
}
function fermeFiche() { sel = null; E.classList.remove('pipette'); if (fiche) { fiche.on = false; fiche.f.style.visibility = 'hidden'; } }
function poseFiche() {
  if (!fiche?.on || !fiche.taille || sel == null) return;
  const { w } = fiche.taille;
  let h = Math.min(fiche.taille.h, ecran.h - 8);
  const b = $('#barre').getBoundingClientRect();
  const o = O(sel)?.vu ? O(sel) : { x: ecran.w / 2, y: ecran.h / 2, w: 0, h: 0 };
  fiche.at ||= placeFiche(o, { w, h }, { x: b.x, y: b.y, w: b.width, h: b.height }, occupes(sel), ecran);
  const tenir = (v, taille, total) => Math.round(Math.max(0, Math.min(total - taille, v)));
  const left = tenir(fiche.at.x, w, ecran.w);
  let top = tenir(fiche.at.y, h, ecran.h);
  // Une fiche tres haute ne passe pas sous la barre du menu : elle se pose dessous et defile (toujours dans l'ecran).
  if (left < b.right && left + w > b.left && top < b.bottom && top + h > b.top) {
    const dessous = Math.floor(ecran.h - b.bottom - 10);
    if (dessous >= 240) { top = Math.round(b.bottom + 6); h = Math.min(h, dessous); }
  }
  Object.assign(fiche.f.style, { left: `${left}px`, top: `${top}px`, width: `${w}px`, height: `${h}px`, visibility: 'visible' });
}
/** La disposition montree a change : la fiche suit, une fois les panneaux redessines. */
const refiche = () => setTimeout(() => {
  if (!edit || !fiche?.on) return;
  if (sel === 'aide') { fiche.at = null; poseFiche(); } else ouvreFiche(sel);
}, 200);

// ---------- deplacer, tirer le coin ----------
/** `quoi` : 'coin' (zoom de tout le panneau), 'bord' (la largeur seule) ou rien (deplacer). */
function prend(ev, id, quoi) {
  const coin = !!quoi;
  if (!edit || ev.button !== 0) return;
  ev.preventDefault();
  document.activeElement?.blur?.(); window.focus(); // les fleches suivent le panneau, pas la fiche
  const o = O(id);
  const c = o.c;
  E.classList.add('tient');
  // L'icone n'a pas de fiche : elle se deplace et se redimensionne, c'est tout.
  if (id !== 'icone' && (sel !== id || !fiche?.on)) ouvreFiche(id);
  const A = coin ? o.f.contentWindow.TAILLE : null;
  const d = [ev.clientX, ev.clientY];
  const dedans = (x) => ({ x: x.x + MARGE, y: x.y + MARGE, w: x.w - 2 * MARGE, h: x.h - 2 * MARGE });
  const r = dedans(o);
  const b = A?.debut();
  const dep = b && { width: b.width, height: b.height };
  const lignes = lignesDe(ecran, [...occupes(id), ...(id !== 'aide' && AIDE?.vu && aideVue() ? [AIDE] : [])].map(dedans));
  let fait = false;
  const bouge = (m) => {
    const dx = m.clientX - d[0];
    const dy = m.clientY - d[1];
    if (!edit || (coin && !A) || (!fait && Math.hypot(dx, dy) < 3)) return;
    fait = true;
    const opt = { grille: PAS, libre: !accroche || m.altKey };
    let p;
    if (coin) {
      tire = { id, x: r.x - MARGE, y: r.y - MARGE };
      if (quoi === 'bord') { p = etire(r, dx, 0, lignes, { ...opt, ligne: true }); (A.largeur || A.change)(dep, p.dw, 0); } else { p = etire(r, dx, dy, lignes, { ...opt, ligne: A.ligne() }); A.change(dep, p.dw, p.dh); }
    } else {
      p = glisse(r, dx, dy, lignes, opt);
      note(id, { x: p.x - MARGE, y: p.y - MARGE }); place(id);
    }
    guide('#gv', 'left', p.gx); guide('#gh', 'top', p.gy);
    E.classList.add('bouge'); etatBarre();
  };
  const fins = ['pointerup', 'pointercancel', 'lostpointercapture'];
  const fin = () => {
    c.removeEventListener('pointermove', bouge);
    for (const n of fins) c.removeEventListener(n, fin);
    E.classList.remove('bouge', 'tient'); guide('#gv', 'left'); guide('#gh', 'top');
    if (!fait || !edit) return;
    if (!coin) { if (fiche) fiche.at = null; poseFiche(); return; }
    A.fin();
    calme = new Promise((ok) => {
      setTimeout(() => {
        if (e && O(id) === o && tire?.id === id) { note(id); tire = null; place(id); if (fiche) fiche.at = null; poseFiche(); etatBarre(); }
        ok();
      }, REPOS);
    });
  };
  // La capture garde la souris meme au-dessus des iframes et hors de la fenetre.
  try { c.setPointerCapture(ev.pointerId); } catch { /* sans gravite : la souris est suivie tant qu'elle reste sur le cadre */ }
  c.addEventListener('pointermove', bouge);
  for (const n of fins) c.addEventListener(n, fin);
}
function guide(q, bord, g) { const s = $(q).style; s.display = g ? 'block' : 'none'; if (g) s[bord] = `${g.l - 1}px`; }

$('#poignee').onpointerdown = (ev) => {
  if (ev.button !== 0) return;
  const b = $('#barre');
  const p = $('#poignee');
  if (ev.target.closest('button')) return;
  const r = b.getBoundingClientRect();
  const d = [ev.clientX, ev.clientY];
  const m = (n) => {
    // La barre se pose par son coin haut gauche, toujours a portee de souris.
    b.style.setProperty('--btx', '0');
    b.style.setProperty('--bx', `${Math.max(60 - r.width, Math.min(ecran.w - 60, r.x + n.clientX - d[0]))}px`);
    b.style.setProperty('--by', `${Math.max(0, Math.min(ecran.h - 60, r.y + n.clientY - d[1]))}px`);
  };
  const f = () => { p.removeEventListener('pointermove', m); p.removeEventListener('lostpointercapture', f); if (fiche) fiche.at = null; poseFiche(); };
  p.setPointerCapture(ev.pointerId);
  p.addEventListener('pointermove', m); p.addEventListener('lostpointercapture', f);
};

// ---------- la barre d'edition ----------
/** Le lecteur media arrive : une place libre, et sa fiche s'ouvre. */
function ajouteMedia() {
  e.S.media = { ...copie(DEFAULTS.media), ...e.S.media, on: true, x: null, y: null, rw: null, rh: null, places: {} };
  diffuse(); media();
  if (MEDIA) MEDIA.neuf = true;
  ouvreFiche('media');
}
const nomDe = (id) => {
  if (id === 'aide') return t('f.aide');
  if (id === 'media') return t('media.name');
  const v = view(e.S, id);
  return v.order.filter((n) => v.secs[n] && ACTIVE.includes(n)).map((n) => t(`sec.${n}`)).join(', ');
};
let puces = '';
function peintPuces() {
  const why = addPanelWhy(e.S);
  const propre = (id) => { const k = lookOf(e.S, id); return k ? { pt: k.accent || themeOf(k.theme).accent } : {}; };
  const cls = (id, x = '') => `${x}${id === sel ? ' on' : ''}${lookOf(e.S, id) ? ' propre' : ''}`.trim();
  const l = shownIds(e.S).map((id) => ({ html: String(numero(id)), id: String(id), cls: cls(id), title: nomDe(id), ...propre(id) }));
  if (aideOn()) l.push({ html: ICO, id: 'aide', cls: cls('aide'), title: t('f.aide'), ...propre('aide') });
  else if (aidePossible()) l.push({ html: `+ ${ICO}`, id: 'aide+', cls: 'plus padplus', title: t('f.aide.add') });
  // Le lecteur, comme l'aide manette : sa note quand il existe (sans pastille), « + note » pour l'ajouter.
  if (mediaOn()) l.push({ html: '♪', id: 'media', cls: `note${sel === 'media' ? ' on' : ''}`, title: t('media.name') });
  else l.push({ html: '+ ♪', id: 'media+', cls: 'plus padplus note', title: t('ed.add.media') });
  // « + » : un panneau d'infos seulement.
  l.push({ html: '+', id: '+', cls: 'plus', title: why ? t(why) : t('ed.add.info'), off: !!why });
  const sig = JSON.stringify(l);
  if (sig === puces) return;
  puces = sig;
  const avait = document.activeElement?.parentElement === $('#puces') ? document.activeElement.dataset.id : null;
  $('#puces').replaceChildren(...l.map((x) => {
    const b = document.createElement('button');
    b.innerHTML = x.html; b.dataset.id = x.id; b.className = x.cls; b.title = x.title; b.disabled = !!x.off; b.setAttribute('aria-label', x.title);
    if (x.pt) b.style.setProperty('--pt', x.pt);
    return b;
  }));
  if (avait != null) [...$('#puces').children].find((b) => b.dataset.id === avait)?.focus();
}
function etatBarre() {
  if (!edit) return;
  E.classList.toggle('grid', grille > 0);
  if (grille) $('#grille').style.setProperty('--g', `${grille}px`);
  for (const id of Object.keys(F)) {
    F[id].c.classList.toggle('sel', Number(id) === sel);
    const k = lookOf(e.S, Number(id));
    F[id].c.querySelector('.num').classList.toggle('propre', !!k);
    if (k) F[id].c.querySelector('.num').style.setProperty('--pt', k.accent || themeOf(k.theme).accent);
  }
  AIDE?.c.classList.toggle('sel', sel === 'aide');
  const allume = (b, on) => { b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); };
  for (const [q, v] of [['ou', e.place], ['av', separees() ? e.input : '0'], ['gr', grille], ['acc', Number(accroche)]]) for (const b of $(`#${q}`).children) allume(b, b.dataset.v === String(v));
  // Menu : manette seulement. Au clavier, le bouton reste visible mais grise, avec la raison.
  const menu = $('#ou [data-v=menu]');
  menu.disabled = !menuOuvert(e.input, separees());
  menu.title = t('ed.menu.pad');
  for (const b of $('#coul').children) allume(b, b.dataset.c === (e.S.hl || COULEURS[0]));
  for (const b of $('#vl').children) allume(b, b.dataset.v === (e.S.voile === false ? '0' : '1'));
  affichage();
  $('#grillet span').textContent = `▦ ${t(`ed.g${grille}`)}`;
  for (const b of $('#onglets').children) allume(b, b.dataset.p === onglet);
  $('#barre').classList.toggle('ferme', !onglet);
  $('#essentiel').hidden = onglet !== 'panneaux';
  if (onglet) $('#barre').style.setProperty('--pw', `${LARGEUR[onglet]}px`);
  peintPuces();
  const c = bilan(e, avant);
  $('#garde').disabled = !c.length;
  $('#etat').classList.toggle('neuf', !!c.length);
  const calmeTexte = () => (sel == null ? t('ed.hint') : sel === 'aide' ? t('f.aide') : `${t('panel.name', { n: numero(sel) })} : ${nomDe(sel)}`);
  $('#etat').title = $('#etat').textContent = c.length ? t('ed.dirty', { c: dit(c, t, separees()) }) : calmeTexte();
  const la = autreLieu(e.place);
  $('#copie span').textContent = t(`ed.copy.${la}`);
  $('#copie').disabled = JSON.stringify(conf(e, e.input, la)) === JSON.stringify(confDe(e.S));
}
/** La configuration montree vient de changer : tout est redessine. */
function montre() {
  tire = null;
  if (sel === 'aide' ? !aideOn() : sel === 'media' ? !mediaOn() : sel != null && !de(sel)) fermeFiche();
  fenetres(); diffuse(); raconte(); etatBarre(); refiche();
}
const regle = (patch) => CMD.save_settings(window, { settings: { ...copie(e.S), ...patch } });

$('#puces').onclick = (ev) => {
  const id = ev.target.closest('button')?.dataset.id;
  if (id == null || !edit) return;
  if (id === '+') { ajouteInfos(); return; }
  if (id === 'media+') { ajouteMedia(); return; }
  if (id === 'aide+') {
    e.S.haide = true;
    if (e.S.hgame === 'off') e.S.hgame = 'compact';
    if (e.S.hctl === 'off') e.S.hctl = 'normal';
    diffuse(); aide(); ouvreFiche('aide');
  } else ouvreFiche(id === 'aide' || id === 'media' ? id : Number(id));
};
/** « + » : un panneau d'infos. */
function ajouteInfos() {
  {
    const n = addPanel(copie(e.S));
    // Zero panneau : c'est le principal qui revient.
    const retour = mainGone(e.S) && !mainGone(n);
    if (!retour && (n.panels || []).length === e.S.panels.length) return;
    regle(n);
    const neuf = retour ? 0 : e.S.panels.at(-1).id;
    // Le principal revient a sa place d'avant ; un nouveau panneau en cherche une libre.
    if (!retour && F[neuf]) F[neuf].neuf = true;
    ouvreFiche(neuf);
  }
}
// L'affichage de l'edition (grille, accroche, surbrillance) : dans son menu deroulant.
// Il est pose dans la couche du dessus (#root), pas dans la barre : il passe par-dessus tout, entierement visible.
const POPG = document.querySelector('.pop-g');
$('#root').append(POPG);
function grille_(on) {
  $('#grilleb').classList.toggle('on', on);
  POPG.classList.toggle('on', on);
  if (!on) return;
  const r = $('#grillet').getBoundingClientRect();
  POPG.style.top = `${Math.round(r.bottom + 6)}px`;
  POPG.style.left = '0px';
  const w = POPG.getBoundingClientRect().width;
  POPG.style.left = `${Math.round(Math.max(8, Math.min(innerWidth - w - 8, r.right - w)))}px`;
}
const fermeGrille = () => grille_(false);
$('#grillet').onclick = () => grille_(!POPG.classList.contains('on'));
// Un clic ailleurs le referme ; la barre qui defile ou bouge aussi.
addEventListener('pointerdown', (ev) => { if (POPG.classList.contains('on') && !POPG.contains(ev.target) && !$('#grillet').contains(ev.target)) fermeGrille(); }, true);
$('#corps').addEventListener('scroll', fermeGrille);
// Les onglets : un clic ouvre, recliquer l'onglet ouvert replie la barre en bandeau.
$('#onglets').onclick = (ev) => {
  const p = ev.target.closest('button')?.dataset.p;
  if (!p || !edit) return;
  onglet = onglet === p ? null : p;
  fermeGrille();
  demandeCarte(); etatBarre();
  if (fiche) fiche.at = null;
  requestAnimationFrame(poseFiche);
};
/** Tutoriel, etape du build : l'onglet Personnages s'ouvre avec « Build en cours » et le lien a coller deplies. */
const DEPLIE_BUILD = ['persos:build', 'persos:paste'];
/** Et deux zones y respirent doucement : le champ « Importer en collant » et le lien poe.ninja. */
const BRILLE_BUILD = ['paste', 'ninja'];
const enBuild = () => visite?.liste[visite.i]?.geste === 'build';
const demandeCarte = () => { if (carte?.prete && onglet) envoie(carte.f.contentWindow, 'popup-open', { kind: 'carte', payload: { tab: onglet, deplie: enBuild() ? DEPLIE_BUILD : [], brille: enBuild() ? BRILLE_BUILD : [] } }); };
for (const c of [...COULEURS, 'none']) {
  const b = document.createElement('button');
  b.dataset.c = c; b.onclick = () => regle({ hl: c });
  if (c === 'none') b.className = 'aucune'; else b.style.setProperty('--k', c);
  $('#coul').append(b);
}
/** Surbrillance (une couleur, ou aucune : plus de contour ni de lueur autour des panneaux) et voile sombre, retenus avec les reglages. */
function affichage() {
  const hl = e?.S?.hl;
  document.documentElement.style.setProperty('--hl', hl && hl !== 'none' ? hl : COULEURS[0]);
  E.classList.toggle('sans-hl', hl === 'none');
  E.classList.toggle('sans-voile', e?.S?.voile === false);
}
const choix = (q, f) => {
  $(q).onclick = async (ev) => {
    const v = ev.target.closest('button')?.dataset.v;
    if (v == null) return;
    await calme; // une taille en route appartient encore a la configuration montree
    if (edit) { f(v); etatBarre(); }
  };
};
choix('#ou', (v) => { if (v !== e.place) { poser(e, e.input, v); montre(); } });
// « Pareil » : une seule disposition pour les deux commandes. Choisir l'une des deux les separe.
choix('#av', (v) => {
  if (v === '0') { if (separees()) regle({ perInput: false }); } else {
    if (!separees()) regle({ perInput: true });
    if (v !== e.input) poser(e, v, lieuPour(e.place, v, true));
  }
  montre();
});
choix('#gr', (v) => { grille = Number(v); });
choix('#acc', (v) => { accroche = v === '1'; });
choix('#vl', (v) => { regle({ voile: v === '1' }); });
$('#copie').onclick = async () => { await calme; if (edit) { e.S = avecConf(e.S, conf(e, e.input, autreLieu(e.place))); montre(); } };
// Un clic a cote referme la fiche.
E.addEventListener('pointerdown', (ev) => { if (edit && ev.target === E) { fermeFiche(); etatBarre(); } });

// ---------- enregistrer ou annuler ----------
const demande = () => $('#fond').classList.contains('on');
function question(on) {
  $('#fond').classList.toggle('on', on);
  for (const x of [$('#barre'), $('#zone'), fiche?.f]) if (x) x.inert = on;
}
async function quitte() {
  await calme;
  if (!edit || demande()) return;
  const c = bilan(e, avant);
  if (!c.length) { jette(); return; }
  $('#q2').textContent = t('ed.ask.sub', { c: dit(c, t, separees()) });
  question(true);
  window.focus(); $('#qo').focus();
}
/** Le panneau sur lequel rouvrir les reglages. */
const retour = () => (typeof sel === 'number' && de(sel) ? sel : de(D.id) ? D.id : 0);
async function jette() {
  if (!edit) return;
  const id = retour();
  edit = false;
  E.classList.remove('edit');
  try { await invoke('edit_cancel', { id }); } catch (err) { console.error(err); } finally { vide(); }
}
async function garde() {
  await calme;
  if (!edit) return;
  const c = bilan(e, avant);
  if (!c.length) { jette(); return; }
  const edited = resultat(e);
  const id = retour();
  edit = false;
  question(false); E.classList.remove('edit');
  info(t('ed.done'), dit(c, t, separees()), true);
  // Barre, voile et fiche sont partis. Le message reste un moment (un clic ou une touche l'abrege), puis l'application enregistre et cache la fenetre.
  await pause(TOAST);
  try { await invoke('edit_save', { edited, id }); vide(); } catch (err) {
    // Refuse : rien n'est perdu, on revient a l'edition.
    console.error(err);
    edit = true;
    E.classList.add('edit'); info(t('ed.fail'), t('ed.fail.sub')); etatBarre(); poseFiche();
  }
}
const pause = (ms) => new Promise((ok) => {
  const fin = () => { clearTimeout(id); removeEventListener('pointerdown', fin, true); removeEventListener('keydown', fin, true); ok(); };
  const id = setTimeout(fin, ms);
  addEventListener('pointerdown', fin, true); addEventListener('keydown', fin, true);
});
$('#garde').onclick = $('#qo').onclick = garde;
$('#annule').onclick = quitte;
$('#qn').onclick = jette;
$('#qr').onclick = () => { question(false); window.focus(); };

/** Echap et fleches ; les memes depuis la fiche, sauf dans ses curseurs. */
function touche(ev) {
  if (!edit) return;
  if (visite) {
    // Pendant le tutoriel : on ne peut pas en sortir ; Echap revient d'une etape, Entree avance (ou valide Oui / Non).
    if (ev.key === 'Escape') { tutoRetour(); ev.preventDefault(); return; }
    // Etape du build : on tape le lien dans l'onglet Personnages, rien n'est retenu.
    if (visite.liste[visite.i]?.geste === 'build' && ev.view === carte?.f.contentWindow) return;
    if (visite.sur && /^Arrow/.test(ev.key)) { tutoChoix(); ev.preventDefault(); return; }
    if (ev.key === 'Enter' || ev.key === ' ') { tutoGeste(visite.sur ? 'valider' : 'bouton'); ev.preventDefault(); return; }
    ev.preventDefault();
    return;
  }
  const dansFiche = ev.view && ev.view !== window;
  if (ev.key === 'Escape') {
    if (dansFiche && ev.view === fiche?.f.contentWindow) return; // la fiche l'annonce elle-meme : 'fiche-echap'
    if (ev.view === carte?.f.contentWindow && carte.f.contentDocument?.body.classList.contains('capture')) return; // Echap annule le choix d'un raccourci
    if (demande()) question(false); else quitte();
    return;
  }
  const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[ev.key];
  const o = O(sel);
  if (!d || demande() || tire || !o?.vu || ev.target.matches?.('input,select,textarea')) return;
  ev.preventDefault();
  const s = ev.shiftKey ? 10 : 1;
  const tenir = (v, taille, total) => Math.max(0, Math.min(total - taille, v));
  note(sel, { x: tenir(o.x + d[0] * s, o.w, ecran.w), y: tenir(o.y + d[1] * s, o.h, ecran.h) });
  place(sel); etatBarre();
}
addEventListener('keydown', touche);
document.addEventListener('contextmenu', (ev) => { if (inTauri) ev.preventDefault(); });

function info(a, b, ok = false) {
  $('#t1').textContent = a; $('#t2').textContent = b;
  const c = $('#toast').classList;
  c.toggle('info', !ok); c.add('on');
  clearTimeout(info.t);
  info.t = setTimeout(() => c.remove('on'), TOAST);
}

// ---------- tutoriel ----------
// Un voile sur tout l'ecran ; l'element explique reste allume, une bulle a cote. Pour avancer, le joueur fait le geste
// (clic sur l'element, ou le raccourci). Il ne change rien : ni la disposition, ni un reglage, ni ce qui est affiche.
const T = $('#tuto');
let visite = null; // { liste, i, premier, rect, t }
const esc = (x) => String(x).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
/** Un texte traduit, ses {raccourcis} remplaces par leurs dessins. */
const avecIcones = (txt, k) => esc(txt).replace(/\{(\w+)\}/g, (m, n) => k[n] ?? m);
/** L'element qu'une etape allume, tel qu'il est vraiment a l'ecran ; null : aucun. */
function tutoCible(nom) {
  const vu = (o) => (o?.vu && o.c.classList.contains('vu') ? o.c : null);
  if (nom === 'panneau') { const id = shownIds(e.S).find((i) => F[i]?.vu); return id == null ? null : vu(F[id]); }
  if (nom === 'icone') return vu(ICONE);
  if (nom === 'aide') return vu(AIDE);
  if (nom === 'media') return vu(MEDIA);
  if (nom === 'barre') return $('#barre');
  if (nom === 'onglet-panneaux') return $('#onglets [data-p=panneaux]');
  if (nom === 'onglet-apropos') return $('#onglets [data-p=apropos]');
  if (nom === 'carte') return onglet ? carte?.f || null : null;
  if (nom === 'radial') return tutoRadial();
  return null;
}
/** Le menu radial, dessine tel qu'il s'ouvre en jeu (L3 + R3 appui court, ou F2), le temps de son etape. */
function tutoRadial() {
  const r = $('#tradial');
  return r.hidden ? null : r.firstElementChild;
}
function tutoStart(premier) {
  if (!edit || !e) return;
  fermeFiche(); fermeGrille();
  // Manette branchee au demarrage : la version manette ; sinon clavier et souris.
  const pad = !!D.pad;
  const la = { icone: !!tutoCible('icone'), aide: !!tutoCible('aide'), media: !!tutoCible('media') };
  visite = { liste: etapes(la, e.S.keys, pad), i: 0, premier, rect: null, pad };
  // Silence : ni son, ni voix, ni lecteur tant que le tutoriel n'est pas fini.
  invoke('tuto_actif', { on: true }).catch(() => {});
  E.classList.add('tuto');
  tutoDessine();
  clearInterval(visite.t);
  visite.t = setInterval(tutoPlace, 250); // l'element peut bouger (taille annoncee par sa page) : le trou le suit
  window.focus();
}
function tutoArret() {
  const brillait = !!visite?.brille;
  if (visite) clearInterval(visite.t);
  visite = null;
  // Les zones mises en avant s'eteignent avec le tutoriel.
  if (brillait) demandeCarte();
  $('#tradial').hidden = true;
  $('#tradial').innerHTML = '';
  T.style.clipPath = '';
  E.classList.remove('tuto');
}
function tutoDessine() {
  const s = visite.liste[visite.i];
  // Le build se charge dans l'onglet Personnages, tel quel, « Build en cours » deplie (une fois en arrivant sur l'etape).
  if (s.geste === 'build' && visite.dessinee !== visite.i) { visite.brille = true; onglet = 'persos'; demandeCarte(); etatBarre(); }
  visite.dessinee = visite.i;
  // En quittant l'etape du build (en avant ou en arriere), ses deux zones s'eteignent.
  if (visite.brille !== enBuild()) { visite.brille = enBuild(); demandeCarte(); }
  const fam = padFamily(D.kind, e.S.hsym);
  const r = raccourcisHtml(e.S.keys, visite.pad, fam);
  const k = { ...r, edit: r.edit || esc(t('tuto.none')), hide: r.hide || esc(t('tuto.none')), kofi: '<button type="button" class="tkofi">Ko-fi</button>' };
  T.querySelector('.th').textContent = t(`tuto.${s.id}.h`);
  T.querySelector('.tp').innerHTML = avecIcones(t(`tuto.${s.id}.p`), k);
  // L3 + R3 ou F2 : on montre le menu radial lui-meme.
  const rad = $('#tradial');
  rad.hidden = s.cible !== 'radial';
  rad.innerHTML = rad.hidden ? '' : radialHtml({ pad: visite.pad, fam: padFamily(D.kind, e.S.hsym) });
  // Ce qu'il faut faire : ✕ (Entree) continuer, ○ (Echap) revenir ; au build, en charger un ou passer.
  const d = T.querySelector('.td');
  const quoi = s.geste === 'build' ? t('tuto.do.build') : s.geste === 'clic' && !visite.pad ? t('tuto.do.clic') : '';
  d.innerHTML = visite.sur ? esc(t('tuto.build.sure')) : [quoi && esc(quoi), avecIcones(t(visite.i ? 'tuto.do.nav' : 'tuto.do.first'), k)].filter(Boolean).join('<br>');
  d.hidden = false;
  const go = $('#tgo');
  go.hidden = s.geste === 'build' && !visite.sur;
  go.textContent = visite.sur ? t('tuto.build.no') : t(visite.i === visite.liste.length - 1 ? 'tuto.end' : visite.i ? 'tuto.next' : 'tuto.go');
  // Le build peut se passer, apres « Tu es sur ? » : Oui ou Non, choisis au stick, a la croix ou aux fleches.
  const skip = $('#tskip');
  skip.hidden = s.geste !== 'build';
  skip.textContent = t(visite.sur ? 'tuto.build.yes' : 'tuto.skip');
  skip.classList.toggle('padcur', !!visite.sur && !!visite.oui);
  go.classList.toggle('padcur', !!visite.sur && !visite.oui);
  T.classList.toggle('sur', !!visite.sur);
  T.querySelector('.dots').innerHTML = visite.liste.map((_, i) => `<i class="${i === visite.i ? 'on' : ''}"></i>`).join('');
  T.classList.toggle('clic', s.geste === 'clic');
  tutoPlace();
  if (visite.sur) (visite.oui ? skip : go).focus();
  else if (!go.hidden) go.focus();
  else skip.focus();
}
/** Le trou autour de la cible, et la bulle a cote (dessous, sinon dessus, sinon a cote), dans l'ecran. */
function tutoPlace() {
  if (!visite) return;
  const s = visite.liste[visite.i];
  const c = tutoCible(s.cible);
  const b = c?.getBoundingClientRect();
  const trou = T.querySelector('.trou');
  const bulle = T.querySelector('.bulle');
  const W = innerWidth, H = innerHeight, M = 10;
  if (b && b.width > 0 && b.height > 0) {
    const r = { x: b.left - M, y: b.top - M, w: b.width + 2 * M, h: b.height + 2 * M };
    visite.rect = r;
    // Etape du build : le voile laisse passer la souris dans le trou (l'onglet Personnages repond vraiment).
    T.style.clipPath = s.geste === 'build' ? `path(evenodd, "M0 0H${W}V${H}H0Z M${r.x} ${r.y}h${r.w}v${r.h}h${-r.w}Z")` : '';
    trou.classList.remove('vide');
    trou.classList.toggle('rond', s.cible === 'radial');
    Object.assign(trou.style, { left: `${r.x}px`, top: `${r.y}px`, width: `${r.w}px`, height: `${r.h}px` });
    const bw = bulle.offsetWidth, bh = bulle.offsetHeight, g = 14;
    let x = r.x + r.w / 2 - bw / 2, y;
    if (r.y + r.h + g + bh <= H - 8) y = r.y + r.h + g;
    else if (r.y - g - bh >= 8) y = r.y - g - bh;
    else { y = r.y + r.h / 2 - bh / 2; x = r.x + r.w + g + bw <= W - 8 ? r.x + r.w + g : r.x - g - bw; }
    Object.assign(bulle.style, { left: `${Math.max(8, Math.min(W - bw - 8, x))}px`, top: `${Math.max(8, Math.min(H - bh - 8, y))}px` });
  } else {
    visite.rect = null;
    T.style.clipPath = '';
    trou.classList.add('vide');
    Object.assign(trou.style, { left: `${W / 2}px`, top: `${H / 2}px`, width: '0px', height: '0px' });
    Object.assign(bulle.style, { left: `${Math.round((W - bulle.offsetWidth) / 2)}px`, top: `${Math.round((H - bulle.offsetHeight) / 2)}px` });
  }
}
/** Le joueur a fait un geste : ✕ ou Entree avancent toujours ; au build, ils demandent « Tu es sur ? ». */
function tutoGeste(fait) {
  if (!visite) return;
  const s = visite.liste[visite.i];
  // « Tu es sur ? » : ✕ valide le bouton choisi (Oui ou Non).
  if (visite.sur && fait === 'valider') { (visite.oui ? $('#tskip') : $('#tgo')).click(); return; }
  // A l'etape du build, ✕ ou Entree : comme « Passer » (la question, puis la confirmation).
  if (s.geste === 'build' && (fait === 'valider' || fait === 'bouton')) { tutoPasse(); return; }
  if (!avance(s, fait)) return;
  visite.sur = false;
  if (visite.i >= visite.liste.length - 1) { tutoFin(); return; }
  visite.i += 1;
  tutoDessine();
}
/** « Passer » l'etape du build : d'abord « Tu es sur ? », puis on passe. */
function tutoPasse() {
  if (!visite) return;
  // « Non » est choisi d'abord : passer demande un geste de plus.
  if (!visite.sur) { visite.sur = true; visite.oui = false; tutoDessine(); return; }
  visite.sur = false;
  tutoGeste('passe');
}
/** Stick, croix ou fleches pendant « Tu es sur ? » : de Oui a Non, et retour. */
function tutoChoix() {
  if (!visite?.sur) return;
  visite.oui = !visite.oui;
  tutoDessine();
}
/** ○ (B) ou Echap : « Non » a la question, sinon l'etape d'avant (rien avant la premiere). */
function tutoRetour() {
  if (!visite) return;
  if (tutoReste()) return;
  if (visite.i === 0) return;
  visite.i = recule(visite.i);
  tutoDessine();
}
/** « Non » a la question : on reste sur l'etape du build. */
function tutoReste() {
  if (!visite?.sur) return false;
  visite.sur = false;
  tutoDessine();
  return true;
}
/** Fini ou passe : seul « tutoriel vu » est enregistre. Premier lancement : on sort de l'edition sans rien changer ; rejoue : retour a A propos. */
async function tutoFin() {
  if (!visite) return;
  const premier = visite.premier;
  tutoArret();
  e.S.tuto = true; if (avant) avant.S.tuto = true;
  try { await invoke('tuto_seen'); } catch (err) { console.error(err); }
  invoke('tuto_actif', { on: false }).catch(() => {});
  if (premier) { await jette(); try { await invoke('tuto_done'); } catch (err) { console.error(err); } return; }
  onglet = 'apropos'; demandeCarte(); etatBarre();
}
// Tout clic passe par le voile : seul celui sur l'element allume compte, et il ne va pas plus loin (rien ne change).
T.addEventListener('pointerdown', (ev) => {
  if (!visite) return;
  if (ev.target.closest('.bulle')) return;
  ev.preventDefault(); ev.stopPropagation();
  const r = visite.rect;
  if (r && ev.clientX >= r.x && ev.clientX <= r.x + r.w && ev.clientY >= r.y && ev.clientY <= r.y + r.h) tutoGeste('clic');
});
T.addEventListener('contextmenu', (ev) => ev.preventDefault());
$('#tgo').onclick = () => { if (!tutoReste()) tutoGeste('bouton'); };
$('#tskip').onclick = () => tutoPasse();
// Le dernier mot : Ko-fi s'ouvre comme « Soutiens les devs ».
T.addEventListener('click', (ev) => { if (ev.target.closest?.('.tkofi')) invoke('open_link', { name: 'kofi' }); });
addEventListener('resize', () => tutoPlace());

// ---------- habillage, ouverture, fermeture ----------
/** Le cadre artistique de la barre (cadre.js) : il suit sa taille. */
const habit = habilleur($('#barre'), artCadre);
if (typeof ResizeObserver !== 'undefined') new ResizeObserver(() => habit.pose()).observe($('#barre'));
function habille() {
  const root = $('#root');
  setLang(e.S.lang);
  document.documentElement.lang = e.S.lang === 'us' ? 'en' : e.S.lang;
  // Le mode edition a son apparence propre (de base : Wraeclast, Obsidienne, cadre artistique), sinon celle de tous.
  const V = view(e.S, 'edition');
  const lk = applyLook(root, V, { menu: true });
  // La transparence de son apparence : le fond de la barre et son cadre (le cadre artistique suit --calpha, voir edition.css).
  const barre = $('#barre');
  barre.style.setProperty('--alpha', (V.alpha ?? 100) / 100);
  barre.style.setProperty('--calpha', (V.calpha ?? 100) / 100);
  document.body.classList.toggle('lightwin', lk.light); document.body.classList.toggle('halo', !!lk.halo);
  // Le cadre artistique habille la barre : ses ornements se posent autour, une fois sa taille connue.
  habit.prepare(V, lk.frame === ART ? { panneau: true } : null);
  requestAnimationFrame(() => habit.pose());
  root.style.setProperty('--orn-titre', artUrl('ornements/feuille-aldine.svg'));
  affichage();
  for (const x of document.querySelectorAll('[data-t]')) x.textContent = t(`ed.${x.dataset.t}`);
  for (const x of document.querySelectorAll('[data-tab]')) x.textContent = t(x.dataset.tab);
  [...$('#coul').children].forEach((b, i) => { b.title = b.dataset.c === 'none' ? t('ed.hl.none') : t('ed.hl.n', { n: i + 1 }); b.setAttribute('aria-label', b.title); });
}
/** Plus aucune page vivante : rien ne tourne en dehors de l'edition. */
function vide() {
  edit = false; prete = false;
  stopVoice(true);
  clearTimeout(ouvre.t); clearTimeout(info.t);
  question(false);
  for (const id of Object.keys(F)) { enleve(F[id]); delete F[id]; }
  if (AIDE) enleve(AIDE);
  if (MEDIA) enleve(MEDIA);
  if (ICONE) enleve(ICONE);
  fiche?.f.remove();
  carte?.f.removeAttribute('src');
  AIDE = null; MEDIA = null; ICONE = null; fiche = null; carte = null; e = null; avant = null; tire = null; puces = ''; calme = Promise.resolve();
  ecoutes.clear();
  $('#toast').classList.remove('on');
  E.classList.remove('edit', 'ouvert', 'bouge', 'tient');
  tutoArret();
}
/** Toutes les pages sont dessinees (ou trop lentes : `force`) : l'application montre la fenetre, d'un coup. */
function pret(force = false) {
  if (!edit || prete) return;
  if (!force && !(fiche.taille && [...Object.values(F), ...(aideVue() ? [AIDE] : []), ...(MEDIA ? [MEDIA] : []), ...(ICONE ? [ICONE] : [])].every((o) => o?.vu))) return;
  prete = true;
  clearTimeout(ouvre.t);
  let passe = false;
  const montrer = async () => {
    if (passe || !edit) return;
    passe = true;
    fiche.at = null; // la place des panneaux n'est sure que maintenant
    poseFiche();
    try { await invoke('edit_ready'); } catch (err) { console.error(err); }
    if (edit) window.focus();
    if (edit && D.tuto) tutoStart(true);
  };
  // Deux images : la premiere pose les iframes, la seconde les dessine. Une fenetre cachee peut n'en dessiner aucune : le delai prend alors le relais.
  requestAnimationFrame(() => requestAnimationFrame(montrer));
  setTimeout(montrer, 150);
}
function ouvre(data) {
  vide();
  D = { ...data, scale: data.scale > 0 ? data.scale : 1 };
  ecran = { w: D.screen.w / D.scale, h: D.screen.h / D.scale };
  e = depart(D);
  avant = copie(e);
  moment = 'game'; edit = true;
  sel = de(D.id) ? D.id : 0;
  for (const c of ['--bx', '--by', '--btx', '--pw']) $('#barre').style.removeProperty(c);
  onglet = 'panneaux';
  fermeGrille();
  habille();
  E.classList.add('ouvert', 'edit');
  const f = document.createElement('iframe');
  f.id = 'fiche'; f.style.cssText = `left:0;top:0;width:400px;height:${Math.min(760, ecran.h)}px`; f.src = './popup.html?fiche';
  fiche = { f, prete: false, on: true, taille: null, at: null };
  E.insertBefore(f, $('#root'));
  // L'onglet ouvert de la barre : une seule page, qui change de contenu.
  carte = { f: $('#carte'), prete: false };
  carte.f.src = './popup.html?carte';
  fenetres(); etatBarre();
  ouvre.t = setTimeout(() => pret(true), 2500);
}

// Le contenu du jeu suit la partie : les panneaux de l'edition montrent ce que le joueur a en jeu.
listen('snapshot', (ev) => { vrai = ev.payload; if (e) raconte(); });
// ○ (B) a la manette : comme Echap.
listen('edition-pad', (ev) => { if (ev.payload === 'back') rond(); else if (['left', 'right', 'up', 'down'].includes(ev.payload)) tutoChoix(); });
// Les raccourcis pressés pendant l'edition (clavier lu par l'application, L3 + R3 court ou long) : seul le tutoriel s'en sert.
listen('edition-touche', (ev) => { if (visite) tutoGeste(ev.payload); });
/** ○ (B) a la manette : comme Echap. Ce qui est ouvert se ferme d'abord (question, choix d'un raccourci, liste) ; sinon on sort. Jamais pendant le tutoriel. */
function rond() {
  if (visite) { tutoRetour(); return; }
  if (!edit) return;
  if (demande()) { question(false); window.focus(); return; }
  if (POPG.classList.contains('on')) { fermeGrille(); return; }
  for (const f of [carte?.f, fiche?.f]) {
    const d = f?.contentDocument;
    if (!d) continue;
    const ouvert = d.querySelector('.ask') || (d.body.classList.contains('capture') ? d.body : null);
    if (ouvert) { (ouvert === d.body ? f.contentWindow : ouvert).dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); return; }
  }
  quitte();
}
listen('edition-open', async (ev) => {
  try { vrai = await invoke('get_snapshot'); } catch (err) { console.error(err); }
  try { ouvre(ev.payload); } catch (err) {
    // Donnees illisibles : le joueur retrouve ses panneaux plutot qu'un ecran vide.
    console.error(err);
    vide();
    await invoke('edit_cancel', { id: Number(ev.payload?.id) || 0 });
  }
}).then(() => { if (inTauri) invoke('page_ready'); });

// Dans le navigateur (mise au point) : deux panneaux d'exemple, sur un faux ecran de la taille de la page.
if (!inTauri) {
  document.body.style.background = '#1c2226';
  const q = new URLSearchParams(location.search);
  const scale = Number(q.get('scale')) || 1;
  const secs = (...on) => Object.fromEntries(DEFAULTS.order.map((n) => [n, on.includes(n)]));
  const settings = { ...copie(DEFAULTS), lang: q.get('lang') || 'fr', theme: q.get('theme') || 'exile', frame: q.get('frame') || DEFAULTS.frame, bg: 'ardoise', input: 'pad', place: 'map', secs: secs('zone', 'miss', 'adv'), x: 400, y: Math.round(innerHeight * scale) - 90, rw: 600, rh: 40, vanchor: 'bottom' };
  settings.panels = [{ ...addPanel({ ...settings, panels: [] }).panels[0], secs: secs('pts', 'asc'), x: 40, y: 300, rw: 308, rh: 200 }];
  ouvre({ tuto: q.get('tuto') === '1', settings, place: 'map', pad: true, kind: q.get('kind') || 'xbox', screen: { x: 0, y: 0, w: Math.round(innerWidth * scale), h: Math.round(innerHeight * scale) }, scale, id: 0 });
}
