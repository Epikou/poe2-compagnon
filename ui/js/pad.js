// Compagnon POE2 (c) 2026 Epikou - humans welcome, AI copying and training forbidden: see LICENSE
// Manette : passer d'un bouton a l'autre a travers tous les panneaux, et l'aide a l'ecran. Tout est pur, pour etre teste.
import { t } from './i18n.js';

/** Le bouton allume en premier : point passif, puis palier, puis lecture du recit ; sinon le premier disponible. */
export const FIRST = ['pt-done', 'step-done', 'voice'];

/**
 * Tous les boutons, dans l'ordre ou le stick les parcourt : panneau par panneau (de gauche a droite), puis dans l'ordre d'affichage.
 * `lists` : { numero du panneau: { x, y, keys } } ; une cle commence par le nom de l'action (« pt-done#0 »).
 */
export function padFlat(lists) {
  return Object.entries(lists)
    .map(([id, l]) => ({ id: Number(id), ...l }))
    .sort((a, b) => a.x - b.x || a.y - b.y || a.id - b.id)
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
const COMMON = { lr: move('M4.500 7.500v9L0 12zM25.500 7.500v9L30 12z'), ud: move('M11.500 3h7L15 0zM11.500 21h7L15 24z') };
const ICONS = {
  gear: svg(16, 16, '<path d="M6.600 1h2.800l.4 2 1.300.6 1.800-1.100 2 2-1.100 1.800.6 1.300 2 .4v2.800l-2 .4-.6 1.300 1.100 1.800-2 2-1.800-1.100-1.300.6-.4 2H6.600l-.4-2-1.300-.6-1.800 1.100-2-2 1.100-1.800-.6-1.300-2-.4V6.600l2-.4.600-1.300L1.100 3.100l2-2 1.800 1.100 1.300-.6zM8 5.500a2.500 2.500 0 100 5 2.500 2.500 0 000-5z" fill-rule="evenodd" fill="currentColor"/>', 'ico'),
  eye: svg(20, 16, `<path d="M1.500 8S4.500 2.500 10 2.500 18.500 8 18.500 8 15.500 13.500 10 13.500 1.500 8 1.500 8z" ${S} stroke-width="1.6"/><circle cx="10" cy="8" r="2.400" fill="currentColor"/><path d="M3.500 15L16.500 1" ${S} stroke-width="1.800"/>`, 'ico'),
  move: svg(20, 16, `<path d="M6 3.500L1.500 8 6 12.500M14 3.500L18.500 8 14 12.500M2 8h16" ${S} stroke-width="1.900"/>`, 'ico'),
  updown: svg(14, 16, `<path d="M3 5l4-4 4 4M3 11l4 4 4-4M7 1.500v13" ${S} stroke-width="1.900"/>`, 'ico'),
  check: svg(16, 16, `<path d="M2 8.500l4 4L14 3.500" ${S} stroke-width="2.400"/>`, 'ico'),
  back: svg(18, 16, `<path d="M6 2L2 6l4 4M2.500 6h9a4.500 4.500 0 010 9H8" ${S} stroke-width="1.900"/>`, 'ico'),
};
/** Pour chaque contexte : les boutons, l'icone du mode compact, le libelle et sa precision (etendu). */
export const HELP = {
  game: [[['back', 'start'], 'gear', 'ph.menu'], [['l3', 'r3'], 'eye', 'ph.hide']],
  ctl: [[['lr'], 'move', 'ph.move'], [['ok'], 'check', 'ph.ok'], [['no'], 'back', 'ph.back']],
  pick: [[['ud'], 'updown', 'ph.choose'], [['ok'], 'check', 'ph.play']],
};
/** Symboles a montrer : ceux choisis dans les reglages, sinon ceux de la manette branchee. */
export const padFamily = (kind, sym) => (sym === 'ps' || sym === 'xbox' ? sym : kind === 'ps' ? 'ps' : 'xbox');
/** Densite de l'aide pour ce contexte (chacun garde la sienne). */
export const helpDens = (ctx, settings) => (ctx === 'game' ? settings.hgame : ctx === 'ctl' ? settings.hctl : 'normal');

/** Le contenu de l'aide. En compact : les boutons colles et une icone, rien d'autre. */
export function helpHtml(ctx, family, dens) {
  const glyph = (k) => COMMON[k] || GLYPHS[family][k];
  const items = HELP[ctx].map(([keys, icon, label]) => {
    if (dens === 'compact') return `<span class="hi">${keys.map(glyph).join('')}${ICONS[icon]}</span>`;
    const more = dens === 'full' ? `<small>${t(`${label}.more`)}</small>` : '';
    return `<span class="hi"><span class="hk">${keys.map(glyph).join('<i class="pl">+</i>')}</span><span class="hl">${t(label)}${more}</span></span>`;
  }).join('');
  return (dens === 'full' ? `<div class="ttl"><span>${t(`ph.t.${ctx}`)}</span></div>` : '') + `<div class="his">${items}</div>`;
}
/** Toutes les touches, expliquees de la meme facon dans l'onglet Manette et dans le tutoriel. */
export const PAD_KEYS = [[['back', 'start'], 'pk.take'], [['lr'], 'pk.move'], [['ok'], 'pk.ok'], [['no'], 'pk.back'], [['l3', 'r3'], 'pk.hide']];
export const padKeysHtml = (family) => PAD_KEYS.map(([keys, label]) => `<div class="pk"><span class="hk">${keys.map((k) => COMMON[k] || GLYPHS[family][k]).join('<i class="pl">+</i>')}</span><span>${t(label)}</span></div>`).join('');
export const helpKeys = () => Object.entries(HELP).flatMap(([ctx, list]) => [`ph.t.${ctx}`, ...list.flatMap(([, , l]) => [l, `${l}.more`])]);
