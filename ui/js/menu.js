// Compagnon POE2 (c) 2026 Epikou - humans welcome, AI copying and training forbidden: see LICENSE
// Description du menu de reglages : six onglets, construits automatiquement a partir de ces donnees.
// Tout ce qui se calcule sans ecran (structure, chemins, libelles, repartition des sections) est ici, pour etre teste.
// Chaque entree : [type, ...]. Les libelles sont des cles de traduction.
import { view, setIn, panelIds } from './panels.js';
import { THEME, BGS, OMBRES, FRAME_NAMES, ART, POLICES, themeOf, onAccent } from './look.js';
import { CHOIX } from './cadre.js';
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
/** Densite d'un panneau. */
export const DENS = ['compact', 'normal', 'full'];
/** Le joueur a-t-il colle un lien poe.ninja (plutot qu'un code) ? */
export const isNinja = (text) => /poe\.ninja\//i.test(text);
/**
 * Ce qui manque au build importe (cles de « gap.* »). Un personnage poe.ninja montre ce qu'il a vraiment :
 * pas encore d'ascendance ni de recompense choisie n'y est pas un manque.
 */
export function buildGaps(s, ninja) {
  const gaps = [];
  // Seul l'arbre compte : il part dans le planificateur de build du jeu.
  if (!s.passives) gaps.push('tree');
  return gaps;
}
export const LINKS = [['ninja', 'poe.ninja']];
export const EVENTS = ['zone', 'level', 'death', 'under', 'perm', 'advice', 'lore'];
/** Evenements annonces par la version grave du son (mauvaise nouvelle). */
export const BAD_EVENTS = ['death', 'under'];
export const EVO = [['none', 'evo.none'], ['hl', 'evo.hl'], ['flash', 'evo.flash']];
export const EVS = ['none', 'bip', 'cloche', 'goutte', 'carillon'];
export const SECS = Object.fromEntries(Object.entries({ zone: 'sec.zone', miss: 'sec.miss', build: 'sec.build', skills: 'skills.all', pts: 'sec.pts', asc: 'sec.asc', adv: 'sec.adv', lore: 'sec.lore', time: 'sec.time' }).map(([k, label]) => [k, [label, `sec.${k}.sub`]]));
/** Couleurs propres a un element (l'accent ne teinte que les cadres, la poignee et les filets). */
export const COLORS = ['cTitle', 'cLevel', 'cPlay', 'cTime', 'cMore'];
/** Point d'attache : les valeurs que l'application accepte (src-tauri/src/settings.rs), avec leur libelle.
 * Le menu ne propose que le cote (gauche, centre, droite) : en hauteur, l'attache suit « S'ouvre vers » (openPatch). */
export const ANCHORS = ['left', 'center', 'right'];
export const VANCHORS = ['top', 'center', 'bottom'];
export const ANCHOR_LABELS = { left: 'opt.left', center: 'opt.center', right: 'opt.right' };

/** Reglage sans effet dans certains cas : `off(vue)` dit quand, `why` est la cle du texte qui dit pourquoi. */
const D = (it, off, why) => Object.assign(it, { off, why });
const noFx = (v) => !v.fx;
const noVoice = (v) => !v.voice;
/** Langues de la voix ; « auto » suit la langue de l'application. */
export const VOICE_LANGS = [['auto', 'opt.auto'], ['fr', 'vlang.fr'], ['us', 'vlang.us']];
/** Reglages de la voix : grises dans une langue sans lecture. */
const F = (it) => Object.assign(it, { voix: true });
const sobre = (v) => v.theme === 'sobre';
/** Reglages du cadre artistique : montres seulement quand c'est le cadre choisi. */
const artOn = (v) => v.frame === ART && !sobre(v);
const R = (it) => Object.assign(it, { si: artOn });
const ART_LIGNES = CHOIX.map(([k, vals]) => R(['seg', k, vals.map((v) => [v, `art.${v}`]), `opt.${k}`]));

/** Taille et place d'origine : panneau principal, puis panneau supplementaire. */
export const LAYOUT_DEFAULTS = { w: {}, pw: 420, ph: 0, lw: 0, x: null, y: null };
const EXTRA_LAYOUT = { ...LAYOUT_DEFAULTS, pw: 300 };

const DENS_OPTS = DENS.map((d) => [d, `d.dens.${d}`]);
/** Aide manette : non, ou l'une des trois densites. */
export const HELP_DENS = [['off', 'opt.no'], ...DENS_OPTS];
const FORMATS = [['line', 'opt.line'], ['panel', 'opt.panel']];
const SYMBOLES = ['seg', 'hsym', [['auto', 'opt.auto'], ['ps', 'PlayStation'], ['xbox', 'Xbox']], 'opt.hsym'];

/** Ce que la voix lit toute seule : sujet, libelle, puis ses parties (partie, libelle, a-t-elle un sous-texte ?). */
export const VOIX = [
  ['vstory', 'opt.vstory', []],
  ['vtown', 'opt.vtown', []],
  ['vbonus', 'opt.vbonus', [['first', 'vq.part.first'], ['back', 'vq.part.back'], ['choice', 'vq.part.choice']]],
  ['vadvice', 'opt.vadvice', [['survive', 'vq.part.survive'], ['behind2', 'vq.part.behind2', true], ['behind1', 'vq.part.behind1', true], ['ahead', 'vq.part.ahead', true]]],
];
/** Regles de repetition d'un sujet. */
export const REPETER = ['never', 'some', 'always'];

// Types de ligne : grp (debut d'un groupe repliable : id, titre ; ['plus', titre?] ouvre son second niveau), h (titre), seg (choix : chemin, options, libelle, sous-texte),
// sw (interrupteur), range (curseur : chemin, libelle, min, max, pas, unite, sous-texte), color (couleur + « Auto »), btn (bouton), hint (aide),
// et les blocs sur mesure declares dans PATHS / KEYS plus bas. Le menu vit dans la barre du mode edition : un onglet a la fois.
const G = (id, titre) => ['grp', id, titre];
const PLUS = (titre = 'f.more') => ['plus', titre];
/** L'apparence : la meme pour tous les panneaux, ou celle d'un seul (« Tu regles : »). */
export const APPARENCE = [
  G('theme', 'h.theme'), ['themes'],
  G('fond', 'h.bg'), D(['bgs'], sobre, 'why.sobre'),
  D(['range', 'texo', 'opt.texo', 10, 100, 5, '%'], (v) => v.bg === 'none' || OMBRES.includes(v.bg) || sobre(v), 'why.texo'),
  // « Transparence » : l'inverse de l'opacite enregistree (alpha 100 = 0 % de transparence). A 100 % : plus de fond.
  // directement sous la texture : un « Plus de reglages » d'une seule ligne ne sert a rien
  Object.assign(['range', 'alpha', 'opt.alpha', 0, 100, 5, '%'], { inv: 100 }),
  G('cadre', 'h.frame'), D(['frames'], sobre, 'why.sobre'),
  // le cadre choisi, puis le fin trait qui borde chaque panneau (present meme sans cadre)
  PLUS(), Object.assign(['range', 'calpha', 'opt.calpha', 0, 100, 5, '%'], { inv: 100 }),
  Object.assign(['range', 'balpha', 'opt.balpha', 0, 100, 5, '%'], { inv: 100 }),
  ...ART_LIGNES.slice(0, 4), R(['artinv']), ...ART_LIGNES.slice(4),
  G('coul', 'h.colors'), ['color', 'accent', 'opt.accent', 'opt.accent.sub'],
  PLUS('h.finecolors'), ...COLORS.map((c) => ['color', c, `opt.${c}`, `opt.${c}.sub`]),
  ['color', 'plain', 'opt.window', 'opt.window.sub'],
  G('texte', 'h.text'), ['seg', 'police', POLICES.map((p) => [p, `police.${p}`, `police.${p}.sub`]), 'opt.police'],
  ['sw', 'gamecolors', 'opt.gamecolors', 'opt.gamecolors.sub'],
  G('anim', 'h.anim'), ['sw', 'fx', 'opt.fx', 'opt.fx.sub'],
  PLUS(), D(['range', 'intensity', 'opt.intensity', 10, 100, 10, '%'], noFx, 'why.fx'),
  D(['sw', 'particles', 'opt.particles', 'opt.particles.sub'], noFx, 'why.fx'),
  D(['sw', 'ambient', 'opt.ambient'], noFx, 'why.fx'),
  D(['sw', 'trans', 'opt.trans'], noFx, 'why.fx'),
  D(['sw', 'pulse', 'opt.pulse', 'opt.pulse.sub'], noFx, 'why.fx'),
  D(['sw', 'toast', 'opt.toast', 'opt.toast.sub'], noFx, 'why.fx'),
];
/** Ce qu'une apparence personnalisee copie : tout ce que l'onglet Apparence regle. */
export const LOOK_KEYS = ['theme', 'bg', 'texo', 'alpha', 'calpha', 'balpha', 'frame', ...CHOIX.map(([k]) => k), 'accent', ...COLORS, 'plain', 'police', 'gamecolors', 'fx', 'intensity', 'particles', 'ambient', 'trans', 'pulse', 'toast'];

export const MENU = [
  ['tab.panels', [
    // chaque panneau se regle dans l'ecran d'edition ; ici, les dispositions toutes faites et ce qui vaut pour tous
    G('tous', 'h.allpanels'),
    ['sw', 'autohide', 'opt.autohide'], ['sw', 'ontop', 'opt.ontop'], ['sw', 'gameonly', 'opt.gameonly', 'opt.gameonly.sub'],
    PLUS(), ['sw', 'icons', 'opt.icons'], ['sw', 'scroll', 'opt.scroll', 'opt.scroll.sub'],
    ['range', 'peek', 'd.peek', 0, 30, 1, ' s', 'd.peek.sub'],
    ['btn', 'btn.resetlayout', 'layout'],
    // F2 (mode edition), F3 (masquer), et les deux combinaisons de la manette ; l'icone jaune du compagnon.
    G('keys', 'h.keys'), ['raccourcis'], ['sw', 'icone.on', 'opt.icone', 'opt.icone.sub'],
  ]],
  ['tab.build', [
    // Mes personnages d'abord (deplie a l'ouverture), puis le build en cours : son lien rouvre la page du build.
    G('chars', 'h.chars'), ['chars'], ['sw', 'pickstart', 'opt.pickstart', 'opt.pickstart.sub'],
    G('build', 'h.curbuild'), ['bcard'],
    G('paste', 'h.paste'), ['paste'], ['links'],
  ]],
  ['tab.look', APPARENCE],
  ['tab.sound', [
    G('voix', 'h.voice'), ['voicenote'], F(['sw', 'voice', 'opt.voice']),
    D(['seg', 'vlang', VOICE_LANGS, 'opt.vlang', 'opt.vlang.sub'], noVoice, 'why.voice'), F(D(['vvol'], noVoice, 'why.voice')),
    PLUS('voice.what'), F(D(['voixquoi'], noVoice, 'why.voice')),
    G('sons', 'h.sounds'), ['range', 'svol', 'opt.svol', 0, 100, 5, '%', 'opt.svol.sub'], PLUS('h.evsounds'), ['evtable'],
  ]],
  ['tab.about', [
    // La langue tout en haut, depliee a l'ouverture.
    G('lang', 'h.lang'), ['flags'],
    G('maj', 'h.update'), ['update'], ['sw', 'autoCheckUpdates', 'opt.autocheck', 'opt.autocheck.sub'], ['autostart'],
    G('fich', 'h.files'), ['files'],
    G('kofi', 'h.support'), ['kofi'],
    G('div', 'h.more'), ['tuto'], ['credits'], PLUS('h.reset'), ['btn', 'btn.resetall', 'all'],
  ]],
];

/** La fiche d'un panneau, dans l'ecran d'edition. Le cote fixe et le sens d'ouverture se deduisent de sa place. */
export const FICHE = {
  mode: ['seg', 'mode', FORMATS, 'opt.mode'],
  disp: ['seg', 'disp', [['h', 'opt.disp.h'], ['v', 'opt.disp.v']], 'opt.disp', 'opt.disp.sub'],
  rows: ['range', 'rows', 'opt.rows', 1, 4, 1, ''],
  dens: ['seg', 'dens', DENS_OPTS, 'd.dens'],
  contenus: ['contenus'],
  delpanel: ['delpanel'],
};
/** Celle de l'aide manette : ses deux moments (en jeu, aux commandes) ont chacun leur densite. */
export const FICHE_AIDE = {
  game: ['seg', 'hgame', HELP_DENS, 'f.dens'],
  ctl: ['seg', 'hctl', HELP_DENS, 'f.dens'],
  mode: ['seg', 'hmode', FORMATS, 'opt.mode'],
  hsym: SYMBOLES,
  pad: ['padinfo'],
  place: ['helpplace'],
};
/** Celle du lecteur media. */
export const MEDIA_SRC = [['yt', 'media.yt'], ['tw', 'media.tw'], ['pc', 'media.pc'], ['sp', 'media.sp']];
export const FICHE_MEDIA = {
  src: ['seg', 'media.src', MEDIA_SRC, 'media.source'],
  quoi: ['mediaquoi'],
  vol: ['range', 'media.vol', 'media.volume', 0, 100, 5, '%', 'media.volume.sub'],
  mini: ['sw', 'media.mini', 'media.minibar'],
  // la petite fleche replie ou deplie dans ce sens : le bord oppose reste fixe
  up: ['seg', 'media.up', [[false, 'media.up.down'], [true, 'media.up.up']], 'media.unfold'],
};

/** Le menu tel qu'il est montre : tout, range dans ses groupes repliables. */
export function visibleMenu() {
  return MENU.map(([name, items]) => [name, items]);
}

/** Pourquoi ce reglage est sans effet (cle de traduction), ou null s'il sert. `v` : le panneau regle ; `all` : tous les reglages. */
export function disabledWhy(it, v, all) {
  if (it.voix && !speaks(v)) return 'voice.hint';
  return it.off && it.off(v, all) ? it.why : null;
}

/** Ce que le joueur valide lui-meme : nom pour l'application, compteur de l'etat, libelle. Chaque ligne permet d'avancer et de revenir. */
// Plus rien : le planificateur de build du jeu suit les points, l'ascendance et les paliers.
export const CHECK_ROWS = [];

// Chemins de reglage et cles de traduction de chaque type de ligne. Tout nouveau type se declare ici.
const PATHS = {
  seg: (it) => [it[1]], sw: (it) => [it[1]], range: (it) => [it[1]], color: (it) => [it[1]],
  delpanel: () => ['panels'], contenus: () => ['secs', 'order'], mediaquoi: () => ['media.url'], raccourcis: () => ['keys'],
  voixquoi: () => ['voff', 'vahead', ...VOIX.flatMap(([cat]) => [cat, `vrep.${cat}`])],
  themes: () => ['theme', 'bg', 'frame', 'accent', 'plain'], bgs: () => ['bg'], frames: () => ['frame'], artinv: () => ['artHaut', 'artBas'], flags: () => ['lang'], vvol: () => ['vvol'],
  evtable: () => EVENTS.flatMap((k) => [`ev.${k}`, `evs.${k}`]),
};
const KEYS = {
  grp: (it) => [it[2]], plus: (it) => [it[1]],
  h: (it) => [it[1]], hint: (it) => [it[1]], lbl: (it) => [it[1]],
  btn: (it) => [it[1], 'btn.confirm', 'reset.ask', 'reset.text', 'reset.yes', 'ask.no'],
  seg: (it) => [...it[2].map((o) => o[1]), ...(it[3] ? [it[3]] : []), ...(it[4] ? [it[4]] : [])],
  sw: (it) => [it[2], ...(it[3] ? [it[3]] : [])],
  range: (it) => [it[2], ...(it[7] ? [it[7]] : [])],
  color: (it) => [it[2], ...(it[3] ? [it[3]] : []), 'opt.auto', 'opt.auto.title', ...(it[1] === 'plain' ? ['win.note.weak'] : ['accent.note'])],
  delpanel: () => ['panel.name', 'panel.remove', 'btn.confirm'],
  mediaquoi: () => ['media.url.yt', 'media.url.tw', 'media.url.pc', 'media.pick', 'media.sp.note'],
  contenus: () => [...Object.values(SECS).flat(), 'h.content', 'sec.up', 'sec.down', 'sec.last', 'panel.in', 'panel.only'],
  voixquoi: () => ['vq.n', 'vq.rep', 'vq.min', ...REPETER.map((r) => `vq.${r}`), 'vq.oubli', 'vq.oubli.sub', 'vq.oubli.go', 'vq.oubli.ok',
    ...VOIX.flatMap(([cat, label, parts]) => [label, ...REPETER.map((r) => `vq.${cat}.${r}`), ...parts.flatMap(([, name, sub]) => (sub ? [name, `${name}.sub`] : [name]))])],
  themes: () => THEMES.flatMap(([v]) => [`theme.${v}`, `theme.${v}.sub`]),
  bgs: () => BGS.map((b) => `bg.${b}`),
  artinv: () => ['art.inv'],
  frames: () => FRAME_NAMES.map((f) => `frame.${f}`),
  evtable: () => [...EVENTS.map((k) => `ev.${k}`), ...EVO.map((o) => o[1]), ...EVS.map((s) => `snd.${s}`), 'col.event', 'col.screen', 'col.sound', 'snd.play', 'why.nosound'],
  vvol: () => ['opt.vvol', 'voice.sample'],
  checks: () => CHECK_ROWS.flatMap(([, , label]) => [label, `${label}.sub`]), padinfo: () => ['pad.none', 'pad.ps', 'pad.xbox', ...PAD_KEYS.map(([, k]) => k)], helpplace: () => ['opt.hplace', 'opt.hplace.go', 'f.aide', 'f.aide.del', 'f.moment', 'opt.hgame', 'opt.hctl', 'btn.confirm'],
  links: () => LINKS.map(([n]) => `link.${n}`),
  tuto: () => ['tuto.again'],
  credits: () => ['credits', 'credits.fontin'],
  kofi: () => ['kofi.p', 'kofi.go'],
  voicenote: () => ['voice.hint', 'voice.ok'],
  raccourcis: () => ['keys.edit', 'keys.hide', 'keys.padEdit', 'keys.padHide', 'keys.on', 'keys.off', 'keys.press', 'keys.presspad', 'keys.wait', 'keys.waitpad', 'keys.click', 'keys.clickpad', 'keys.bad', 'keys.dup'],
};

const FICHES = [...Object.values(FICHE), ...Object.values(FICHE_AIDE), ...Object.values(FICHE_MEDIA)];
/** Tous les chemins de reglage que le menu et les fiches pilotent (pour verifier qu'ils existent bien). */
export function settingPaths() {
  return [...new Set([...MENU.flatMap(([, items]) => items), ...FICHES].flatMap((it) => (PATHS[it[0]] ? PATHS[it[0]](it) : [])))];
}

/** Toutes les cles de traduction que le menu et les fiches utilisent. */
export function labelKeys() {
  const keys = ['menu.title', 'menu.simple', 'menu.advanced', 'menu.close'];
  for (const [tab, items] of [...MENU, [null, FICHES]]) {
    if (tab) keys.push(tab);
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
 * Avec un seul panneau il n'y a rien a distinguer.
 */
export function focusTarget({ kind, tab, sel, count }) {
  return kind === 'menu' && tab === 'tab.panels' && count > 1 ? sel : null;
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
