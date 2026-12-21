// Compagnon POE2 (c) 2026 Epikou - humans welcome, AI copying and training forbidden: see LICENSE
// Le cadre artistique : un cadre sculpte dont les ornements depassent de la fenetre. Tout se calcule ici, sans ecran ;
// overlay.js pose les pieces. La fenetre native garde sa place : ce qui depasse vit dans une marge transparente autour d'elle.
import { PIECES, PROFONDEUR } from './cadre-pieces.js';

/** Les choix du joueur : reglage, valeurs dans l'ordre du menu, valeur de depart. Communs a tous les panneaux. */
export const CHOIX = [
  ['artPierre', ['grise', 'sombre'], 'grise'],
  ['artOr', ['sans', 'discret', 'complet'], 'discret'],
  ['artHaut', ['grosse', 'petite', 'rien'], 'grosse'],
  ['artBas', ['grosse', 'petite', 'rien'], 'petite'],
  ['artCotes', ['avec', 'sans'], 'avec'],
  ['artPointes', ['deux', 'gauche', 'droite', 'aucune'], 'deux'],
  ['artTaille', ['petite', 'normale', 'grande'], 'normale'],
];
/** Marge du contenu de chaque cote, selon la taille des ornements des bouts. */
const MARGE = { petite: 15, normale: 19, grande: 23 };
/** Part de la pointe de cote qui reste a l'interieur : le reste sort du cadre, le texte s'approche du bord. */
const POINTE = 0.4;
/** Marge transparente que la fenetre a deja autour d'elle (#desk, overlay.css). */
const DEJA = 4;

/** Les choix lus dans les reglages : une valeur inconnue devient celle de depart. */
export function choixDe(C) {
  return Object.fromEntries(CHOIX.map(([k, vals, depart]) => [k, vals.includes(C?.[k]) ? C[k] : depart]));
}
/** Version inversee : ce qui est en haut passe en bas. */
export const inverse = (C) => { const e = choixDe(C); return { artHaut: e.artBas, artBas: e.artHaut }; };

const nom = (e, t, quoi) => `${e.artPierre}-${e.artOr}-${t}-${quoi}`;
const dore = (e) => (e.artOr === 'sans' ? 'sans' : 'or');
/** Le bord de pierre seul, en image a neuf tranches. */
export const moulure = (C) => { const e = choixDe(C); return `${e.artPierre}-${dore(e)}-moulure`; };
/** Place qu'un ornement de bout prend le long du bord. */
const avance = (e, t) => { const p = PIECES[nom(e, t, 'haut-g')]; return p[0] + p[2]; };
/**
 * Marges du contenu et largeur minimale de la fenetre. La taille des ornements est celle que le joueur a choisie, jamais une autre :
 * redimensionner la fenetre ne la change pas, c'est la fenetre qui ne descend pas sous la place qu'il leur faut.
 * `jeu` : vide deja present au-dessus et au-dessous du texte d'une barre ; `panneau`, `serre` (panneau compact) : leurs propres marges.
 */
export function mesures(C, { panneau = false, jeu = 0, serre = false } = {}) {
  const e = choixDe(C);
  const t = e.artTaille;
  const cotes = e.artCotes === 'avec';
  const prise = cotes ? avance(e, t) : 12;
  // En barre, la grosse fleur devient la petite : elle ne double pas la hauteur d'une ligne.
  const fleur = (quoi, bord) => (quoi === 'rien' ? null : `${!panneau && quoi === 'grosse' ? 'petite' : quoi}-${bord}`);
  const [h, b] = [fleur(e.artHaut, 'h'), fleur(e.artBas, 'b')];
  const prof = (f) => (f ? PROFONDEUR[`${t}-${f}`] : 0);
  const marge = (p, min) => {
    if (!panneau) return Math.max(4, Math.ceil(p + 1 - jeu));
    // Panneau : le texte commence juste sous l'ornement, sans vide en plus.
    return serre ? Math.max(6, p + 2) : Math.max(min - 3, p + 2);
  };
  const large = Math.max(0, ...[h, b].filter(Boolean).map((f) => PIECES[nom(e, t, f)][2]));
  const pointes = cotes && e.artPointes !== 'aucune';
  const dedans = Math.ceil(MARGE[t] * POINTE);
  return { cotes, h, b, x: pointes ? dedans + 1 : cotes ? 7 : 9, sort: pointes ? MARGE[t] - dedans : 0, t: marge(prof(h), 13), bas: marge(prof(b), 12), min: 2 * prise + (large ? large + 8 : 10) };
}

/** Les pieces a poser autour d'une fenetre de `W` x `H`, et ce qui en depasse (gauche, haut, droite, bas) au-dela de la marge d'origine. */
export function pieces(C, m, W, H) {
  const e = choixDe(C);
  const M = Math.round(H / 2);
  const out = [];
  const pose = (f, x, y, w, h, plus = {}) => out.push({ f, x, y, w, h, fw: w, fh: h, ...plus });
  if (m.cotes) {
    for (const c of ['g', 'd']) {
      const X = c === 'g' ? 0 : W;
      const p = (quoi) => { const f = nom(e, e.artTaille, `${quoi}-${c}`); return [f, PIECES[f]]; };
      // chaque coin s'arrete a mi-hauteur : sur une barre, les deux se rejoignent
      const [fh, h] = p('haut');
      pose(fh, X + h[0], h[1], h[2], Math.min(h[3], M - h[1]), { fh: h[3] });
      const [fb, b] = p('bas');
      const y = Math.max(H + b[1], M);
      pose(fb, X + b[0], y, b[2], H + b[1] + b[3] - y, { fh: b[3], bas: true });
      const [fc, k] = p('coeur');
      if (e.artPointes === 'deux' || e.artPointes === (c === 'g' ? 'gauche' : 'droite')) pose(fc, X + k[0] + (c === 'g' ? -1 : 1) * (m.sort || 0), M + k[1], k[2], k[3]);
    }
  } else {
    // sans ornement de cote : un de carre a chaque angle
    for (const X of [0, W]) for (const Y of [0, H]) pose(`${e.artPierre}-${dore(e)}-de`, X - (X ? 12 : 10), Y - (Y ? 12 : 10), 22, 22);
  }
  const C0 = Math.round(W / 2);
  for (const [f, y] of [[m.h, 0], [m.b, H]]) {
    if (!f) continue;
    const n = nom(e, e.artTaille, f);
    const p = PIECES[n];
    pose(n, C0 + p[0], y + p[1], p[2], p[3]);
  }
  const sort = (v) => Math.max(0, Math.ceil(v - DEJA));
  const over = [
    sort(Math.max(12, ...out.map((p) => -p.x))), sort(Math.max(12, ...out.map((p) => -p.y))),
    sort(Math.max(12, ...out.map((p) => p.x + p.w - W))), sort(Math.max(12, ...out.map((p) => p.y + p.h - H))),
  ];
  return { pieces: out, over };
}

/**
 * Habille la fenetre `win` : marges du contenu d'abord (`prepare`, avant la mise en page), pieces ensuite (`pose`, une fois sa taille connue).
 * `pose` rend ce qui depasse, a ajouter autour de la fenetre ; [0,0,0,0] sans cadre artistique.
 */
export function habilleur(win, url) {
  let m = null;
  let C = null;
  let box = null;
  let sig = '';
  return {
    /** `options` : celles de mesures(), ou null sans cadre artistique. Rend les marges hautes et basses. */
    prepare(settings, options) {
      C = settings;
      m = options ? mesures(C, options) : null;
      win.classList.toggle('art', !!m);
      for (const [k, v] of [['--art-x', m?.x], ['--art-t', m?.t], ['--art-b', m?.bas], ['--art-min', m?.min]]) {
        if (m) win.style.setProperty(k, `${v}px`); else win.style.removeProperty(k);
      }
      return m ? m.t + m.bas : 0;
    },
    pose() {
      if (!m) { box?.remove(); box = null; sig = ''; return [0, 0, 0, 0]; }
      const r = [win.offsetWidth, win.offsetHeight];
      const { pieces: all, over } = pieces(C, m, ...r);
      const now = JSON.stringify([moulure(C), all]);
      if (now !== sig || !box) {
        sig = now;
        box ||= win.insertBefore(Object.assign(document.createElement('div'), { className: 'artc' }), win.querySelector('.bgl').nextSibling);
        const rail = document.createElement('i');
        rail.className = 'rail';
        rail.style.borderImageSource = url(moulure(C));
        box.replaceChildren(rail, ...all.map((p) => {
          const i = document.createElement('i');
          Object.assign(i.style, { left: `${p.x}px`, top: `${p.y}px`, width: `${p.w}px`, height: `${p.h}px`, backgroundImage: url(p.f), backgroundSize: `${p.fw}px ${p.fh}px`, backgroundPosition: p.bas ? 'left bottom' : 'left top' });
          return i;
        }));
      }
      return over;
    },
  };
}
