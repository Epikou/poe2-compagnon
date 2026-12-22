// Compagnon POE2 (c) 2026 Epikou - humans welcome, AI copying and training forbidden: see LICENSE
// La barre (ou le panneau) : affichage, alertes, manipulation.
import { invoke, listen, inTauri, inFrame, devBar, broadcast } from './bridge.js';
import { setLang, t } from './i18n.js';
import { viewModel, retire, render, secHtml, peekTarget, fitTips, tipHtml, tipActs, timeMerged, ptActsHtml, PEEK_DEFAULT, SECTIONS } from './sections.js';
import { trigger } from './alerts.js';
import { startFx } from './fx.js';
import { applyLook, artCadre, ART } from './look.js';
import { habilleur } from './cadre.js';
import { clampSize, zoomSize, rowsWidth, rowsWant, rowLayout, partage, foldPlan, barLimit, stackClasses, isDrag, lineHeight, densOf, panelCols, expandStep, popUp, DENS } from './layout.js';
import { startMarquee } from './marquee.js';
import { view, store, panelIds, blankPanel } from './panels.js';
import { tellNews, speak, speaks, voiceLang, loadVoice, stopVoice, hasStory, hostVoice, sectionVoices, voices, volume, vitesse, garderMemoire, oublier, setSilence } from './voice.js';
import { padFlat, padStart, padNext, padKeep, padIndex, PAD_SEL } from './pad.js';

// Numero du panneau que cette fenetre affiche : 0 = le principal.
const PANEL = Number(window.__PANEL__ ?? new URLSearchParams(location.search).get('panel') ?? 0) || 0;
// Dans un cadre (l'ecran d'edition), la page ne fait que montrer : ni voix automatique, ni son, ni memoire des voix.
const CADRE = inFrame;
// Une seule page joue la voix, sinon les lectures se superposent.
const PARLE = PANEL === 0 && !CADRE;
// Les panneaux sont toujours verrouilles en jeu : on les deplace et on les redimensionne dans le mode edition.
const FIXE = !CADRE;
let ALL = null; // tous les reglages ; C n'en est que la vue de ce panneau

const B = document.body;
const win = document.getElementById('win');
const secs = document.getElementById('secs');
const handle = document.getElementById('handle');
const pbar = document.getElementById('pbar');
const ptitle = pbar.querySelector('.pt');
const numero = document.getElementById('numero');
/** Fenetre gardee prete pour l'autre endroit (ville ou map) : cachee, elle attend son tour sans rien annoncer. */
const enAttente = () => !!ALL && !panelIds(ALL).includes(PANEL);
const sec = (n) => secs.querySelector(`[data-sec=${n}]`);
const RESIZABLE = ['zone', 'miss', 'build', 'pts', 'asc', 'adv', 'lore'];

let C = null; // reglages
let snap = null; // dernier etat recu
let vm = null;
let demo = null; // etat d'exemple, le temps de montrer un panneau vide
let hiddenTips = 0;
let nowUntil = 0; // fin de la mise en avant du palier atteint
let popup = null; // 'menu' | 'story' | 'bubble' | 'tuto' | null
let ex = { sec: null, pinned: false, auto: false }; // section depliee (voir expandStep) ; jamais enregistre
let fresh = false; // un chapitre du recit vient d'arriver et n'a pas encore ete lu
const dens = () => densOf(C?.dens);

const fx = startFx(document.getElementById('fx'), () => C || { fx: false });

// ---------- cadre artistique ----------
const habit = habilleur(win, artCadre);
let artH = 0; // ce que ses marges ajoutent a la hauteur
let over = [0, 0, 0, 0]; // ce que ses ornements depassent : une marge transparente autour de la fenetre
/** Les marges du contenu, avant la mise en page. Une fenetre reduite a sa roue n'a pas de cadre. */
function cadrePrepare(rien) {
  const line = C.mode === 'line';
  const texte = dens() === 'full' ? 2.25 : 1.3; // hauteur du texte d'une ligne, en tailles de texte
  artH = habit.prepare(C, win.dataset.frame === ART && !rien ? { panneau: !line, serre: dens() === 'compact', jeu: line ? (lineHeight(C.fs, dens()) - C.fs * texte) / 2 : 0 } : null);
}
/** Les pieces, une fois la taille connue ; la fenetre native suit ce qui depasse. */
function cadrePose() {
  const o = habit.pose();
  if (String(o) === String(over)) return;
  over = o;
  document.getElementById('desk').style.padding = o.map((v) => `${v + 4}px`).slice(1).concat(`${o[0] + 4}px`).join(' ');
  fit();
}

// ---------- reglages ----------
let saveTimer;
function save() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => invoke('save_settings', { settings: store(ALL, PANEL, C) }), 150);
}

function apply() {
  setLang(C.lang);
  const line = C.mode === 'line';
  B.classList.toggle('line', line);
  // Verticale : en barre, les parties l'une sous l'autre et le texte passe a la ligne (rien n'est coupe).
  B.classList.toggle('vert', line && C.disp === 'v');
  const stack = stackClasses(C);
  for (const k in stack) B.classList.toggle(k, stack[k]);
  for (const d of DENS) B.classList.toggle(`d-${d}`, d === dens());
  B.classList.toggle('lup', popUp(C));
  B.classList.toggle('scroll', !!C.scroll);
  B.classList.toggle('cols', !line && panelCols(C.pw, C.fs) > 1);
  pbar.title = t('d.grip');
  // Theme, texture, cadre, ornements, couleurs de l'utilisateur : tout vient de look.js (charte graphique).
  const lk = applyLook(win, C);
  // Fond trop transparent, ou teinte de ton moyen sur laquelle aucun texte n'atteint 7:1 : un halo rend la lisibilite.
  win.classList.toggle('halo', C.alpha < 85 || lk.halo);
  for (const k in C.secs) B.classList.toggle(`off-${k}`, !C.secs[k]);
  C.order.forEach((n) => { const e = sec(n); if (e) secs.appendChild(e); });
  const st = win.style;
  st.setProperty('--fs', `${C.fs}px`);
  st.setProperty('--lh', `${lineHeight(C.fs, dens())}px`);
  st.setProperty('--alpha', C.alpha / 100);
  st.setProperty('--calpha', (C.calpha ?? 100) / 100);
  st.setProperty('--balpha', (C.balpha ?? 100) / 100);
  // surbrillance « aucune » : la couleur d'origine pour le numero, plus de cadre lumineux autour du panneau
  st.setProperty('--hl', C.hl && C.hl !== 'none' ? C.hl : '#22d3ee');
  B.classList.toggle('sans-hl', C.hl === 'none');
  st.setProperty('--pw', `${C.pw}px`);
  st.setProperty('--ph', C.ph ? `${C.ph}px` : 'none');
  B.classList.toggle('no-icons', !C.icons);
  B.classList.toggle('no-details', !C.details);
  B.classList.toggle('gamecolors', !!C.gamecolors);
  B.classList.toggle('locked', FIXE);
  B.classList.toggle('lightwin', lk.light);
  B.classList.toggle('fx-none', !C.fx);
  B.classList.toggle('fx-ambient', C.fx && C.ambient);
  B.classList.toggle('fx-trans', C.fx && C.trans);
  B.classList.toggle('fx-pulse', C.fx && C.pulse);
  foldSig = '';
  sec('zone').classList.toggle('mini', line && C.w.zone > 0 && C.w.zone < C.fs * 4.2);
  handle.title = t('handle.title');
  draw();
  fx.init();
}

let SAY = {}; // ce qui peut s'ecouter dans ce panneau
let VOIX = { playing: false, id: null };
/** Seul le bouton de ce qui parle passe en pause. */
function paintVoice() {
  for (const b of win.querySelectorAll('.vplay')) {
    const on = VOIX.playing && !!SAY[b.dataset.v]?.all.includes(VOIX.id);
    b.classList.toggle('on', on); b.title = t(on ? 'voix.pause' : 'voix.play');
  }
}
function draw() {
  if (!C || !snap) return;
  vm = retire(viewModel(demo || snap, C, { fresh }));
  if (ex.sec && (vm.message || sec(ex.sec).classList.contains('empty') || C.secs[ex.sec] === false)) ex = { sec: null, pinned: false, auto: false };
  vm.say = SAY = sectionVoices(demo || snap, C, voices()); // avant planFold : les boutons lecture prennent de la place
  cadrePrepare(B.classList.contains('rien'));
  planFold();
  userWidths(true);
  hiddenTips = render(win, vm, C, { now: Date.now() < nowUntil, open: ex.sec, pinned: ex.pinned, fold });
  // Sous un cadre a grands coins, le bandeau du panneau porte un titre : l'acte en cours, sinon le nom du compagnon.
  // Rien a montrer : le panneau s'efface entierement, roue comprise (le principal aussi), sauf quand on le regle.
  const rien = !vm.message && !win.classList.contains('town') && !SECTIONS.some((n) => C.secs[n] !== false && !sec(n).classList.contains('empty'));
  if (B.classList.contains('rien') !== rien) { B.classList.toggle('rien', rien); cadrePrepare(rien); foldSig = ''; if (!rien) planFold(); }
  const blank = blankPanel({ nothing: rien, message: !!vm.message, panel: PANEL, settings: C, inFrame: CADRE, focused: B.classList.contains('pfocus') });
  if (B.classList.contains('blank') !== blank) { B.classList.toggle('blank', blank); fit(); }
  ptitle.textContent = vm.zone?.act != null ? t('pbar.act', { act: vm.zone.act }) : t('pbar.title');
  layoutRows();
  partItems();
  paintVoice();
  markLeads();
  resetMarquee();
  padReport();
  cadrePose();
}

/** Barre : la premiere section visible de chaque ligne ne porte pas de separateur (rien a separer a sa gauche). */
function markLeads() {
  const all = [...secs.querySelectorAll('.sec')];
  if (C.mode !== 'line') { for (const e of all) e.classList.remove('lead'); return; }
  const rows = new Map();
  for (const e of all) {
    if (e.offsetParent === null) { e.classList.remove('lead'); continue; }
    const top = e.offsetTop;
    if (!rows.has(top) || e.offsetLeft < rows.get(top).offsetLeft) rows.set(top, e);
  }
  const leads = new Set(rows.values());
  for (const e of all) e.classList.toggle('lead', leads.has(e));
}

// ---------- barre : largeur, repli, partage de la place ----------
const RIGID = ['zone', 'time'];
/** Ordre de cession quand la place manque : le recit d'abord, le niveau et la zone en dernier. */
const CEDE = ['lore', 'adv', 'miss', 'build', 'pts', 'asc', 'time', 'zone'];
let fold = {}; // repli de chaque section (1 = rendu compact, 2 = icone), calcule par foldPlan
let foldSig = ''; // ce dont le repli depend : tant que rien n'a change, on ne remesure pas
let foldMin = 0; // largeur de la barre quand tout est replie (0 : elle tient dans la largeur voulue)
let tight = false; // barre a largeur automatique, bridee par la largeur de l'ecran

/** La barre ne depasse jamais la largeur disponible de l'ecran, moins une marge. */
const screenMax = () => barLimit(window.screen?.availWidth);
const shownSecs = () => [...secs.querySelectorAll('.sec')].filter((e) => e.offsetParent !== null);
/** Ce que la fenetre ajoute autour des sections : le remplissage. */
function chromeWidth() {
  const cs = getComputedStyle(secs);
  return Math.ceil(parseFloat(cs.paddingLeft || 0) + parseFloat(cs.paddingRight || 0) + win.getBoundingClientRect().width - secs.getBoundingClientRect().width);
}
/** Largeurs reglees a la main (poignee d'une section) : posees, sauf sur une section repliee. */
function userWidths(on) {
  const line = C.mode === 'line';
  for (const n of RESIZABLE) {
    const e = sec(n);
    const w = on && line && C.disp !== 'v' && !fold[n] && C.w[n];
    e.style.flex = w ? 'none' : '';
    e.style.width = w ? `${w}px` : '';
    e.style.maxWidth = w ? 'none' : '';
  }
}
/**
 * Mesure les sections visibles, hors de toute contrainte : `nat` largeur naturelle (plafonnee par section),
 * `min` plancher lisible (l'icone et cinq cadratins de texte ; une section rigide ou reduite ne cede rien), `wants` texte entier.
 */
function measure(shown, free = false) {
  B.classList.add('measure');
  const nat = shown.map((e) => Math.ceil(e.getBoundingClientRect().width) + 1);
  const min = shown.map((e, i) => {
    const body = e.querySelector('.body').getBoundingClientRect().width;
    const soft = !RIGID.includes(e.dataset.sec) && e.dataset.d !== 'compact' && !e.classList.contains('ico');
    // une astuce garde toujours sa recompense entiere : le plancher la compte, avec un peu de description
    const rw = e.querySelector('.tip .rw')?.getBoundingClientRect().width || 0;
    const n = e.querySelectorAll('.it').length || 1; // plusieurs elements cote a cote : un plancher pour chacun
    return soft ? Math.min(nat[i], Math.ceil(nat[i] - body + Math.min(body, Math.max(C.fs * 5 * n, rw + C.fs * 3.5)))) : nat[i];
  });
  let wants = nat;
  if (free) { B.classList.add('free'); wants = shown.map((e) => Math.ceil(e.getBoundingClientRect().width) + 1); }
  B.classList.remove('measure', 'free');
  return { nat, min, wants };
}

/**
 * Decide du repli de la barre (regle : foldPlan) : quand la largeur voulue — celle reglee a la main, ou a defaut celle de l'ecran —
 * ne suffit plus, les sections passent en rendu compact puis se reduisent a leur icone, la zone en dernier.
 * Les mesures se font sur la page, le temps d'un calcul ; rien n'est remesure tant que ni le contenu ni la place ne changent.
 */
function planFold() {
  const line = C.mode === 'line';
  if (!line || vm.message || C.disp === 'v') { fold = {}; foldSig = ''; foldMin = 0; tight = false; return; }
  const limit = screenMax();
  const now = Date.now() < nowUntil;
  const sig = JSON.stringify([limit, win.style.getPropertyValue('--art-x'), C.lw, C.rows, C.fs, dens(), C.icons, C.w, C.secs, C.order, C.lang, C.theme, win.dataset.police, now, Object.keys(vm.say),
    SECTIONS.map((n) => secHtml(n, vm, dens(), { line: true }).html), vm.pts ? ptActsHtml(vm.pts) : '']);
  if (sig === foldSig) return;
  foldSig = sig;
  const rows = Math.max(1, C.rows || 1);
  const at = (level) => {
    render(win, vm, C, { now, fold: Object.fromEntries(SECTIONS.map((n) => [n, level])) });
    return measure(shownSecs());
  };
  fold = {};
  foldMin = 0;
  userWidths(true);
  const m0 = at(0);
  const names = shownSecs().map((e) => e.dataset.sec);
  const chrome = chromeWidth();
  tight = !C.lw && rowsWidth(m0.nat, rows) + chrome + 2 > limit;
  const avail = Math.min(C.lw || Infinity, limit) - chrome - 1;
  if (!names.length || (!C.lw && !tight) || rowsWidth(m0.min, rows) <= avail) return;
  userWidths(false);
  const m1 = at(1);
  const m2 = at(2);
  const order = CEDE.filter((n) => names.includes(n)).map((n) => names.indexOf(n));
  const p = foldPlan(names.map((_, i) => [m0.min[i], m1.nat[i], m2.nat[i]]), { avail, rows, order });
  fold = Object.fromEntries(names.map((n, i) => [n, p.levels[i]]));
  foldMin = p.fits ? 0 : p.min + chrome + 2;
}

/**
 * Format ligne, barre elargie a la main, sur plusieurs lignes ou bridee par l'ecran : les sections se partagent toute la largeur
 * en proportion de leur contenu, sur le nombre de lignes voulu (calcul : rowLayout).
 * Barre simple a largeur automatique : rien a faire, la feuille de style suffit.
 */
function layoutRows() {
  const line = C.mode === 'line';
  const multi = line && C.rows > 1;
  const all = [...secs.querySelectorAll('.sec')];
  const limit = screenMax();
  const spread = line && !vm.message && C.disp !== 'v' && (multi || C.lw > 0 || tight);
  B.classList.toggle('wide', line && (C.lw > 0 || tight));
  win.style.minWidth = line && foldMin ? `${foldMin}px` : '';
  win.style.setProperty('--fold', win.style.minWidth || '0px');
  win.style.width = line && C.lw ? `${Math.min(C.lw, limit)}px` : '';
  // Verticale, cran normal : chaque chose a ne pas rater sur sa ligne, avec sa recompense ; rien n'est cache.
  if (line && C.disp === 'v') {
    const miss = sec('miss');
    if (miss.dataset.d === 'normal' && !miss.classList.contains('ico') && vm.miss.items.length > 0) {
      const b = miss.querySelector('.body'); b._h = null;
      b.innerHTML = vm.miss.items.map((x) => `<div class="tip">${tipHtml(x)}${tipActs(x, vm.miss.undo && x === vm.miss.items[0])}</div>`).join('');
      const more = miss.querySelector('.more'); if (more) more.textContent = '';
      hiddenTips = 0;
    }
  }
  if (!spread) { for (const e of all) if (!(line && C.disp !== 'v' && C.w[e.dataset.sec] && !fold[e.dataset.sec])) e.style.flex = ''; return; }
  // Cran normal : les astuces sont mesurees entieres, c'est la largeur trouvee qui decidera combien en montrer.
  const miss = sec('miss');
  const tips = miss.dataset.d === 'normal' && !miss.classList.contains('ico') && vm.miss.items.length > 0;
  if (tips) { const b = miss.querySelector('.body'); b._h = null; b.innerHTML = vm.miss.items.map((x) => `<span class="tip">${tipHtml(x)}${tipActs(x, vm.miss.undo && x === vm.miss.items[0])}</span>`).join(' &nbsp;·&nbsp; '); }
  const shown = all.filter((e) => e.offsetParent !== null);
  // largeurs naturelles (plafonnees par section), planchers, et largeurs du texte entier
  const { nat: widths, min: mins, wants } = measure(shown, true);
  // largeur automatique : celle de la ligne la plus longue, texte entier (sans changer le rangement), dans la limite de l'ecran
  if (!C.lw) win.style.width = `${Math.min((multi ? rowsWant(widths, wants, C.rows) : rowsWidth(widths, 1)) + chromeWidth() + 2, limit)}px`;
  const cs = getComputedStyle(secs);
  const avail = secs.clientWidth - parseFloat(cs.paddingLeft || 0) - parseFloat(cs.paddingRight || 0);
  // Une section reduite a son icone garde sa largeur, comme celles que le joueur a reglees a la main.
  const fixed = shown.map((e) => (!!C.w[e.dataset.sec] && !fold[e.dataset.sec]) || e.classList.contains('ico'));
  const rigid = shown.map((e) => RIGID.includes(e.dataset.sec) || e.dataset.d === 'compact');
  const bases = rowLayout(widths, { rows: multi ? C.rows : 1, avail, wants, fixed, rigid, mins, icons: shown.map((e) => e.classList.contains('ico')) });
  // La base decide du retour a la ligne ; l'etirement ne fait que combler le dernier pixel.
  shown.forEach((e, i) => { if (bases[i] !== null) e.style.flex = `${Math.max(1, Math.round(bases[i]))} 1 ${bases[i]}px`; });
  if (tips) hiddenTips = fitTips(win, vm, !!C.scroll);
}

/** A ne pas rater, en barre etendue : chaque element prend la part que le joueur lui a donnee (sinon, sa taille et le reste partage). */
function partItems() {
  const its = [...sec('miss').querySelectorAll('.it')];
  const parts = partage(C.w, its.length);
  its.forEach((e, i) => { e.style.flex = parts ? `${parts[i]} 1 0px` : ''; });
}

// ---------- texte trop long : defilement doux ----------
let hovering = false;
win.addEventListener('mouseenter', () => { hovering = true; });
win.addEventListener('mouseleave', () => { hovering = false; });
const resetMarquee = startMarquee(
  // En barre : chaque texte coupe (au cran etendu, chacune des deux lignes) ; en panneau : la colonne entiere.
  () => (C?.mode === 'line' && C.disp === 'v' ? []
    : C?.mode === 'line'
    ? [...secs.querySelectorAll(`.sec:not(.empty):not(.ico)${C.scroll ? '' : '[data-sec=miss][data-d=full]'} .body`)].flatMap((b) => { const ls = [...b.querySelectorAll('.l1,.l2')]; return (ls.length ? ls : [b]).map((el) => ({ el, axis: 'x' })); })
    : [{ el: secs, axis: 'y', sign: C?.pdir === 'up' ? -1 : 1 }]),
  // A ne pas rater, en barre etendue : le texte coupe defile toujours, meme sans l'option.
  () => (!!C?.scroll || C?.mode === 'line') && !hovering && !dragCb && (!popup || popup === 'menu' || popup === 'tuto'),
);

// ---------- taille de la fenetre native : toujours celle du contenu ----------
let fitQueued = false;
function fit() {
  // Tant que rien n'est dessine, la fenetre garde sa place : c'est le contenu qui donne sa taille.
  if (fitQueued || !C || !snap) return;
  fitQueued = true;
  requestAnimationFrame(() => {
    fitQueued = false;
    const r = document.getElementById('desk').getBoundingClientRect();
    invoke('fit_window', { width: Math.ceil(r.width), height: Math.ceil(r.height), over });
  });
}
// On ne redessine que si la taille a vraiment change : redessiner remet le defilement au debut.
let lastSize = '';
function onResize() {
  const r = win.getBoundingClientRect();
  const m = sec('miss').getBoundingClientRect();
  const size = `${Math.round(r.width)}x${Math.round(r.height)}/${Math.round(m.width)}`;
  if (size === lastSize) return;
  lastSize = size;
  fit();
  if (C?.mode === 'line') draw(); else if (C) cadrePose();
}
new ResizeObserver(onResize).observe(win);
new ResizeObserver(onResize).observe(sec('miss'));

// ---------- fenetre annexe : menu, recit, bulle ----------
function rectOf(el) {
  const r = el.getBoundingClientRect();
  return { x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) };
}
/** Hors de l'application (mise au point dans un navigateur) : la bulle native est remplacee par un simple calque. */
function devBubble(a, w, html) {
  let el = document.getElementById('devpop');
  if (html == null) { el?.remove(); return; }
  if (!el) { el = document.createElement('div'); el.id = 'devpop'; document.body.appendChild(el); }
  const up = popUp(C) && w.y > 200;
  el.style.cssText = `position:fixed;left:${a.x}px;${up ? `bottom:${window.innerHeight - w.y + 6}px` : `top:${w.y + w.h + 6}px`};width:max-content;min-width:16em;max-width:26em;max-height:12em;overflow:hidden;padding:8px 10px;border-radius:3px;background:#1e1510;color:#f3ead9;box-shadow:0 0 0 1px #000,0 0 0 2px #6b5230;font:500 13.5px/1.35 "Source Sans 3","Segoe UI",sans-serif;pointer-events:none`;
  el.innerHTML = html;
}
function openPopup(kind, anchorEl, payload) {
  // Un menu, le recit ou le tutoriel prennent la place de tout apercu.
  if (kind !== 'bubble' && ex.sec && C.mode === 'line') { ex = { sec: null, pinned: false, auto: false }; stopPeek(); draw(); }
  popup = kind;
  handle.classList.toggle('open', kind === 'menu');
  handle.classList.toggle('show', kind === 'tuto');
  const w = rectOf(win);
  const a = rectOf(anchorEl);
  if (over[1] || over[3]) { w.y -= 8; w.h += 16; } // la fenetre annexe s'ouvre au-dela des ornements
  if (!inTauri) devBubble(a, w, kind === 'bubble' ? payload.html : null);
  // Refuse : les reglages sont ouverts depuis un autre panneau, et ne se ferment que par le joueur.
  Promise.resolve(invoke('show_popup', { kind, anchor: { x: a.x, y: w.y, w: a.w, h: w.h }, up: popUp(C), payload: payload || null }))
    .then((shown) => { if (shown === false && popup === kind) popup = null; }).catch(() => {});
}
/** Reglages et tutoriel restent ouverts quand on touche un panneau (clic, glisser, taille) ; bulle et recit se ferment. */
const stays = () => popup === 'menu' || popup === 'tuto';
const closeLight = () => { if (!stays()) closePopup(); };
function closePopup() {
  if (!popup) return;
  if (popup === 'menu') broadcast('panel-focus', { id: null });
  popup = null;
  handle.classList.remove('open', 'show');
  if (!inTauri) devBubble(null, null, null);
  invoke('hide_popup');
}
// Reglages, onglet Panneaux : chaque panneau montre son numero ; celui qu'on choisit s'allume un moment, avec un exemple s'il est vide.
const MONTRE_MS = 2200;
let montreT = 0;
function eteindre() {
  clearTimeout(montreT);
  B.classList.remove('montre');
  demo = null;
}
function signaler(id) {
  eteindre();
  B.classList.toggle('pfocus', id != null);
  numero.textContent = ALL ? panelIds(ALL).indexOf(PANEL) + 1 : '';
  draw();
  if (id !== PANEL) return;
  B.classList.add('montre');
  montreT = setTimeout(() => { eteindre(); draw(); }, MONTRE_MS);
  const tour = montreT;
  if (B.classList.contains('rien')) {
    import('./exemple.js').then(({ exemple }) => { if (tour === montreT && B.classList.contains('montre')) { demo = exemple(C.lang, !!snap?.town); draw(); } }).catch(() => {});
  }
}
listen('panel-focus', (e) => signaler(e.payload?.id ?? null));

// ---------- manette ----------
// Mode Play (menu radial de la manette) : un bouton lecture s'allume ; le stick passe de l'un a l'autre, dans tous les panneaux ;
// le bouton de validation lance ou arrete la voix.
// Chaque panneau annonce ses boutons ('pad-list'), la fenetre principale tient le curseur ('pad-cursor').
let padOn = false;
let menuUp = false; // les reglages sont ouverts : c'est leur fenetre qui suit la manette
let padKey = null; // bouton allume dans ce panneau
const padButtons = () => {
  const seen = {};
  return [...win.querySelectorAll(PAD_SEL)].filter((e) => e.offsetParent !== null && !e.closest('.sec.ico')).map((e) => {
    const act = e.dataset.act || 'menu';
    seen[act] = (seen[act] ?? -1) + 1;
    return { el: e, key: `${act}#${seen[act]}` };
  });
};
function padReport() {
  if (!padOn) return;
  broadcast('pad-list', { id: PANEL, x: window.screenX, y: window.screenY, keys: enAttente() ? [] : padButtons().map((b) => b.key) });
  padLight();
}
function padLight() {
  for (const { el, key } of padButtons()) el.classList.toggle('padcur', padOn && !menuUp && key === padKey);
}
listen('pad-mode', (e) => {
  padOn = !!e.payload;
  padKey = null;
  if (!padOn && popup === 'menu') closePopup();
  if (PANEL === 0) padReset();
  padLight();
  padReport();
});
listen('pad-cursor', (e) => { padKey = e.payload?.id === PANEL ? e.payload.key : null; padLight(); });
listen('menu-etat', (e) => { menuUp = !!e.payload; padLight(); });
listen('pad', (e) => {
  if (e.payload !== 'ok' || !padOn || menuUp || !padKey) return;
  padButtons().find((b) => b.key === padKey)?.el.click();
});
let padLists = {};
let padCur = null;
let padT = 0;
const padReset = () => { padLists = {}; padCur = null; clearTimeout(padT); padT = 0; };
const padMoveTo = (next) => { padCur = next; broadcast('pad-cursor', next); };
if (PANEL === 0) {
  listen('pad-list', (e) => {
    if (!padOn) return;
    const before = padIndex(padFlat(padLists), padCur);
    padLists[e.payload.id] = e.payload;
    // Au debut, on laisse a chaque panneau le temps d'annoncer ses boutons avant de choisir.
    if (!padCur) { if (!padT) padT = setTimeout(() => { padT = 0; padMoveTo(padStart(padFlat(padLists))); }, 120); return; }
    const flat = padFlat(padLists);
    const next = padKeep(flat, padCur, before);
    if (next !== padCur) padMoveTo(next);
  });
  listen('pad', (e) => {
    const step = { left: -1, up: -1, right: 1, down: 1 }[e.payload];
    if (step && padOn && !menuUp) padMoveTo(padNext(padFlat(padLists), padCur, step));
  });
}
listen('popup-closed', () => {
  const was = popup;
  popup = null;
  signaler(null);
  handle.classList.remove('open', 'show');
  // La bulle fermee de l'exterieur : la section n'est plus depliee.
  if (was === 'bubble' && ex.sec && C?.mode === 'line') { ex = { sec: null, pinned: false, auto: false }; stopPeek(); draw(); }
});

// Ce que le joueur coche ou reprend : points passifs, ascendance, paliers, recompenses de quete.
const CHECKS = {
  'pt-done': ['passive', 1], 'pt-undo': ['passive', -1], 'step-done': ['build', 1], 'step-undo': ['build', -1],
  'asc-done': ['ascend', 1], 'asc-undo': ['ascend', -1], 'asc-no': ['no-ascend', 0], 'quest-done': ['quest', 1], 'quest-undo': ['quest', -1],
};
win.addEventListener('click', (e) => {
  const b = e.target.closest('[data-act]');
  if (!b) return;
  const check = CHECKS[b.dataset.act];
  if (!check) return;
  // Le bouton ne deplie ni n'epingle rien (et il peut etre redessine avant la fin du clic).
  e.stopPropagation();
  invoke('check_step', { what: check[0], delta: check[1], key: b.dataset.key || null });
}, true);

// ---------- depliage : survol = apercu du rendu etendu, clic = epingle ----------
// En panneau la section s'etend sur place (la fenetre suit le contenu) ; en barre, le detail part dans la bulle native.
const HOVER_MS = 250;
const LEAVE_MS = 150;
let hoverT = 0;
let leaveT = 0;
let peekT = 0;
function stopPeek() { clearInterval(peekT); peekT = 0; }
function story() {
  if (stays()) return;
  fresh = false;
  if (popup === 'story') { closePopup(); return; }
  if (popup) closePopup();
  openPopup('story', sec('lore'), null);
  draw();
}
/** Le detail d'une section pour la bulle : son rendu etendu, sans ce que la bulle ne sait pas afficher. */
const bubbleHtml = (name) => secHtml(name, vm, 'full', { line: false, bubble: true }).html;
function setEx(next) {
  if (next === ex || (next.sec === ex.sec && next.pinned === ex.pinned && next.auto === ex.auto)) return;
  const changed = next.sec !== ex.sec;
  ex = next;
  if (!ex.auto) stopPeek();
  if (ex.sec === 'lore') fresh = false;
  draw();
  if (C.mode !== 'line') { fit(); return; }
  if (!ex.sec) { if (popup === 'bubble') closePopup(); return; }
  if (!changed && popup === 'bubble') return;
  const html = bubbleHtml(ex.sec);
  if (html) openPopup('bubble', sec(ex.sec), { html });
}
/** Peut-on deplier maintenant ? Pas au cran etendu (tout est deja la), ni pendant un glisser, ni sous un menu. */
const canExpand = (n) => {
  if (!C || !vm || vm.message || dragCb || (popup && popup !== 'bubble')) return false;
  return n !== 'skills' && dens() !== 'full'; // les competences sont deja toutes la
};
const skrow = win.querySelector('.sktown');
for (const n of SECTIONS) {
  const e = sec(n);
  e.addEventListener('mouseenter', () => {
    clearTimeout(leaveT);
    clearTimeout(hoverT);
    if (!canExpand(n)) return;
    hoverT = setTimeout(() => { if (canExpand(n)) setEx(expandStep(ex, { type: 'hover', sec: n })); }, HOVER_MS);
  });
  e.addEventListener('mouseleave', () => {
    clearTimeout(hoverT);
    leaveT = setTimeout(() => setEx(expandStep(ex, { type: 'leave', sec: n })), LEAVE_MS);
  });
  e.addEventListener('click', (ev) => {
    if (ev.target.closest('.ptacts,.grip')) return;
    ev.stopPropagation();
    clearTimeout(hoverT);
    // Le recit : en barre et au cran etendu, le clic ouvre toute l'histoire ; en panneau, le lien est dans le detail.
    if (n === 'lore' && (ev.target.closest('[data-act=story]') || C.mode === 'line' || dens() === 'full')) { story(); return; }
    if (popup && popup !== 'bubble') closeLight();
    // Reglages ouverts : un panneau se deplie quand meme, puisque tout se passe dans sa propre fenetre.
    if (!canExpand(n) && !(n !== 'skills' && stays() && C?.mode !== 'line' && vm && !vm.message && dens() !== 'full')) return;
    setEx(expandStep(ex, { type: 'click', sec: n }));
  });
}
win.addEventListener('click', () => { if (popup === 'story') closePopup(); });

/** Depliage automatique sur un evenement du jeu : `peek` secondes, la souris sur la fenetre suspend le compte. */
function autoPeek(name) {
  if (!name || dragCb || (popup && popup !== 'bubble')) return;
  const next = expandStep(ex, { type: 'auto', sec: name });
  if (next === ex) return;
  stopPeek();
  setEx(next);
  let left = (C.peek ?? PEEK_DEFAULT) * 1000;
  peekT = setInterval(() => {
    if (hovering) return;
    left -= 100;
    if (left <= 0) { stopPeek(); setEx(expandStep(ex, { type: 'timeout' })); }
  }, 100);
}

// ---------- glisser : la souris est suivie par l'application, meme quand elle sort de la fenetre ----------
let dragCb = null;
const dpr = () => window.devicePixelRatio || 1;
listen('drag', (e) => dragCb?.move(e.payload.dx / dpr(), e.payload.dy / dpr()));
listen('drag-end', () => { const d = dragCb; dragCb = null; d?.end(); });
/** Suit un glisser commence par `e` (pointerdown). `move(dx, dy)` : ecart depuis le debut, en pixels de la page. */
function track(e, mode, move, end, el = e.currentTarget) {
  dragCb?.end();
  dragCb = { move, end };
  if (inTauri) { invoke('drag_start', { mode }).catch(() => { const d = dragCb; dragCb = null; d?.end(); }); return; }
  // Hors de l'application (mise au point dans un navigateur) : capture classique du pointeur.
  const x0 = e.screenX;
  const y0 = e.screenY;
  try { el.setPointerCapture(e.pointerId); } catch { /* sans gravite */ }
  el.onpointermove = (m) => dragCb?.move(m.screenX - x0, m.screenY - y0);
  el.onpointerup = el.onpointercancel = () => { el.onpointermove = el.onpointerup = el.onpointercancel = null; const d = dragCb; dragCb = null; d?.end(); };
}
function startMove(e, el) {
  clearTimeout(hoverT);
  // Un apercu ou un depliage automatique ne survit pas au glisser ; une section epinglee en panneau, si.
  if (!ex.pinned || C.mode === 'line') setEx({ sec: null, pinned: false, auto: false });
  closeLight();
  B.classList.add('moving');
  win.classList.add('moving');
  track(e, 'move', () => {}, () => { B.classList.remove('moving'); win.classList.remove('moving'); }, el);
}

// ---------- deplacer : on clique et on glisse, sans attendre ----------
// La roue partout, et toutes les sections dans les deux formats. Un simple clic garde son role (reglages, epingle, recit).
let moved = false;
function movable(el) {
  el.addEventListener('pointerdown', (e) => {
    if (!C || FIXE || e.button !== 0 || e.target.closest('.grip,.ptacts,.ptok,.all')) return;
    const x0 = e.screenX;
    const y0 = e.screenY;
    const stop = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', stop); };
    const move = (m) => {
      if (!isDrag(m.screenX - x0, m.screenY - y0)) return;
      stop();
      moved = true;
      startMove(e, el);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', stop);
  });
}
// Le clic qui termine un glisser n'ouvre rien.
win.addEventListener('pointerdown', () => { moved = false; }, true);
win.addEventListener('click', (e) => { if (moved) { moved = false; e.stopPropagation(); e.preventDefault(); } }, true);
movable(handle);
movable(secs);
movable(skrow);

// ---------- roue : clic = reglages, c'est-a-dire le mode edition (il sert de menu) ----------
handle.addEventListener('click', (e) => {
  e.stopPropagation();
  if (popup) closePopup();
  // Deja dans le mode edition : la fiche du panneau s'ouvre d'elle-meme.
  if (!CADRE) invoke('edit_start', { id: PANEL });
});

// ---------- panneau : la poignee fine (visible au survol) deplace toute la fenetre, sans attendre ----------
pbar.addEventListener('pointerdown', (e) => {
  if (!C || FIXE || e.button !== 0) return;
  e.preventDefault();
  startMove(e, pbar);
});

// ---------- redimensionner (aucune marque visible : seul le curseur change) ----------
const clamp = (v, a, b) => Math.max(a, Math.min(b, Math.round(v)));
function grip(g, start, move, reset) {
  g.addEventListener('click', (e) => e.stopPropagation());
  g.addEventListener('dblclick', (e) => { e.stopPropagation(); if (FIXE) return; reset(); apply(); save(); });
  g.addEventListener('pointerdown', (e) => {
    if (FIXE || e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    closeLight();
    const s = start();
    track(e, 'track', (dx, dy) => { move(s, dx, dy); apply(); }, () => save(), g);
  });
}
for (const n of RESIZABLE) {
  const e = sec(n);
  const g = document.createElement('i');
  g.className = 'grip';
  e.appendChild(g);
  grip(g, () => e.getBoundingClientRect().width, (w, dx) => { if (C.mode === 'line') C.w[n] = clamp(w + dx, n === 'zone' ? C.fs * 3.6 : 60, 1200); }, () => { delete C.w[n]; });
}
// Le trait entre deux elements « A ne pas rater » : l'un s'elargit, l'autre cede. Double-clic : partage automatique.
// (les elements sont recrees a chaque affichage : c'est leur section, elle toujours la, qui ecoute)
const missSec = sec('miss');
const trait = (e) => (C && !FIXE && e.target.closest('.isep')) || null;
missSec.addEventListener('click', (e) => { if (e.target.closest('.isep')) e.stopPropagation(); }, true);
let dernierAppui = 0; // deux appuis rapproches : le suivi de la souris cache le double-clic de la page
missSec.addEventListener('pointerdown', (e) => {
  const g = trait(e);
  if (!g || e.button !== 0) return;
  e.preventDefault();
  e.stopPropagation();
  closeLight();
  const double = e.timeStamp - dernierAppui < 400;
  dernierAppui = double ? 0 : e.timeStamp;
  if (double) { partage(C.w, missSec.querySelectorAll('.it').length, null); apply(); save(); return; }
  const i = Number(g.dataset.i);
  const tailles = [...missSec.querySelectorAll('.it')].map((x) => { const cs = getComputedStyle(x); return x.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight); });
  const deux = tailles[i - 1] + tailles[i];
  const min = Math.min(C.fs * 4, deux / 2);
  let bouge = false;
  track(e, 'track', (dx) => {
    if (!bouge && Math.abs(dx) < 2) return; // un clic ou un double-clic ne fige pas le partage
    bouge = true;
    dernierAppui = 0;
    const avant = Math.max(min, Math.min(deux - min, tailles[i - 1] + dx));
    partage(C.w, tailles.length, tailles.map((v, k) => (k === i - 1 ? avant : k === i ? deux - avant : v)));
    partItems();
  }, () => { if (bouge) { apply(); save(); } }, missSec);
});
const W = () => win.getBoundingClientRect();
function resizeTo(r, dx, dy, doW, doH) {
  // En ligne, la hauteur regle la taille du texte, partagee entre les lignes affichees.
  const rows = C.mode === 'line' ? Math.max(1, Math.round((r.height - artH) / lineHeight(C.fs, dens()))) : 1;
  const s = clampSize(C.mode, r.width + dx, r.height + dy - (C.mode === 'line' ? artH : 0), C.fs, rows, dens());
  s.w = Math.max(s.w, parseFloat(win.style.getPropertyValue('--art-min')) || 0); // les ornements gardent leur taille : la fenetre s'arrete la
  if (C.mode === 'line') { if (doW) C.lw = s.w; if (doH) C.fs = s.fs; } else { if (doW) C.pw = s.w; if (doH) C.ph = s.h; }
}
grip(win.querySelector('.grip.e'), W, (r, dx) => resizeTo(r, dx, 0, true, false), () => { C.lw = 0; C.pw = 420; });
grip(win.querySelector('.grip.s'), W, (r, dx, dy) => resizeTo(r, 0, dy, false, true), () => { C.fs = 15; C.ph = 0; });
grip(win.querySelector('.grip.se'), W, (r, dx, dy) => resizeTo(r, dx, dy, true, true), () => { C.lw = 0; C.pw = 420; C.fs = 15; C.ph = 0; });
// L'ecran d'edition, qui montre cette page dans un cadre, change la taille comme les poignees.
// Le coin zoome tout le panneau (la disposition ne change pas) ; le bord droit ne change que la largeur.
let z0 = null;
if (CADRE) {
  window.TAILLE = {
    debut: () => { z0 = { fs: C.fs, lw: C.lw, pw: C.pw, ph: C.ph, w: { ...C.w } }; return W(); },
    change: (r, dx, dy) => {
      if (!z0) return;
      const z = zoomSize(z0, r, dx, dy, { libre: C.mode !== 'line' || C.disp === 'v' });
      if (C.mode === 'line') Object.assign(C, { fs: z.fs, lw: z.lw, w: z.w }); else Object.assign(C, { fs: z.fs, pw: z.pw || C.pw, ph: z.ph });
      apply();
    },
    largeur: (r, dx) => { resizeTo(r, dx, 0, true, false); apply(); },
    fin: save,
    ligne: () => C.mode === 'line',
  };
}

// ---------- relire le recit ----------
// La fenetre principale joue la voix ; les autres panneaux lui passent la demande et recoivent l'etat.
// Protocole (voice.js, hostVoice) : 'voice-toggle', 'voice-play' { ids }, 'voice-ask' -> 'voice-state' { playing, has, id }.
listen('voice-state', (e) => { VOIX = e.payload || {}; paintVoice(); });
loadVoice().then(() => draw());
if (PARLE) { garderMemoire(); listen('voix-oubli', oublier); }
const sayVoice = PARLE ? hostVoice({ listen, broadcast, snap: () => snap, settings: () => C }) : () => {};
win.addEventListener('click', (e) => {
  const b = e.target.closest('[data-act=voice]');
  if (!b) return;
  e.stopPropagation();
  const v = SAY[b.dataset.v];
  if (!v) return;
  if (VOIX.id && v.all.includes(VOIX.id)) broadcast('voice-toggle', null);
  else broadcast('voice-play', { ids: [v.play[Math.floor(Math.random() * v.play.length)]] });
}, true);

// ---------- demarrage ----------
// Silence tant que le premier tutoriel n'est pas fini, ou qu'un tutoriel est rejoue : ni son, ni voix. Rien n'est rejoue apres.
let tutoEnCours = false;
const muet = () => !ALL?.tuto || tutoEnCours;
listen('silence', (e) => { tutoEnCours = !!e.payload; setSilence(muet()); });
let advKey = '';
let advAt = 0; // quand le conseil a change pour la derniere fois
listen('snapshot', (e) => {
  snap = e.payload;
  const k = snap?.advice ? `${snap.advice.code}:${snap.advice.n}` : '';
  if (k !== advKey) { advKey = k; advAt = Date.now(); }
  if (PARLE && C) { setSilence(muet()); tellNews(snap, C); }
  draw();
});
listen('settings-changed', (e) => {
  const before = voiceLang(C);
  ALL = e.payload;
  setSilence(muet());
  // Son dernier contenu reste en place : il revient sans clignoter.
  if (enAttente()) { padReport(); return; }
  C = view(ALL, PANEL);
  numero.textContent = panelIds(ALL).indexOf(PANEL) + 1;
  volume(C);
  vitesse(C);
  if (PARLE) {
    if (!C.voice || !speaks(C) || before !== voiceLang(C)) stopVoice();
    hasStory(snap, C).then((has) => sayVoice({ has }));
  }
  apply();
});
listen('update-available', () => handle.classList.add('dot'));
listen('alerts', (e) => {
  if (!C) return; // alerte arrivee avant les reglages (panneau tout juste cree)
  const alerts = e.payload || [];
  if (alerts.includes('palier')) {
    nowUntil = Date.now() + C.hold * 1000;
    setTimeout(draw, C.hold * 1000 + 50);
    draw();
  }
  if (alerts.includes('lore')) { fresh = true; draw(); }
  if (alerts.includes('zone')) {
    // Une nouvelle zone referme tout ce qui n'est pas epingle.
    setEx(expandStep(ex, { type: 'zone' }));
    if (popup && popup !== 'menu' && !(popup === 'bubble' && ex.pinned)) closePopup();
  }
  // Depliage automatique : une seule section, jamais par-dessus une epingle.
  const advChanged = Date.now() - advAt < 1500;
  autoPeek(peekTarget(alerts, vm, C, advChanged));
  // Une mort sans nouveau conseil : le compteur clignote une fois.
  if (alerts.includes('death') && !(advChanged || alerts.includes('advice'))) { const d = win.querySelector('.dth'); if (d) { d.classList.remove('blink'); void d.offsetWidth; d.classList.add('blink'); } }
  // La duree logee dans la ligne zone : c'est la zone qui signale la mort.
  const A = timeMerged(C) ? { ...C, secs: { ...C.secs, time: false } } : C;
  // Sons et voix : une seule fenetre les joue, sinon ils se superposent.
  setSilence(muet());
  trigger(alerts, PARLE && !muet() ? A : { ...A, svol: 0 }, win, snap?.character?.level);
  if (PARLE) speak(alerts, snap, C);
});
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { clearTimeout(hoverT); setEx(expandStep(ex, { type: 'escape' })); closePopup(); } });
document.addEventListener('contextmenu', (e) => { if (inTauri) e.preventDefault(); });

// Les polices embarquees arrivent apres le premier dessin : les largeurs sont alors a reprendre.
document.fonts?.addEventListener?.('loadingdone', () => { lastSize = ''; foldSig = ''; draw(); fit(); });

(async () => {
  devBar();
  ALL = await invoke('get_settings');
  C = view(ALL, PANEL);
  snap = await invoke('get_snapshot');
  if (PARLE) { await loadVoice(); sayVoice({ has: await hasStory(snap, C) }); } else broadcast('voice-ask', null);
  apply();
  fit();
  if (inTauri) invoke('page_ready');
})();

