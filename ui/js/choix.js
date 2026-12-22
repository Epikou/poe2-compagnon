// Compagnon POE2 (c) 2026 Epikou - humans welcome, AI copying and training forbidden: see LICENSE
// « Quel personnage joues-tu ? » : une fenetre a part, au lancement et a la connexion. Fleches ou stick, Entree ou le bouton de validation, ou un clic.
import { invoke, listen, inTauri } from './bridge.js';
import { DICTS, setLang, t } from './i18n.js';
import journal from '../i18n/journal.json';
import { esc } from './sections.js';
import { applyLook, artUrl } from './look.js';
import { FLAGS, FLAG_NAMES } from './drapeaux.js';
import { RADIAL, radialVers, radialDepart, radialHtml, radialAllume } from './radial.js';
import { padFamily } from './pad.js';

for (const l of Object.keys(DICTS)) Object.assign(DICTS[l], journal[l]);
const root = document.getElementById('root');
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
let open = false;
let mouseOnly = false; // message du plein ecran : en jeu, un bouton de manette ne doit pas y repondre
let logView = null; // « journal introuvable » : ses elements tant qu'il est affiche
let turn = 0; // chaque ouverture a son numero : une attente d'une fenetre precedente ne touche plus a rien
let buttons = [];
let at = 0;
let langView = false; // la question de la langue est affichee
let radialView = false; // le menu radial de la manette est affiche

let light = function light(i) {
  if (!buttons.length) return;
  at = (i + buttons.length) % buttons.length;
  buttons.forEach((b, k) => b.classList.toggle('padcur', k === at));
  buttons[at].scrollIntoView({ block: 'nearest' });
  if (logView) buttons[at].focus({ preventScroll: true });
};
async function choose(name) {
  if (!open) return;
  open = false;
  if (name != null) await invoke('pick_character', { name });
  invoke('pick_close');
}

async function show() {
  const mine = ++turn;
  langView = false;
  radialView = false;
  logView = null;
  mouseOnly = false;
  const C = await invoke('get_settings');
  setLang(C.lang);
  const rows = (await invoke('list_characters')) || [];
  if (mine !== turn) return;
  const lk = applyLook(root, C, { menu: true });
  document.body.classList.toggle('lightwin', lk.light);
  document.body.classList.toggle('halo', lk.halo);
  root.style.setProperty('--orn-titre', artUrl('ornements/feuille-aldine.svg'));
  root.innerHTML = '<div class="menu choix"><i class="bgl"></i><div class="tbar"><span class="tt"></span><button class="x">✕</button></div><div class="pane on"><div class="chars"></div></div></div>';
  root.querySelector('.tt').textContent = t('chars.ask');
  root.querySelector('.x').onclick = () => choose(null);
  const list = root.querySelector('.chars');
  buttons = rows.map((r) => {
    const b = el('button', 'char pickrow');
    const icon = r.icon ? `<img src="./art/classes/${esc(r.icon)}.webp" alt="" onerror="this.remove()">` : '<i class="noicon"></i>';
    const sub = [r.class, r.level ? t('chars.lvl', { n: r.level }) : '', r.build?.name || t('build.nobuild')].filter(Boolean).join(' · ');
    b.innerHTML = `<span class="cpick">${icon}<span><b>${esc(r.name)}</b><small>${esc(sub)}</small></span></span>`;
    b.onclick = () => choose(r.name);
    return b;
  });
  const other = el('button', 'char pickrow other', t('chars.other'));
  other.onclick = () => choose('');
  buttons.push(other);
  buttons.forEach((b, i) => { b.onmouseenter = () => light(i); list.appendChild(b); });
  open = true;
  light(0);
  requestAnimationFrame(() => {
    const r = root.getBoundingClientRect();
    invoke('pick_ready', { width: Math.ceil(r.width), height: Math.ceil(r.height), top: mouseOnly });
  });
}

/** Jeu en plein ecran : il se reduit des qu'une fenetre s'ouvre. Le message reste jusqu'a ce que le joueur ait change de mode. */
async function warn() {
  const mine = ++turn;
  langView = false;
  radialView = false;
  logView = null;
  mouseOnly = true;
  const C = await invoke('get_settings');
  if (mine !== turn) return;
  setLang(C.lang);
  applyLook(root, C, { menu: true });
  root.innerHTML = '<div class="menu choix"><div class="fullw" role="alert"><button class="x">✕</button><b></b><p></p><p class="go"></p><button class="act fdone"></button></div></div>';
  root.querySelector('b').textContent = t('full.title');
  root.querySelector('p').textContent = t('full.text');
  root.querySelector('p.go').textContent = t('full.go');
  const done = root.querySelector('.fdone');
  done.textContent = t('full.done');
  done.onclick = () => { open = false; invoke('fullscreen_done'); };
  root.querySelector('.x').onclick = () => choose(null);
  buttons = [done];
  open = true;
  light(0);
  requestAnimationFrame(() => {
    const r = root.getBoundingClientRect();
    invoke('pick_ready', { width: Math.ceil(r.width), height: Math.ceil(r.height), top: mouseOnly });
  });
}

// Emplacement habituel, pour montrer a quoi ressemble le chemin.
const USUAL = 'C:\\Program Files (x86)\\Steam\\steamapps\\common\\Path of Exile 2\\logs\\Client.txt';

function measure() {
  requestAnimationFrame(() => {
    if (!open) return;
    const r = root.getBoundingClientRect();
    invoke('pick_ready', { width: Math.ceil(r.width), height: Math.ceil(r.height), top: mouseOnly });
  });
}

/** Journal introuvable : detecter, ou indiquer le chemin. Memes commandes que Fichiers, en avance. */
async function askLog() {
  // Demande repetee : ce que le joueur est en train d'ecrire reste.
  if (open && logView && !logView.found) { measure(); return; }
  const mine = ++turn;
  open = false;
  logView = null;
  langView = false;
  radialView = false;
  const C = await invoke('get_settings');
  if (mine !== turn) return;
  mouseOnly = false;
  setLang(C.lang);
  const lk = applyLook(root, C, { menu: true });
  document.body.classList.toggle('lightwin', lk.light);
  document.body.classList.toggle('halo', lk.halo);
  root.style.setProperty('--orn-titre', artUrl('ornements/feuille-aldine.svg'));

  const view = { found: false, busy: false, msg: el('div', 'bmsg'), input: el('input', 'lpath') };
  const { msg, input } = view;
  input.type = 'text';
  input.spellcheck = false;
  input.placeholder = t('files.ph');
  input.value = USUAL;
  msg.setAttribute('role', 'status');
  const detect = el('button', 'act go ldetect', t('files.detect'));
  const use = el('button', 'act luse', t('files.set'));
  const later = el('button', 'act llater', t('log.later'));
  const close = el('button', 'x', '✕');
  view.use = use;
  const label = el('label', 'lfield', t('log.field'));
  label.append(input);
  const bar = el('div', 'tbar');
  bar.append(el('span', 'tt', t('log.title')), close);
  const row = el('div', 'brow');
  row.append(use, later);
  const pane = el('div', 'pane on');
  pane.append(el('p', 'ltext', t('log.text')), detect, label, row, msg);
  const box = el('div', 'menu choix journal');
  box.append(el('i', 'bgl'), bar, pane);

  // Un seul essai a la fois ; `find` rend le chemin a suivre, ou rien.
  const attempt = async (find, fail) => {
    if (view.busy || view.found) return;
    view.busy = true;
    msg.className = 'bmsg';
    msg.textContent = t('log.search');
    let ok = false;
    try {
      const path = await find();
      ok = !!path && !!(await invoke('set_log_path', { path }));
      if (ok) input.value = path;
    } catch { /* commande refusee : meme message que rien trouve */ }
    view.busy = false;
    if (logView !== view || view.found) return;
    if (ok) { logFound(); return; }
    msg.className = 'bmsg ko';
    msg.textContent = t(fail);
  };
  detect.onclick = () => attempt(() => invoke('detect_log_path'), 'log.none');
  use.onclick = () => attempt(async () => input.value.trim().replace(/^"|"$/g, '').trim(), 'log.bad');
  later.onclick = close.onclick = () => choose(null);
  input.onfocus = () => buttons.forEach((b) => b.classList.toggle('padcur', false));
  buttons = [detect, use, later];
  // Tab : le bouton qui a le focus est aussi celui que la manette commande.
  buttons.forEach((b, i) => { b.onfocus = () => { at = i; buttons.forEach((x) => x.classList.toggle('padcur', x === b)); }; });
  root.replaceChildren(box);
  logView = view;
  open = true;
  light(0);
  measure();
}

/** Journal trouve (par un bouton, ou par l'application qui cherche seule) : on le dit, puis on ferme. */
function logFound() {
  if (!open || !logView || logView.found) return;
  const mine = turn;
  logView.found = true;
  logView.msg.className = 'bmsg ok';
  logView.msg.textContent = t('log.ok');
  setTimeout(() => { if (mine === turn) choose(null); }, 1600);
}

/** Premier lancement : la langue avant tout le reste (journal, tutoriel, personnage). Fleches, Entree, ou la manette. */
async function askLang() {
  const mine = ++turn;
  logView = null;
  radialView = false;
  mouseOnly = false;
  const C = await invoke('get_settings');
  if (mine !== turn) return;
  langView = true;
  const lk = applyLook(root, C, { menu: true });
  document.body.classList.toggle('lightwin', lk.light);
  document.body.classList.toggle('halo', lk.halo);
  root.style.setProperty('--orn-titre', artUrl('ornements/feuille-aldine.svg'));
  const box = el('div', 'menu choix langue');
  const bar = el('div', 'tbar');
  const titre = el('span', 'tt');
  bar.append(titre);
  const pane = el('div', 'pane on');
  const sub = el('p', 'ltext');
  const list = el('div', 'flags langs');
  // Le titre change de langue avec le drapeau allume : chacun lit la question dans la sienne.
  const dire = (k) => { setLang(k); titre.textContent = t('lang.ask'); sub.textContent = t('lang.sub'); };
  buttons = ['fr', 'us', 'es'].map((k, i) => {
    const b = el('button', 'pickrow');
    b.innerHTML = `${FLAGS[k]}<span>${esc(FLAG_NAMES[k])}</span>`;
    b.onclick = async () => { if (!open) return; open = false; langView = false; await invoke('lang_pick', { lang: k }); };
    b.onmouseenter = () => light(i);
    b.onfocus = () => dire(k);
    list.append(b);
    return b;
  });
  pane.append(sub, list);
  box.append(el('i', 'bgl'), bar, pane);
  root.replaceChildren(box);
  open = true;
  const first = Math.max(0, ['fr', 'us', 'es'].indexOf(C.lang));
  light(first);
  dire(['fr', 'us', 'es'][first]);
  measure();
}
const lightLang = light;
light = (i) => { lightLang(i); if (langView && buttons[at]) { setLang(['fr', 'us', 'es'][at]); root.querySelector('.tt').textContent = t('lang.ask'); root.querySelector('.ltext').textContent = t('lang.sub'); } };

/** Le menu radial (L3 + R3 appui court, ou F2) : quatre choix en anneau, la selection sur « Mode edition ».
 * Stick, croix ou fleches visent ; ✕ ou Entree valide ; ○ ou Echap ferme et rend la main au jeu. Un clic sur un segment le choisit.
 * `e.payload` : { hidden : le compagnon est masque, pad : ouvert a la manette }. */
let radialCache = false;
async function radial(e) {
  const mine = ++turn;
  logView = null;
  langView = false;
  mouseOnly = false;
  const [C, p] = await Promise.all([invoke('get_settings'), invoke('pad_state').catch(() => null)]);
  if (mine !== turn) return;
  radialView = true;
  radialCache = !!e?.payload?.hidden;
  setLang(C.lang);
  const lk = applyLook(root, C, { menu: true });
  document.body.classList.toggle('lightwin', lk.light);
  document.body.classList.toggle('halo', lk.halo);
  root.style.setProperty('--hl', C.hl && C.hl !== 'none' ? C.hl : '#22d3ee');
  const pad = e?.payload?.pad ?? (location.search.includes('clavier') ? false : true);
  at = radialDepart();
  root.innerHTML = radialHtml({ sel: at, cache: radialCache, pad, fam: padFamily(p?.kind, C.hsym) });
  const box = root.firstElementChild;
  buttons = [...box.querySelectorAll('.rseg')];
  buttons.forEach((g, i) => {
    g.addEventListener('mouseenter', () => light(i));
    g.addEventListener('click', () => { light(i); radialChoisit(); });
  });
  // Un clic au centre (ou a cote des segments) ferme, comme ○.
  box.addEventListener('click', (ev) => { if (!ev.target.closest('.rseg')) choose(null); });
  open = true;
  measure();
}
/** Le choix vise : « Merci » ouvre la page Ko-fi (comme « Soutiens les devs ») ; tout choix ferme le menu. */
function radialChoisit() {
  if (!open || !radialView) return;
  const what = RADIAL[at]?.id;
  open = false;
  radialView = false;
  if (what === 'kofi') invoke('open_link', { name: 'kofi' });
  invoke('radial_pick', { what });
}
const lightRadial = light;
light = (i) => { if (radialView) { at = (i + buttons.length) % buttons.length; radialAllume(root, at, radialCache); return; } lightRadial(i); };

const STEP = { up: -1, left: -1, down: 1, right: 1 };
Promise.all([listen('pick-open', show), listen('full-open', warn), listen('log-open', askLog), listen('log-found', logFound), listen('lang-open', askLang), listen('radial-open', radial)]).then(() => { if (inTauri) invoke('page_ready'); });
// F2 (ou L3 + R3) rappuye : le menu radial se referme, la main revient au jeu.
listen('radial-close', () => { if (radialView) { open = false; radialView = false; } });
listen('pick-pad', (e) => {
  if (!open || mouseOnly) return;
  if (radialView) { if (e.payload === 'back') choose(null); else if (STEP[e.payload]) light(radialVers(at, e.payload)); else if (e.payload === 'ok') radialChoisit(); return; }
  if (STEP[e.payload]) light(at + STEP[e.payload]);
  else if (e.payload === 'ok') buttons[at]?.click();
  else if (e.payload === 'back' && !langView) choose(null);
});
document.addEventListener('keydown', (e) => {
  if (logView) {
    const typing = e.target === logView.input;
    if (typing && e.key === 'Enter') { e.preventDefault(); logView.use.click(); return; }
    if (typing && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) return;
    if (typing && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) { e.preventDefault(); light(e.key === 'ArrowUp' ? 0 : 1); return; }
    if (e.key === 'Enter' && e.target?.tagName === 'BUTTON') return;
  }
  if (radialView) {
    const dir = { ArrowUp: 'up', ArrowLeft: 'left', ArrowDown: 'down', ArrowRight: 'right' }[e.key];
    if (dir) { e.preventDefault(); light(radialVers(at, dir)); } else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); radialChoisit(); } else if (e.key === 'Escape') choose(null);
    return;
  }
  const key = { ArrowUp: -1, ArrowLeft: -1, ArrowDown: 1, ArrowRight: 1 }[e.key];
  if (key) { e.preventDefault(); light(at + key); } else if (e.key === 'Enter') { e.preventDefault(); buttons[at]?.click(); } else if (e.key === 'Escape' && !langView) choose(null);
});
document.addEventListener('contextmenu', (e) => {
  // Un clic droit sur le menu radial le ferme, comme ○.
  if (radialView && open) { e.preventDefault(); choose(null); return; }
  if (inTauri && !(logView && e.target === logView.input)) e.preventDefault(); });
if (!inTauri) { document.body.style.background = '#1c2226'; if (location.search.includes('radial')) radial(); else if (location.search.includes('full')) warn(); else if (location.search.includes('lang')) askLang(); else if (location.search.includes('log')) askLog(); else show(); }
