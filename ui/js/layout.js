// Compagnon POE2 (c) 2026 Epikou - humans welcome, AI copying and training forbidden: see LICENSE
// Regles de manipulation de la fenetre, sans DOM.

export const LONG_PRESS_MS = 350;
export const MIN = { line: { w: 90, h: 24 }, panel: { w: 90, h: 24 } };
export const FS = { min: 10, max: 34 };
/** Les trois crans de densite d'un panneau. */
export const DENS = ['compact', 'normal', 'full'];
export const densOf = (v) => (DENS.includes(v) ? v : 'normal');
/** Hauteur de la ligne = taille du texte x ce facteur, selon le cran (etendu : deux lignes de texte). */
export const LINE_RATIO = { compact: 1.45, normal: 1.7, full: 2.65 };
/** Facteur d'avant les crans : garde pour les appels qui ne precisent pas la densite. */
const LEGACY_RATIO = 1.8;
export const lineRatio = (dens) => LINE_RATIO[densOf(dens)];
/** Hauteur d'une ligne de barre, en pixels entiers (une hauteur fractionnaire rend les filets flous). */
export const lineHeight = (fs, dens) => Math.round(fs * lineRatio(dens));

const clamp = (v, a, b) => Math.max(a, Math.min(b, Math.round(v)));

/** Nouvel ordre des sections quand `dragged` est depose avant ou apres `target`. */
export function reorder(order, dragged, target, after) {
  if (dragged === target || !order.includes(dragged) || !order.includes(target)) return order.slice();
  const out = order.filter((s) => s !== dragged);
  out.splice(out.indexOf(target) + (after ? 1 : 0), 0, dragged);
  return out;
}

/** Applique les tailles minimales. En ligne, la hauteur regle la taille du texte (facteur du cran `dens`). */
export function clampSize(mode, w, h, fs, rows = 1, dens) {
  if (mode === 'line') {
    const n = Math.max(1, rows);
    const ratio = dens ? lineRatio(dens) : LEGACY_RATIO;
    const size = clamp(h / (ratio * n), FS.min, FS.max);
    return { w: clamp(w, MIN.line.w, 6000), h: dens ? lineHeight(size, dens) * n : Math.round(size * ratio * n), fs: size };
  }
  return { w: clamp(w, MIN.panel.w, 3000), h: clamp(h, MIN.panel.h, 3000), fs };
}

/**
 * Zoom au coin : le panneau entier grandit ou retrecit, texte et largeur dans la meme proportion, sans changer la disposition.
 * `start` : les reglages au debut du geste ({ fs, lw, pw, ph }) ; `r` : la taille de depart ; le plus grand des deux mouvements decide.
 * Une largeur automatique (0) le reste : le texte suffit a tout agrandir.
 */
export function zoomSize(start, r, dx, dy, { libre = false } = {}) {
  const kw = (r.width + dx) / r.width;
  const kh = (r.height + dy) / r.height;
  const k = Math.abs(kw - 1) >= Math.abs(kh - 1) ? kw : kh;
  const fs = clamp(start.fs * k, FS.min, FS.max);
  const q = fs / start.fs;
  return {
    fs,
    // Barre verticale (`libre`) : la largeur suit le geste jusqu'au minimum, meme quand le texte est deja a sa borne.
    lw: start.lw ? Math.max(MIN.line.w, Math.round(start.lw * (libre ? k : q))) : 0,
    pw: start.pw ? Math.max(MIN.panel.w, Math.round(start.pw * (libre ? k : q))) : 0,
    ph: start.ph ? Math.round(start.ph * q) : 0,
    // largeurs de partie reglees a la main : elles grossissent comme le reste
    w: start.w && Object.fromEntries(Object.entries(start.w).map(([n, v]) => [n, v ? Math.round(v * q) : v])),
  };
}

export function isLongPress(downMs, upMs) {
  return upMs - downMs >= LONG_PRESS_MS;
}

/** Nombre de lignes qu'occupent des sections de largeurs `widths` rangees dans l'ordre sur une largeur `w`. */
function rowsUsed(widths, w) {
  let rows = 1;
  let x = 0;
  for (const width of widths) {
    if (x > 0 && x + width > w) { rows += 1; x = 0; }
    x += width;
  }
  return rows;
}

/** Plus petite largeur qui range les sections, dans l'ordre, sur `rows` lignes au plus. */
export function rowsWidth(widths, rows) {
  if (!widths.length) return 0;
  const candidates = new Set();
  for (let i = 0; i < widths.length; i += 1) {
    let sum = 0;
    for (let j = i; j < widths.length; j += 1) { sum += widths[j]; candidates.add(sum); }
  }
  const widest = Math.max(...widths);
  return [...candidates].filter((c) => c >= widest).sort((a, b) => a - b).find((c) => rowsUsed(widths, c) <= Math.max(1, rows));
}

/** Les sections de largeurs `widths` rangees dans l'ordre sur une largeur `w` : une liste d'indices par ligne. */
function rowGroups(widths, w) {
  const groups = [[]];
  let x = 0;
  widths.forEach((width, i) => {
    if (x > 0 && x + width > w) { groups.push([]); x = 0; }
    groups[groups.length - 1].push(i);
    x += width;
  });
  return groups;
}

/** Plafond commun `cap` tel que la somme des largeurs, chacune limitee a `cap`, vaut `room`. */
function levelCap(widths, room) {
  const sorted = widths.slice().sort((x, y) => x - y);
  let left = room;
  for (let i = 0; i < sorted.length; i += 1) {
    const share = left / (sorted.length - i);
    if (sorted[i] >= share) return share;
    left -= sorted[i];
  }
  return Infinity;
}

/** Largeur qui montre chaque texte entier (`wants`) sans changer le rangement en lignes, decide par les largeurs plafonnees `widths`. */
export function rowsWant(widths, wants, rows) {
  if (!widths.length) return 0;
  return Math.max(...rowGroups(widths, rowsWidth(widths, rows)).map((g) => g.reduce((s, i) => s + Math.max(wants[i], widths[i]), 0)));
}

/**
 * Largeur de base de chaque section pour que la barre, large de `avail`, soit remplie sur `rows` lignes exactement
 * comme le rangement naturel le prevoit : les lignes ne changent pas quand on elargit ou resserre la barre.
 * - `widths` : largeurs naturelles (plafonnees) ; `wants` : largeurs du texte entier, sans plafond.
 * - `fixed` : largeur reglee a la main par le joueur, jamais touchee (rendue `null`), sauf si toute la ligne l'est : la derniere prend alors
 *   la place qui reste. `icons` : sections reduites a leur icone, qui ne grandissent jamais.
 * - `rigid` : sections qui ne se serrent pas quand la place manque (niveau et zone, temps).
 * - `mins` : plancher de chaque section souple quand la place manque (une icone reste une icone).
 * La place en plus va d'abord aux textes coupes par leur plafond, puis a tous en proportion du contenu.
 * Quand la place manque, les sections les plus longues cedent d'abord, sans passer sous leur plancher.
 */
export function rowLayout(widths, { rows = 1, avail, wants = widths, fixed = [], rigid = [], mins = [], icons = [] }) {
  if (!widths.length) return [];
  const out = widths.map(() => null);
  const add = (list, f) => list.reduce((s, i) => s + f(i), 0);
  const set = (i, v) => { out[i] = Math.max(1, Math.min(widths[i], mins[i] || 0), Math.floor(v * 100) / 100); };
  for (const group of rowGroups(widths, rowsWidth(widths, rows))) {
    const flex = group.filter((i) => !fixed[i]);
    if (!flex.length) {
      const last = group.filter((i) => !icons[i]).pop();
      if (last != null) out[last] = Math.max(1, avail - 1 - add(group.filter((i) => i !== last), (i) => widths[i]));
      continue;
    }
    // 1 px de moins : une somme arrondie ne doit jamais faire passer la derniere section a la ligne
    const room = avail - 1 - add(group.filter((i) => fixed[i]), (i) => widths[i]);
    const nat = add(flex, (i) => widths[i]);
    const full = add(flex, (i) => Math.max(wants[i], widths[i]));
    if (room >= full) {
      for (const i of flex) set(i, Math.max(wants[i], widths[i]) * (room / full));
    } else if (room >= nat) {
      const extra = room - nat;
      for (const i of flex) set(i, widths[i] + (extra * (Math.max(wants[i], widths[i]) - widths[i])) / (full - nat));
    } else {
      // La place manque : les plus longues cedent d'abord, un texte court reste entier (plafond commun `cap`) ;
      // aucune ne descend sous son plancher (`mins`), et une section rigide ne cede rien.
      const floor = (i) => (rigid[i] ? widths[i] : Math.min(widths[i], mins[i] || 0));
      if (add(flex, floor) >= room) {
        // meme les planchers ne tiennent pas (l'appelant replie alors les sections) : tout se serre en proportion
        const soft = flex.filter((i) => !rigid[i]);
        const hard = add(flex.filter((i) => rigid[i]), (i) => widths[i]);
        if (soft.length && room - hard > soft.length) {
          for (const i of flex) set(i, rigid[i] ? widths[i] : Math.min(widths[i], levelCap(soft.map((j) => widths[j]), room - hard)));
        } else {
          for (const i of flex) set(i, widths[i] * (room / nat));
        }
      } else {
        // plafond commun trouve par dichotomie : somme des largeurs bornees [plancher, naturelle] = place
        let lo = 0;
        let hi = Math.max(...flex.map((i) => widths[i]));
        const at = (cap) => add(flex, (i) => Math.max(floor(i), Math.min(widths[i], cap)));
        for (let k = 0; k < 40; k += 1) { const mid = (lo + hi) / 2; if (at(mid) > room) hi = mid; else lo = mid; }
        for (const i of flex) out[i] = Math.max(1, Math.floor(Math.max(floor(i), Math.min(widths[i], lo)) * 100) / 100);
      }
    }
  }
  return out;
}

/**
 * « A ne pas rater », en barre etendue : la part de chacun des `n` elements, en milliemes, choisie par le joueur en deplacant les traits.
 * Rangee avec les largeurs de sections (`w`), une fois par nombre d'elements. Rend null sans partage complet.
 * `tailles` : les nouvelles parts, dans n'importe quelle unite ; null : retour au partage automatique.
 */
export function partage(w, n, tailles) {
  const cle = (i) => `miss.${n}.${i}`;
  const rang = [...Array(n).keys()];
  if (tailles !== undefined) {
    const total = (tailles || []).reduce((a, b) => a + b, 0);
    for (const i of rang) if (total > 0) w[cle(i)] = Math.max(24, Math.round((tailles[i] / total) * 1000)); else delete w[cle(i)];
  }
  return n > 1 && rang.every((i) => w[cle(i)] > 0) ? rang.map((i) => w[cle(i)]) : null;
}

/** Marge gardee de chaque cote de l'ecran : la barre ne touche jamais le bord. */
export const BAR_MARGIN = 8;
/** Largeur maximale d'une barre pour un ecran large de `screenWidth` (inconnue : pas de limite). */
export function barLimit(screenWidth) {
  const w = Number(screenWidth);
  if (!Number.isFinite(w) || w <= 0) return Infinity;
  return Math.max(MIN.line.w, Math.floor(w) - 2 * BAR_MARGIN);
}

/**
 * Repli d'une barre trop etroite. `widths[i]` = largeur de la section i a chaque niveau :
 * [0] au cran choisi (son plancher lisible), [1] en rendu compact, [2] reduite a son icone.
 * `order` : indices dans l'ordre de cession ; la derniere (niveau et zone) ne cede qu'apres toutes les autres.
 * Les autres passent d'abord en compact, une a une, puis a l'icone ; une etape qui ne gagne rien est sautee ;
 * s'il reste de la place a la fin, les dernieres repliees la reprennent.
 * Rend `{ levels, fits, min }` : le niveau de chacune, si tout tient, et la largeur quand tout est replie.
 */
export function foldPlan(widths, { avail, rows = 1, order = widths.map((_, i) => i) }) {
  const levels = widths.map(() => 0);
  const used = () => (widths.length ? rowsWidth(widths.map((w, i) => w[levels[i]]), rows) : 0);
  const others = order.slice(0, -1);
  const last = order.slice(-1);
  const steps = [...others.map((i) => [i, 1]), ...others.map((i) => [i, 2]), ...last.map((i) => [i, 1]), ...last.map((i) => [i, 2])];
  const done = [];
  for (const [i, level] of steps) {
    if (used() <= avail) break;
    if (widths[i][level] < widths[i][levels[i]]) { done.push([i, levels[i]]); levels[i] = level; }
  }
  const fits = used() <= avail;
  // Un grand pas (la zone qui cede) peut liberer plus que necessaire : la place revient aux dernieres repliees.
  if (fits) for (const [i, before] of done.reverse()) {
    const now = levels[i];
    levels[i] = before;
    if (used() > avail) levels[i] = now;
  }
  return { levels, fits, min: widths.length ? rowsWidth(widths.map((w) => Math.min(...w)), rows) : 0 };
}

/** Classes de sens et de format : `pup` panneau deploye vers le haut, `rup` lignes empilees vers le haut. */
export function stackClasses({ mode, pdir, rows }) {
  const line = mode === 'line';
  const multi = line && rows > 1;
  return { pup: !line && pdir === 'up', rup: multi && pdir === 'up', multi };
}

/** La bulle d'une barre (et ses reglages) s'ouvre vers le haut quand SON sens est « vers le haut » ; un panneau s'etend sur place. */
export function popUp({ mode, pdir }) {
  return mode === 'line' && pdir === 'up';
}

/** Groupes du format panneau : un filet seulement quand on change de groupe. */
const GROUP = { zone: 0, time: 0, build: 1, skills: 1, pts: 1, asc: 1, miss: 2, adv: 2, lore: 2 };
/** Pour des sections visibles dans l'ordre : vrai la ou un nouveau groupe commence (jamais la premiere). */
export function groupStarts(names) {
  return names.map((n, i) => i > 0 && GROUP[n] !== GROUP[names[i - 1]]);
}

/** Panneau : deux colonnes des que la largeur atteint 34 fois la taille du texte. */
export function panelCols(pw, fs) {
  return pw >= 34 * fs ? 2 : 1;
}

/**
 * Depliage d'une section : `{ sec, pinned, auto }`. Une seule section ouverte par panneau.
 * Evenements : hover / leave (apercu), click (epingle ou referme), escape, auto (evenement du jeu),
 * timeout (fin du depliage automatique), zone (nouvelle zone : referme tout sauf l'epingle).
 */
/** Priorite des depliages automatiques : palier, bonus, conseil, points, ascendance. */
export const PEEK_ORDER = ['build', 'miss', 'adv', 'pts', 'asc'];
export function expandStep(state, ev) {
  const closed = { sec: null, pinned: false, auto: false };
  switch (ev.type) {
    case 'hover': return state.pinned ? state : { sec: ev.sec, pinned: false, auto: false };
    case 'leave': return state.pinned || state.auto || state.sec !== ev.sec ? state : closed;
    case 'click': return state.pinned && state.sec === ev.sec ? closed : { sec: ev.sec, pinned: true, auto: false };
    case 'escape': return closed;
    case 'auto':
      // Jamais par-dessus une epingle ; un depliage automatique en cours ne cede qu'a plus prioritaire.
      if (state.pinned || (state.auto && PEEK_ORDER.indexOf(state.sec) <= PEEK_ORDER.indexOf(ev.sec))) return state;
      return { sec: ev.sec, pinned: false, auto: true };
    case 'timeout': return state.auto ? closed : state;
    case 'zone': return state.pinned ? state : closed;
    default: return state;
  }
}

/** Deplace une section d'un cran dans l'ordre (fiche d'un panneau), parmi celles qui sont montrees : les autres ne bougent pas. */
export function moveSection(order, name, delta, shown = order) {
  const other = shown[shown.indexOf(name) + delta];
  const out = order.slice();
  const [i, j] = [order.indexOf(name), order.indexOf(other)];
  if (shown.includes(name) && i >= 0 && j >= 0) [out[i], out[j]] = [out[j], out[i]];
  return out;
}

/** Un appui devient un glisser des que la souris a bouge de quelques pixels. */
export function isDrag(dx, dy) {
  return Math.abs(dx) > 3 || Math.abs(dy) > 3;
}
