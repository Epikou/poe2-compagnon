// Compagnon POE2 (c) 2026 Epikou - humans welcome, AI copying and training forbidden: see LICENSE
// Plusieurs panneaux : le principal garde ses reglages a la racine, les autres dans `panels`.
// Chaque panneau a sa forme (format, sections, taille, place) ; tout le reste (sons, voix...) est commun.
// L'apparence aussi, sauf pour un panneau qui a la sienne (`look`, une copie complete) : l'aide manette la garde dans `hlook`, le lecteur dans `media.look`.

export const PANEL_KEYS = ['mode', 'rows', 'pdir', 'disp', 'secs', 'order', 'fs', 'anchor', 'vanchor', 'w', 'pw', 'ph', 'lw', 'x', 'y', 'rw', 'rh', 'dens', 'look'];
/** Tout ce que regle l'onglet Apparence : ce qu'une apparence personnalisee copie. */
export const LOOK_KEYS = ['theme', 'bg', 'texo', 'alpha', 'calpha', 'balpha', 'frame', 'artPierre', 'artOr', 'artHaut', 'artBas', 'artCotes', 'artPointes', 'artTaille',
  'accent', 'cTitle', 'cLevel', 'cPlay', 'cTime', 'cMore', 'plain', 'police', 'gamecolors', 'fx', 'intensity', 'particles', 'ambient', 'trans', 'pulse', 'toast'];
/** Le reglage commun de l'apparence (« Tous les panneaux ») : aucun panneau n'y met la sienne. */
export const TOUS = -1;
export const MAX_PANELS = 7;
const SECTIONS = ['zone', 'miss', 'build', 'skills', 'pts', 'asc', 'adv', 'lore', 'time'];
/** Les parties qu'on peut montrer (les autres sont retirees, voir sections.js). */
const ACTIVE = SECTIONS.filter((n) => !['build', 'skills', 'pts', 'asc'].includes(n));

const find = (settings, id) => (id > 0 ? (settings.panels || []).find((p) => p.id === id) : null);

/** Numeros des panneaux : 0 (le principal) puis les autres. */
export function panelIds(settings) {
  return [0, ...(settings.panels || []).map((p) => p.id)];
}

/** Le principal a ete retire : il ne montre plus rien (sa fenetre reste, effacee). */
export function mainGone(settings) {
  return ACTIVE.every((n) => !settings.secs?.[n]);
}

/**
 * Le panneau s'efface entierement, roue comprise : rien a montrer (le principal comme les autres), ou principal retire.
 * Il reste visible en edition (`inFrame`), quand on le regle (`focused`), et pour un message du compagnon.
 */
export function blankPanel({ nothing, message, panel, settings, inFrame, focused }) {
  if (inFrame || focused || message) return false;
  return nothing || (panel === 0 && mainGone(settings));
}

/** Les panneaux a montrer et a regler : sans le principal retire. Zero panneau est possible. */
export function shownIds(settings) {
  return panelIds(settings).filter((id) => id !== 0 || !mainGone(settings));
}

/**
 * Les sections qu'un panneau supplementaire montre vraiment : une section deja active dans un panneau qui le precede
 * (etat herite d'anciens reglages) ne s'affiche que dans le premier. Jamais un panneau vide : s'il ne lui resterait rien, il garde les siennes.
 */
function ownSecs(settings, p) {
  const before = [settings, ...(settings.panels || []).slice(0, settings.panels.indexOf(p))];
  const secs = Object.fromEntries(Object.entries(p.secs || {}).map(([k, on]) => [k, !!on && !before.some((x) => x.secs?.[k])]));
  return Object.values(secs).some(Boolean) ? secs : p.secs;
}

/** Les reglages tels qu'un panneau les voit : les communs, avec sa propre forme par-dessus. */
export function view(settings, id) {
  const p = find(settings, id);
  if (!p) return { ...settings, ...(id === TOUS ? {} : lookOf(settings, id) || {}), panelId: typeof id === 'string' ? id : 0 };
  const out = { ...settings, ...(p.look || {}), panelId: p.id };
  for (const k of PANEL_KEYS) out[k] = p[k];
  out.secs = ownSecs(settings, p);
  return out;
}

/** Range dans les reglages la forme d'un panneau (et, pour le principal, tout le reste aussi). */
export function store(settings, id, C) {
  const { panelId, ...rest } = C;
  const p = find(settings, id);
  // Le principal qui a sa propre apparence : elle ne remplace pas celle des autres.
  if (!p && settings.look) for (const k of LOOK_KEYS) rest[k] = settings[k];
  if (!p) return { ...settings, ...rest, panels: settings.panels || [] };
  const next = { ...p };
  for (const k of PANEL_KEYS) next[k] = C[k];
  // La vue cache les sections deja montrees ailleurs : on ne range que ce que le panneau a vraiment change.
  const shown = ownSecs(settings, p);
  next.secs = { ...p.secs };
  for (const [k, on] of Object.entries(C.secs || {})) if (on !== shown[k]) next.secs[k] = on;
  return { ...settings, panels: settings.panels.map((x) => (x.id === p.id ? next : x)) };
}

/** Change un reglage par son chemin ("secs.pts", "theme") : dans le panneau s'il lui est propre, sinon en commun. */
export function setIn(settings, id, path, value) {
  const keys = path.split('.');
  const own = id === TOUS ? null : lookOf(settings, id);
  if (own && keys.length === 1 && LOOK_KEYS.includes(keys[0])) return withLook(settings, id, { ...own, [keys[0]]: value });
  const p = PANEL_KEYS.includes(keys[0]) ? find(settings, id) : null;
  const root = structuredClone(p || settings);
  // Changer de disposition (horizontale / verticale) oublie la largeur reglee pour l'autre : chacune repart de sa largeur naturelle.
  if (path === 'disp' && root.disp !== value) root.lw = 0;
  const last = keys.pop();
  keys.reduce((o, k) => (o[k] ??= {}), root)[last] = value;
  return p ? { ...settings, panels: settings.panels.map((x) => (x.id === p.id ? root : x)) } : root;
}

/** La section qu'un nouveau panneau prendrait, et le panneau qui la lui cede (`from` : son numero, ou null si elle est libre). */
function nextSection(settings) {
  const ids = panelIds(settings);
  const owner = (name) => ids.find((id) => view(settings, id).secs?.[name]);
  // La premiere section affichee nulle part.
  const free = ACTIVE.find((name) => owner(name) === undefined);
  if (free) return { name: free, from: null };
  // Tout est deja montre : « time » change de panneau, si son proprietaire garde autre chose.
  const from = owner('time');
  const left = ACTIVE.filter((n) => view(settings, from).secs?.[n]).length;
  return left > 1 ? { name: 'time', from } : null;
}

/** Pourquoi on ne peut pas ajouter de panneau (cle de traduction), ou null si c'est possible. */
export function addPanelWhy(settings) {
  if ((settings.panels || []).length >= MAX_PANELS) return 'panel.max';
  return nextSection(settings) ? null : 'panel.nosec';
}

/**
 * Ajoute un panneau : format panneau, une seule section — jamais une section deja affichee ailleurs.
 * Impossible (voir addPanelWhy) : les memes reglages sont rendus.
 */
export function addPanel(settings) {
  if (addPanelWhy(settings)) return settings;
  // Plus aucun panneau : le principal revient, a sa place, avec une section.
  if (mainGone(settings)) return { ...settings, secs: Object.fromEntries(SECTIONS.map((s) => [s, s === nextSection(settings).name])) };
  const panels = settings.panels || [];
  const take = nextSection(settings);
  let id = 1;
  while (panels.some((p) => p.id === id)) id += 1;
  const secs = Object.fromEntries(SECTIONS.map((s) => [s, s === take.name]));
  const panel = { id, mode: 'panel', rows: 1, pdir: 'down', disp: 'h', secs, order: [...SECTIONS], fs: settings.fs || 15, anchor: 'left', vanchor: 'top', w: {}, pw: 300, ph: 0, lw: 0, x: null, y: null, rw: null, rh: null, dens: 'normal', look: null };
  const base = take.from == null ? settings : setIn(settings, take.from, `secs.${take.name}`, false);
  return { ...base, panels: [...(base.panels || []), panel] };
}

/** Supprime un panneau. Le principal : le suivant prend sa place, tel quel ; s'il etait seul, il ne montre plus rien. */
export function removePanel(settings, id) {
  const panels = settings.panels || [];
  if (id !== 0) return { ...settings, panels: panels.filter((p) => p.id !== id) };
  if (!panels.length) return { ...settings, secs: Object.fromEntries(SECTIONS.map((s) => [s, false])) };
  const [next, ...rest] = panels;
  const out = { ...settings, panels: rest };
  for (const k of PANEL_KEYS) out[k] = next[k];
  return out;
}

/** La base de l'apparence du mode edition. */
export const EDITION_BASE = { theme: 'wraeclast', bg: 'obsidienne', frame: 'artistique' };
/**
 * L'apparence propre a ce panneau (0, un numero, 'aide', 'media'), ou null s'il suit les autres.
 * Le mode edition ('edition') a toujours la sienne, complete : ce qu'il a enregistre, sinon sa base, le reste copie de tous.
 */
export function lookOf(settings, id) {
  if (id === 'aide') return settings.hlook || null;
  if (id === 'edition') return { ...Object.fromEntries(LOOK_KEYS.map((k) => [k, structuredClone(settings[k])])), ...EDITION_BASE, ...(settings.elook || {}) };
  if (id === 'media') return settings.media?.look || null;
  if (id === 0) return settings.look || null;
  return find(settings, id)?.look || null;
}
/** Range cette apparence propre (null : le panneau suit de nouveau les autres). */
export function withLook(settings, id, look) {
  if (id === 'aide') return { ...settings, hlook: look };
  if (id === 'edition') return { ...settings, elook: look };
  if (id === 'media') return { ...settings, media: { ...settings.media, look } };
  if (id === 0) return { ...settings, look };
  return { ...settings, panels: (settings.panels || []).map((p) => (p.id === id ? { ...p, look } : p)) };
}
/** « Personnalisee » : une copie de toute l'apparence commune ; « Comme les autres » : plus rien de propre. */
export function personnalise(settings, id, on) {
  return withLook(settings, id, on ? Object.fromEntries(LOOK_KEYS.map((k) => [k, structuredClone(settings[k])])) : null);
}
