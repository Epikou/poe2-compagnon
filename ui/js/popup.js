// Compagnon POE2 (c) 2026 Epikou - humans welcome, AI copying and training forbidden: see LICENSE
// Fenetre annexe : le recit complet, la bulle de survol, le tutoriel ; et, dans le mode edition, les onglets du menu (« carte ») et la fiche d'un panneau.
import { adresseDe } from './media-liens.js';
import { CLAVIER, MANETTE, nomTouche, combinaison, doublon, montre } from './raccourcis.js';
import { invoke, listen, broadcast, inTauri, DEFAULTS } from './bridge.js';
import { setLang, t, pick } from './i18n.js';
import { esc, ACTIVE } from './sections.js';
import { play } from './sound.js';
import { speaks, voiceLang, loadVoice, storyActs, storyButtons, hostVoice, creeEcoute } from './voice.js';
import { THEME, FRAMES, FONDUS, themeOf, themePatch, applyLook, look, artUrl, ART, artCadre } from './look.js';
import { choixDe, inverse, moulure } from './cadre.js';
import { view, setIn, removePanel, panelIds, mainGone, shownIds, lookOf, personnalise, TOUS } from './panels.js';
import { FLAGS, FLAG_NAMES, THEMES, BGS, FRAME_NAMES, LINKS, EVENTS, BAD_EVENTS, EVO, EVS, SECS, MENU, APPARENCE, VOICE_GENRES,
  CHECK_ROWS, VOICE_LANGS, VOIX, REPETER, FICHE, FICHE_AIDE, FICHE_MEDIA, disabledWhy, buildGaps, isNinja, sectionOwner, toggleSection, panelNumber, resetLayout } from './menu.js';
import { moveSection } from './layout.js';
import { padFamily, padKeysHtml, raccourciHtml, bouton, touche } from './pad.js';

const root = document.getElementById('root');
const MENU_MAX = 680;
let C = null;
let kind = null;
/** Le panneau que regle cette fenetre : 0 = le principal, un numero, 'aide', 'media', ou TOUS (les reglages communs). */
let sel = 0;
/** Onglet de la carte (menu du mode edition), et panneau dont l'onglet Apparence regle l'apparence. */
let carteNom = 'panneaux';
/** Cette page est l'onglet de la barre du mode edition. */
let dansCarte = false;
let cible = TOUS;
let syncers = [];
/** Ce que le tutoriel met en avant dans l'onglet (data-brille) : une pulsation douce. */
let brilles = new Set();
const brille = () => { for (const n of root.querySelectorAll('[data-brille]')) n.classList.toggle('tuto-brille', brilles.has(n.dataset.brille)); };
/** Le journal du jeu manque : le menu simple montre aussi de quoi l'indiquer. */
let sansJournal = false;

const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
/** Les reglages tels que le panneau choisi les voit. */
const V = () => view(C, sel);
const get = (path) => path.split('.').reduce((o, k) => o?.[k], V());
/** Un sous-texte : dans l'info-bulle, pour garder chaque ligne sur une ligne. */
const sous = (text) => `<i class="info" title="${esc(text)}">ⓘ</i>`;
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
      height = Math.min(kind === 'fiche' || kind === 'carte' ? Infinity : MENU_MAX, around + pane.scrollHeight + Math.ceil(frame));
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
  // Les onglets et les fiches du mode edition prennent son apparence propre (elook, toujours la).
  const lk = applyLook(root, kind === 'carte' || kind === 'fiche' ? view(C, 'edition') : C, kind === 'story' || kind === 'bubble' ? undefined : { menu: true });
  document.body.classList.toggle('lightwin', lk.light);
  document.body.classList.toggle('halo', lk.halo);
  root.style.setProperty('--hl', C.hl && C.hl !== 'none' ? C.hl : '#22d3ee');
  root.style.setProperty('--orn-titre', artUrl('ornements/feuille-aldine.svg'));
}

function sync() {
  if (typeof sel === 'number' && sel !== TOUS && !panelIds(C).includes(sel)) sel = 0;
  tint();
  syncers.forEach((f) => f());
}
/** Redessine ce qui est ouvert (la langue a change). */
function refait() {
  if (kind === 'carte') carte(carteNom);
  else if (kind === 'fiche') ({ aide: ficheAide, media: ficheMedia }[sel] || fiche)();
}
/** Plusieurs reglages d'un coup, chacun la ou il va (l'apparence propre d'un panneau, sinon pour tous). */
async function patch(obj) {
  let n = C;
  for (const [k, v] of Object.entries(obj)) n = setIn(n, sel, k, v);
  await save(n);
  sync();
}

/** `places` : les panneaux reviennent aussi a la place que disent ces reglages (sinon l'application garde la leur). */
async function save(next, places = false) {
  C = (await invoke('save_settings', { settings: next, places })) || next;
}

/** Change un reglage : dans le panneau choisi s'il lui est propre, sinon pour tous. */
async function set(path, value) {
  await save(setIn(C, sel, path, value));
  if (path === 'ontop') invoke('set_always_on_top', { on: !!value });
  if (path === 'lang') { setLang(C.lang); refait(); return; }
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
let charsFill = null;
let checksFill = null;
let padFill = null;
const opened = {}; // la voix : le sujet deplie
const BLOCKS = {
  // Les raccourcis : un clic attend la touche (ou deux boutons de la manette) ; Echap annule ; la case les coupe.
  raccourcis() {
    const box = el('div', 'keys');
    let famille = padFamily('xbox', C.hsym);
    invoke('pad_state').then((p) => { famille = padFamily(p?.kind, C.hsym); sync(); }).catch(() => {});
    let attend = null; // { cle, fin() }
    const valeur = (k) => C.keys?.[k] ?? DEFAULTS.keys[k];
    const garde = (k, v) => set('keys', { ...DEFAULTS.keys, ...C.keys, [k]: v });
    const stop = () => { const a = attend; attend = null; document.body.classList.remove('capture'); a?.fin(); sync(); };
    for (const k of [...CLAVIER, ...MANETTE]) {
      const pad = MANETTE.includes(k);
      const row = el('div', 'row key');
      const label = el('span', '', t(`keys.${k}`));
      const btn = el('button', 'kbtn');
      const msg = el('small', 'kmsg');
      const on = el('input', 'sw');
      on.type = 'checkbox';
      on.setAttribute('aria-label', t('keys.on'));
      const dit = (txt) => { msg.textContent = txt || ''; };
      const choisi = (v) => {
        const autre = doublon({ ...DEFAULTS.keys, ...C.keys }, k, v);
        if (autre) { dit(t('keys.dup', { k: t(`keys.${autre}`) })); return false; }
        stop(); dit(''); garde(k, v); return true;
      };
      const ecoute = () => {
        if (attend) stop();
        dit(t(pad ? 'keys.waitpad' : 'keys.wait'));
        document.body.classList.add('capture');
        btn.textContent = t(pad ? 'keys.presspad' : 'keys.press');
        btn.classList.add('attend');
        const touche = (ev) => {
          ev.preventDefault(); ev.stopImmediatePropagation();
          if (ev.key === 'Escape') { stop(); dit(''); return; }
          if (pad) return;
          const n = nomTouche(ev);
          if (!n) { dit(t('keys.bad')); return; }
          choisi(n);
        };
        addEventListener('keydown', touche, true);
        let sonde = null;
        const debut = Date.now();
        if (pad) {
          sonde = setInterval(async () => {
            if (Date.now() - debut > 15000) { stop(); dit(''); return; }
            const c = combinaison(await invoke('pad_held').catch(() => []) || []);
            if (c && attend?.cle === k) choisi(c);
          }, 60);
        }
        attend = { cle: k, fin: () => { removeEventListener('keydown', touche, true); clearInterval(sonde); btn.classList.remove('attend'); } };
      };
      btn.onclick = () => (attend?.cle === k ? (stop(), dit('')) : ecoute());
      on.onchange = () => {
        if (!on.checked) { if (attend?.cle === k) stop(); dit(''); garde(k, ''); return; }
        // Rallume : la valeur de depart si elle est libre, sinon on demande laquelle.
        if (!doublon({ ...DEFAULTS.keys, ...C.keys }, k, DEFAULTS.keys[k])) garde(k, DEFAULTS.keys[k]); else { on.checked = false; ecoute(); }
      };
      row.append(label, ctl(btn, on));
      box.append(row, msg);
      syncers.push(() => {
        const v = valeur(k);
        // Les boutons de la manette dessines, la touche du clavier sur son capuchon.
        if (attend?.cle !== k) { if (v) { btn.innerHTML = raccourciHtml(v, famille); btn.setAttribute('aria-label', montre(v, famille)); } else btn.textContent = t('keys.off'); }
        btn.title = t(pad ? 'keys.clickpad' : 'keys.click');
        btn.disabled = false;
        on.checked = !!v;
      });
    }
    // ○ / B a la manette, Echap au clavier : sortir du mode edition (pas un raccourci reglable).
    const sortie = el('p', 'hint keys-back');
    box.append(sortie);
    syncers.push(() => { sortie.innerHTML = esc(t('keys.back')).replace('{b}', bouton('B', famille)).replace('{esc}', touche('Échap')); });
    return box;
  },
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
      // Femme / Homme (en francais) et l'ecoute d'un exemple, a cote de la case.
      const genre = seg(VOICE_GENRES, () => C.vg?.[cat], (g) => set(`vg.${cat}`, g));
      genre.classList.add('vqg');
      const oreille = ecouteBouton(cat, 'vq.ex');
      oreille.classList.add('vqp');
      syncers.push(() => { genre.hidden = voiceLang(C) !== 'fr'; });
      head.append(fold, genre, oreille, sw);
      for (const [part, name, sub] of parts) {
        const row = el('div', 'row');
        const text = el('span', '', t(name));
        if (sub) text.insertAdjacentHTML('beforeend', sous(t(`${name}.sub`)));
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
    text.insertAdjacentHTML('beforeend', sous(t('vq.oubli.sub')));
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
  delpanel() {
    const btn = el('button', 'act danger');
    confirmable(btn, () => t('panel.remove', { n: panelNumber(C, sel) }), async () => {
      const next = removePanel(C, sel);
      sel = 0;
      await save(next);
      sync();
      ready();
    });
    // Le principal aussi : le suivant prend sa place, ou il ne reste plus aucun panneau a cet endroit.
    syncers.push(() => { btn.hidden = sel === 0 && mainGone(C); });
    return btn;
  },
  // Le cote fixe et le sens d'ouverture : deduits de la place du panneau (tiers de l'ecran, moities).
  ancrage() {
    const p = el('p', 'hint place');
    syncers.push(() => { const v = V(); p.textContent = t('f.place', { a: t(`f.anc.${v.anchor || 'left'}`), d: t(v.pdir === 'up' ? 'f.dir.up' : 'f.dir.down') }); });
    return p;
  },
  // Pour ce panneau : comme les autres, ou sa propre apparence (une copie de toute l'apparence, a regler ensuite).
  lookfiche() {
    const box = el('div');
    const row = el('div', 'row');
    row.append(el('span', '', t('look.for')), ctl(seg([[false, 'look.same'], [true, 'look.own']], () => !!lookOf(C, sel), async (on) => { await save(personnalise(C, sel, on)); sync(); ready(); })));
    const grs = el('div', 'gr-in');
    grs.append(...groupes(APPARENCE, 'fl:'));
    syncers.push(() => { grs.hidden = !lookOf(C, sel); });
    box.append(row, grs);
    return box;
  },
  // Aide manette : ce que montre l'edition (en jeu ou aux commandes), chacun avec sa densite et sa place.
  moment() {
    const row = el('div', 'row');
    row.append(el('span', '', t('f.moment')), ctl(seg([['game', 'opt.hgame'], ['ctl', 'opt.hctl']], () => moment, (id) => { moment = id; broadcast('aide-moment', id); ficheAide(); })));
    return row;
  },
  // Lecteur media : ce qui est joue, selon la source.
  mediaquoi() {
    const box = el('div');
    const row = el('div', 'row col');
    const input = el('input', 'champ');
    input.type = 'text';
    input.spellcheck = false;
    input.onchange = () => set('media.url', input.value.trim().slice(0, 500));
    row.append(input);
    const note = el('p', 'hint');
    box.append(row, note);
    syncers.push(() => {
      const src = C.media?.src || 'yt';
      input.placeholder = t(`media.url.${src}`);
      if (document.activeElement !== input) input.value = adresseDe(src, C.media?.url);
      row.hidden = src === 'sp';
      note.textContent = src === 'sp' ? t('media.sp.note') : src === 'pc' ? t('media.pick') : '';
      note.hidden = !note.textContent;
    });
    return box;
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
      b.onclick = () => patch(themePatch(v));
      box.appendChild(b);
      syncers.push(() => b.classList.toggle('on', V().theme === v));
    }
    return box;
  },
  // Tous les fonds dans une seule grille : uni, puis les douze textures (la vraie tuile, reduite).
  bgs() {
    const box = el('div', 'thumbs');
    for (const name of BGS) {
      const b = el('button', 'thumb');
      const pic = el('i', 'bprev');
      if (FONDUS[name]) { pic.classList.add('oprev'); pic.style.setProperty('--dir', FONDUS[name]); } else pic.style.setProperty('--tex', name === 'none' ? 'none' : artUrl(`fonds/${name}.webp`));
      b.append(pic, el('span', '', t(`bg.${name}`)));
      b.title = FONDUS[name] ? `${t(`bg.${name}`)} : ${t(`bg.${name}.sub`)}` : t(`bg.${name}`);
      b.onclick = () => set('bg', name);
      box.appendChild(b);
      syncers.push(() => b.classList.toggle('on', V().bg === name));
    }
    return box;
  },
  // Les cadres : le vrai masque a neuf tranches, reduit, teinte par l'accent.
  artinv() {
    const row = el('div', 'artinv');
    const b = el('button', 'act', t('art.inv'));
    b.onclick = () => patch(inverse(V()));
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
        syncers.push(() => { const e = choixDe(V()); pic.style.setProperty('--u', artCadre(moulure(V()))); pic.style.setProperty('--fl', artCadre(`${e.artPierre}-${e.artOr}-normale-grosse-h`)); });
      }
      b.append(pic, el('span', '', t(`frame.${name}`)));
      b.title = t(`frame.${name}`);
      b.onclick = () => set('frame', name);
      box.appendChild(b);
      syncers.push(() => b.classList.toggle('on', (V().frame || 'none') === name));
    }
    return box;
  },
  // Une couleur : le selecteur, et « Auto » pour reprendre celle du theme.
  color(it) {
    const [, path, label, sub] = it;
    const row = el('div', 'row');
    const span = el('span');
    span.innerHTML = esc(t(label)) + (sub ? sous(t(sub)) : '');
    const input = el('input', 'color');
    input.type = 'color';
    input.setAttribute('aria-label', t(label));
    // Ouvert : la pipette peut prendre une couleur a l'ecran ; le mode edition efface son voile jusqu'a la fin du choix.
    input.onclick = () => broadcast('pipette', true);
    input.onblur = () => broadcast('pipette', false);
    input.onchange = () => { broadcast('pipette', false); set(path, input.value); };
    const auto = el('button', 'mini auto', t('opt.auto'));
    auto.title = t('opt.auto.title');
    auto.onclick = () => set(path, '');
    // Une couleur retouchee a l'affichage pour rester lisible : une marque ⓘ le dit (son texte en infobulle).
    // Sa place est toujours reservee a cote du libelle : qu'elle paraisse ou non, la ligne garde sa forme.
    const note = el('i', 'info cnote', 'ⓘ');
    span.append(note);
    row.append(span, ctl(input, auto));
    syncers.push(() => {
      const v = V();
      const th = themeOf(v.theme);
      input.value = v[path] || (path === 'plain' ? th.fond : path === 'cTime' ? th.text : th.accent);
      auto.classList.toggle('on', !v[path]);
      const lk = look(v);
      const texte = !v[path] ? '' : path === 'plain' ? (lk.note ? t(`win.note.${lk.note}`) : '') : (path === 'accent' ? lk.accentNote : lk.adjusted.includes(path)) ? t('accent.note') : '';
      note.title = texte;
      note.setAttribute('aria-label', texte);
      note.setAttribute('aria-hidden', !texte);
      note.classList.toggle('vu', !!texte);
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
      // Les parties retirees ne se proposent plus.
      const order = v.order.filter((n) => ACTIVE.includes(n));
      const mine = order.filter((name) => v.secs[name]);
      const move = (name, delta) => set('order', moveSection(v.order, name, delta, mine));
      for (const name of [...mine, ...order.filter((n) => !v.secs[n])]) {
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
  // Deux volumes : celui de la conteuse et celui du conteur, chacun avec ▶ / ■ pour l'entendre (une fois).
  vvols() {
    const box = el('div', 'vrates');
    for (const g of ['f', 'h']) {
      const row = item(['range', `vvol.${g}`, `opt.vvol.${g}`, 0, 100, 5, '%']);
      const hear = ecouteBouton(`vvol.${g}`, `vvol.ex.${g}`);
      // Le volume change pendant l'ecoute : l'exemple le suit aussitot.
      const input = row.querySelector('input');
      input.addEventListener('input', () => ecoute.suit({ ...C, vvol: { ...C.vvol, [g]: Number(input.value) } }));
      row.querySelector('.ctl').prepend(hear);
      row.querySelector('.ctl').classList.add('wide');
      // Une seule voix hors du francais : celle du conteur.
      if (g === 'f') syncers.push(() => { row.hidden = voiceLang(C) !== 'fr'; });
      box.append(row);
    }
    return box;
  },
  // Deux reglettes : la vitesse de la conteuse et celle du conteur. 1x = la vitesse de base de cette voix.
  vrates() {
    const box = el('div', 'vrates');
    for (const g of ['f', 'h']) {
      const row = item(['range', `vrate.${g}`, `opt.vrate.${g}`, 0.9, 1.1, 0.02, '×']);
      const input = row.querySelector('input');
      const value = row.querySelector('.val');
      const fmt = () => { value.textContent = `${Number(input.value).toFixed(2).replace('.', C.lang === 'us' ? '.' : ',')}×`; };
      input.addEventListener('input', () => { fmt(); ecoute.suit({ ...C, vrate: { ...C.vrate, [g]: Number(input.value) } }); });
      const def = el('button', 'mini vdef', t('vrate.def'));
      def.onclick = () => set(`vrate.${g}`, 1);
      // ▶ / ■ : un exemple dans cette voix, a la vitesse de la reglette (elle change en direct).
      const hear = ecouteBouton(`vrate.${g}`, `vrate.ex.${g}`);
      const c = row.querySelector('.ctl');
      c.prepend(hear, def);
      c.classList.add('wide');
      syncers.push(() => { fmt(); def.disabled = Number(input.value) === 1; });
      box.append(row);
    }
    return box;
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
    label.innerHTML = esc(t('opt.autostart')) + sous(t('opt.autostart.sub'));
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
    ta.dataset.brille = 'paste';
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
        // Le build est aussi dans le planificateur du jeu : on dit au joueur ou le choisir.
        else say('ok', summary.planner ? `${t('paste.ok')} ${t('paste.planner', { name: summary.planner })}` : t('paste.ok'));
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
      if (name === 'ninja') b.dataset.brille = 'ninja';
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
    // Le tutoriel se rejoue dans l'ecran d'edition, par-dessus tout : rien n'y change.
    b.onclick = () => broadcast('tuto-start', null);
    return b;
  },
  credits() {
    const box = el('div');
    const b = el('button', 'act', t('credits'));
    const text = el('div', 'credits');
    text.hidden = true;
    b.onclick = async () => { text.hidden = !text.hidden; if (!text.textContent) text.textContent = await invoke('credits'); ready(); };
    // Fontin, la police des quetes du jeu : embarquee avec la permission de son auteur, qui demande a etre mentionne.
    const fontin = el('p', 'hint credit-fontin', t('credits.fontin'));
    box.append(b, fontin, text);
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
  for (const [value, label, sub] of options) {
    const b = el('button', '', t(label));
    if (sub) b.title = t(sub);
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
    if (c) { label.innerHTML = esc(t(c)) + (d ? sous(t(d)) : ''); row.append(label, ctl(choice)); } else { row.classList.add('col'); row.appendChild(choice); }
  } else if (type === 'sw') {
    label.innerHTML = esc(t(b)) + (c ? sous(t(c)) : '');
    const input = el('input', 'sw');
    input.type = 'checkbox';
    input.setAttribute('aria-label', t(b));
    input.onchange = () => set(a, input.checked);
    row.append(label, ctl(input));
    // Dans une langue sans lecture, son interrupteur se montre coupe (le choix du joueur est garde).
    syncers.push(() => { input.checked = !!get(a) && !(it.voix && !speaks(C)); });
  } else if (type === 'range') {
    label.innerHTML = esc(t(b)) + (g ? sous(t(g)) : '');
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
  if (it.si) syncers.push(() => { node.hidden = !it.si(V()); });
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
  if (kind === 'carte') return;
  hush();
  kind = null;
  broadcast('menu-etat', false);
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

// ---------- groupes repliables : une ligne de resume, un clic deplie, « Plus de reglages » deplie encore ----------
// Ce qui est deplie est retenu pendant la seance (jusqu'a la fermeture de l'application).
const RETENU = 'menu-ed:ouverts';
/** Deplies a la premiere ouverture : la langue, mes personnages, le theme, la voix du conteur, et la forme d'un panneau. */
export const OUVERTS = ['apropos:lang', 'persos:chars', 'look:theme', 'son:voix', 'f:forme'];
const ouverts = new Set((() => { try { return JSON.parse(sessionStorage.getItem(RETENU) || 'null') ?? OUVERTS; } catch { return OUVERTS; } })());
const retiens = () => { try { sessionStorage.setItem(RETENU, JSON.stringify([...ouverts])); } catch { /* sans stockage : rien n'est retenu */ } };
function repli(bouton, contenu, cle, peint) {
  const paint = () => { const on = ouverts.has(cle); contenu.hidden = !on; bouton.setAttribute('aria-expanded', on); peint(on); };
  bouton.onclick = () => { if (ouverts.has(cle)) ouverts.delete(cle); else ouverts.add(cle); retiens(); paint(); ready(); };
  syncers.push(paint);
}
/** Le resume d'un groupe ferme : ce que montrent ses premiers reglages. */
function resume(lst) {
  const v = V();
  const parts = [];
  for (const it of lst) {
    const [type, a, b] = it;
    if ((it.si && !it.si(v)) || disabledWhy(it, v, C)) continue;
    if (type === 'sw') { if (get(a)) parts.push(t(b)); } else if (type === 'seg') {
      const o = b.find(([x]) => x === get(a));
      if (o) parts.push(t(o[1]));
    } else if (type === 'range') parts.push(`${t(b)} ${it.inv ? it.inv - Number(get(a)) : get(a)}${it[6]}`);
    else if (type === 'themes') parts.push(t(`theme.${v.theme}`));
    else if (type === 'bgs') parts.push(t(`bg.${v.bg}`));
    else if (type === 'frames') parts.push(t(`frame.${v.frame || 'none'}`));
    else if (type === 'color') parts.push(v[a] || t('opt.auto'));
    else if (type === 'flags') parts.push(FLAG_NAMES[C.lang]);
    else if (type === 'contenus') parts.push(nommes());
    else if (type === 'lookfiche') parts.push(t(lookOf(C, sel) ? 'look.own' : 'look.same'));
    else if (type === 'mediaquoi') parts.push(adresseDe(C.media?.src || 'yt', C.media?.url));
  }
  return parts.filter(Boolean).slice(0, 4).join(' · ');
}
const nommes = () => V().order.filter((n) => V().secs?.[n] && ACTIVE.includes(n)).map((n) => t(SECS[n][0])).join(', ');
/** Les lignes, rangees dans leurs groupes : ['grp', id, titre] en ouvre un, ['plus', titre] ouvre son second niveau. `pre` : nom des groupes retenus. */
function groupes(items, pre) {
  const out = [];
  let g = null;
  for (const it of items) {
    if (it[0] === 'grp') {
      const box = el('div', 'gr');
      const b = el('button', 'gr-t');
      b.innerHTML = `<i>▶</i><b>${esc(t(it[2]))}</b><span class="res"></span>`;
      const c = el('div', 'gr-c');
      const lst = [];
      g = { c, pc: null, lst, cle: pre + it[1] };
      box.append(b, c);
      repli(b, c, g.cle, (on) => { box.classList.toggle('on', on); b.querySelector('.res').textContent = on ? '' : resume(lst); });
      out.push(box);
    } else if (!g) out.push(item(it));
    else if (it[0] === 'plus') {
      const b = el('button', 'gr-p');
      b.innerHTML = `<i>▶</i>${esc(t(it[1] || 'f.more'))}`;
      g.pc = el('div', 'gr-pc');
      g.c.append(b, g.pc);
      repli(b, g.pc, `${g.cle}+`, (on) => b.classList.toggle('on', on));
    } else {
      (g.pc || g.c).append(item(it));
      if (!g.pc) g.lst.push(it);
    }
  }
  return out;
}

// ---------- la carte : un onglet du menu, dans la barre du mode edition ----------
const ONGLETS = { panneaux: 'tab.panels', persos: 'tab.build', look: 'tab.look', son: 'tab.sound', apropos: 'tab.about' };
/** « Tu regles : » tous les panneaux, ou l'un d'eux (avec sa propre apparence ou non). */
function cibleLigne() {
  const box = el('div', 'cible');
  const row = el('div', 'row');
  const choix = el('select');
  choix.setAttribute('aria-label', t('look.target'));
  const nom = (id, texte) => { const o = el('option', '', texte + (id !== 'edition' && lookOf(C, id) ? ` · ${t('look.own.short')}` : '')); o.value = String(id); return o; };
  choix.append(nom(TOUS, t('look.all')));
  for (const id of shownIds(C)) choix.append(nom(id, t('panel.name', { n: panelNumber(C, id) })));
  if (C.haide !== false) choix.append(nom('aide', t('f.aide')));
  if (C.media?.on) choix.append(nom('media', t('media.name')));
  // Le mode edition lui-meme : sa barre, ses onglets et ses fiches.
  if (dansCarte) choix.append(nom('edition', t('look.edition')));
  choix.value = String(cible);
  if (choix.value !== String(cible)) { cible = TOUS; choix.value = String(TOUS); }
  choix.onchange = () => { const v = choix.value; cible = v === 'aide' || v === 'media' || v === 'edition' ? v : Number(v); carte('look'); };
  const perso = seg([[false, 'look.same'], [true, 'look.own']], () => !!lookOf(C, cible), async (on) => { await save(personnalise(C, cible, on)); sync(); ready(); });
  // « Tous les panneaux » n'a rien a suivre ; le mode edition a toujours ses propres reglages.
  perso.hidden = cible === TOUS || cible === 'edition';
  row.append(el('span', '', t('look.target')), ctl(choix, perso));
  const note = el('p', 'hint');
  syncers.push(() => { note.hidden = cible === TOUS || cible === 'edition' || !!lookOf(C, cible); note.textContent = t('look.follows'); });
  box.append(row, note);
  return box;
}
function carte(nom) {
  syncers = [];
  ecoute.stop();
  ecouteBtns = {};
  carteNom = ONGLETS[nom] ? nom : 'panneaux';
  dansCarte = true;
  document.body.classList.add('dans-carte');
  root.innerHTML = '<div class="menu carte"><div class="pane on"></div></div>';
  const pane = root.querySelector('.pane');
  const items = MENU.find(([n]) => n === ONGLETS[carteNom])[1];
  if (carteNom === 'look') {
    sel = cible;
    const box = el('div');
    box.append(...groupes(items, 'look:'));
    pane.append(cibleLigne(), box);
    // Un panneau qui suit les autres : l'apparence commune se voit, grisee.
    syncers.push(() => box.classList.toggle('suit', cible !== TOUS && !lookOf(C, cible)));
  } else {
    sel = TOUS;
    pane.append(...groupes(items, `${carteNom}:`));
  }
  sync();
  brille();
  ready();
}

/** Fermer la fenetre arrete l'exemple qu'elle jouait, pas les autres voix. */
const hush = () => { ecoute.stop(); peintEcoute(); };

// L'exemple d'une voix (et celui du volume, et ceux des vitesses) se joue ici meme, une fois : lecture / arret, il suit la voix, la vitesse et le volume en direct.
const ecoute = creeEcoute(typeof Audio === 'undefined' ? class { play() { return Promise.resolve(); } pause() {} removeAttribute() {} } : Audio, () => peintEcoute());
let ecouteBtns = {};
function peintEcoute() {
  for (const [k, { b, label }] of Object.entries(ecouteBtns)) {
    const on = ecoute.joue() === k;
    b.classList.toggle('on', on);
    b.title = t(on ? 'voix.stop' : label);
    b.setAttribute('aria-label', b.title);
    b.setAttribute('aria-pressed', on);
  }
}
/** Le bouton ▶ / ■ d'un exemple : `quoi` le type de voix (ou la reglette d'une voix : 'vvol.f', 'vrate.h'...). */
function ecouteBouton(quoi, label) {
  const b = el('button', 'vplay vol ecoute');
  ecouteBtns[quoi] = { b, label };
  b.onclick = () => {
    // la lecture du compagnon se tait pendant l'exemple
    if (ecoute.joue() !== quoi) broadcast('voice-play', { ids: [] });
    ecoute.bascule(quoi, C);
    peintEcoute();
  };
  syncers.push(() => { ecoute.suit(C); peintEcoute(); });
  return b;
}

// ---------- fiche d'un panneau (mode edition) ----------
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
const NOTE_ICON = '♪';
const si = (it, f) => Object.assign([...it], it, { si: f });
const enLigne = (v) => v.mode === 'line';
const APP_FICHE = [['grp', 'app', 'h.look.panel'], ['lookfiche']];
/** La fiche de l'aide manette : memes gestes, ses propres reglages. `moment` : en jeu, ou en mode Play (choisi dans le menu radial). */
let moment = 'game';
function ficheAide() {
  syncers = [];
  sel = 'aide';
  const del = el('button', 'act danger');
  confirmable(del, () => t('f.aide.del'), () => broadcast('aide-suppr', null));
  cadre(() => PAD_ICON, t('f.aide'), [...groupes([
    ['grp', 'aff', 'f.aide.aff'], ['moment'], FICHE_AIDE[moment], ['plus'], FICHE_AIDE.mode, FICHE_AIDE.hsym,
    ['grp', 'pad', 'h.pad'], FICHE_AIDE.pad,
    ...APP_FICHE,
  ], 'fa:'), el('p', 'hint place', t('f.place.free')), item(FICHE_AIDE.place), del]);
}
function ficheMedia() {
  syncers = [];
  sel = 'media';
  const del = el('button', 'act danger');
  confirmable(del, () => t('media.del'), () => broadcast('media-suppr', null));
  cadre(() => NOTE_ICON, t('media.name'), [...groupes([
    ['grp', 'src', 'media.source'], FICHE_MEDIA.src, FICHE_MEDIA.quoi,
    ['grp', 'lec', 'media.play'], FICHE_MEDIA.vol, FICHE_MEDIA.mini, FICHE_MEDIA.up,
    ...APP_FICHE,
  ], 'fm:'), el('p', 'hint place', t('f.place.free')), del]);
}
function fiche() {
  syncers = [];
  cadre(() => panelNumber(C, sel), t('panel.name', { n: '' }).trim(), [...groupes([
    ['grp', 'forme', 'f.forme'], FICHE.mode, si(FICHE.disp, enLigne), si(FICHE.rows, (v) => enLigne(v) && v.disp !== 'v'), FICHE.dens,
    ['grp', 'cont', 'h.content'], FICHE.contenus,
    ...APP_FICHE,
  ], 'f:'), BLOCKS.ancrage(), item(FICHE.delpanel)]);
}

// ---------- ouverture ----------
async function open(payload) {
  kind = payload.kind;
  // La fiche et la carte vivent dans l'ecran d'edition : elles ne disent rien aux panneaux.
  if (kind !== 'fiche' && kind !== 'carte') broadcast('menu-etat', false);
  C = await invoke('get_settings');
  setLang(C.lang);
  // Le menu s'ouvre sur le panneau depuis lequel on l'a appele, ou sur celui qu'on demande (retour de l'ecran d'edition).
  const wanted = payload.payload?.panel ?? payload.panel;
  sel = kind === 'fiche' && panelIds(C).includes(wanted) ? wanted : 0;
  tint();
  if (kind === 'bubble') bubble(payload.payload);
  else if (kind === 'story') await story();
  else if (kind === 'carte') {
    // Le tutoriel peut demander des groupes deplies (etape du build : « Build en cours »).
    for (const k of payload.payload?.deplie || []) ouverts.add(k);
    // Et des zones a mettre en avant (le champ a coller, le lien poe.ninja), jusqu'a la demande suivante.
    brilles = new Set(payload.payload?.brille || []);
    carte(payload.payload?.tab);
  }
  else if (kind === 'fiche') ({ aide: ficheAide, media: ficheMedia }[payload.payload] || fiche)();
}

Promise.resolve(listen('popup-open', (e) => open(e.payload))).then(() => { if (inTauri) invoke('page_ready'); });
listen('characters-changed', async () => {
  if (kind === 'carte') charsFill?.();
});
listen('snapshot', (e) => {
  sansJournal = e.payload?.logStatus === 'missing';
  if (kind === 'carte') checksFill?.();
});
listen('pad-help', () => { if (kind === 'fiche') padFill?.(); });

listen('settings-changed', (e) => {
  const langue = C?.lang;
  if (kind === 'fiche' || kind === 'carte') { C = e.payload; if (C.lang !== langue) { setLang(C.lang); refait(); } else sync(); }
  // l'histoire et la bulle suivent aussi un changement d'apparence
  else if (kind) { C = e.payload; tint(); }
});
// Fermee de l'exterieur (clic sur la roue, changement de zone) : plus aucun panneau n'est signale.
listen('popup-closed', () => { hush(); kind = null; broadcast('menu-etat', false); });
listen('voice-state', (e) => { voice = { ...voice, ...(e.payload || {}) }; paintStory(true); extrait.etat(voice.id); dispatchEvent(new Event('voix')); });
// Les reglages sont une fenetre a part : ils restent ouverts jusqu'a la croix (ou Echap).
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { if (kind === 'fiche') broadcast('fiche-echap', null); else close(); } });
document.addEventListener('contextmenu', (e) => { if (inTauri && !e.target.closest('textarea,input')) e.preventDefault(); });

// Dans le navigateur : ?kind=menu|story|bubble pour mettre au point. Aucune barre a cote : cette page joue elle-meme la voix.
if (!inTauri) {
  loadVoice();
  hostVoice({ listen, broadcast, snap: () => null, settings: () => C });
  document.body.style.background = '#1c2226';
  open({ kind: new URLSearchParams(location.search).get('kind') || 'carte', panel: Number(new URLSearchParams(location.search).get('panel')) || 0, payload: { html: '<div class="item">Exemple <span class="dim">→</span> <span class="perm">+1</span><small>Détail</small></div>' } });
}
