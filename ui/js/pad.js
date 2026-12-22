// Compagnon POE2 (c) 2026 Epikou - humans welcome, AI copying and training forbidden: see LICENSE
// Manette : passer d'un bouton a l'autre a travers tous les panneaux, et l'aide a l'ecran. Tout est pur, pour etre teste.
import { t } from './i18n.js';

/** Le bouton allume en premier : point passif, puis palier, puis lecture du recit ; sinon le premier disponible. */
export const FIRST = ['pt-done', 'step-done', 'voice'];
/** Ce que le stick parcourt dans un panneau : les boutons lecture et les icones valider (✓ : « c'est fait »), jamais les retours en arriere. */
export const PAD_SEL = '.vplay, .ptok[data-act$="-done"]';

/**
 * Tous les boutons, dans l'ordre ou le stick les parcourt : panneau par panneau (de gauche a droite), puis dans l'ordre d'affichage.
 * `lists` : { numero du panneau (ou 'media', le lecteur): { x, y, keys } } ; une cle commence par le nom de l'action (« pt-done#0 »).
 */
export function padFlat(lists) {
  return Object.entries(lists)
    .map(([id, l]) => ({ id: /^\d+$/.test(id) ? Number(id) : id, ...l }))
    .sort((a, b) => a.x - b.x || a.y - b.y || String(a.id).localeCompare(String(b.id), 'en', { numeric: true }))
    .flatMap((p) => p.keys.map((key) => ({ id: p.id, key })));
}
const at = (flat, cur) => (cur ? flat.findIndex((x) => x.id === cur.id && x.key === cur.key) : -1);

export function padStart(flat) {
  for (const act of FIRST) {
    const found = flat.find((x) => x.key.split('#')[0] === act);
    if (found) return found;
  }
  return flat[0] || null;
}
/** Le bouton voisin, en boucle. */
export function padNext(flat, cur, delta) {
  if (!flat.length) return null;
  const i = at(flat, cur);
  return i < 0 ? padStart(flat) : flat[(i + delta + flat.length) % flat.length];
}
/** Les boutons ont change : on garde le meme s'il existe encore, sinon celui qui a pris sa place. */
export function padKeep(flat, cur, index) {
  if (at(flat, cur) >= 0) return cur;
  return cur ? flat[Math.min(Math.max(0, index), flat.length - 1)] || null : padStart(flat);
}
export const padIndex = at;

// ---------- aide a l'ecran ----------
const svg = (w, h, body, cls = '') => `<svg class="gl ${cls}" viewBox="0 0 ${w} ${h}" style="--r:${w / h}" aria-hidden="true">${body}</svg>`;
const S = 'fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"';
const txt = (s, x = 12, y = 16, size = 10) => `<text x="${x}" y="${y}" font-size="${size}" text-anchor="middle" font-family="Segoe UI,sans-serif" font-weight="700" fill="currentColor">${s}</text>`;
const stick = (s) => svg(24, 24, `<circle cx="12" cy="12" r="10.5" ${S} stroke-width="1.6"/><circle cx="12" cy="12" r="7.6" ${S} stroke-width="1" opacity=".55"/>${txt(s, 12, 15.4, 9)}`);
const move = (path) => svg(30, 24, `<circle cx="15" cy="12" r="7.5" ${S} stroke-width="1.6"/><circle cx="15" cy="12" r="3.6" fill="currentColor"/><path d="${path}" fill="currentColor"/>`);
const round = (body, cls) => svg(24, 24, `<circle cx="12" cy="12" r="10.5" ${S} stroke-width="1.6" opacity=".7"/>${body}`, cls);

/** Dessins des boutons : ceux gravés sur chaque manette. */
export const GLYPHS = {
  ps: {
    // Create : une pilule debout sous trois rayons ; Options : une pilule debout sous trois traits.
    back: svg(16, 24, `<rect x="4.500" y="10" width="7" height="13" rx="3.500" ${S} stroke-width="1.6"/><path d="M8 7V2M3.500 7.500L1.500 4M12.500 7.500l2-3.500" ${S} stroke-width="1.5"/>`),
    start: svg(16, 24, `<rect x="4.500" y="10" width="7" height="13" rx="3.500" ${S} stroke-width="1.6"/><path d="M3.500 1.500h9M3.500 4.200h9M3.500 6.900h9" ${S} stroke-width="1.4"/>`),
    l3: stick('L3'), r3: stick('R3'),
    ok: round(`<path d="M8 8l8 8M16 8l-8 8" ${S} stroke-width="2"/>`, 'b-cross'),
    no: round(`<circle cx="12" cy="12" r="4.8" ${S} stroke-width="2"/>`, 'b-circle'),
  },
  xbox: {
    // Vue : deux carres qui se chevauchent ; Menu : trois traits. Chacun dans son bouton rond.
    back: round(`<rect x="6.800" y="7" width="7" height="6" rx=".8" ${S} stroke-width="1.4"/><path d="M10.500 15.500v1h7v-6h-1.500" ${S} stroke-width="1.4"/>`),
    start: round(`<path d="M7.500 8.500h9M7.500 12h9M7.500 15.500h9" ${S} stroke-width="1.7"/>`),
    l3: stick('LS'), r3: stick('RS'),
    ok: round(txt('A', 12, 16.2, 12), 'b-a'),
    no: round(txt('B', 12, 16.2, 12), 'b-b'),
  },
};
// Les autres boutons qu'un raccourci peut prendre : formes generiques (gachettes, bumpers, croix directionnelle).
const shoulder = (s) => svg(28, 20, `<path d="M3 17.500V9.500C3 5.500 6 2.500 10 2.500h8c4 0 7 3 7 7v8z" ${S} stroke-width="1.6"/>${txt(s, 14, 14.6, 8.5)}`);
const trigger = (s) => svg(24, 24, `<path d="M4 22.500V9C4 4.800 7.500 1.500 12 1.500S20 4.800 20 9v13.500z" ${S} stroke-width="1.6"/>${txt(s, 12, 16.5, 8.5)}`);
const dpad = (rot) => svg(24, 24, `<path d="M9 2.500h6v6.500h6.500v6H15v6.500H9V15H2.500V9H9z" ${S} stroke-width="1.4" opacity=".6"/><path d="M12 4.500l-2.600 3.400h5.200z" fill="currentColor" transform="rotate(${rot} 12 12)"/>`);
const PLUS = {
  ps: { X: round(`<rect x="7.500" y="7.500" width="9" height="9" ${S} stroke-width="1.900"/>`, 'b-square'), Y: round(`<path d="M12 6.500l5.200 9H6.800z" ${S} stroke-width="1.900"/>`, 'b-tri'), LB: shoulder('L1'), RB: shoulder('R1'), LT: trigger('L2'), RT: trigger('R2') },
  xbox: { X: round(txt('X', 12, 16.2, 12), 'b-x'), Y: round(txt('Y', 12, 16.2, 12), 'b-y'), LB: shoulder('LB'), RB: shoulder('RB'), LT: trigger('LT'), RT: trigger('RT') },
};
const FLECHES = { UP: dpad(0), RIGHT: dpad(90), DOWN: dpad(180), LEFT: dpad(270) };
/** Le dessin d'un bouton nomme comme l'application (START, BACK, L3, A, LB...). */
export function bouton(nom, family = 'xbox') {
  const f = family === 'ps' ? 'ps' : 'xbox';
  const g = GLYPHS[f];
  return { START: g.start, BACK: g.back, L3: g.l3, R3: g.r3, A: g.ok, B: g.no }[nom] || PLUS[f][nom] || FLECHES[nom] || `<kbd class="kc">${escHtml(nom)}</kbd>`;
}
const escHtml = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
/** Une touche du clavier : un petit capuchon avec son nom. */
export const touche = (nom) => `<kbd class="kc">${escHtml(nom === 'Escape' ? 'Échap' : nom)}</kbd>`;
/** Un raccourci tel qu'on le montre : les boutons de la manette dessines (« L3+R3 »), ou la touche du clavier. */
export const raccourciHtml = (valeur, family) => (!valeur ? '' : valeur.includes('+')
  ? `<span class="hk">${valeur.split('+').map((b) => bouton(b, family)).join('<i class="pl">+</i>')}</span>`
  : touche(valeur));
/** Le rouage (le menu) : au trait fin, huit dents regulieres, comme les autres icones. Le meme sur la poignee des panneaux (overlay.html). */
export const GEAR = '<path d="M13.15 6.06L14.96 6.59L14.96 9.41L13.15 9.94L13.01 10.27L13.92 11.92L11.92 13.92L10.27 13.01L9.94 13.15L9.41 14.96L6.59 14.96L6.06 13.15L5.73 13.01L4.08 13.92L2.08 11.92L2.99 10.27L2.85 9.94L1.04 9.41L1.04 6.59L2.85 6.06L2.99 5.73L2.08 4.08L4.08 2.08L5.73 2.99L6.06 2.85L6.59 1.04L9.41 1.04L9.94 2.85L10.27 2.99L11.92 2.08L13.92 4.08L13.01 5.73Z" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/><circle cx="8" cy="8" r="2.3" fill="none" stroke="currentColor" stroke-width="1.3"/>';
const COMMON = { lr: move('M4.500 7.500v9L0 12zM25.500 7.500v9L30 12z'), ud: move('M11.500 3h7L15 0zM11.500 21h7L15 24z') };
const ICONS = {
  gear: svg(16, 16, GEAR, 'ico'),
  eye: svg(20, 16, `<path d="M1.500 8S4.500 2.500 10 2.500 18.500 8 18.500 8 15.500 13.500 10 13.500 1.500 8 1.500 8z" ${S} stroke-width="1.6"/><circle cx="10" cy="8" r="2.400" fill="currentColor"/><path d="M3.500 15L16.500 1" ${S} stroke-width="1.800"/>`, 'ico'),
  move: svg(20, 16, `<path d="M6 3.500L1.500 8 6 12.500M14 3.500L18.500 8 14 12.500M2 8h16" ${S} stroke-width="1.900"/>`, 'ico'),
  updown: svg(14, 16, `<path d="M3 5l4-4 4 4M3 11l4 4 4-4M7 1.500v13" ${S} stroke-width="1.900"/>`, 'ico'),
  check: svg(16, 16, `<path d="M2 8.500l4 4L14 3.500" ${S} stroke-width="2.400"/>`, 'ico'),
  back: svg(18, 16, `<path d="M6 2L2 6l4 4M2.500 6h9a4.500 4.500 0 010 9H8" ${S} stroke-width="1.900"/>`, 'ico'),
};
/** Pour chaque contexte : les boutons, l'icone du mode compact, le libelle et sa precision (etendu). */
export const HELP = {
  // En jeu, les deux sticks et le rouage : le menu radial (masquer s'y trouve aussi).
  game: [[['l3', 'r3'], 'gear', 'ph.menu']],
  // Mode Play (choisi dans le menu radial) : de bouton lecture en bouton lecture.
  ctl: [[['lr'], 'move', 'ph.move'], [['ok'], 'check', 'ph.voice'], [['no'], 'back', 'ph.back']],
  pick: [[['ud'], 'updown', 'ph.choose'], [['ok'], 'check', 'ph.play']],
  radial: [[['lr'], 'move', 'ph.rmove'], [['ok'], 'check', 'ph.ok'], [['no'], 'back', 'ph.back']],
};
/** Symboles a montrer : ceux choisis dans les reglages, sinon ceux de la manette branchee. */
export const padFamily = (kind, sym) => (sym === 'ps' || sym === 'xbox' ? sym : kind === 'ps' ? 'ps' : 'xbox');
/** Densite de l'aide pour ce contexte (chacun garde la sienne). */
export const helpDens = (ctx, settings) => (ctx === 'game' ? settings.hgame : ctx === 'ctl' ? settings.hctl : 'normal');

/** Le contenu de l'aide. En compact : les boutons colles et une icone, rien d'autre. */
export function helpHtml(ctx, family, dens, combos = null) {
  const glyph = (k) => COMMON[k] || GLYPHS[family][k] || bouton(k, family);
  // Les raccourcis tels que le joueur les a regles (un raccourci coupe n'est pas montre).
  const regle = (keys, label) => {
    const v = label === 'ph.menu' || label === 'ph.hide' ? combos?.padHide : undefined;
    return v === undefined ? keys : v ? v.split('+') : null;
  };
  const items = HELP[ctx].map(([k0, icon, label]) => [regle(k0, label), icon, label]).filter(([keys]) => keys).map(([keys, icon, label]) => {
    if (dens === 'compact') return `<span class="hi">${keys.map(glyph).join('')}${ICONS[icon]}</span>`;
    const more = dens === 'full' ? `<small>${t(`${label}.more`)}</small>` : '';
    return `<span class="hi"><span class="hk">${keys.map(glyph).join('<i class="pl">+</i>')}</span><span class="hl">${t(label)}${more}</span></span>`;
  }).join('');
  return (dens === 'full' ? `<div class="ttl"><span>${t(`ph.t.${ctx}`)}</span></div>` : '') + `<div class="his">${items}</div>`;
}
/** Toutes les touches, expliquees de la meme facon dans l'onglet Manette et dans le tutoriel. */
export const PAD_KEYS = [[['l3', 'r3'], 'pk.take'], [['lr'], 'pk.move'], [['ok'], 'pk.ok'], [['no'], 'pk.back'], [['l3', 'r3'], 'pk.hide']];
export const padKeysHtml = (family) => PAD_KEYS.map(([keys, label]) => `<div class="pk"><span class="hk">${keys.map((k) => COMMON[k] || GLYPHS[family][k]).join('<i class="pl">+</i>')}</span><span>${t(label)}</span></div>`).join('');
export const helpKeys = () => Object.entries(HELP).flatMap(([ctx, list]) => [`ph.t.${ctx}`, ...list.flatMap(([, , l]) => [l, `${l}.more`])]);
