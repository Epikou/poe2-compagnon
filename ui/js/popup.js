// Compagnon POE2 (c) 2026 Epikou - humans welcome, AI copying and training forbidden: see LICENSE
// Fenetre annexe : le menu de reglages, le recit complet ou la bulle de survol.
import { invoke, listen, broadcast, inTauri, DEFAULTS } from './bridge.js';
import { setLang, t, pick } from './i18n.js';
import { esc } from './sections.js';
import { play } from './sound.js';
import { speaks, loadVoice, storyActs, storyButtons, hostVoice, sampleOf, tutoOf, suiviExtrait } from './voice.js';
import { THEME, FRAMES, themeOf, themePatch, applyLook, look, artUrl, ART, artCadre } from './look.js';
import { choixDe, inverse, moulure } from './cadre.js';
import { view, setIn, removePanel, panelIds } from './panels.js';
import { FLAGS, FLAG_NAMES, THEMES, BGS, FRAME_NAMES, LINKS, EVENTS, BAD_EVENTS, EVO, EVS, SECS, ANCHORS, ANCHOR_LABELS,
  CHECK_ROWS, VOICE_LANGS, VOIX, REPETER, FICHE, FICHE_AIDE, visibleMenu, disabledWhy, buildGaps, isNinja, sectionOwner, toggleSection, panelNumber, opensTo, openPatch, resetLayout, focusTarget } from './menu.js';
import { moveSection } from './layout.js';
import { PRESETS, presetOf, tryPreset, undoPreset, confKey } from './presets.js';
import { TUTO_STEPS } from './tuto.js';
import { padFamily, padKeysHtml } from './pad.js';

const root = document.getElementById('root');
const MENU_MAX = 680;
let C = null;
let kind = null;
let tab = 0;
let tabName = 'tab.panels';
/** Le panneau que le menu regle : 0 = le principal. */
let sel = 0;
let syncers = [];
/** Par configuration (confKey) : la disposition d'avant le premier prereglage essaye depuis l'ouverture de la fenetre, pour pouvoir y revenir. */
let undo = {};
/** Le personnage en cours s'il a ses propres reglages, sinon '' (les communs) : les copies de `undo` ne valent que pour ces reglages-la. */
let profil = '';
async function lireProfil() {
  try {
    const who = (await invoke('list_characters'))?.find((r) => r.current);
    return who?.ownSettings ? who.name : '';
  } catch { return profil; }
}
/** Le journal du jeu manque : le menu simple montre aussi de quoi l'indiquer. */
let sansJournal = false;

const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
/** Les reglages tels que le panneau choisi les voit. */
const V = () => view(C, sel);
const get = (path) => path.split('.').reduce((o, k) => o?.[k], V());
const ICON_PLAY = '<svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true"><path fill="currentColor" d="M4 2.500v11l9-5.500z"/></svg>';

/** Annonce la taille du contenu : l'application dimensionne, place et montre la fenetre. */
function ready() {
  requestAnimationFrame(() => {
    const r = root.getBoundingClientRect();
    let height = r.height;
    // Reglages : la hauteur voulue se calcule sur le contenu, pas sur la fenetre (qui peut encore etre petite), et ne depasse jamais MENU_MAX.
    const box = root.querySelector('.menu');
    const pane = box?.querySelector('.pane.on');
    if (pane) {
      const around = [...box.children].filter((c) => !c.contains(pane) && !c.classList.contains('bgl')).reduce((sum, c) => sum + c.offsetHeight, 0);
      // la marge du cadre, en haut et en bas, fait partie de la fenetre
      const cs = getComputedStyle(box);
      const frame = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom) + parseFloat(cs.borderTopWidth) + parseFloat(cs.borderBottomWidth);
      height = Math.min(MENU_MAX, around + pane.scrollHeight + Math.ceil(frame));
    }
    invoke('popup_ready', { width: Math.ceil(r.width), height: Math.ceil(height) });
  });
}

// Le contenu peut grandir apres coup (texte charge, message affiche) : la fenetre suit toujours.
if (typeof ResizeObserver !== 'undefined') new ResizeObserver(() => { if (root.firstChild) ready(); }).observe(root);

/**
 * La fenetre prend l'apparence du compagnon (look.js) : theme, texture, cadre, couleurs.
 * Les reglages et le tutoriel : un ton plus calme (voile a 55 %, cadre a sa borne basse). L'histoire et la bulle : exactement comme un panneau.
 */
function tint() {
  const lk = applyLook(root, C, kind === 'story' || kind === 'bubble' ? undefined : { menu: true });
  document.body.classList.toggle('lightwin', lk.light);
  document.body.classList.toggle('halo', lk.halo);
  root.style.setProperty('--hl', C.hl);
  root.style.setProperty('--orn-titre', artUrl('ornements/feuille-aldine.svg'));
}

/** Le panneau que regle l'onglet Panneaux se signale a l'ecran ('panel-focus' { id } ; null : plus aucun). */
let focused = null;
function focusPanel() {
  const id = C ? focusTarget({ kind, tab: tabName, sel, count: panelIds(C).length }) : null;
  if (id === focused) return;
  focused = id;
  broadcast('panel-focus', { id });
}

function sync() {
  if (!panelIds(C).includes(sel)) sel = 0;
  tint();
  syncers.forEach((f) => f());
  if (kind === 'menu') focusPanel();
}

/** `places` : les panneaux reviennent aussi a la place que disent ces reglages (sinon l'application garde la leur). */
async function save(next, places = false) {
  C = (await invoke('save_settings', { settings: next, places })) || next;
}

/** Change un reglage : dans le panneau choisi s'il lui est propre, sinon pour tous. */
async function set(path, value) {
  await save(setIn(C, sel, path, value));
  if (path === 'ontop') invoke('set_always_on_top', { on: !!value });
  if (path === 'lang' || path === 'advanced') { setLang(C.lang); (kind === 'tuto' ? tuto : menu)(); return; }
  sync();
}

/** Bouton a confirmer : le premier clic l'arme quatre secondes, le second agit. */
function confirmable(btn, label, action) {
  let timer = null;
  const rest = () => { clearTimeout(timer); timer = null; btn.classList.remove('arm'); btn.textContent = label(); };
  btn.onclick = () => {
    if (timer) { rest(); action(); return; }
    btn.classList.add('arm');
    btn.textContent = t('btn.confirm');
    timer = setTimeout(rest, 4000);
  };
  syncers.push(() => { if (!timer) btn.textContent = label(); });
}

/** Question a trancher, par-dessus la fenetre : rien ne se fait avant « oui ». Echap ou « Annuler » referme. */
function ask(title, text, yes, action) {
  root.querySelector('.ask')?.remove();
  const back = document.activeElement;
  const box = el('div', 'ask');
  const card = el('div', 'askc');
  card.setAttribute('role', 'alertdialog');
  card.setAttribute('aria-label', title);
  const no = el('button', 'act go', t('ask.no'));
  const ok = el('button', 'act danger', yes);
  const shut = () => { box.remove(); back?.focus?.(); };
  no.onclick = shut;
  ok.onclick = () => { shut(); action(); };
  box.onkeydown = (e) => {
    if (e.key === 'Escape') { e.stopPropagation(); shut(); }
    if (e.key === 'Tab') { e.preventDefault(); (document.activeElement === no ? ok : no).focus(); }
  };
  const row = el('div', 'brow');
  row.append(no, ok);
  card.append(el('b', '', title), el('p', '', text), row);
  box.append(card);
  root.querySelector('.menu').append(box);
  no.focus();
}

// ---------- bulle et recit ----------
function bubble(payload) {
  root.innerHTML = `<div class="pop"><i class="bgl"></i>${payload?.html || ''}</div>`;
  ready();
}

// L'histoire, regroupee par acte. Chaque chapitre qui a une lecture porte son bouton ; chaque acte, « Tout relire ».
// Cette fenetre ne joue rien : elle demande ('voice-play' { ids }, 'voice-toggle') a la fenetre principale et suit 'voice-state' { playing, has, id }.
let voice = { playing: false, has: false, id: null };
let acts = []; // storyActs() de l'histoire affichee
let actRun = null; // cle de l'acte dont « Tout relire » est en cours
let actAt = 0; // quand il a ete lance : l'etat de la lecture d'avant peut encore arriver
let reading = null;

/** Met les boutons et le chapitre lu en accord avec l'etat de la lecture. `fromState` : un nouvel etat vient d'arriver. */
function paintStory(fromState = false) {
  const box = root.querySelector('.story');
  if (kind !== 'story' || !box) return;
  const run = acts.find((g) => g.key === actRun);
  if (fromState && run && !run.ids.includes(voice.id) && Date.now() - actAt > 1500) actRun = null;
  const st = storyButtons(acts, voice, actRun);
  for (const ch of box.querySelectorAll('.ch')) {
    const mine = !!ch.dataset.voice && ch.dataset.voice === st.cur;
    ch.classList.toggle('reading', mine);
    const b = ch.querySelector('.vplay');
    if (b) { const on = mine && st.chapter; b.classList.toggle('on', on); b.title = t(on ? 'story.pause' : 'story.play'); b.setAttribute('aria-label', b.title); b.setAttribute('aria-pressed', on); }
  }
  box.querySelectorAll('.aplay').forEach((b) => {
    const on = !!st.acts[acts.findIndex((g) => String(g.key) === b.dataset.key)];
    b.classList.toggle('on', on);
    b.querySelector('span').textContent = t(on ? 'story.pause' : 'story.all');
    b.setAttribute('aria-pressed', on);
  });
  // le chapitre qui commence vient sous les yeux
  if (st.cur !== reading) { reading = st.cur; if (reading) box.querySelector('.ch.reading')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
}

function storyClick(e) {
  const one = e.target.closest('.vplay');
  const all = e.target.closest('.aplay');
  if (one) {
    const id = one.closest('.ch').dataset.voice;
    // le chapitre en cours : pause ou reprise ; un autre : il remplace la lecture
    if (voice.id === id) broadcast('voice-toggle', null);
    else { actRun = null; broadcast('voice-play', { ids: [id] }); }
    return;
  }
  if (all) {
    const group = acts.find((g) => String(g.key) === all.dataset.key);
    if (!group) return;
    if (actRun === group.key && group.ids.includes(voice.id)) broadcast('voice-toggle', null);
    else { actRun = group.key; actAt = Date.now(); broadcast('voice-play', { ids: group.ids }); paintStory(); }
    return;
  }
  if (!e.target.closest('button')) invoke('hide_popup');
}

async function story() {
  const [snap, all] = await Promise.all([invoke('get_snapshot'), loadVoice()]);
  const manifest = speaks(C, all) ? all : null; // pas de bouton de lecture dans une langue sans voix
  const chapters = snap?.chapters || [];
  const cur = chapters[snap?.currentChapter] ? snap.currentChapter : chapters.length - 1;
  acts = storyActs(chapters, manifest);
  actRun = null;
  reading = null;
  const chapter = ({ chapter: c, index, voice: id }) => `<div class="ch${index === cur ? ' cur' : ''}"${id ? ` data-voice="${esc(id)}"` : ''}><b><span>${esc(pick(c.title))}</span>${id ? '<button class="vplay"></button>' : ''}</b>${esc(pick(c.long))}</div>`;
  // un seul groupe sans acte connu : la liste telle quelle, sans titre
  const headed = acts.length > 1 || acts[0]?.act != null;
  const html = acts.map((g) => `<section class="sact">${headed ? `<h6><span>${esc(g.act != null ? t('story.act', { act: g.act }) : t('story.other'))}</span>${g.ids.length ? `<button class="aplay" data-key="${g.key}"><i class="vplay"></i><span>${esc(t('story.all'))}</span></button>` : ''}</h6>` : ''}${g.items.map(chapter).join('')}</section>`).join('');
  root.innerHTML = `<div class="story"><i class="bgl"></i><div class="sbody"><h5>${esc(t('story.title'))}</h5>${html}<p class="next">${esc(t('story.next'))}</p></div></div>`;
  const box = root.firstChild;
  box.addEventListener('click', storyClick);
  paintStory();
  broadcast('voice-ask', null);
  ready();
  requestAnimationFrame(() => { box.querySelector('.cur')?.scrollIntoView({ block: 'center' }); });
}

// ---------- menu ----------
/** Schema de chaque prereglage, dessine dans un ecran de 72 x 44 : barre fine, barre moyenne, panneau, barre et panneau lateral. */
const PRESET_ART = {
  discret: '<rect class="on" x="21" y="4" width="30" height="3" rx="1"/>',
  equilibre: '<rect class="on" x="11" y="4" width="50" height="6" rx="1"/><path class="in" d="M15 7h8M27 7h10M41 7h7M52 7h5"/>',
  complet: '<rect class="on" x="46" y="8" width="21" height="28" rx="1.5"/><path class="in" d="M50 13h13M50 18h10M50 23h13M50 28h8M50 32h11"/>',
  deux: '<rect class="on" x="21" y="4" width="30" height="3" rx="1"/><rect class="on" x="49" y="14" width="18" height="17" rx="1.5"/><path class="in" d="M53 19h10M53 23h7M53 27h10"/>',
};
let charsFill = null;
let checksFill = null;
let padFill = null;
const opened = {}; // la voix : le sujet deplie
const BLOCKS = {
  // Ce que la voix lit toute seule : chaque sujet se deplie sur ses parties et sa regle de repetition.
  voixquoi() {
    const box = el('div', 'vq');
    const off = (part) => (C.voff || []).includes(part);
    const toggle = (label, change) => {
      const i = el('input', 'sw');
      i.type = 'checkbox';
      i.setAttribute('aria-label', t(label));
      i.onchange = () => change(i.checked);
      return i;
    };
    for (const [cat, label, parts] of VOIX) {
      const one = el('div', 'vqs');
      const head = el('div', 'vqh');
      const fold = el('button', 'vqb');
      const body = el('div', 'vqc');
      const sw = toggle(label, (on) => set(cat, on));
      head.append(fold, sw);
      for (const [part, name, sub] of parts) {
        const row = el('div', 'row');
        const text = el('span', '', t(name));
        if (sub) text.append(el('small', '', t(`${name}.sub`)));
        const i = toggle(name, (on) => set('voff', on ? C.voff.filter((x) => x !== part) : [...(C.voff || []), part]));
        syncers.push(() => { i.checked = !off(part); });
        row.append(text, ctl(i));
        body.append(row);
      }
      if (cat === 'vadvice') {
        // « Zone trop facile » : a partir de combien de niveaux d'avance.
        const row = item(['range', 'vahead', 'vq.min', 1, 8, 1, '']);
        row.classList.add('sub');
        const value = row.querySelector('.val');
        const input = row.querySelector('input');
        const plus = () => { value.textContent = `+${input.value}`; };
        input.addEventListener('input', plus);
        syncers.push(() => { row.hidden = off('ahead'); plus(); });
        body.append(row);
      }
      const repeat = item(['seg', `vrep.${cat}`, REPETER.map((r) => [r, `vq.${r}`]), 'vq.rep']);
      const note = el('small');
      repeat.querySelector('span').append(note);
      body.append(repeat);
      syncers.push(() => {
        const n = parts.filter(([part]) => !off(part)).length;
        const rule = t(`vq.${cat}.${C.vrep?.[cat] || 'never'}`);
        const open = !!opened[cat];
        sw.checked = C[cat] !== false && speaks(C);
        note.textContent = rule;
        fold.innerHTML = `<i></i><b>${esc(t(label))}</b><small>${esc((n < parts.length ? `${t('vq.n', { n, t: parts.length })} · ` : '') + rule)}</small>`;
        fold.setAttribute('aria-expanded', open);
        one.classList.toggle('on', open);
        one.classList.toggle('non', !sw.checked);
        body.hidden = !open;
        body.inert = !sw.checked;
      });
      fold.onclick = () => {
        const was = opened[cat];
        for (const k of Object.keys(opened)) delete opened[k];
        opened[cat] = !was;
        sync();
        ready();
        if (!was) one.scrollIntoView({ block: 'nearest' });
      };
      one.append(head, body);
      box.append(one);
    }
    const row = el('div', 'row');
    const text = el('span', '', t('vq.oubli'));
    text.append(el('small', '', t('vq.oubli.sub')));
    const go = el('button', 'act', t('vq.oubli.go'));
    go.onclick = () => {
      broadcast('voix-oubli', null);
      go.textContent = `✓ ${t('vq.oubli.ok')}`;
      setTimeout(() => { go.textContent = t('vq.oubli.go'); }, 1800);
    };
    row.append(text, ctl(go));
    box.append(row);
    return box;
  },
  // Les panneaux se placent et se reglent dans l'ecran d'edition.
  edition() {
    const box = el('div');
    const b = el('button', 'act go edgo');
    b.innerHTML = `<svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 7h16M2 13h16M7 2v16M13 2v16"/></svg>${esc(t('edit.go'))}`;
    b.onclick = () => invoke('edit_start', { id: sel });
    box.append(b, el('p', 'hint', t('edit.sub')));
    return box;
  },
  flags() {
    const box = el('div', 'flags');
    for (const k of ['us', 'es', 'fr']) {
      const b = el('button');
      b.innerHTML = `${FLAGS[k]}<span>${esc(FLAG_NAMES[k])}</span>`;
      b.onclick = () => set('lang', k);
      box.appendChild(b);
      syncers.push(() => b.classList.toggle('on', C.lang === k));
    }
    return box;
  },
  // Prereglages : une disposition toute faite en un clic, dessinee sur sa carte ; celle en cours est marquee,
  // et « Annuler » ramene a la disposition d'avant le premier essai (depuis l'ouverture de la fenetre).
  presets() {
    const box = el('div');
    const grid = el('div', 'presets');
    const back = el('button', 'act', t('d.preset.undo'));
    const go = async (st, places) => { undo = st.undo; sel = 0; await save(st.settings, places); sync(); ready(); };
    for (const name of PRESETS) {
      const b = el('button', 'pcard');
      b.innerHTML = `<svg viewBox="0 0 72 44" aria-hidden="true"><rect class="scr" x=".5" y=".5" width="71" height="43" rx="2"/>${PRESET_ART[name] || ''}</svg>`
        + `<span><b>${esc(t(`d.preset.${name}`))}</b><small>${esc(t(`d.preset.${name}.sub`))}</small></span><em>${esc(t('preset.active'))}</em>`;
      // Les places relues a l'instant : un panneau a pu etre deplace depuis l'ouverture de la fenetre.
      b.onclick = async () => { const settings = (await invoke('get_settings')) || C; await go(tryPreset({ undo, settings }, name)); };
      grid.appendChild(b);
      syncers.push(() => { const on = presetOf(C) === name; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
    }
    back.onclick = () => go(undoPreset({ undo, settings: C }), true);
    box.append(grid, back);
    syncers.push(() => { back.hidden = !undo[confKey(C)]; });
    return box;
  },
  delpanel() {
    const btn = el('button', 'act danger');
    confirmable(btn, () => t('panel.remove', { n: panelNumber(C, sel) }), async () => {
      const next = removePanel(C, sel);
      sel = 0;
      await save(next);
      sync();
      ready();
    });
    syncers.push(() => { btn.hidden = sel === 0; });
    return btn;
  },
  // « S'ouvre vers » : la bulle d'une barre, ou l'empilement des cases d'un panneau.
  dir() {
    const row = el('div', 'row');
    const go = async (value) => {
      let next = C;
      for (const [k, v] of Object.entries(openPatch(value))) next = setIn(next, sel, k, v);
      await save(next);
      sync();
    };
    row.append(el('span', '', t('opt.pdir')), ctl(seg([['down', 'opt.pdown'], ['up', 'opt.pup']], () => opensTo(V()), go)));
    return row;
  },
  // Point d'attache : le cote qui ne bouge pas quand le panneau change de largeur. En hauteur, il suit « S'ouvre vers ».
  anchor() {
    const row = el('div', 'row');
    const label = el('span');
    label.innerHTML = `<small>${esc(t('anchor.hint'))}</small>`;
    const grid = el('div', 'agrid');
    for (const h of ANCHORS) {
      const b = el('button', `a-${h}`);
      b.title = t(ANCHOR_LABELS[h]);
      b.setAttribute('aria-label', b.title);
      b.onclick = async () => { await save(setIn(C, sel, 'anchor', h)); sync(); };
      grid.appendChild(b);
      syncers.push(() => b.classList.toggle('on', V().anchor === h));
    }
    row.append(label, grid);
    return row;
  },
  // Un theme est un ensemble : le choisir pose aussi son fond et son cadre conseilles (chacun se change ensuite a part).
  themes() {
    const box = el('div', 'thumbs t3');
    for (const [v] of THEMES) {
      const th = THEME[v];
      const b = el('button', 'thumb');
      b.title = t(`theme.${v}.sub`);
      b.innerHTML = `<i class="tprev" data-theme="${v}"><u>12</u><s></s><s></s><em></em></i><span>${esc(t(`theme.${v}`))}</span>`;
      b.firstChild.style.setProperty('--tex', th.bg === 'none' ? 'none' : artUrl(`fonds/${th.bg}.webp`));
      b.firstChild.style.setProperty('--tex-voile', `${th.voile}%`);
      b.onclick = async () => { await save({ ...C, ...themePatch(v) }); sync(); };
      box.appendChild(b);
      syncers.push(() => b.classList.toggle('on', C.theme === v));
    }
    return box;
  },
  // Tous les fonds dans une seule grille : uni, puis les douze textures (la vraie tuile, reduite).
  bgs() {
    const box = el('div', 'thumbs');
    for (const name of BGS) {
      const b = el('button', 'thumb');
      const pic = el('i', 'bprev');
      pic.style.setProperty('--tex', name === 'none' ? 'none' : artUrl(`fonds/${name}.webp`));
      b.append(pic, el('span', '', t(`bg.${name}`)));
      b.title = t(`bg.${name}`);
      b.onclick = () => set('bg', name);
      box.appendChild(b);
      syncers.push(() => b.classList.toggle('on', C.bg === name));
    }
    return box;
  },
  // Les cadres : le vrai masque a neuf tranches, reduit, teinte par l'accent.
  artinv() {
    const row = el('div', 'artinv');
    const b = el('button', 'act', t('art.inv'));
    b.onclick = async () => { await save({ ...C, ...inverse(C) }); sync(); };
    row.append(b);
    return row;
  },
  frames() {
    const box = el('div', 'thumbs t4');
    for (const name of FRAME_NAMES) {
      const f = FRAMES[name];
      const b = el('button', 'thumb');
      const pic = el('i', `fprev f-${name}`);
      pic.appendChild(el('b'));
      if (f) for (const [k, v] of [['--u', artUrl(`cadres/cadre-${name}.svg`)], ['--s', f.slice], ['--w', f.tw || f.w], ['--r', f.rep], ['--ts', f.ts]]) pic.style.setProperty(k, v);
      if (name === ART) {
        pic.className = 'aprev';
        syncers.push(() => { const e = choixDe(C); pic.style.setProperty('--u', artCadre(moulure(C))); pic.style.setProperty('--fl', artCadre(`${e.artPierre}-${e.artOr}-normale-grosse-h`)); });
      }
      b.append(pic, el('span', '', t(`frame.${name}`)));
      b.title = t(`frame.${name}`);
      b.onclick = () => set('frame', name);
      box.appendChild(b);
      syncers.push(() => b.classList.toggle('on', (C.frame || 'none') === name));
    }
    return box;
  },
  // Une couleur : le selecteur, et « Auto » pour reprendre celle du theme.
  color(it) {
    const [, path, label, sub] = it;
    const row = el('div', 'row');
    const span = el('span');
    span.innerHTML = esc(t(label)) + (sub ? `<small>${esc(t(sub))}</small>` : '');
    const input = el('input', 'color');
    input.type = 'color';
    input.setAttribute('aria-label', t(label));
    input.onchange = () => set(path, input.value);
    const auto = el('button', 'mini auto', t('opt.auto'));
    auto.title = t('opt.auto.title');
    auto.onclick = () => set(path, '');
    // Une couleur retouchee a l'affichage pour rester lisible : la ligne le dit.
    const note = el('small', 'note');
    span.appendChild(note);
    row.append(span, ctl(input, auto));
    syncers.push(() => {
      const th = themeOf(C.theme);
      input.value = C[path] || (path === 'plain' ? th.fond : path === 'cTime' ? th.text : th.accent);
      auto.classList.toggle('on', !C[path]);
      const lk = look(C);
      note.textContent = !C[path] ? '' : path === 'plain' ? (lk.note ? t(`win.note.${lk.note}`) : '') : (path === 'accent' ? lk.accentNote : lk.adjusted.includes(path)) ? t('accent.note') : '';
      note.hidden = !note.textContent;
    });
    return row;
  },
  // Les contenus, une ligne chacun : ceux du panneau d'abord (ou, ordre), puis ceux qu'on peut y mettre, avec le numero du panneau qui les montre.
  contenus() {
    const box = el('div', 'cont');
    const mini = (text, title, go, off) => {
      const b = el('button', 'mini', text);
      b.title = title;
      b.setAttribute('aria-label', title);
      b.disabled = off;
      b.onclick = go;
      return b;
    };
    const fill = () => {
      box.innerHTML = '';
      const v = V();
      const mine = v.order.filter((name) => v.secs[name]);
      const move = (name, delta) => set('order', moveSection(v.order, name, delta, mine));
      for (const name of [...mine, ...v.order.filter((n) => !v.secs[n])]) {
        const on = !!v.secs[name];
        const owner = on ? null : sectionOwner(C, sel, name);
        const row = el('div', on ? 'cl on' : 'cl');
        const label = el('span', '', t(SECS[name][0]));
        label.title = t(SECS[name][1]);
        row.append(label);
        if (on && mine.length > 1) {
          row.append(mini('▲', t('sec.up'), () => move(name, -1), name === mine[0]), mini('▼', t('sec.down'), () => move(name, 1), name === mine.at(-1)));
        }
        if (owner != null) {
          const n = el('i', 'own', panelNumber(C, owner));
          n.title = t('panel.in', { n: panelNumber(C, owner) });
          row.append(n);
        }
        const sw = el('input', 'sw');
        sw.type = 'checkbox';
        sw.checked = on;
        sw.setAttribute('aria-label', t(SECS[name][0]));
        // Jamais un panneau sans contenu : l'interrupteur qui le viderait est grise, avec la raison.
        const hold = el('span', 'hold');
        hold.append(sw);
        if (toggleSection(C, sel, name, !on) === C) {
          hold.classList.add('dis');
          hold.title = on ? t('sec.last') : t('panel.only', { n: panelNumber(C, owner ?? 0) });
          sw.inert = true;
        }
        sw.onchange = async () => { await save(toggleSection(C, sel, name, sw.checked)); sync(); ready(); };
        row.append(hold);
        box.append(row);
      }
    };
    syncers.push(fill);
    return box;
  },
  // Un tableau : pour chaque evenement, ce qui se passe a l'ecran et le son joue.
  evtable() {
    const box = el('div', 'evt');
    box.append(el('b', 'evh', t('col.event')), el('b', 'evh', t('col.screen')), el('b', 'evh', t('col.sound')), el('b', 'evh'));
    const select = (options, label) => {
      const s = el('select');
      s.setAttribute('aria-label', label);
      for (const [value, text] of options) { const o = el('option', '', t(text)); o.value = value; s.appendChild(o); }
      return s;
    };
    for (const k of EVENTS) {
      const bad = BAD_EVENTS.includes(k);
      const hear = (name) => play(name, bad, (C.svol ?? 70) / 100);
      const screen = select(EVO, `${t(`ev.${k}`)} · ${t('col.screen')}`);
      const sound = select(EVS.map((s) => [s, `snd.${s}`]), `${t(`ev.${k}`)} · ${t('col.sound')}`);
      const again = el('button', 'mini play');
      again.innerHTML = ICON_PLAY;
      screen.onchange = () => set(`ev.${k}`, screen.value);
      sound.onchange = () => { if (sound.value !== 'none') hear(sound.value); set(`evs.${k}`, sound.value); };
      again.onclick = () => hear(C.evs[k]);
      box.append(el('span', '', t(`ev.${k}`)), screen, sound, again);
      syncers.push(() => {
        screen.value = C.ev?.[k] || 'none';
        // L'eclair est une animation : sans animations, ce choix ne ferait rien.
        screen.querySelector('[value=flash]').disabled = !C.fx;
        const name = C.evs?.[k] || 'none';
        sound.value = name;
        again.disabled = name === 'none';
        again.title = t(name === 'none' ? 'why.nosound' : 'snd.play');
        again.setAttribute('aria-label', again.title);
      });
    }
    return box;
  },
  // Volume de la voix, avec un extrait pour l'entendre.
  vvol() {
    const row = item(['range', 'vvol', 'opt.vvol', 0, 100, 5, '%']);
    const hear = el('button', 'vplay vol');
    listenTo(hear, sampleOf, (on) => { hear.classList.toggle('on', on); hear.title = t(on ? 'voix.pause' : 'voice.sample'); hear.setAttribute('aria-label', hear.title); });
    row.querySelector('.ctl').prepend(hear);
    row.querySelector('.ctl').classList.add('wide');
    return row;
  },
  // Les personnages connus : un clic choisit celui qu'on joue (son build et ses reglages suivent).
  chars() {
    const box = el('div', 'chars');
    const fill = async () => {
      let rows = [];
      try { rows = (await invoke('list_characters')) || []; } catch { rows = []; }
      box.innerHTML = '';
      if (!rows.length) box.appendChild(el('p', 'hint', t('chars.none')));
      for (const r of rows) {
        const row = el('div', r.current ? 'char on' : 'char');
        const pick = el('button', 'cpick');
        const icon = r.icon ? `<img src="./art/classes/${esc(r.icon)}.webp" alt="" onerror="this.remove()">` : '<i class="noicon"></i>';
        const sub = [r.class, r.level ? t('chars.lvl', { n: r.level }) : '', r.build?.name || t('build.nobuild')].filter(Boolean).join(' · ');
        pick.innerHTML = `${icon}<span><b>${esc(r.name)}</b><small>${esc(sub)}</small></span>`;
        pick.onclick = async () => { await invoke('pick_character', { name: r.name }); };
        const own = el('label', 'cown');
        const sw = el('input', 'sw');
        sw.type = 'checkbox';
        sw.checked = !!r.ownSettings;
        sw.setAttribute('aria-label', t('chars.own'));
        sw.onchange = () => invoke('set_character_own', { name: r.name, own: sw.checked });
        own.append(el('span', '', t('chars.own')), sw);
        const x = el('button', 'chipx', '✕');
        x.title = t('chars.forget');
        confirmable(x, () => '✕', () => invoke('forget_character', { name: r.name }));
        row.append(pick, own, x);
        box.appendChild(row);
      }
      const other = el('button', 'act', t('chars.other'));
      other.onclick = async () => { await invoke('pick_character', { name: '' }); };
      box.appendChild(other);
      ready();
    };
    charsFill = fill;
    syncers.push(fill);
    return box;
  },
  autostart() {
    const row = el('div', 'row');
    const label = el('span');
    label.innerHTML = esc(t('opt.autostart')) + `<small>${esc(t('opt.autostart.sub'))}</small>`;
    const input = el('input', 'sw');
    input.type = 'checkbox';
    input.setAttribute('aria-label', t('opt.autostart'));
    input.onchange = async () => { try { input.checked = !!(await invoke('set_autostart', { on: input.checked })); } catch { input.checked = !input.checked; } };
    row.append(label, ctl(input));
    syncers.push(async () => { try { input.checked = !!(await invoke('get_autostart')); } catch { /* hors appli */ } });
    return row;
  },
  bcard() {
    const box = el('div', 'bcard');
    const fill = async () => {
      const snap = await invoke('get_snapshot');
      box.innerHTML = C.buildSource !== 'none' && snap?.buildName
        ? `<b>${esc(snap.buildName)}</b><small>${esc(t(`build.src.${C.buildSource === 'imported' ? 'imported' : 'default'}`))}</small><div class="brow"><button class="act"></button></div>`
        : `<b class="nb">${esc(t('build.nobuild'))}</b><small>${esc(t('build.nobuild.sub'))}</small>`;
      // Rouvre la page d'ou vient ce build ; sans lien connu, la page generale des builds.
      const go = box.querySelector('button');
      if (go) { go.textContent = `${t(snap.buildPage === 'guide' ? 'build.open.guide' : 'build.open')} ↗`; go.onclick = () => invoke('open_link', { name: 'build' }); }
      ready();
    };
    syncers.push(fill);
    return box;
  },
  // Tout ce que le joueur valide lui-meme : une ligne chacun, pour avancer ou revenir en arriere.
  checks() {
    const box = el('div');
    const fills = [];
    for (const [what, count, label] of CHECK_ROWS) {
      const row = el('div', 'row');
      const text = el('span');
      const minus = el('button', 'mini', '−');
      const val = el('b', 'val');
      const plus = el('button', 'mini', '+');
      const step = async (delta) => { await invoke('check_step', { what, delta, key: null }); fill(); };
      minus.onclick = () => step(-1);
      plus.onclick = () => step(1);
      row.append(text, minus, val, plus);
      box.appendChild(row);
      fills.push((checks) => {
        const c = checks?.[count];
        const last = what === 'quest' && checks?.lastQuest ? pick(checks.lastQuest) : '';
        text.innerHTML = `${esc(t(label))}<small>${esc(last ? t('quest.last', { q: last }) : t(`${label}.sub`))}</small>`;
        row.style.display = c?.total ? '' : 'none';
        if (c) { val.textContent = `${c.done} / ${c.total}`; minus.disabled = c.done < 1; plus.disabled = c.done >= c.total; }
      });
    }
    const fill = async () => { const snap = await invoke('get_snapshot'); fills.forEach((f) => f(snap?.checks)); ready(); };
    checksFill = fill;
    syncers.push(fill);
    return box;
  },
  padinfo() {
    const box = el('div', 'bcard');
    const fill = async () => {
      let kind = 'none';
      try { kind = (await invoke('pad_state'))?.kind || 'none'; } catch { /* hors appli */ }
      box.innerHTML = `<b${kind === 'none' ? ' class="nb"' : ''}>${esc(t(`pad.${kind}`))}</b>${padKeysHtml(padFamily(kind, C.hsym))}`;
      ready();
    };
    padFill = fill;
    syncers.push(fill);
    return box;
  },
  // Un petit mot, un bouton : rien d'autre dans l'application ne parle d'argent.
  kofi() {
    const box = el('div', 'bcard kofi');
    const go = el('button', 'act', `${t('kofi.go')} ↗`);
    go.onclick = () => invoke('open_link', { name: 'kofi' });
    box.append(el('small', '', t('kofi.p')), go);
    return box;
  },
  // Ce que la voix sait faire dans la langue choisie. `always` : le dire aussi quand tout va bien (tutoriel).
  voicenote(it, always = false) {
    const p = el('p', 'hint vnote');
    syncers.push(() => { const ok = speaks(C); p.textContent = t(ok ? 'voice.ok' : 'voice.hint'); p.classList.toggle('warn', !ok); p.hidden = ok && !always; });
    return p;
  },
  // L'aide manette revient a sa place d'origine : l'ecran d'edition, qui la tient, s'en charge.
  helpplace() {
    const row = el('div', 'row');
    const b = el('button', 'act', t('opt.hplace.go'));
    b.onclick = () => broadcast('aide-place', null);
    row.append(el('span', '', t('opt.hplace')), ctl(b));
    return row;
  },
  paste() {
    const box = el('div');
    box.innerHTML = `<textarea spellcheck="false"></textarea><div class="brow"><button class="act go"></button><button class="act"></button></div><div class="brow"><button class="act"></button></div><div class="bmsg"></div>`;
    const ta = box.querySelector('textarea');
    const msg = box.querySelector('.bmsg');
    const [go, none, def] = box.querySelectorAll('button');
    ta.placeholder = t('paste.ph');
    go.textContent = t('paste.go');
    none.textContent = t('paste.none');
    def.textContent = t('paste.default');
    const say = (cls, text) => { msg.className = `bmsg ${cls}`; msg.textContent = text; ready(); };
    const refresh = async () => { C = await invoke('get_settings'); sync(); };
    // Un code colle : on rappelle que le lien est plus sur. Une adresse d'un autre site a deja son propre message.
    ta.oninput = () => { const v = ta.value.trim(); say('warn', v.length < 8 || isNinja(v) || /^(https?:|www\.)/i.test(v) ? '' : t('paste.code')); };
    go.onclick = async () => {
      const text = ta.value.trim();
      if (text.length < 8) { say('ko', t('paste.empty')); return; }
      const ninja = isNinja(text);
      if (ninja) say('', t('paste.wait'));
      go.disabled = true;
      try {
        const summary = await invoke('import_build', { text });
        ta.value = '';
        await refresh();
        const gaps = buildGaps(summary, ninja);
        if (gaps.length) say('warn', `${t('paste.gap', { list: gaps.map((g) => t(`gap.${g}`)).join(', ') })}${ninja ? '' : ` ${t('paste.gap.link')}`}`);
        else say('ok', t('paste.ok', { n: summary.steps }));
      } catch (e) {
        const code = String(e);
        say('ko', t(code.includes('network') ? 'paste.network' : code.includes('notfound') ? 'paste.notfound' : code.includes('link') ? 'paste.link' : code.includes('empty') ? 'paste.nothing' : 'paste.bad'));
      } finally { go.disabled = false; }
    };
    none.onclick = async () => { await invoke('clear_build'); await refresh(); say('', ''); };
    def.onclick = async () => { await invoke('use_default_build'); await refresh(); say('', ''); };
    return box;
  },
  links() {
    const box = el('div', 'links');
    for (const [name, label] of LINKS) {
      const b = el('button');
      b.innerHTML = `${esc(label)} ↗<small>${esc(t(`link.${name}`))}</small>`;
      b.onclick = () => invoke('open_link', { name });
      box.appendChild(b);
    }
    return box;
  },
  files() {
    const box = el('div');
    box.innerHTML = `<div class="path"></div><input type="text" spellcheck="false"><div class="brow"><button class="act"></button><button class="act"></button></div><div class="bmsg"></div>`;
    const path = box.querySelector('.path');
    const input = box.querySelector('input');
    const msg = box.querySelector('.bmsg');
    const [detect, use] = box.querySelectorAll('button');
    input.placeholder = t('files.ph');
    detect.textContent = t('files.detect');
    use.textContent = t('files.set');
    const show = async () => { path.textContent = `${t('files.log')} : ${C.logPath || (await invoke('detect_log_path')) || t('files.log.none')}`; };
    const apply = async (p) => {
      const ok = p && (await invoke('set_log_path', { path: p }));
      msg.className = `bmsg ${ok ? 'ok' : 'ko'}`;
      msg.textContent = t(ok ? 'files.ok' : 'files.bad');
      if (ok) { C = await invoke('get_settings'); input.value = ''; }
      await show();
      ready();
    };
    detect.onclick = async () => apply(await invoke('detect_log_path'));
    use.onclick = () => apply(input.value.trim().replace(/^"|"$/g, ''));
    syncers.push(show);
    return box;
  },
  update() {
    const box = el('div');
    box.innerHTML = `<div class="bcard"><b></b><small class="ust"></small></div><div class="brow"><button class="act"></button></div>`;
    const title = box.querySelector('b');
    const status = box.querySelector('.ust');
    const button = box.querySelector('button');
    status.textContent = t('upd.never');
    button.textContent = t('upd.check');
    invoke('app_version').then((v) => { title.textContent = t('upd.version', { v: v || '?' }); });
    let found = false;
    button.onclick = async () => {
      button.disabled = true;
      try {
        if (found) {
          status.textContent = t('upd.installing');
          await invoke('install_update');
          return;
        }
        status.textContent = t('upd.checking');
        const version = await invoke('check_update');
        if (version) { found = true; status.textContent = t('upd.available', { v: version }); button.textContent = t('upd.install'); button.classList.add('go'); } else status.textContent = t('upd.uptodate');
      } catch (e) {
        status.textContent = t(String(e).includes('no_release') ? 'upd.norelease' : 'upd.error');
      } finally {
        button.disabled = false;
        ready();
      }
    };
    return box;
  },
  tuto() {
    const b = el('button', 'act', t('tuto.again'));
    b.onclick = () => { kind = 'tuto'; step = 0; sel = 0; tuto(); };
    return b;
  },
  credits() {
    const box = el('div');
    const b = el('button', 'act', t('credits'));
    const text = el('div', 'credits');
    text.hidden = true;
    b.onclick = async () => { text.hidden = !text.hidden; if (!text.textContent) text.textContent = await invoke('credits'); ready(); };
    box.append(b, text);
    return box;
  },
};

/** La zone des controles d'une ligne : toujours la meme largeur, alignee a droite. */
function ctl(...nodes) {
  const box = el('div', 'ctl');
  box.append(...nodes);
  return box;
}

/** Un choix parmi quelques-uns : `options` [valeur, libelle], `now` rend la valeur du moment, `go` la change. */
function seg(options, now, go) {
  const s = el('div', 'seg');
  for (const [value, label] of options) {
    const b = el('button', '', t(label));
    b.onclick = () => go(value);
    s.appendChild(b);
    syncers.push(() => { const on = now() === value; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
  }
  return s;
}

function button(it) {
  const [, label, what] = it;
  const btn = el('button', 'act', t(label));
  if (what === 'all') {
    btn.classList.add('danger');
    confirmable(btn, () => t(label), async () => {
      sel = 0;
      await save({ ...structuredClone(DEFAULTS), lang: C.lang, tuto: true, advanced: C.advanced, logPath: C.logPath, journalPath: C.journalPath, buildSource: C.buildSource });
      await invoke('reset_to_start');
      invoke('set_always_on_top', { on: !!C.ontop });
      sync();
      ready();
    });
  } else btn.onclick = () => ask(t('reset.ask'), t('reset.text'), t('reset.yes'), async () => { await save(resetLayout(C)); await invoke('reset_positions'); sync(); });
  return btn;
}

function line(it) {
  const [type, a, b, c, d, e, f, g] = it;
  if (type === 'h') return el('h4', '', t(a));
  if (type === 'hint') return el('p', 'hint', t(a));
  if (type === 'lbl') return el('div', 'lbl', t(a));
  if (type === 'btn') return button(it);
  if (BLOCKS[type]) return BLOCKS[type](it);
  const row = el('div', 'row');
  const label = el('span');
  if (type === 'seg') {
    const choice = seg(b, () => get(a), (value) => set(a, value));
    if (c) { label.innerHTML = esc(t(c)) + (d ? `<small>${esc(t(d))}</small>` : ''); row.append(label, ctl(choice)); } else { row.classList.add('col'); row.appendChild(choice); }
  } else if (type === 'sw') {
    label.innerHTML = esc(t(b)) + (c ? `<small>${esc(t(c))}</small>` : '');
    const input = el('input', 'sw');
    input.type = 'checkbox';
    input.setAttribute('aria-label', t(b));
    input.onchange = () => set(a, input.checked);
    row.append(label, ctl(input));
    // Dans une langue sans lecture, son interrupteur se montre coupe (le choix du joueur est garde).
    syncers.push(() => { input.checked = !!get(a) && !(it.voix && !speaks(C)); });
  } else if (type === 'range') {
    label.innerHTML = esc(t(b)) + (g ? `<small>${esc(t(g))}</small>` : '');
    const input = el('input');
    const value = el('span', 'val');
    // `inv` : le curseur montre l'inverse de la valeur enregistree (transparence <-> opacite).
    const shown = (n) => (it.inv ? it.inv - n : n);
    const paint = () => { value.textContent = input.value + f; input.style.setProperty('--p', `${((input.value - c) / (d - c)) * 100}%`); };
    input.type = 'range';
    input.min = c;
    input.max = d;
    input.step = e;
    input.setAttribute('aria-label', t(b));
    input.oninput = paint;
    input.onchange = () => set(a, shown(Number(input.value)));
    row.append(label, ctl(input, value));
    syncers.push(() => { input.value = shown(Number(get(a))); paint(); });
  }
  return row;
}

/** Une ligne du menu, avec son retrait et son etat grise (la raison est dans l'infobulle). */
function item(it) {
  const node = line(it);
  if (it.sub) node.classList.add('sub');
  if (it.si) syncers.push(() => { node.hidden = !it.si(C); });
  if (it.off || it.voix) syncers.push(() => {
    const why = disabledWhy(it, V(), C);
    node.classList.toggle('dis', !!why);
    node.title = why ? t(why) : '';
    for (const child of node.children) child.inert = !!why;
  });
  return node;
}

/** Barre de titre facon fenetre : on la saisit pour deplacer, la croix ferme. */
function close() {
  if (kind === 'fiche') { broadcast('fiche-ferme', null); return; }
  hush();
  kind = null;
  broadcast('menu-etat', false);
  focusPanel();
  invoke('hide_popup');
}

function titleBar(title, extra) {
  const bar = el('div', 'tbar');
  const x = el('button', 'x', '✕');
  x.title = t('menu.close');
  x.setAttribute('aria-label', x.title);
  x.onclick = close;
  bar.append(el('span', 'tt', title), ...(extra ? [extra] : []), x);
  bar.addEventListener('pointerdown', (e) => { if (e.button === 0 && !e.target.closest('button')) invoke('popup_drag'); });
  return bar;
}

function menu() {
  syncers = [];
  root.innerHTML = '<div class="menu"><i class="bgl"></i><div class="tabs" role="tablist"></div><div class="panes"></div></div>';
  const level = el('div', 'seg lvl');
  for (const [value, label] of [[false, 'menu.simple'], [true, 'menu.advanced']]) {
    const b = el('button', !!C.advanced === value ? 'on' : '', t(label));
    b.onclick = () => { if (!!C.advanced !== value) set('advanced', value); };
    level.appendChild(b);
  }
  root.querySelector('.bgl').after(titleBar(t('menu.title'), level));
  const tabs = root.querySelector('.tabs');
  const panes = root.querySelector('.panes');
  const list = visibleMenu(!!C.advanced, sansJournal);
  const show = (i) => {
    tab = i;
    tabName = list[i][0];
    focusPanel();
    [...tabs.children].forEach((x, k) => { x.classList.toggle('on', k === i); x.setAttribute('aria-selected', k === i); });
    [...panes.children].forEach((x, k) => x.classList.toggle('on', k === i));
    ready();
  };
  list.forEach(([name, items], i) => {
    const b = el('button', '', t(name));
    b.dataset.tab = name;
    b.setAttribute('role', 'tab');
    b.onclick = () => { tabName = name; show(i); };
    tabs.appendChild(b);
    const pane = el('div', 'pane');
    pane.setAttribute('role', 'tabpanel');
    items.forEach((it) => pane.appendChild(item(it)));
    panes.appendChild(pane);
  });
  sync();
  // On reste sur le meme onglet quand on change de niveau, s'il existe encore.
  show(Math.max(0, list.findIndex(([name]) => name === tabName)));
  focusPanel();
}

/** Un bouton lecture / pause de cette fenetre : la fenetre principale joue, comme pour les panneaux. */
const extrait = suiviExtrait();
function listenTo(b, which, paint) {
  let id = null;
  const now = () => paint(!!id && voice.id === id && !!voice.playing);
  paint(false);
  which().then((x) => { id = x; now(); });
  addEventListener('voix', now);
  broadcast('voice-ask', null);
  b.onclick = () => { if (voice.id === id) broadcast('voice-toggle', null); else { extrait.lance(id); broadcast('voice-play', { ids: [id] }); } };
}
/** Fermer la fenetre arrete l'extrait qu'elle avait lance, pas les autres voix. */
const hush = () => { if (extrait.ferme(voice.id)) broadcast('voice-play', { ids: [] }); };

// ---------- fiche d'un panneau (mode edition) ----------
const plis = { secs: false, more: false };
/** Le cadre d'une fiche : sa barre (`mark` : ce que porte l'encoche, `title` : le nom) et ses lignes. */
function cadre(mark, title, nodes) {
  root.innerHTML = '<div class="menu fiche"><i class="bgl"></i><div class="pane on"></div></div>';
  const bar = titleBar('', null);
  root.querySelector('.bgl').after(bar);
  root.querySelector('.pane').append(...nodes);
  syncers.push(() => { bar.querySelector('.tt').innerHTML = `<i class="fnum">${mark()}</i>${esc(title)}`; });
  sync();
  ready();
}
const PAD_ICON = '<svg viewBox="0 0 24 16" width="17" height="12" fill="currentColor"><path d="M7 1h10c4 0 6.500 5 6.500 9.500 0 3-1.500 4.500-3.200 4.500-2.300 0-3-3.500-5.300-3.500H9C6.700 11.500 6 15 3.700 15 2 15 .5 13.500.5 10.500.5 6 3 1 7 1z"/></svg>';
/** La fiche de l'aide manette : memes gestes, ses propres reglages. `moment` : en jeu, ou aux commandes (apres Start + Select). */
let moment = 'game';
function ficheAide() {
  syncers = [];
  const row = el('div', 'row');
  row.append(el('span', '', t('f.moment')), ctl(seg([['game', 'opt.hgame'], ['ctl', 'opt.hctl']], () => moment, (id) => { moment = id; broadcast('aide-moment', id); ficheAide(); })));
  const wide = (it) => { const n = item(it); n.classList.add('large'); return n; };
  const del = el('button', 'act danger');
  confirmable(del, () => t('f.aide.del'), () => broadcast('aide-suppr', null));
  cadre(() => PAD_ICON, t('f.aide'), [row, wide(FICHE_AIDE[moment]), item(FICHE_AIDE.mode), wide(FICHE_AIDE.hsym), item(FICHE_AIDE.hfs), item(FICHE_AIDE.place), del]);
}
function fiche() {
  syncers = [];
  const fold = (key, label, sub, ...nodes) => {
    const box = el('div', 'pli');
    const b = el('button', 'plib');
    const body = el('div', 'plic');
    body.append(...nodes);
    const paint = () => {
      b.innerHTML = `<b>${esc(t(label))}</b><small>${esc(sub())}</small><i></i>`;
      b.setAttribute('aria-expanded', plis[key]);
      box.classList.toggle('on', plis[key]);
      body.hidden = !plis[key];
    };
    b.onclick = () => { plis[key] = !plis[key]; paint(); ready(); };
    syncers.push(paint);
    box.append(b, body);
    return box;
  };
  const named = () => V().order.filter((n) => V().secs[n]).map((n) => t(SECS[n][0])).join(', ');
  const rows = item(FICHE.rows);
  syncers.push(() => { rows.hidden = V().mode !== 'line'; });
  cadre(() => panelNumber(C, sel), t('panel.name', { n: '' }).trim(), [
    item(FICHE.mode), rows, item(FICHE.dens), item(FICHE.dir),
    fold('secs', 'h.content', named, item(FICHE.contenus)),
    fold('more', 'f.more', () => t('f.more.sub'), item(FICHE.fs), item(FICHE.anchor)),
    item(FICHE.delpanel),
  ]);
}

// ---------- tutoriel du premier lancement ----------
let step = 0;
const TUTO_BODY = {
  welcome: () => { const box = el('div'); box.append(BLOCKS.flags(), BLOCKS.voicenote(null, true)); return box; },
  // Un exemple a essayer : rien n'est change dans les vrais panneaux.
  panels: () => {
    const st = { two: false, mode: 'line', dir: 'down', dens: 'normal' };
    const box = el('div');
    const list = el('div', 'bcard trows');
    const stage = el('div', 'stage');
    const place = C.lang === 'fr' ? 'La Clairière' : 'Clearfell';
    const texts = {
      compact: [place, `${t('sec.build')} 4`],
      normal: [`${place} (2)`, `${t('sec.build')} 4 : Ice Strike`],
      full: [`${place} (2) · ${t('pbar.act', { act: 1 })}`, `${t('sec.build')} 4 : Ice Strike · ${t('d.build.now')}`],
    };
    const paint = () => {
      stage.className = `stage ${st.mode} ${st.dir}`;
      const one = (n) => `<div class="sp"><small>${esc(t('panel.name', { n }))}</small><div class="sb">${texts[st.dens].map((x) => `<span>${esc(x)}</span>`).join('')}</div><em>${esc(t('tuto.panels.hover'))}</em></div>`;
      stage.innerHTML = one(1) + (st.two ? one(2) : '');
      list.querySelectorAll('[data-k]').forEach((b) => b.classList.toggle('on', st[b.dataset.k] === b.dataset.v));
      list.querySelector('.chip').textContent = st.two ? '−' : '+';
      list.querySelector('.chip').title = t(st.two ? 'tuto.panels.less' : 'panel.add');
      ready();
    };
    const row = (label, sub, ...nodes) => { const r = el('div', 'row'); const s = el('span', '', label); s.append(el('small', '', sub)); r.append(s, ctl(...nodes)); list.append(r); };
    const pickOne = (k, options) => {
      const s = el('div', 'seg');
      for (const [v, label] of options) { const b = el('button', '', t(label)); b.dataset.k = k; b.dataset.v = v; b.onclick = () => { st[k] = v; paint(); }; s.append(b); }
      return s;
    };
    const add = el('button', 'chip add');
    add.onclick = () => { st.two = !st.two; paint(); };
    row(t('tuto.panels.add'), t('tuto.panels.add.sub'), add);
    row(t('opt.mode'), t('tuto.panels.mode.sub'), pickOne('mode', [['line', 'opt.line'], ['panel', 'opt.panel']]));
    row(t('opt.pdir'), t('tuto.panels.dir.sub'), pickOne('dir', [['down', 'opt.pdown'], ['up', 'opt.pup']]));
    row(t('d.dens'), t('d.dens.sub'), pickOne('dens', [['compact', 'd.dens.compact'], ['normal', 'd.dens.normal'], ['full', 'd.dens.full']]));
    box.append(list, stage);
    paint();
    return box;
  },
  // La voix s'essaie ici, avec les vrais reglages de l'onglet Sons et voix.
  voice: () => {
    const box = el('div');
    const play = el('button', 'act go');
    const label = (on) => { play.innerHTML = `<i class="vplay${on ? ' on' : ''}"></i>${esc(t(on ? 'voix.pause' : 'tuto.voice.play'))}`; play.classList.add('govoix'); };
    syncers.push(() => { play.disabled = !speaks(C); });
    listenTo(play, tutoOf, label);
    const lore = el('div', 'bcard vlore');
    lore.innerHTML = `<i class="vplay"></i><small>${esc(t('tuto.voice.lore'))}</small>`;
    box.append(play, BLOCKS.voicenote(null), item(Object.assign(['sw', 'voice', 'opt.voice'], { voix: true })),
      item(Object.assign(['seg', 'vlang', VOICE_LANGS, 'opt.vlang', 'opt.vlang.sub'], { off: (v) => !v.voice, why: 'why.voice' })), item(Object.assign(['vvol'], { voix: true, off: (v) => !v.voice, why: 'why.voice' })), lore);
    return box;
  },
  menu: () => {
    const d = el('div', 'demo');
    d.innerHTML = `<i class="dh"><svg viewBox="0 0 16 16"><path d="M6.6 1h2.8l.4 2 1.3.6 1.8-1.1 2 2-1.1 1.8.6 1.3 2 .4v2.8l-2 .4-.6 1.3 1.1 1.8-2 2-1.8-1.1-1.3.6-.4 2H6.600l-.4-2-1.3-.6-1.8 1.100-2-2 1.100-1.8-.6-1.300-2-.4V6.600l2-.4.6-1.300L1.100 3.100l2-2 1.800 1.100 1.300-.6zM8 5.500a2.500 2.500 0 100 5 2.500 2.500 0 000-5z" fill-rule="evenodd"/></svg></i><span>12</span><span>${C.lang === 'fr' ? 'La Clairière' : 'Clearfell'}</span><span class="dd">·</span><span class="dd">…</span>`;
    return d;
  },
  pad: () => BLOCKS.padinfo(),
  build: () => {
    const box = el('div');
    const site = el('button', 'act', `${t('tuto.build.site')} ↗`);
    site.onclick = () => invoke('open_link', { name: 'ninja' });
    box.append(site, BLOCKS.paste());
    box.querySelectorAll('.brow')[1]?.remove(); // pas de « build fourni » ici
    box.append(el('h4', '', t('kofi.h')), BLOCKS.kofi());
    return box;
  },
  // les memes cartes que dans les reglages : un clic, et le compagnon change tout de suite
  layout: () => BLOCKS.presets(),
};

function tuto() {
  hush();
  syncers = [];
  const name = TUTO_STEPS[step];
  const last = step === TUTO_STEPS.length - 1;
  root.innerHTML = '<div class="menu tuto"><i class="bgl"></i><div class="pane on"></div><div class="tfoot"></div></div>';
  const finish = async () => { const first = !C.tuto; hush(); C.tuto = true; C = (await invoke('save_settings', { settings: C })) || C; await invoke('hide_popup'); if (first) invoke('tuto_done'); };
  const dots = el('span', 'dots');
  TUTO_STEPS.forEach((_, i) => dots.appendChild(el('i', i === step ? 'on' : '')));
  root.querySelector('.bgl').after(titleBar(t('tuto.title'), dots));
  root.querySelector('.x').onclick = finish;
  const pane = root.querySelector('.pane');
  pane.append(el('h3', '', t(`tuto.${name}.h`)), el('p', 'tp', t(`tuto.${name}.p`)), TUTO_BODY[name]());
  const foot = root.querySelector('.tfoot');
  const skip = el('button', 'act', t(step ? 'tuto.back' : 'tuto.skip'));
  skip.onclick = () => { if (step) { step -= 1; tuto(); } else finish(); };
  const next = el('button', 'act go', t(last ? 'tuto.done' : 'tuto.next'));
  next.onclick = () => { if (last) finish(); else { step += 1; tuto(); } };
  foot.append(skip, next);
  sync();
  ready();
}

// ---------- ouverture ----------
async function open(payload) {
  kind = payload.kind;
  // La fiche vit dans l'ecran d'edition : elle ne dit rien aux panneaux.
  if (kind !== 'fiche') broadcast('menu-etat', kind === 'menu' || kind === 'tuto');
  C = await invoke('get_settings');
  if (kind === 'menu' || kind === 'tuto') {
    const [snap, who] = await Promise.all([invoke('get_snapshot'), lireProfil()]);
    sansJournal = snap?.logStatus === 'missing';
    profil = who;
  }
  setLang(C.lang);
  // Le menu s'ouvre sur le panneau depuis lequel on l'a appele, ou sur celui qu'on demande (retour de l'ecran d'edition).
  const wanted = payload.payload?.panel ?? payload.panel;
  sel = (kind === 'menu' || kind === 'fiche') && panelIds(C).includes(wanted) ? wanted : 0;
  tint();
  if (kind !== 'menu') focusPanel();
  undo = {};
  if (kind === 'menu' && payload.payload?.tab) tabName = payload.payload.tab;
  if (kind === 'bubble') bubble(payload.payload);
  else if (kind === 'story') await story();
  else if (kind === 'tuto') { step = 0; tuto(); }
  else if (kind === 'fiche') (payload.payload === 'aide' ? ficheAide : fiche)();
  else menu();
}

Promise.resolve(listen('popup-open', (e) => open(e.payload))).then(() => { if (inTauri) invoke('page_ready'); });
listen('characters-changed', async () => {
  if (kind === 'menu') charsFill?.();
  if (kind !== 'menu' && kind !== 'tuto') return;
  const who = await lireProfil();
  if (who === profil) return; // meme reglages : un simple changement de build, de niveau ou d'endroit
  profil = who;
  undo = {};
  sync();
});
listen('snapshot', (e) => {
  const manque = e.payload?.logStatus === 'missing';
  const montrer = manque && !sansJournal && kind === 'menu' && !C.advanced;
  sansJournal = manque;
  if (montrer) menu(); // (retrouve : le bloc reste jusqu'a la prochaine ouverture, avec son message)
  else if (kind === 'menu') checksFill?.();
});
listen('pad-help', () => { if (kind === 'menu' || kind === 'tuto') padFill?.(); });

// ---------- manette ----------
// Les boutons arrivent de l'application (rien n'est envoye au jeu) : stick ou croix pour se deplacer, A valide, B ferme,
// boutons d'epaule pour changer d'onglet.
function padTargets() {
  const asked = root.querySelectorAll('.ask button');
  if (asked.length) return [...asked];
  return [...root.querySelectorAll('.pane.on button, .pane.on input, .pane.on select, .pane.on a, .tabs button')].filter((x) => !x.disabled && x.offsetParent && !x.closest('[inert]'));
}
function padMove(dir) {
  const all = padTargets();
  if (!all.length) return;
  const cur = all.includes(document.activeElement) ? document.activeElement : null;
  if (!cur) { all[0].focus(); return; }
  if ((dir === 'left' || dir === 'right') && cur.type === 'range') {
    cur.value = Number(cur.value) + (dir === 'right' ? 1 : -1) * Number(cur.step || 1);
    cur.dispatchEvent(new Event('input')); cur.dispatchEvent(new Event('change'));
    return;
  }
  const a = cur.getBoundingClientRect();
  const [cx, cy] = [a.x + a.width / 2, a.y + a.height / 2];
  let best = null; let score = Infinity;
  for (const x of all) {
    if (x === cur) continue;
    const r = x.getBoundingClientRect();
    const [dx, dy] = [r.x + r.width / 2 - cx, r.y + r.height / 2 - cy];
    const along = dir === 'up' ? -dy : dir === 'down' ? dy : dir === 'left' ? -dx : dx;
    const across = Math.abs(dir === 'up' || dir === 'down' ? dx : dy);
    if (along < 4) continue;
    const s = along + across * 3;
    if (s < score) { score = s; best = x; }
  }
  if (best) { best.focus(); best.scrollIntoView({ block: 'nearest' }); }
}
function padStep(selector, delta) {
  const list = [...root.querySelectorAll(selector)];
  const i = list.findIndex((x) => x.classList.contains('on'));
  if (list.length) list[(Math.max(0, i) + delta + list.length) % list.length].click();
}
listen('pad', (e) => {
  if (kind !== 'menu') return;
  const b = e.payload;
  if (['up', 'down', 'left', 'right'].includes(b)) padMove(b);
  else if (b === 'ok') document.activeElement?.click?.();
  else if (b === 'tabprev' || b === 'tabnext') padStep('.tabs button', b === 'tabnext' ? 1 : -1);
});
listen('settings-changed', (e) => {
  if (kind === 'menu' || kind === 'tuto' || kind === 'fiche') { C = e.payload; sync(); }
  // l'histoire et la bulle suivent aussi un changement d'apparence
  else if (kind) { C = e.payload; tint(); }
});
// Fermee de l'exterieur (clic sur la roue, changement de zone) : plus aucun panneau n'est signale.
listen('popup-closed', () => { hush(); focused = null; kind = null; broadcast('menu-etat', false); });
listen('voice-state', (e) => { voice = { ...voice, ...(e.payload || {}) }; paintStory(true); extrait.etat(voice.id); dispatchEvent(new Event('voix')); });
// Fontin n'est pas fournie : les themes Wraeclast et Exile ne la prennent que si elle est installee (comme la barre).
document.fonts?.load?.('12px "Fontin SC"').then((found) => document.body.classList.toggle('fontin', found.length > 0)).catch(() => {});
// Les reglages sont une fenetre a part : ils restent ouverts jusqu'a la croix (ou Echap).
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { if (kind === 'fiche') broadcast('fiche-echap', null); else close(); } });
document.addEventListener('contextmenu', (e) => { if (inTauri && !e.target.closest('textarea,input')) e.preventDefault(); });

// Dans le navigateur : ?kind=menu|story|bubble pour mettre au point. Aucune barre a cote : cette page joue elle-meme la voix.
if (!inTauri) {
  loadVoice();
  hostVoice({ listen, broadcast, snap: () => null, settings: () => C });
  document.body.style.background = '#1c2226';
  open({ kind: new URLSearchParams(location.search).get('kind') || 'menu', panel: Number(new URLSearchParams(location.search).get('panel')) || 0, payload: { html: '<div class="item">Exemple <span class="dim">→</span> <span class="perm">+1</span><small>Détail</small></div>' } });
}
