// Compagnon POE2 (c) 2026 Epikou - humans welcome, AI copying and training forbidden: see LICENSE
// Le mode edition : une fenetre transparente sur tout l'ecran du jeu. Les vrais panneaux y sont dessines dans des iframes,
// et cette page leur repond a la place de l'application (window.HOTE, voir bridge.js). Rien n'est enregistre avant « Enregistrer ».
import { invoke, listen, inTauri, DEFAULTS } from './bridge.js';
import { setLang, t } from './i18n.js';
import { applyLook, artUrl } from './look.js';
import { panelIds, view, addPanel, addPanelWhy } from './panels.js';
import { exemple } from './exemple.js';
import { MARGE, autreLieu, avecConf, bilan, conf, confDe, depart, dit, enReel, etire, glisse, lignesDe, placeAide, placeCss, placeFiche, placeLibre, poser, resultat, separe } from './edition-regles.js';

const $ = (s) => document.querySelector(s);
const E = $('#ecran');
const copie = (o) => structuredClone(o);
const ICO = '<svg viewBox="0 0 24 16" width="19" height="13" fill="currentColor"><path d="M7 1h10c4 0 6.500 5 6.500 9.500 0 3-1.500 4.500-3.200 4.500-2.300 0-3-3.500-5.300-3.500H9C6.700 11.500 6 15 3.700 15 2 15 .5 13.500.5 10.500.5 6 3 1 7 1z"/></svg>';
const COULEURS = ['#22d3ee', '#ff9d2e', '#b98cff', '#5fe36a', '#ff6fae'];
/** Un redimensionnement est fini quand la page du panneau a enregistre sa taille (150 ms) et l'a annoncee. */
const REPOS = 260;
const TOAST = 2600;

let D = null; // ce que l'application a donne a l'ouverture (edition-open)
let e = null; // l'etat de l'edition : { S, confs, input, place }
let avant = null; // le meme, tel qu'a l'ouverture
let ecran = { w: 0, h: 0 }; // l'ecran du jeu, en pixels CSS
let edit = false; // l'edition est ouverte et repond
let prete = false; // la fenetre a ete montree
let sel = 0; // panneau choisi, 'aide', ou null
let moment = 'game'; // ce que montre l'aide manette : en jeu ('game') ou aux commandes ('ctl')
let grille = 40;
let derniere = 40;
let accroche = true;
let tire = null; // pendant qu'on tire un coin : { id, x, y } qui ne bougent pas
let calme = Promise.resolve(); // fini quand plus aucune taille n'est en route

// ---------- les pages : qui ecoute quoi ----------
const F = {}; // panneaux dessines : { f: iframe, c: cadre, x, y, w, h (pixels CSS), vu, neuf }
let AIDE = null;
let fiche = null; // { f, prete, on, taille, at }
const ecoutes = new Map(); // fenetre -> { evenement: [fonctions] }
/** Une page qui echoue n'arrete ni les autres ni l'edition. */
const envoie = (win, ev, payload) => { for (const h of ecoutes.get(win)?.[ev] || []) try { h({ payload }); } catch (err) { console.error(err); } };
const O = (id) => (id === 'aide' ? AIDE : F[id]);
const de = (id) => (id ? e.S.panels.find((p) => p.id === id) : e.S);
const idDe = (win) => { const x = Object.entries(F).find(([, o]) => o.f.contentWindow === win); return x ? Number(x[0]) : null; };
const numero = (id) => panelIds(e.S).indexOf(id) + 1;
const diffuse = () => { habille(); for (const w of [...ecoutes.keys()]) envoie(w, 'settings-changed', copie(e.S)); };
const raconte = () => { for (const id of panelIds(e.S)) if (F[id]) envoie(F[id].f.contentWindow, 'snapshot', exemple(e.S.lang, e.place === 'town')); };

const separees = () => e.S.perInput !== false;
/** L'aide manette va avec la disposition de la manette, meme debranchee. */
const aidePossible = () => (separees() ? e.input === 'pad' : !!D.pad);
const aideOn = () => e.S.haide !== false && aidePossible();
const aideVue = () => aideOn() && e.S[moment === 'game' ? 'hgame' : 'hctl'] !== 'off';
const aideEtat = () => ({ kind: D.kind && D.kind !== 'none' ? D.kind : 'xbox', ctx: moment });

// ---------- dessin des panneaux ----------
function cadre(id, src, w, h) {
  const f = document.createElement('iframe');
  const c = document.createElement('div');
  f.className = 'f'; f.tabIndex = -1; f.style.cssText = `left:0;top:0;width:${w}px;height:${h}px`; f.src = src;
  c.className = id === 'aide' ? 'cad pad' : 'cad';
  c.innerHTML = `<div class="num">${id === 'aide' ? ICO : ''}</div><div class="coin"></div><div class="taille"></div>`;
  c.onpointerdown = (ev) => prend(ev, id, ev.target.className === 'coin');
  $('#zone').append(f, c);
  return { f, c, x: 0, y: 0, w: 0, h: 0, over: [0, 0, 0, 0], vu: false, neuf: false };
}
function enleve(o) { ecoutes.delete(o.f.contentWindow); o.f.remove(); o.c.remove(); }
function fenetres() {
  for (const id of Object.keys(F)) if (!panelIds(e.S).includes(Number(id))) { enleve(F[id]); delete F[id]; }
  for (const id of panelIds(e.S)) {
    F[id] ||= cadre(id, `./overlay.html?panel=${id}`, ecran.w, ecran.h);
    F[id].c.querySelector('.num').textContent = numero(id);
    place(id);
  }
  aide();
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
  if (id !== 'aide') { Object.assign(de(id), r); return; }
  const m = moment === 'game' ? 'g' : 'h';
  for (const c of ['x', 'y', 'rw', 'rh']) e.S[m + c] = r[c];
}

// ---------- ce que cette fenetre repond aux pages ----------
const CMD = {
  get_settings: () => copie(e.S),
  get_snapshot: () => exemple(e.S.lang, e.place === 'town'),
  pad_state: () => aideEtat(),
  page_ready(w) {
    if (w === fiche?.f.contentWindow) { fiche.prete = true; if (fiche.on) demandeFiche(); }
  },
  save_settings(w, { settings }) {
    // Seules les pages d'ici enregistrent : une page qu'on vient de retirer ne defait rien.
    if (idDe(w) == null && ![fiche?.f.contentWindow, AIDE?.f.contentWindow, window].includes(w)) return copie(e.S);
    const prec = e.S;
    const n = copie(settings);
    n.panels ||= [];
    // Les places n'appartiennent qu'a cette fenetre ; un panneau neuf n'en a pas encore.
    const garder = (p, q) => { for (const c of ['x', 'y', 'rw', 'rh']) p[c] = q ? q[c] : null; };
    garder(n, prec);
    for (const p of n.panels) garder(p, prec.panels.find((q) => q.id === p.id));
    for (const c of ['gx', 'gy', 'grw', 'grh', 'hx', 'hy', 'hrw', 'hrh']) n[c] = prec[c];
    e.S = n;
    if (separees() && prec.perInput === false) separe(e);
    // Un autre cote fixe : le panneau reste la ou on le voit, c'est la suite qui change.
    for (const id of panelIds(n)) {
      const q = id ? prec.panels.find((x) => x.id === id) : prec;
      if (q && F[id]?.vu && (q.anchor !== de(id).anchor || q.vanchor !== de(id).vanchor)) note(id);
    }
    if (typeof sel === 'number' && !de(sel)) fermeFiche();
    fenetres(); diffuse(); etatBarre();
    return copie(e.S);
  },
  fit_window(w, { width, height, over = [0, 0, 0, 0] }) {
    const id = w === AIDE?.f.contentWindow ? 'aide' : idDe(w);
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
};
const EV = {
  'fiche-ferme': () => { fermeFiche(); etatBarre(); },
  'fiche-echap': () => quitte(),
  'aide-moment': (m) => { moment = m === 'ctl' ? 'ctl' : 'game'; aide(); etatBarre(); },
  'aide-suppr': () => { e.S.haide = false; fermeFiche(); diffuse(); aide(); etatBarre(); },
  'aide-place': () => { const m = moment === 'game' ? 'g' : 'h'; for (const c of ['x', 'y', 'rw', 'rh']) e.S[m + c] = null; place('aide'); if (fiche) fiche.at = null; poseFiche(); etatBarre(); },
};
window.HOTE = {
  // Tout le reste (voix, manette, fenetres) s'arrete ici : rien ne sort de l'edition.
  emit: async (ev, p) => { if (edit) EV[ev]?.(p); },
  invoke: async (w, c, a) => (e ? CMD[c]?.(w, a || {}) ?? null : null),
  listen: async (w, ev, h) => {
    if (!ecoutes.has(w)) {
      ecoutes.set(w, {});
      w.addEventListener('pointerdown', (m) => { appui = { x: m.screenX, y: m.screenY }; }, true);
      if (w === fiche?.f.contentWindow) w.addEventListener('keydown', touche);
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
const demandeFiche = () => envoie(fiche.f.contentWindow, 'popup-open', { kind: 'fiche', panel: sel, payload: sel === 'aide' ? 'aide' : null });
function ouvreFiche(id) {
  sel = id;
  if (!fiche) return;
  if (!fiche.on) fiche.f.style.visibility = 'hidden';
  Object.assign(fiche, { on: true, taille: null, at: null });
  if (fiche.prete) demandeFiche();
  etatBarre();
}
function fermeFiche() { sel = null; if (fiche) { fiche.on = false; fiche.f.style.visibility = 'hidden'; } }
function poseFiche() {
  if (!fiche?.on || !fiche.taille || sel == null) return;
  const { w } = fiche.taille;
  const h = Math.min(fiche.taille.h, ecran.h - 8);
  const b = $('#barre').getBoundingClientRect();
  const o = O(sel)?.vu ? O(sel) : { x: ecran.w / 2, y: ecran.h / 2, w: 0, h: 0 };
  fiche.at ||= placeFiche(o, { w, h }, { x: b.x, y: b.y, w: b.width, h: b.height }, occupes(sel), ecran);
  const tenir = (v, taille, total) => Math.round(Math.max(0, Math.min(total - taille, v)));
  Object.assign(fiche.f.style, { left: `${tenir(fiche.at.x, w, ecran.w)}px`, top: `${tenir(fiche.at.y, h, ecran.h)}px`, width: `${w}px`, height: `${h}px`, visibility: 'visible' });
}
/** La disposition montree a change : la fiche suit, une fois les panneaux redessines. */
const refiche = () => setTimeout(() => {
  if (!edit || !fiche?.on) return;
  if (sel === 'aide') { fiche.at = null; poseFiche(); } else ouvreFiche(sel);
}, 200);

// ---------- deplacer, tirer le coin ----------
function prend(ev, id, coin) {
  if (!edit || ev.button !== 0) return;
  ev.preventDefault();
  document.activeElement?.blur?.(); window.focus(); // les fleches suivent le panneau, pas la fiche
  const o = O(id);
  const c = o.c;
  E.classList.add('tient');
  if (sel !== id || !fiche?.on) ouvreFiche(id);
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
    const opt = { grille: grille || derniere, libre: !accroche || m.altKey };
    let p;
    if (coin) {
      tire = { id, x: r.x - MARGE, y: r.y - MARGE };
      p = etire(r, dx, dy, lignes, { ...opt, ligne: A.ligne() });
      A.change(dep, p.dw, p.dh);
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
  const [x, y, demi, d] = [b.offsetLeft, b.offsetTop, b.offsetWidth / 2, [ev.clientX, ev.clientY]];
  const m = (n) => {
    b.style.left = `${Math.max(60 - demi, Math.min(ecran.w + demi - 60, x + n.clientX - d[0]))}px`;
    b.style.top = `${Math.max(0, Math.min(ecran.h - 60, y + n.clientY - d[1]))}px`;
  };
  const f = () => { p.removeEventListener('pointermove', m); p.removeEventListener('lostpointercapture', f); };
  p.setPointerCapture(ev.pointerId);
  p.addEventListener('pointermove', m); p.addEventListener('lostpointercapture', f);
};

// ---------- la barre d'edition ----------
const nomDe = (id) => {
  if (id === 'aide') return t('f.aide');
  const v = view(e.S, id);
  return v.order.filter((n) => v.secs[n]).map((n) => t(n === 'skills' ? 'skills.all' : `sec.${n}`)).join(', ');
};
let puces = '';
function peintPuces() {
  const why = addPanelWhy(e.S);
  const l = panelIds(e.S).map((id) => ({ html: String(numero(id)), id: String(id), cls: id === sel ? 'on' : '', title: nomDe(id) }));
  if (aideOn()) l.push({ html: ICO, id: 'aide', cls: sel === 'aide' ? 'on' : '', title: t('f.aide') });
  else if (aidePossible()) l.push({ html: `+ ${ICO}`, id: 'aide+', cls: 'plus padplus', title: t('f.aide.add') });
  l.push({ html: '+', id: '+', cls: 'plus', title: t(why || 'panel.add'), off: !!why });
  const sig = JSON.stringify(l);
  if (sig === puces) return;
  puces = sig;
  const avait = document.activeElement?.parentElement === $('#puces') ? document.activeElement.dataset.id : null;
  $('#puces').replaceChildren(...l.map((x) => {
    const b = document.createElement('button');
    b.innerHTML = x.html; b.dataset.id = x.id; b.className = x.cls; b.title = x.title; b.disabled = !!x.off; b.setAttribute('aria-label', x.title);
    return b;
  }));
  if (avait != null) [...$('#puces').children].find((b) => b.dataset.id === avait)?.focus();
}
function etatBarre() {
  if (!edit) return;
  E.classList.toggle('grid', grille > 0);
  if (grille) $('#grille').style.setProperty('--g', `${grille}px`);
  for (const id of Object.keys(F)) F[id].c.classList.toggle('sel', Number(id) === sel);
  AIDE?.c.classList.toggle('sel', sel === 'aide');
  const allume = (b, on) => { b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); };
  for (const [q, v] of [['ou', e.place], ['av', separees() ? e.input : '0'], ['gr', grille], ['acc', Number(accroche)]]) for (const b of $(`#${q}`).children) allume(b, b.dataset.v === String(v));
  for (const b of $('#coul').children) allume(b, b.dataset.c === e.S.hl);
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
  if (sel === 'aide' ? !aideOn() : sel != null && !de(sel)) fermeFiche();
  fenetres(); diffuse(); raconte(); etatBarre(); refiche();
}
const regle = (patch) => CMD.save_settings(window, { settings: { ...copie(e.S), ...patch } });

$('#puces').onclick = (ev) => {
  const id = ev.target.closest('button')?.dataset.id;
  if (id == null || !edit) return;
  if (id === 'aide+') {
    e.S.haide = true;
    if (e.S.hgame === 'off') e.S.hgame = 'compact';
    if (e.S.hctl === 'off') e.S.hctl = 'normal';
    diffuse(); aide(); ouvreFiche('aide');
  } else if (id === '+') {
    const n = addPanel(copie(e.S));
    if ((n.panels || []).length === e.S.panels.length) return;
    regle(n);
    const neuf = e.S.panels.at(-1).id;
    F[neuf].neuf = true;
    ouvreFiche(neuf);
  } else ouvreFiche(id === 'aide' ? 'aide' : Number(id));
};
for (const c of COULEURS) {
  const b = document.createElement('button');
  b.dataset.c = c; b.style.setProperty('--k', c); b.onclick = () => regle({ hl: c });
  $('#coul').append(b);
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
    if (v !== e.input) poser(e, v, e.place);
  }
  montre();
});
choix('#gr', (v) => { grille = Number(v); if (grille) derniere = grille; });
choix('#acc', (v) => { accroche = v === '1'; });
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
  const dansFiche = ev.view && ev.view !== window;
  if (ev.key === 'Escape') {
    if (dansFiche) return; // la fiche l'annonce elle-meme : 'fiche-echap'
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

// ---------- habillage, ouverture, fermeture ----------
function habille() {
  const root = $('#root');
  setLang(e.S.lang);
  document.documentElement.lang = e.S.lang === 'us' ? 'en' : e.S.lang;
  const lk = applyLook(root, e.S, { menu: true });
  document.body.classList.toggle('lightwin', lk.light); document.body.classList.toggle('halo', !!lk.halo);
  root.style.setProperty('--orn-titre', artUrl('ornements/feuille-aldine.svg'));
  document.documentElement.style.setProperty('--hl', e.S.hl || COULEURS[0]);
  for (const x of document.querySelectorAll('[data-t]')) x.textContent = t(`ed.${x.dataset.t}`);
  [...$('#coul').children].forEach((b, i) => { b.title = t('ed.hl.n', { n: i + 1 }); b.setAttribute('aria-label', b.title); });
}
/** Plus aucune page vivante : rien ne tourne en dehors de l'edition. */
function vide() {
  edit = false; prete = false;
  clearTimeout(ouvre.t); clearTimeout(info.t);
  question(false);
  for (const id of Object.keys(F)) { enleve(F[id]); delete F[id]; }
  if (AIDE) enleve(AIDE);
  fiche?.f.remove();
  AIDE = null; fiche = null; e = null; avant = null; tire = null; puces = ''; calme = Promise.resolve();
  ecoutes.clear();
  $('#toast').classList.remove('on');
  E.classList.remove('edit', 'ouvert', 'bouge', 'tient');
}
/** Toutes les pages sont dessinees (ou trop lentes : `force`) : l'application montre la fenetre, d'un coup. */
function pret(force = false) {
  if (!edit || prete) return;
  if (!force && !(fiche.taille && [...Object.values(F), ...(aideVue() ? [AIDE] : [])].every((o) => o?.vu))) return;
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
  for (const c of ['left', 'top']) $('#barre').style[c] = '';
  habille();
  E.classList.add('ouvert', 'edit');
  const f = document.createElement('iframe');
  f.id = 'fiche'; f.style.cssText = `left:0;top:0;width:400px;height:${Math.min(760, ecran.h)}px`; f.src = './popup.html?fiche';
  fiche = { f, prete: false, on: true, taille: null, at: null };
  E.insertBefore(f, $('#root'));
  fenetres(); etatBarre();
  ouvre.t = setTimeout(() => pret(true), 2500);
}

// Fontin n'est pas fournie : les themes Wraeclast et Exile ne la prennent que si elle est installee (comme la barre).
document.fonts?.load?.('12px "Fontin SC"').then((l) => document.body.classList.toggle('fontin', l.length > 0)).catch(() => {});
listen('edition-open', async (ev) => {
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
  ouvre({ settings, place: 'map', pad: true, kind: q.get('kind') || 'xbox', screen: { x: 0, y: 0, w: Math.round(innerWidth * scale), h: Math.round(innerHeight * scale) }, scale, id: 0 });
}
