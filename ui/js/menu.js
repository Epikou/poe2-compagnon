// Compagnon POE2 (c) 2026 Epikou - humans welcome, AI copying and training forbidden: see LICENSE
// Description du menu de reglages : six onglets, construits automatiquement a partir de ces donnees.
// Tout ce qui se calcule sans ecran (structure, chemins, libelles, repartition des sections) est ici, pour etre teste.
// Chaque entree : [type, ...]. Les libelles sont des cles de traduction.
import { view, setIn, panelIds } from './panels.js';
import { THEME, BGS, FRAME_NAMES, themeOf, onAccent } from './look.js';
import { PRESETS } from './presets.js';
import { PAD_KEYS } from './pad.js';
import { speaks } from './voice.js';

export const FLAGS = {
  us: '<svg viewBox="0 0 34 22"><rect width="34" height="22" fill="#fff"/><g fill="#b22234"><rect width="34" height="1.7"/><rect y="3.4" width="34" height="1.7"/><rect y="6.8" width="34" height="1.7"/><rect y="10.2" width="34" height="1.7"/><rect y="13.6" width="34" height="1.7"/><rect y="17" width="34" height="1.7"/><rect y="20.3" width="34" height="1.7"/></g><rect width="14" height="11.9" fill="#3c3b6e"/><g fill="#fff"><circle cx="3" cy="3" r=".8"/><circle cx="7" cy="3" r=".8"/><circle cx="11" cy="3" r=".8"/><circle cx="5" cy="6" r=".8"/><circle cx="9" cy="6" r=".8"/><circle cx="3" cy="9" r=".8"/><circle cx="7" cy="9" r=".8"/><circle cx="11" cy="9" r=".8"/></g></svg>',
  es: '<svg viewBox="0 0 34 22"><rect width="34" height="22" fill="#aa151b"/><rect y="5.500" width="34" height="11" fill="#f1bf00"/><rect x="8" y="8.500" width="4" height="5" rx="1" fill="#aa151b"/></svg>',
  fr: '<svg viewBox="0 0 34 22"><rect width="34" height="22" fill="#fff"/><rect width="11.4" height="22" fill="#0055a4"/><rect x="22.6" width="11.4" height="22" fill="#ef4135"/></svg>',
};
export const FLAG_NAMES = { us: 'English', es: 'Español', fr: 'Français' };

/** Theme : nom, accent, puis les deux tons du fond (pour la vignette). Valeurs de look.js, ordre de la grille. */
export const THEMES = ['reliquaire', 'givre', 'vaal', 'wraeclast', 'exile', 'sobre'].map((k) => [k, THEME[k].accent, THEME[k].fond, THEME[k].fond]);
export { BGS, FRAME_NAMES, onAccent };
/** Densite d'un panneau, et prereglages d'affichage (voir presets.js). */
export const DENS = ['compact', 'normal', 'full'];
/** Ou montrer un contenu : le bouton du menu passe d'une position a la suivante. */
export const WHEN = ['both', 'town', 'map'];
export const nextWhen = (w) => WHEN[(Math.max(0, WHEN.indexOf(w)) + 1) % WHEN.length];
/** Le joueur a-t-il colle un lien poe.ninja (plutot qu'un code) ? */
export const isNinja = (text) => /poe\.ninja\//i.test(text);
/**
 * Ce qui manque au build importe (cles de « gap.* »). Un personnage poe.ninja montre ce qu'il a vraiment :
 * pas encore d'ascendance ni de recompense choisie n'y est pas un manque.
 */
export function buildGaps(s, ninja) {
  const gaps = [];
  if (!s.skills) gaps.push('skills');
  if (!s.passives) gaps.push('tree');
  if (!ninja && !s.ascendancy) gaps.push('ascend');
  if (!ninja && !s.quests) gaps.push('quests');
  return gaps;
}
export const LINKS = [['ninja', 'poe.ninja']];
export const EVENTS = ['zone', 'level', 'palier', 'death', 'under', 'perm', 'advice', 'lore'];
/** Evenements annonces par la version grave du son (mauvaise nouvelle). */
export const BAD_EVENTS = ['death', 'under'];
export const EVO = [['none', 'evo.none'], ['hl', 'evo.hl'], ['flash', 'evo.flash']];
export const EVS = ['none', 'bip', 'cloche', 'goutte', 'carillon'];
export const SECS = Object.fromEntries(Object.entries({ zone: 'sec.zone', miss: 'sec.miss', build: 'sec.build', skills: 'skills.all', pts: 'sec.pts', adv: 'sec.adv', lore: 'sec.lore', time: 'sec.time' }).map(([k, label]) => [k, [label, `sec.${k}.sub`]]));
/** Couleurs propres a un element (l'accent ne teinte que les cadres, la poignee et les filets). */
export const COLORS = ['cTitle', 'cLevel', 'cPlay', 'cTime', 'cMore'];
/** Point d'attache : les valeurs que l'application accepte (src-tauri/src/settings.rs), avec leur libelle.
 * Le menu ne propose que le cote (gauche, centre, droite) : en hauteur, l'attache suit « S'ouvre vers » (openPatch). */
export const ANCHORS = ['left', 'center', 'right'];
export const VANCHORS = ['top', 'center', 'bottom'];
export const ANCHOR_LABELS = { left: 'opt.left', center: 'opt.center', right: 'opt.right' };
export const VANCHOR_LABELS = { top: 'opt.top', center: 'opt.middle', bottom: 'opt.bottom' };

/** Marque un reglage comme reserve au menu avance. */
const A = (it) => Object.assign(it, { adv: true });
/** Reglage sans effet dans certains cas : `off(vue)` dit quand, `why` est la cle du texte qui dit pourquoi. */
const D = (it, off, why) => Object.assign(it, { off, why });
/** Sous-reglage : affiche en retrait sous celui dont il depend. */
const S = (it) => Object.assign(it, { sub: true });
const noFx = (v) => !v.fx;
const noVoice = (v) => !v.voice;
/** Langues de la voix ; « auto » suit la langue de l'application. */
export const VOICE_LANGS = [['auto', 'opt.auto'], ['fr', 'vlang.fr'], ['us', 'vlang.us']];
/** Reglages de la voix : grises dans une langue sans lecture. */
const F = (it) => Object.assign(it, { voix: true });
const sobre = (v) => v.theme === 'sobre';

/** Taille et place d'origine : panneau principal, puis panneau supplementaire. */
export const LAYOUT_DEFAULTS = { w: {}, pw: 420, ph: 0, lw: 0, x: null, y: null };
const EXTRA_LAYOUT = { ...LAYOUT_DEFAULTS, pw: 300 };

/** Aide manette : non, ou l'une des trois densites. */
export const HELP_DENS = [['off', 'opt.no'], ...DENS.map((d) => [d, `d.dens.${d}`])];

// Types de ligne : h (titre), seg (choix : chemin, options, libelle, sous-texte), sw (interrupteur), range (curseur : chemin, libelle, min, max, pas, unite, sous-texte),
// color (couleur + « Auto »), btn (bouton), hint (aide), et les blocs sur mesure declares dans PATHS / KEYS plus bas.
export const MENU = [
  ['tab.panels', [
    ['h', 'd.preset'], ['presets'],
    // ce qui suit regle le panneau choisi par les puces...
    ['h', 'h.panels'], ['panels'],
    ['seg', 'mode', [['line', 'opt.line'], ['panel', 'opt.panel']], 'opt.mode'],
    D(['range', 'rows', 'opt.rows', 1, 4, 1, ''], (v) => v.mode !== 'line', 'why.rows'),
    ['dir'],
    ['seg', 'dens', DENS.map((d) => [d, `d.dens.${d}`]), 'd.dens', 'd.dens.sub'],
    ['h', 'h.content'], ['secs'],
    A(['h', 'h.anchor']), A(['anchor']),
    ['delpanel'],
    // ... et ceci vaut pour tous les panneaux a la fois
    A(['h', 'h.allpanels']),
    A(['sw', 'autohide', 'opt.autohide']), A(['sw', 'icons', 'opt.icons']),
    A(D(['sw', 'details', 'opt.details'], (v, all = v) => ![all, ...(all.panels || [])].some((p) => p.mode === 'panel'), 'why.details')),
    A(['sw', 'scroll', 'opt.scroll', 'opt.scroll.sub']),
    A(['range', 'peek', 'd.peek', 0, 30, 1, ' s', 'd.peek.sub']), A(['range', 'hold', 'opt.hold', 3, 60, 1, ' s']),
    A(['sw', 'lock', 'opt.lock', 'opt.lock.sub']), A(['sw', 'ontop', 'opt.ontop']), A(['sw', 'gameonly', 'opt.gameonly', 'opt.gameonly.sub']),
    A(['btn', 'btn.resetlayout', 'layout']),
  ]],
  ['tab.build', [
    ['h', 'h.chars'], ['chars'],
    ['h', 'h.curbuild'], ['bcard'], ['h', 'h.checks'], ['checks'],
    ['h', 'h.paste'], ['paste'],
    ['h', 'h.find'], ['links'], ['hint', 'find.hint'],
  ]],
  ['tab.look', [
    ['h', 'h.theme'], ['themes'],
    ['h', 'h.colors'], ['color', 'accent', 'opt.accent', 'opt.accent.sub'],
    ...COLORS.map((c) => ['color', c, `opt.${c}`, `opt.${c}.sub`]),
    ['color', 'plain', 'opt.window', 'opt.window.sub'],
    ['h', 'h.bg'], D(['bgs'], sobre, 'why.sobre'),
    D(['range', 'texo', 'opt.texo', 10, 100, 5, '%'], (v) => v.bg === 'none' || sobre(v), 'why.texo'),
    // « Transparence » : l'inverse de l'opacite enregistree (alpha 100 = 0 % de transparence).
    Object.assign(['range', 'alpha', 'opt.alpha', 0, 80, 5, '%'], { inv: 100 }),
    ['h', 'h.frame'], D(['frames'], sobre, 'why.sobre'), ['hint', 'frame.hint'],
    ['h', 'h.text'], ['range', 'fs', 'opt.fs', 10, 34, 1, 'px'],
    A(['sw', 'gamecolors', 'opt.gamecolors', 'opt.gamecolors.sub']),
    ['h', 'h.anim'], ['sw', 'fx', 'opt.fx', 'opt.fx.sub'],
    A(S(D(['range', 'intensity', 'opt.intensity', 10, 100, 10, '%'], noFx, 'why.fx'))),
    A(S(D(['sw', 'particles', 'opt.particles', 'opt.particles.sub'], noFx, 'why.fx'))),
    A(S(D(['sw', 'ambient', 'opt.ambient'], noFx, 'why.fx'))),
    A(S(D(['sw', 'trans', 'opt.trans'], noFx, 'why.fx'))),
    A(S(D(['sw', 'pulse', 'opt.pulse', 'opt.pulse.sub'], noFx, 'why.fx'))),
    A(S(D(['sw', 'toast', 'opt.toast', 'opt.toast.sub'], noFx, 'why.fx'))),
  ]],
  ['tab.sound', [
    ['h', 'h.sounds'], ['range', 'svol', 'opt.svol', 0, 100, 5, '%', 'opt.svol.sub'], ['evtable'],
    ['h', 'h.voice'], ['voicenote'], F(['sw', 'voice', 'opt.voice']),
    D(['seg', 'vlang', VOICE_LANGS, 'opt.vlang', 'opt.vlang.sub'], noVoice, 'why.voice'), F(D(['vvol'], noVoice, 'why.voice')),
    F(D(['lbl', 'voice.what'], noVoice, 'why.voice')),
    F(S(D(['sw', 'vstory', 'opt.vstory'], noVoice, 'why.voice'))), F(S(D(['sw', 'vtown', 'opt.vtown'], noVoice, 'why.voice'))),
    F(S(D(['sw', 'vbonus', 'opt.vbonus'], noVoice, 'why.voice'))), F(S(D(['sw', 'vadvice', 'opt.vadvice'], noVoice, 'why.voice'))),
    F(S(D(['sw', 'vbuild', 'opt.vbuild', 'opt.vbuild.sub'], noVoice, 'why.voice'))),
  ]],
  ['tab.pad', [
    ['h', 'h.pad'], ['padinfo'],
    ['sw', 'perInput', 'opt.perInput', 'opt.perInput.sub'],
    ['seg', 'hsym', [['auto', 'opt.auto'], ['ps', 'PlayStation'], ['xbox', 'Xbox']], 'opt.hsym'],
    ['h', 'h.padhelp'],
    ['seg', 'hgame', HELP_DENS, 'opt.hgame', 'opt.hgame.sub'],
    ['seg', 'hctl', HELP_DENS, 'opt.hctl', 'opt.hctl.sub'],
    ['seg', 'hmode', [['line', 'opt.line'], ['panel', 'opt.panel']], 'opt.mode'],
    ['range', 'hfs', 'opt.hfs', 10, 34, 1, 'px'],
    ['helpplace'],
    ['h', 'h.pick'], ['sw', 'pickstart', 'opt.pickstart', 'opt.pickstart.sub'],
  ]],
  ['tab.about', [
    ['h', 'h.lang'], ['flags'],
    ['h', 'h.support'], ['kofi'],
    ['autostart'],
    ['h', 'h.update'], ['update'], A(['sw', 'autoCheckUpdates', 'opt.autocheck', 'opt.autocheck.sub']),
    A(['h', 'h.files']), A(['files']),
    A(['h', 'h.more']), A(['tuto']), A(['credits']),
    A(['btn', 'btn.resetall', 'all']),
  ]],
];

/** Le menu tel qu'il est montre : tout en mode avance, l'essentiel sinon (sans titre laisse seul). */
export function visibleMenu(advanced) {
  if (advanced) return MENU.map(([name, items]) => [name, items]);
  return MENU.filter((tab) => !tab.adv).map(([name, items]) => {
    const kept = items.filter((it) => !it.adv);
    return [name, kept.filter((it, i) => it[0] !== 'h' || (kept[i + 1] && kept[i + 1][0] !== 'h'))];
  });
}

/** Pourquoi ce reglage est sans effet (cle de traduction), ou null s'il sert. `v` : le panneau regle ; `all` : tous les reglages. */
export function disabledWhy(it, v, all) {
  if (it.voix && !speaks(v)) return 'voice.hint';
  return it.off && it.off(v, all) ? it.why : null;
}

/** Ce que le joueur valide lui-meme : nom pour l'application, compteur de l'etat, libelle. Chaque ligne permet d'avancer et de revenir. */
export const CHECK_ROWS = [['passive', 'passives', 'pts.taken'], ['ascend', 'ascend', 'asc.taken'], ['build', 'steps', 'steps.taken'], ['quest', 'quests', 'quest.taken']];

// Chemins de reglage et cles de traduction de chaque type de ligne. Tout nouveau type se declare ici.
const PATHS = {
  seg: (it) => [it[1]], sw: (it) => [it[1]], range: (it) => [it[1]], color: (it) => [it[1]],
  panels: () => ['panels'], presets: () => ['panels', 'dens', 'mode', 'secs'], delpanel: () => ['panels'], dir: () => ['pdir', 'pop', 'vanchor'], secs: () => ['secs', 'order', 'when'], anchor: () => ['anchor'],
  themes: () => ['theme', 'bg', 'frame', 'accent', 'plain'], bgs: () => ['bg'], frames: () => ['frame'], flags: () => ['lang'], vvol: () => ['vvol'],
  evtable: () => EVENTS.flatMap((k) => [`ev.${k}`, `evs.${k}`]),
};
const KEYS = {
  h: (it) => [it[1]], hint: (it) => [it[1]], lbl: (it) => [it[1]],
  btn: (it) => [it[1], 'btn.confirm', 'reset.ask', 'reset.text', 'reset.yes', 'ask.no'],
  seg: (it) => [...it[2].map((o) => o[1]), ...(it[3] ? [it[3]] : []), ...(it[4] ? [it[4]] : [])],
  sw: (it) => [it[2], ...(it[3] ? [it[3]] : [])],
  range: (it) => [it[2], ...(it[7] ? [it[7]] : [])],
  color: (it) => [it[2], ...(it[3] ? [it[3]] : []), 'opt.auto', 'opt.auto.title', ...(it[1] === 'plain' ? ['win.note.weak'] : ['accent.note'])],
  panels: () => ['panel.name', 'panel.add', 'panel.max', 'panel.nosec'],
  presets: () => [...PRESETS.flatMap((n) => [`d.preset.${n}`, `d.preset.${n}.sub`]), 'd.preset.undo', 'preset.active'],
  delpanel: () => ['panel.remove', 'btn.confirm'],
  dir: () => ['opt.pdir', 'opt.pdown', 'opt.pup'],
  secs: () => [...Object.values(SECS).flat(), 'sec.up', 'sec.down', 'sec.last', 'panel.in', 'panel.only', ...WHEN.flatMap((w) => [`when.${w}`, `when.${w}.sub`])],
  anchor: () => [...Object.values(ANCHOR_LABELS), 'anchor.hint'],
  themes: () => THEMES.flatMap(([v]) => [`theme.${v}`, `theme.${v}.sub`]),
  bgs: () => BGS.map((b) => `bg.${b}`),
  frames: () => FRAME_NAMES.map((f) => `frame.${f}`),
  evtable: () => [...EVENTS.map((k) => `ev.${k}`), ...EVO.map((o) => o[1]), ...EVS.map((s) => `snd.${s}`), 'col.event', 'col.screen', 'col.sound', 'snd.play', 'why.nosound'],
  vvol: () => ['opt.vvol', 'voice.sample'],
  checks: () => CHECK_ROWS.flatMap(([, , label]) => [label, `${label}.sub`]), padinfo: () => ['pad.none', 'pad.ps', 'pad.xbox', ...PAD_KEYS.map(([, k]) => k)], helpplace: () => ['opt.hplace', 'opt.hplace.sub', 'opt.hplace.go'],
  links: () => LINKS.map(([n]) => `link.${n}`),
  tuto: () => ['tuto.again'],
  credits: () => ['credits'],
  kofi: () => ['kofi.p', 'kofi.go'],
  voicenote: () => ['voice.hint', 'voice.ok'],
};

/** Tous les chemins de reglage que le menu pilote (pour verifier qu'ils existent bien). */
export function settingPaths() {
  return [...new Set(MENU.flatMap(([, items]) => items).flatMap((it) => (PATHS[it[0]] ? PATHS[it[0]](it) : [])))];
}

/** Toutes les cles de traduction que le menu utilise. */
export function labelKeys() {
  const keys = ['menu.title', 'menu.simple', 'menu.advanced', 'menu.close'];
  for (const [tab, items] of MENU) {
    keys.push(tab);
    for (const it of items) {
      if (KEYS[it[0]]) keys.push(...KEYS[it[0]](it));
      if (it.why) keys.push(it.why);
    }
  }
  return [...new Set(keys)];
}

// ---------- panneaux ----------
const shown = (secs) => Object.values(secs || {}).filter(Boolean).length;

/** Numero affiche d'un panneau : 1 pour le principal, puis dans l'ordre. */
export function panelNumber(settings, id) {
  return Math.max(0, panelIds(settings).indexOf(id)) + 1;
}

/** Un autre panneau montre-t-il deja cette section ? Rend son numero interne, ou null. */
export function sectionOwner(settings, sel, name) {
  const id = panelIds(settings).find((p) => p !== sel && view(settings, p).secs?.[name]);
  return id === undefined ? null : id;
}

/**
 * Montre ou cache une section dans un panneau. La montrer ici la retire des autres panneaux.
 * Jamais un panneau sans section : dans ce cas rien ne change (les memes reglages sont rendus).
 */
export function toggleSection(settings, sel, name, on) {
  const here = view(settings, sel).secs || {};
  if (!on) return here[name] && shown(here) > 1 ? setIn(settings, sel, `secs.${name}`, false) : settings;
  let next = settings;
  for (const id of panelIds(settings)) {
    const secs = view(settings, id).secs || {};
    if (id === sel || !secs[name]) continue;
    if (shown(secs) < 2) return settings;
    next = setIn(next, id, `secs.${name}`, false);
  }
  return setIn(next, sel, `secs.${name}`, true);
}

/**
 * Le panneau a mettre en surbrillance a l'ecran (evenement 'panel-focus' { id }), ou null : celui que regle l'onglet Panneaux du menu.
 * Avec un seul panneau il n'y a rien a distinguer : il ne s'allume que si l'on clique sa puce (`picked`).
 */
export function focusTarget({ kind, tab, sel, count, picked = false }) {
  if (kind !== 'menu' || tab !== 'tab.panels') return null;
  return count > 1 || picked ? sel : null;
}

/** « S'ouvre vers » : le sens propre a ce panneau — la bulle d'une barre, l'empilement des cases d'un panneau. */
export function opensTo(v) {
  return v.pdir === 'up' ? 'up' : 'down';
}

/** Ce que ce choix ecrit : le sens, la bulle, et le bord qui reste en place quand le panneau grandit. */
export function openPatch(dir) {
  return { pdir: dir, pop: dir, vanchor: dir === 'up' ? 'bottom' : 'top' };
}

/** Replacer les panneaux : taille et place d'origine pour tous, contenu intact. */
export function resetLayout(settings) {
  return { ...settings, ...structuredClone(LAYOUT_DEFAULTS), panels: (settings.panels || []).map((p) => ({ ...p, ...structuredClone(EXTRA_LAYOUT) })) };
}

// ---------- couleur du menu ----------
/** L'accent du menu : celui que l'utilisateur a choisi, sinon celui du theme. */
export function menuAccent(settings) {
  if (/^#[0-9a-f]{6}$/i.test(settings?.accent || '')) return settings.accent;
  return themeOf(settings?.theme).accent;
}
