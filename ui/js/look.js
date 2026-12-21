// Compagnon POE2 (c) 2026 Epikou - humans welcome, AI copying and training forbidden: see LICENSE
// L'apparence, calculee sans ecran : themes, fonds, cadres, ornements et couleurs de l'utilisateur.
// Reference : docs/design/charte.md. Les couleurs des themes sont aussi dans css/jetons.css (un test verifie l'accord).
import { moulure } from './cadre.js';
// Toutes les images viennent de ui/public/art (CC0 / domaine public, voir art/CREDITS.md).

/** Les douze textures de art/fonds, dans l'ordre de la grille du menu. */
export const TEXTURES = ['pierre', 'ardoise', 'obsidienne', 'muraille', 'cuir', 'parchemin', 'fer', 'fer-rouille', 'bois-noirci', 'damas', 'damas-cramoisi', 'brocart'];
/** Les fonds en fondu, comme celui des quetes du jeu (dessines en CSS) : sombres d'un cote, ils s'effacent vers le cote nomme. */
export const FONDUS = { 'ombre-g': 'left', 'ombre-d': 'right', 'ombre-h': 'top', 'ombre-b': 'bottom' };
export const OMBRES = Object.keys(FONDUS);
/** Le masque d'un fond en fondu : plein sur le premier tiers, puis transparent jusqu'au bord. */
export const fonduDe = (bg) => (FONDUS[bg] ? `linear-gradient(to ${FONDUS[bg]},#000 30%,rgba(0,0,0,.55) 62%,transparent)` : 'none');
export const BGS = ['none', ...OMBRES, ...TEXTURES];

/**
 * Cadres a neuf tranches : `slice` (pixels de l'image), `w` largeur sur un panneau, `wmin` borne basse (fenetre des reglages),
 * `rep` etirement des cotes, `pad` marge du contenu sur un panneau, `mpad` dans les reglages, `ts` echelle de la vignette,
 * `tw` largeur propre a la vignette (fer forge : ses traits fins disparaissaient a demi-echelle, le motif y est dessine plus grand).
 * Ne jamais baisser les `slice` : sous 44 (tresse) et 42 (enluminure) le masque dessine un quadrillage sur tout le panneau.
 */
export const FRAMES = {
  gothique: { slice: '120', w: '50px', wmin: '44px', rep: 'stretch', pad: 13, mpad: 11, ts: 0.5 },
  volute: { slice: '120', w: '60px', wmin: '52px', rep: 'stretch', pad: 11, mpad: 10, ts: 0.5 },
  rinceaux: { slice: '38', w: '14px', wmin: '12px', rep: 'round', pad: 16, mpad: 14, ts: 1 },
  tresse: { slice: '44', w: '11px', wmin: '9px', rep: 'round', pad: 12, mpad: 10, ts: 1 },
  enluminure: { slice: '42', w: '17px', wmin: '15px', rep: 'round', pad: 19, mpad: 17, ts: 1 },
  'fer-forge': { slice: '100 86 100 86', w: '48px 41px', wmin: '44px 38px', rep: 'stretch', pad: 14, mpad: 12, ts: 1, tw: '29px 25px' },
};
/** Le cadre artistique : des images sculptees, posees piece par piece (cadre.js). */
export const ART = 'artistique';
export const FRAME_NAMES = ['none', ...Object.keys(FRAMES), ART];
export const artCadre = (nom) => artUrl(`cadre-artistique/${nom}.webp`);

/**
 * Le texte secondaire est un peu plus clair que dans la charte (reliquaire, vaal, wraeclast, exile) : mesure a l'ecran,
 * il n'atteignait pas 7:1 au point le plus clair des textures (6,3 a 6,9) ; avec ces valeurs il le fait sur les douze.
 * Les six themes : couleurs sources, puis l'ensemble conseille (fond, cadre, voile sur la texture en %)
 * et les ornements (separateur avec son rapport largeur/hauteur, cul-de-lampe).
 */
export const THEME = {
  reliquaire: { accent: '#e0b86c', fond: '#120c08', text: '#f3ead9', dim: '#beae93', bad: '#ff7a66', good: '#9fd08a', mid: '#f2b84e', bg: 'cuir', frame: 'gothique', voile: 38, sep: 'separateur-flamme', sepR: 4.97, fin: 'cul-de-lampe-lierre' },
  givre: { accent: '#7fe0f2', fond: '#0a121c', text: '#eaf3fa', dim: '#9db3c6', bad: '#ff8aa0', good: '#7ff2b8', mid: '#ffd27a', bg: 'ardoise', frame: 'tresse', voile: 42, sep: 'filet-volute', sepR: 23.1, fin: 'cul-de-lampe-entrelacs' },
  vaal: { accent: '#f0604a', fond: '#140506', text: '#f6e9dc', dim: '#c8ac9b', bad: '#ff9d8a', good: '#c9d27a', mid: '#f2b84e', bg: 'damas-cramoisi', frame: 'rinceaux', voile: 30, sep: 'separateur-lances', sepR: 6.24, fin: 'cul-de-lampe-entrelacs' },
  sobre: { accent: '#ffffff', fond: '#0c0c0c', text: '#ffffff', dim: '#b4b4b4', bad: '#ff7373', good: '#5fd97a', mid: '#ffd24a', bg: 'none', frame: 'none', voile: 0, sep: null, sepR: 0, fin: null },
  wraeclast: { accent: '#b89f79', fond: '#0e0b08', text: '#dcd5c6', dim: '#b7ad99', bad: '#f0624f', good: '#4ae63a', mid: '#ffff77', bg: 'muraille', frame: 'fer-forge', voile: 40, sep: 'separateur-acanthe', sepR: 6.78, fin: 'rosace-fer' },
  // exile : les valeurs du client — fenetre grise de ton moyen (96 93 88) sous la muraille, accent gris chaud (155 152 146), cadre tresse.
  // Sa fenetre n'est pas un fond sombre : look() la traite comme une couleur choisie (texte, accent et surfaces ajustes au fond reel).
  exile: { accent: '#9b9892', fond: '#605d58', text: '#f4f1ea', dim: '#dad6cf', bad: '#fea292', good: '#6fcf6a', mid: '#ffe36e', bg: 'muraille', frame: 'tresse', voile: 30, sep: 'filet-volute', sepR: 23.1, fin: 'fronton' },
};
export const themeOf = (name) => THEME[name] || THEME.reliquaire;

/** Choisir un theme pose son ensemble : le fond et le cadre conseilles, l'accent et la fenetre du theme (chacun se change ensuite a part). */
export function themePatch(name) {
  const th = themeOf(name);
  return { theme: THEME[name] ? name : 'reliquaire', bg: th.bg, frame: th.frame, accent: '', plain: '' };
}

// ---------- couleurs ----------
const HEX = /^#[0-9a-f]{6}$/i;
const isHex = (s) => HEX.test(s || '');
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const toHex = (c) => `#${c.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('')}`;

/** Luminance relative (WCAG) d'une couleur `#rrggbb`. */
export function luminance(hex) {
  const [r, g, b] = rgb(hex).map((v) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Rapport de contraste (WCAG) entre deux couleurs, de 1 a 21. */
export function contrast(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** Une couleur `#rrggbb` est-elle claire ? */
export function isLight(hex) {
  const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex || '');
  if (!m) return false;
  const [r, g, b] = m.slice(1).map((x) => parseInt(x, 16));
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255 > 0.55;
}

/** Couleur du texte pose sur l'accent : la plus lisible des deux, encre sombre ou blanc. */
export function onAccent(hex) {
  if (!isHex(hex)) return '#140d06';
  return contrast('#140d06', hex) >= contrast('#ffffff', hex) ? '#140d06' : '#ffffff';
}

// ---------- espace OKLab : changer la clarte d'une couleur sans toucher a sa teinte ----------
const lin = (v) => { const x = v / 255; return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; };
const unlin = (x) => 255 * (x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055);
function toOk(hex) {
  const [r, g, b] = rgb(hex).map(lin);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const q = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * q, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * q, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * q];
}
function okRgb([L, a, b]) {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const q = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * q, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * q, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * q];
}
/** Vers `#rrggbb` ; hors gamme, la saturation baisse (jamais la teinte ni la clarte). */
function fromOk([L, a, b]) {
  for (let f = 1; f > 0; f -= 0.04) {
    const c = okRgb([L, a * f, b * f]);
    if (c.every((v) => v >= -0.0005 && v <= 1.0005)) return toHex(c.map((v) => unlin(Math.max(0, Math.min(1, v)))));
  }
  return toHex(okRgb([L, 0, 0]).map((v) => unlin(Math.max(0, Math.min(1, v)))));
}
/** Teinte d'une couleur, en degres (OKLCH). */
export function hueOf(hex) {
  const [, a, b] = toOk(hex);
  return ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360;
}
const okL = (hex) => toOk(hex)[0];
/** `color-mix(in oklab, a pa%, b)` de la feuille de style, calcule ici. */
function mixOk(a, b, pa) {
  const [x, y] = [toOk(a), toOk(b)];
  return fromOk(x.map((v, i) => v * pa + y[i] * (1 - pa)));
}
/** Melange simple (sRGB), celui d'un calque a demi transparent : `pa` de `a`, le reste de `b`. */
function mixS(a, b, pa) {
  const [x, y] = [rgb(a), rgb(b)];
  return toHex(x.map((v, i) => v * pa + y[i] * (1 - pa)));
}
const minContrast = (c, bgs) => Math.min(...bgs.map((bg) => contrast(c, bg)));

/**
 * La couleur la plus proche de `color` qui a au moins `min` de contraste avec chacun des fonds `bgs` :
 * seule sa clarte change (meme teinte), du minimum necessaire. Deja lisible : rendue telle quelle.
 */
export function fitLightness(color, bgs, min) {
  const c0 = color.toLowerCase();
  if (minContrast(c0, bgs) >= min) return c0;
  const [L, a, b] = toOk(c0);
  // on essaie d'abord du cote ou la couleur est deja : plus claire que les fonds, on eclaircit
  const up = luminance(c0) >= Math.max(...bgs.map(luminance)) ? 1 : -1;
  for (let d = 0.005; d <= 1; d += 0.005) {
    for (const dir of [up, -up]) {
      const L2 = L + dir * d;
      if (L2 < 0 || L2 > 1) continue;
      const c = fromOk([L2, a, b]);
      if (minContrast(c, bgs) >= min) return c;
    }
  }
  return minContrast('#ffffff', bgs) >= minContrast('#000000', bgs) ? '#ffffff' : '#000000';
}

const TEXT_DARK = '#17130d';
const DIM_DARK = '#4d463a';
const STATE_DARK = { '--good': '#1c6b2f', '--bad': '#a8231b', '--mid': '#7a5200' };
/** Textures les plus claires : un peu plus de voile, pour garder 7:1 sous le texte secondaire (plafond de la charte : 60 %). */
const VOILE_PLUS = { parchemin: 14 };
/** Voile de la fenetre des reglages : plus calme que la barre. */
const VOILE_MENU = 55;
/**
 * Mesure des douze tuiles : la couleur la plus claire (99,9e centile, pour qu'un eclat isole ne dicte pas tout le fond sombre),
 * et le niveau de gris de leur pixel le plus clair (0 a 255, maximum absolu plus un) : inversee sur une fenetre claire,
 * c'est lui qui donne le point le plus sombre — le contraste de 7:1 y est garanti sur chaque pixel.
 */
const TEX_STATS = {
  pierre: ['#333431', 58], ardoise: ['#3d3a34', 95], obsidienne: ['#45433f', 129], muraille: ['#353331', 58], cuir: ['#453a2b', 78], parchemin: ['#483d2a', 70],
  fer: ['#302e2d', 51], 'fer-rouille': ['#483927', 81], 'bois-noirci': ['#505253', 176], damas: ['#2a3125', 56], 'damas-cramoisi': ['#462626', 54], brocart: ['#462d2c', 62],
};

/**
 * Les deux extremes du fond reellement affiche (le plus sombre, le plus clair) pour une teinte de fenetre `w`.
 * Fenetre sombre : la tuile telle quelle sous un voile de la teinte. Fenetre claire : la tuile en gris inverse, multipliee sur la teinte.
 * `voiles` : les voiles a couvrir (barre et fenetre des reglages), de 0 a 1 ; `o` : presence de la texture.
 */
function edges(w, light, { tex, o, voiles }) {
  const st = TEX_STATS[tex];
  const bg1 = mixOk(w, '#ffffff', 0.92);
  const surface = mixOk(w, '#ffffff', 0.88);
  if (!light) {
    const bg2 = mixOk(w, '#000000', 0.7);
    // Sous une texture, le degrade de la fenetre ne se voit qu'a travers elle ; les surfaces pleines sont reglees a part (flat()).
    const his = st ? voiles.map((v) => mixS(w, mixS(st[0], bg1, o), v)) : [bg1];
    const los = [bg2, ...(st ? voiles.map((v) => mixS(w, mixS('#000000', bg2, o), v)) : [])];
    return [los.sort((x, y) => luminance(x) - luminance(y))[0], his.sort((x, y) => luminance(y) - luminance(x))[0]];
  }
  const bg2 = mixOk(w, '#000000', 0.92);
  const deep = mixOk(w, '#000000', 0.9);
  const f = st ? 1 - (o * st[1]) / 255 : 1;
  const los = [bg2, deep, ...(st ? voiles.map((v) => mixS(w, toHex(rgb(bg2).map((c) => c * f)), v)) : [])];
  return [los.sort((x, y) => luminance(x) - luminance(y))[0], surface];
}

/** La premiere couleur, de `c` vers `to` (au plus `far` du chemin), qui a `min` de contraste avec tous les fonds ; null si aucune. */
function toward(c, to, range, min, far = 1) {
  for (let k = 0; k <= far + 0.0001; k += 0.05) { const x = k ? mixS(to, c, k) : c; if (minContrast(x, range) >= min) return x; }
  return null;
}

/**
 * La teinte de fenetre n'est jamais retouchee : c'est le texte qui s'adapte.
 * Fenetre sous un texte clair : le texte du theme, eclairci du minimum pour 7:1 ; s'il ne peut pas l'atteindre, blanc (`ok` faux : un halo le rendra).
 * Le secondaire vise 7:1 en restant distinct du texte, sinon 4,5:1.
 */
function planDark(w, th, env) {
  const range = edges(w, false, env);
  let text = toward(th.text, '#ffffff', range, 7);
  const ok = !!text;
  text ||= '#ffffff';
  const dim = toward(th.dim, '#ffffff', range, 7, 0.8) || toward(th.dim, '#ffffff', range, 4.5) || '#ffffff';
  if (luminance(text) < luminance(dim)) text = dim;
  return { light: false, win: w, range, text, dim, voile: env.voiles[0], ok, score: minContrast(text, range) };
}

/** Fenetre sous un texte sombre : le voile monte d'abord (la texture s'efface un peu) ; a bout de voile, noir (`ok` faux). */
function planLight(w, th, env) {
  // d'abord en gardant un texte secondaire distinct du texte, sinon en les confondant
  for (const far of [0.6, 1]) {
    const cap = mixS(TEXT_DARK, DIM_DARK, far);
    for (let v = 0.15; v <= 0.86; v += 0.1) {
      const range = edges(w, true, { ...env, voiles: [Math.max(v, env.voiles[0])] });
      if (minContrast(cap, range) < 7) continue;
      let dim = cap;
      for (let k = 0; k <= far + 0.0001; k += 0.1) { const x = k ? mixS(TEXT_DARK, DIM_DARK, k) : DIM_DARK; if (minContrast(x, range) >= 7) { dim = x; break; } }
      return { light: true, win: w, range, text: TEXT_DARK, dim, voile: Math.max(v, env.voiles[0]), ok: true, score: minContrast(TEXT_DARK, range) };
    }
  }
  const range = edges(w, true, { ...env, voiles: [0.85, 0.85] });
  const text = toward(TEXT_DARK, '#000000', range, 7) || '#000000';
  const dim = toward(DIM_DARK, '#000000', range, 4.5) || '#000000';
  return { light: true, win: w, range, text, dim, voile: 0.85, ok: minContrast(text, range) >= 7, score: minContrast(text, range) };
}

/**
 * Surface pleine (bulle, cartes, roue) : d'ordinaire un ton au-dessus de la fenetre. Sur une teinte moyenne ce ton de plus
 * ferait perdre 7:1 au texte : elle reste alors a la teinte, ou passe un ton en dessous (texte clair) / au-dessus (texte sombre).
 */
function flat(w, p) {
  // sous un texte clair, jamais plus claire que le point le plus clair du fond : l'accent n'a pas a s'eclaircir pour elle
  const top = Math.max(...p.range.map(luminance));
  const fits = (c) => contrast(p.text, c) >= 7 && contrast(p.dim, c) >= 4.5 && (p.light || luminance(c) <= top + 0.0005);
  const usual = mixOk(w, '#ffffff', 0.88);
  if (contrast(p.text, usual) >= 7 && contrast(p.dim, usual) >= 4.5) return usual;
  const to = p.light ? '#ffffff' : '#000000';
  return [w, mixOk(w, to, 0.85), mixOk(w, to, 0.7), mixOk(w, to, 0.5)].find(fits) || mixOk(w, to, 0.5);
}

/**
 * La surface pour une teinte de fenetre `w` (gardee telle quelle) et un accent `accent`.
 * Deux candidats (texte clair, texte sombre) : celui qui tient 7:1 — s'ils le tiennent tous deux, celui qui retouche le moins l'accent ;
 * si aucun ne le tient, le plus lisible des deux.
 */
function surface(w, accent, th, env) {
  const plans = [planDark(w, th, env), planLight(w, th, env)].map((p) => {
    const flatc = flat(w, p);
    const acc = fitLightness(accent, [...p.range, flatc], 4.5);
    return { ...p, flat: flatc, accent: acc, cost: Math.abs(okL(acc) - okL(accent)) };
  });
  const ok = plans.filter((p) => p.ok);
  return ok.length ? ok.sort((x, y) => x.cost - y.cost || y.score - x.score)[0] : plans.sort((x, y) => y.score - x.score)[0];
}

/** L'accent tel qu'il sera montre : au moins 4,5 de contraste avec la fenetre ; sinon seule sa clarte change, du minimum necessaire. */
export function safeAccent(accent, win) {
  return fitLightness(accent, [win], 4.5);
}

// Adresse complete : une variable CSS se resout sinon par rapport a la feuille de style qui l'utilise.
const BASE = typeof document !== 'undefined' ? document.baseURI : 'http://localhost/';
export const artUrl = (path) => `url("${new URL(`art/${path}`, BASE).href}")`;

/** Couleurs propres a un element : reglage, puis variable CSS. */
export const OWN = { cTitle: '--k-title', cLevel: '--k-level', cPlay: '--k-play', cTime: '--k-time', cMore: '--k-more' };

/** Toutes les variables que `look()` peut poser : celles qu'il ne rend pas sont a retirer de l'element. */
export const LOOK_VARS = ['--tex', '--fondu', '--tex-voile', '--texo', '--cadre', '--cadre-slice', '--cadre-w', '--cadre-wl', '--cadre-gl', '--cadre-rep', '--cadre-pad', '--orn-sep', '--orn-sep-h', '--orn-fin',
  '--k-title', '--k-title-on', '--k-level', '--k-play', '--k-more', '--k-time', '--accent-user', '--win-user', '--on-accent', '--text', '--dim', '--good', '--bad', '--mid', '--surface'];

/**
 * L'apparence pour ces reglages : `vars` (variables CSS a poser), `frame` (cadre reellement dessine), `light` (fenetre claire, texte sombre),
 * `halo` (sur cette teinte aucun texte n'atteint 7:1 : un halo doit l'entourer), `note` ('weak' quand c'est le cas, pour le dire dans le menu),
 * `accentNote` (la clarte de l'accent a ete ajustee), `range` (les deux extremes du fond affiche, pour verifier les contrastes).
 * La teinte de fenetre n'est jamais retouchee : le texte, le secondaire, l'accent affiche et les surfaces pleines s'y adaptent.
 * `opts.menu` : fenetre des reglages — voile a 55 % au moins, cadre a sa borne basse.
 */
/** La version dev (installee a cote, pour les essais) se reconnait a son accent rose. */
export const DEV_ACCENT = '#e8609f';
const EDITION_DEV = import.meta.env?.VITE_EDITION === 'dev';

export function look(settings, opts = {}) {
  const C = settings || {};
  const th = themeOf(C.theme);
  const plainDecor = th === THEME.sobre; // le theme sobre n'herite jamais d'un decor
  const vars = {};

  const tex = !plainDecor && TEXTURES.includes(C.bg) ? C.bg : null;
  const o = Math.max(0, Math.min(100, Number(C.texo ?? 100))) / 100;
  const voile = Math.min(60, th.voile + (VOILE_PLUS[tex] || 0));
  // Chaque fenetre est jugee sur son propre fond : la barre sous le voile du theme, les reglages sous le leur (plus couvrant, donc plus clair sur une teinte moyenne).
  const env = { tex, o, voiles: [opts.menu ? Math.max(VOILE_MENU, voile) / 100 : voile / 100] };
  const user = isHex(C.plain) ? C.plain.toLowerCase() : null;
  const wanted = isHex(C.accent) ? C.accent.toLowerCase() : (opts.dev ?? EDITION_DEV) ? DEV_ACCENT : th.accent;

  // Sans couleur de fenetre choisie, un theme a fond sombre est deja regle : seul un accent illisible est corrige.
  let p = { light: false, win: th.fond, range: edges(th.fond, false, env), text: th.text, dim: th.dim, voile: env.voiles[0], accent: safeAccent(wanted, th.fond), ok: true };
  // Une fenetre choisie — ou celle d'un theme de ton moyen (exile) — est gardee telle quelle : tout le reste s'y adapte.
  const w = user || (contrast(th.text, th.fond) < 7 ? th.fond : null);
  if (w) {
    p = surface(w, wanted, th, env);
    if (user) vars['--win-user'] = user;
    if (p.text !== th.text) vars['--text'] = p.text;
    if (p.dim !== th.dim) vars['--dim'] = p.dim;
    if (p.flat !== mixOk(w, '#ffffff', 0.88)) vars['--surface'] = p.flat;
    // Les couleurs d'etat suivent : celles d'un fond clair sur une fenetre claire, sinon celles du theme, eclaircies au besoin.
    const state = p.light ? STATE_DARK : { '--good': th.good, '--bad': th.bad, '--mid': th.mid };
    for (const [k, c] of Object.entries(state)) { const x = fitLightness(c, p.range, 4.5); if (p.light || x !== c) vars[k] = x; }
  }
  const { light, accent } = p;
  if (isHex(C.accent) || accent !== th.accent) {
    vars['--accent-user'] = accent;
    vars['--on-accent'] = onAccent(accent);
  }

  // L'accent ne teinte que les cadres, la poignee et les filets. Titres, niveau, lecture, duree et compteurs ont chacun la leur
  // (vide : celle du theme), rendue lisible sur cette fenetre comme l'accent.
  const adjusted = [];
  for (const [key, name] of Object.entries(OWN)) {
    const own = isHex(C[key]) ? C[key].toLowerCase() : null;
    if (!own && key === 'cTime') continue; // sans choix, la duree garde les couleurs du texte
    const want = own || th.accent;
    const shown = fitLightness(want, w ? [...p.range, ...(p.flat ? [p.flat] : [])] : [th.fond], 4.5);
    vars[name] = shown;
    if (own && shown !== own) adjusted.push(key);
  }
  vars['--k-title-on'] = onAccent(vars['--k-title']);

  vars['--tex'] = tex ? artUrl(`fonds/${tex}.webp`) : 'none';
  vars['--tex-voile'] = `${Math.round(p.voile * 100)}%`;
  vars['--texo'] = String(o);
  // Fond en fondu : sur un panneau seulement (une fenetre de reglages reste pleine, pour la lecture).
  const fondu = !plainDecor && !opts.menu ? fonduDe(C.bg) : 'none';
  vars['--fondu'] = fondu;

  const frame = !plainDecor && FRAME_NAMES.includes(C.frame) ? C.frame : 'none';
  const f = FRAMES[frame];
  const art = frame === ART;
  // artistique : ici seul le bord de pierre, pour les fenetres sans ornement (reglages, recit) ; les autres le posent elles-memes
  vars['--cadre'] = art ? artCadre(moulure(C)) : f ? artUrl(`cadres/cadre-${frame}.svg`) : 'none';
  vars['--cadre-slice'] = f ? f.slice : '0';
  vars['--cadre-w'] = f ? (opts.menu ? f.wmin : f.w) : '0px';
  // En barre : le meme cadre, aminci pour tenir dans sa hauteur (--cadre-wl), et l'ecart du texte a ce bord (--cadre-gl).
  // Les cadres a motif repete gardent une epaisseur ou leur dessin reste lisible et regulier sur les quatre bords.
  const MOTIF = { rinceaux: 9, tresse: 7, enluminure: 8 };
  const wl = !f ? [0] : MOTIF[frame] ? [MOTIF[frame]] : f.w.split(' ').map((v) => Math.min(parseFloat(v), Math.max(10, Math.min(16, Math.round(parseFloat(v) / 3)))));
  vars['--cadre-wl'] = wl.map((v) => `${v}px`).join(' ');
  // Le trait visible d'un cadre etire n'occupe qu'une partie de son epaisseur : le texte peut s'en approcher.
  vars['--cadre-gl'] = !f ? '0px' : `${MOTIF[frame] ? wl[0] - 1 : Math.round(wl[wl.length - 1] * 0.4)}px`;
  vars['--cadre-rep'] = f ? f.rep : 'stretch';
  vars['--cadre-pad'] = `${art ? 13 : f ? (opts.menu ? f.mpad : f.pad) : 0}px`;

  vars['--orn-sep'] = th.sep ? artUrl(`ornements/${th.sep}.svg`) : 'none';
  vars['--orn-sep-h'] = th.sep ? `${Math.round((150 / th.sepR) * 10) / 10}px` : '1px';
  vars['--orn-fin'] = th.fin ? artUrl(`ornements/${th.fin}.svg`) : 'none';
  return { vars, frame, light, halo: !p.ok || fondu !== 'none', note: p.ok ? null : 'weak', accentNote: accent !== wanted, adjusted, range: p.range };
}

/** Polices du texte : Fontin (celle des quetes du jeu, par defaut), « Compagnon » (valeur 'avant' : Cinzel et Source Sans 3), Spectral. */
export const POLICES = ['fontin', 'avant', 'spectral'];
export const policeOf = (settings) => (POLICES.includes(settings?.police) ? settings.police : 'fontin');

/** Pose l'apparence sur un element : `data-theme`, `data-police`, `data-frame`, et les variables (celles devenues inutiles sont retirees). */
export function applyLook(el, settings, opts) {
  const l = look(settings, opts);
  el.dataset.theme = THEME[settings?.theme] ? settings.theme : 'reliquaire';
  el.dataset.police = policeOf(settings);
  el.dataset.frame = l.frame;
  if (l.vars['--k-time']) el.dataset.ktime = ''; else delete el.dataset.ktime;
  for (const k of LOOK_VARS) { if (l.vars[k] != null) el.style.setProperty(k, l.vars[k]); else el.style.removeProperty(k); }
  return l;
}
