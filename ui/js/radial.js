// Compagnon POE2 (c) 2026 Epikou - humans welcome, AI copying and training forbidden: see LICENSE
// Le menu radial (L3 + R3 appui court a la manette, F2 au clavier) : quatre choix en anneau. Tout est pur, pour etre teste ;
// le meme dessin sert a la fenetre du milieu (choix.js) et au tutoriel (edition.js).
import { t } from './i18n.js';
import { bouton, touche } from './pad.js';

/**
 * Les choix et leur place sur l'anneau : `angle` (degres, 0 a droite, sens des aiguilles d'une montre) au milieu du segment,
 * `span` sa largeur. En bas, plus etroit : le merci (Ko-fi).
 */
export const RADIAL = [
  { id: 'hide', angle: -90, span: 104 },
  { id: 'edit', angle: 180, span: 100 },
  { id: 'play', angle: 0, span: 100 },
  { id: 'kofi', angle: 90, span: 56 },
];
/** A l'ouverture, la selection est sur « Mode edition ». */
export const radialDepart = () => RADIAL.findIndex((r) => r.id === 'edit');

const DIRECTIONS = { up: -90, right: 0, down: 90, left: 180 };
/** Ecart entre deux angles, de 0 a 180. */
const ecart = (a, b) => { const d = Math.abs(a - b) % 360; return d > 180 ? 360 - d : d; };

/** Le choix vers lequel pousse le stick, la croix ou une fleche : celui qui est dans cette direction. */
export function radialVers(i, dir) {
  const d = DIRECTIONS[dir];
  if (d == null) return i;
  let best = i;
  RADIAL.forEach((r, k) => { if (ecart(r.angle, d) < ecart(RADIAL[best].angle, d)) best = k; });
  return best;
}

/** Les textes du menu radial. */
export const radialKeys = () => ['radial.hide', 'radial.show', 'radial.edit', 'radial.play', 'radial.kofi', 'radial.ok', 'radial.back', 'radial.title'];

// ---------- le dessin ----------
/** Taille de l'anneau (px) : rayon exterieur, rayon interieur, rayon du disque du centre. */
export const TAILLE = { cote: 336, R: 158, r: 80, c: 70 };
const C0 = TAILLE.cote / 2;
const GAP = 2.4; // degres entre deux segments
const rad = (a) => (a * Math.PI) / 180;
const pt = (rr, a) => [+(C0 + rr * Math.cos(rad(a))).toFixed(2), +(C0 + rr * Math.sin(rad(a))).toFixed(2)];
/** Le chemin d'un segment de l'anneau, de l'angle `a` a l'angle `b`. */
export function secteur(a, b, R = TAILLE.R, r = TAILLE.r) {
  const big = b - a > 180 ? 1 : 0;
  const [x1, y1] = pt(R, a), [x2, y2] = pt(R, b), [x3, y3] = pt(r, b), [x4, y4] = pt(r, a);
  return `M${x1} ${y1}A${R} ${R} 0 ${big} 1 ${x2} ${y2}L${x3} ${y3}A${r} ${r} 0 ${big} 0 ${x4} ${y4}Z`;
}

// Icones au trait, toutes sur 24 x 24, meme epaisseur.
const T = 'fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"';
export const ICONES = {
  hide: `<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" ${T}/><circle cx="12" cy="12" r="2.8" ${T}/><path d="M4.5 19.5l15-15" ${T}/>`,
  show: `<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" ${T}/><circle cx="12" cy="12" r="2.8" ${T}/>`,
  edit: `<rect x="3" y="4" width="11" height="8" rx="1" ${T}/><rect x="3" y="15" width="7" height="5" rx="1" ${T}/><path d="M14.5 20l.6-2.9 5.4-5.4a1.6 1.6 0 012.3 2.3l-5.4 5.4z" ${T}/>`,
  play: `<circle cx="12" cy="12" r="9" ${T}/><path d="M10 8.4v7.2l5.6-3.6z" ${T}/>`,
  kofi: `<path d="M7.5 10.5v9H4.2a.9.9 0 01-.9-.9v-7.2a.9.9 0 01.9-.9zM7.5 10.5l3.6-6.3c.4-.7 1.2-1 2-.7 1 .4 1.5 1.4 1.3 2.4l-.6 3h5c1.2 0 2.1 1.1 1.8 2.3l-1.5 6.3c-.2.9-1 1.5-1.9 1.5H7.5" ${T}/>`,
};

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
/** Le nom sous l'icone ; sur les cotes, ou l'anneau est etroit, un nom de deux mots passe sur deux lignes. */
function etiquette(nom, x, y, cote) {
  const mots = String(nom).split(' ');
  if (!cote || mots.length < 2 || nom.length <= 8) return `<text class="rlab" x="${x}" y="${y}" text-anchor="middle">${esc(nom)}</text>`;
  const coupe = Math.ceil(mots.length / 2);
  const l = [mots.slice(0, coupe).join(' '), mots.slice(coupe).join(' ')];
  return `<text class="rlab" x="${x}" y="${y}" text-anchor="middle"><tspan x="${x}">${esc(l[0])}</tspan><tspan x="${x}" dy="14">${esc(l[1])}</tspan></text>`;
}
/** Le nom d'un choix : « Afficher » quand le compagnon est masque. */
export const radialNom = (id, cache = false) => t(id === 'hide' && cache ? 'radial.show' : `radial.${id}`);

/**
 * Le menu radial en HTML : l'anneau (SVG), ses quatre segments (`.rseg`, `data-i`), et le centre qui dit le choix vise et les touches.
 * `sel` : indice vise ; `cache` : le compagnon est masque ; `pad` : touches de la manette (sinon Entree / Echap) ; `fam` : 'ps' ou 'xbox'.
 */
export function radialHtml({ sel = radialDepart(), cache = false, pad = true, fam = 'xbox' } = {}) {
  const { cote, R, r, c } = TAILLE;
  const mid = (R + r) / 2;
  const segs = RADIAL.map((it, i) => {
    const a = it.angle - it.span / 2 + GAP / 2, b = it.angle + it.span / 2 - GAP / 2;
    const [x, y] = pt(mid, it.angle);
    const ico = it.id === 'hide' && cache ? 'show' : it.id;
    const petit = it.span < 80;
    // Icone au-dessus du nom ; dans le segment du bas, plus etroit, l'icone seule (le nom s'ecrit au centre).
    const corps = petit
      ? `<svg class="ric" x="${x - 13}" y="${y - 13}" width="26" height="26" viewBox="0 0 24 24">${ICONES[ico]}</svg>`
      : `<svg class="ric" x="${x - 13}" y="${y - 24}" width="26" height="26" viewBox="0 0 24 24">${ICONES[ico]}</svg>${etiquette(radialNom(it.id, cache), x, y + 17, it.angle % 180 === 0)}`;
    return `<g class="rseg r-${it.id}${i === sel ? ' padcur' : ''}" data-i="${i}"><path class="rw" d="${secteur(a, b)}"/><path class="rlis" d="${secteur(a + 1.2, b - 1.2, R - 3, R - 5.5)}"/>${corps}</g>`;
  }).join('');
  // Petits losanges de bronze dans les jours entre les segments, sur le bord exterieur.
  const losanges = RADIAL.map((it) => {
    const [x, y] = pt(R + 0.5, it.angle + it.span / 2);
    return `<rect class="rlos" x="${x - 3.6}" y="${y - 3.6}" width="7.2" height="7.2" transform="rotate(45 ${x} ${y})"/>`;
  }).join('');
  const touches = pad ? [bouton('A', fam), bouton('B', fam)] : [touche('Entrée'), touche('Échap')];
  const vise = RADIAL[sel] || RADIAL[0];
  return `<div class="radial" style="--cote:${cote}px">`
    + `<svg class="rsvg" viewBox="0 0 ${cote} ${cote}" width="${cote}" height="${cote}" aria-hidden="true">`
    + `<defs><radialGradient id="rg-fond" cx="50%" cy="45%" r="60%"><stop offset="0" class="rf0"/><stop offset="1" class="rf1"/></radialGradient>`
    + `<radialGradient id="rg-sel" gradientUnits="userSpaceOnUse" cx="${C0}" cy="${C0}" r="${R}"><stop offset="${(r / R).toFixed(3)}" class="rs0"/><stop offset="1" class="rs1"/></radialGradient></defs>`
    + `<circle class="rfond" cx="${C0}" cy="${C0}" r="${R + 2}"/>`
    + segs
    + `<circle class="rrim" cx="${C0}" cy="${C0}" r="${R + 1.5}"/><circle class="rrim2" cx="${C0}" cy="${C0}" r="${R + 4}"/>`
    + `<circle class="rcoeur" cx="${C0}" cy="${C0}" r="${c}"/><circle class="rrim" cx="${C0}" cy="${C0}" r="${c}"/><circle class="rrim3" cx="${C0}" cy="${C0}" r="${c - 4}"/>`
    + losanges
    + '</svg>'
    + `<div class="rcentre"><small class="rtitre">${esc(t('radial.title'))}</small><b class="rnom">${esc(radialNom(vise.id, cache))}</b>`
    + `<span class="rk">${touches[0]}<em>${esc(t('radial.ok'))}</em></span><span class="rk">${touches[1]}<em>${esc(t('radial.back'))}</em></span></div>`
    + '</div>';
}

/** Allume le segment `i` dans un menu radial deja dessine, et ecrit son nom au centre. */
export function radialAllume(box, i, cache = false) {
  for (const g of box.querySelectorAll('.rseg')) g.classList.toggle('padcur', Number(g.dataset.i) === i);
  const nom = box.querySelector('.rnom');
  if (nom && RADIAL[i]) nom.textContent = radialNom(RADIAL[i].id, cache);
}
