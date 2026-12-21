// Compagnon POE2 (c) 2026 Epikou - humans welcome, AI copying and training forbidden: see LICENSE
// Les regles du mode edition, sans ecran : les six configurations (ville, map, menu du jeu ouvert), le bilan, les places, l'accroche, la place de la fiche.
// Les reglages gardent les pixels REELS de l'ecran ; la page dessine en pixels CSS. Un panneau non touche garde ses valeurs exactes.
import { PANEL_KEYS, shownIds } from './panels.js';
import { exemple } from './exemple.js';

export const LIEUX = ['town', 'map', 'menu'];

/**
 * Les places ou un panneau ne cache rien des menus plein ecran du jeu (personnage, talents, aptitudes),
 * relevees sur des captures 16:9 : part de la largeur et de la hauteur de l'ecran. Un conseil, rien d'impose.
 */
const ZONES_MENU = [
  { x: 0.175, y: 0.1111, w: 0.4, h: 0.0204 },
  { x: 0.2, y: 0.0667, w: 0.0875, h: 0.0444 },
  { x: 0.7125, y: 0.0667, w: 0.0875, h: 0.0444 },
  { x: 0.0025, y: 0.1378, w: 0.045, h: 0.7511 },
  { x: 0.175, y: 0.8889, w: 0.525, h: 0.0667 },
  { x: 0.8375, y: 0.8889, w: 0.15, h: 0.0667 },
];
/** Les zones conseillees de cet endroit : seulement pour les menus du jeu. */
export const conseils = (place) => (place === 'menu' ? ZONES_MENU.map((z) => ({ ...z })) : []);

/** Les panneaux encore la dont un cote a change. Un panneau qu'on vient de retirer (le principal compris) n'y est pas. */
export function ancresChangees(prec, n) {
  const de = (S, id) => (id ? S.panels?.find((p) => p.id === id) : S);
  return shownIds(n).filter((id) => { const q = de(prec, id), p = de(n, id); return q && (q.anchor !== p.anchor || q.vanchor !== p.vanchor); });
}
const COMMANDES = ['pad', 'mouse'];
const PLACE = ['x', 'y', 'rw', 'rh'];
const MAIN_KEYS = [...PANEL_KEYS, 'rw', 'rh'];
export const HELP_KEYS = ['haide', 'hgame', 'hctl', 'hmode', 'hfs', 'hx', 'hy', 'hrw', 'hrh', 'gx', 'gy', 'grw', 'grh'];

const copie = (o) => structuredClone(o);
/**
 * Ce que les panneaux montrent pendant l'edition, partie par partie : le vrai contenu du jeu la ou il y en a,
 * l'exemple dans chaque partie qui n'a rien a dire (chaque groupe de champs va ensemble). En jeu, rien de cela.
 */
const PARTIES = [['zone', 'status', 'town'], ['character'], ['tips'], ['skills'], ['passive'], ['ascend'], ['advice'], ['buildStep', 'buildName', 'buildPage'], ['chapters', 'currentChapter', 'storyZone']];
const vide = (v) => v == null || (Array.isArray(v) && !v.length);
export function contenuEdition(vrai, lang, town) {
  const ex = exemple(lang, vrai?.zone ? !!vrai.town : town);
  if (!vrai) return ex;
  const out = copie(vrai);
  for (const champs of PARTIES) if (vide(vrai[champs[0]])) for (const c of champs) out[c] = ex[c];
  for (const [c, v] of Object.entries(ex)) if (out[c] === undefined) out[c] = v;
  return out;
}
const choisir = (o, cles) => Object.fromEntries(cles.filter((c) => o[c] !== undefined).map((c) => [c, o[c]]));
const differe = (a, b) => JSON.stringify(a ?? null) !== JSON.stringify(b ?? null);
export const cle = (input, place) => `${input}/${place}`;
export const autreCommande = (input) => (input === 'pad' ? 'mouse' : 'pad');
/** D'ou copier : la ville copie la map, la map la ville, un menu la map. */
/** Le lieu Menu n'existe qu'a la manette : au clavier, le jeu n'ecrit rien quand un menu s'ouvre. « Pareil » : la manette s'en sert. */
export const menuOuvert = (input, separees) => !separees || input === 'pad';
/** Le lieu a montrer apres un changement de commande : Menu au clavier ramene en ville. */
export const lieuPour = (place, input, separees) => (place === 'menu' && !menuOuvert(input, separees) ? 'town' : place);
export const autreLieu = (place) => (place === 'map' ? 'town' : 'map');

// ---------- les configurations ----------
/** La configuration posee a la racine des reglages : { main, panels, help }. */
export function confDe(S) {
  // Une apparence propre n'est ecrite que si le panneau en a une.
  const main = choisir(S, MAIN_KEYS.filter((k) => k !== 'look' || S.look != null));
  return copie({ main: { id: 1, ...main }, panels: S.panels || [], help: choisir(S, HELP_KEYS) });
}
/** Les memes reglages, avec cette configuration a la racine. */
export function avecConf(S, c) {
  const { main, panels, help } = copie(c);
  // L'apparence propre du principal est celle de cette configuration, jamais celle d'une autre.
  return { ...S, look: null, ...choisir(main, MAIN_KEYS), ...choisir(help || {}, HELP_KEYS), panels: panels || [] };
}

/**
 * L'etat de l'edition : `S` les reglages avec la configuration montree a la racine, `input` et `place` disent laquelle,
 * `confs` celles qui attendent. Celle qui manque est remplacee comme dans l'application : meme endroit, autre commande ; sinon l'active.
 */
export function depart({ settings, place, pad }) {
  const { confs = {}, ...S } = copie(settings);
  const branche = pad ? 'pad' : 'mouse';
  const active = COMMANDES.includes(S.input) ? S.input : branche;
  const lieu = (p) => (LIEUX.includes(p) ? p : 'map');
  const racine = cle(active, lieu(S.place));
  const connues = { ...confs, [racine]: confDe(S) };
  const separees = S.perInput !== false;
  const toutes = {};
  // Pas encore de disposition des menus : elle part de celle des maps.
  const deMap = (a, v) => (v === 'menu' ? connues[cle(a, 'map')] || connues[cle(autreCommande(a), 'map')] : null);
  for (const a of separees ? COMMANDES : [active]) for (const v of LIEUX) toutes[cle(a, v)] = copie(connues[cle(a, v)] || connues[cle(autreCommande(a), v)] || deMap(a, v) || connues[racine]);
  const input = separees ? branche : active;
  const ici = lieu(place);
  return { S: avecConf(S, toutes[cle(input, ici)]), confs: toutes, input, place: ici };
}
/** Une configuration, qu'elle soit montree ou en attente. */
export const conf = (e, input, place) => (input === e.input && place === e.place ? confDe(e.S) : e.confs[cle(input, place)]);
/** Montre une autre configuration ; celle d'avant est rangee. */
export function poser(e, input, place) {
  const n = conf(e, input, place);
  e.confs[cle(e.input, e.place)] = confDe(e.S);
  const media = lecteurVers(e.S.media, cleLecteur(e.input, e.place), cleLecteur(input, place));
  Object.assign(e, { S: { ...avecConf(e.S, n), ...(media ? { media } : {}) }, input, place });
  return e;
}
/** Le contexte du lecteur : manette ou clavier, ville ou map (un menu du jeu compte comme la map). Comme settings::media_key. */
export const cleLecteur = (input, place) => `${input === 'pad' ? 'pad' : 'mouse'}/${place === 'town' ? 'town' : 'map'}`;
/** La place du lecteur retenue pour son contexte. */
export function lecteurIci(m, k) {
  if (!m || m.x == null || m.y == null || m.rw == null || m.rh == null) return m;
  return { ...m, places: { ...(m.places || {}), [k]: { x: m.x, y: m.y, rw: m.rw, rh: m.rh, pw: m.pw } } };
}
/** Le lecteur passe d'un contexte a l'autre : sa place est gardee pour le premier, il prend celle du second (s'il en a une). */
export function lecteurVers(m, de, vers) {
  if (!m || de === vers) return m;
  const g = lecteurIci(m, de);
  const p = g.places?.[vers];
  return p ? { ...g, x: p.x, y: p.y, rw: p.rw, rh: p.rh, pw: p.pw } : g;
}
/** Manette et clavier ont chacun la leur : l'autre part d'une copie, sauf si elle existe deja. */
export function separe(e) {
  for (const v of LIEUX) e.confs[cle(autreCommande(e.input), v)] ??= copie(conf(e, e.input, v));
  return e;
}
/** Ce qui part a l'enregistrement (commande edit_save). */
export function resultat(e) {
  const perInput = e.S.perInput !== false;
  const confs = {};
  for (const a of perInput ? COMMANDES : [e.input]) for (const v of LIEUX) confs[cle(a, v)] = copie(conf(e, a, v));
  return { perInput, hl: e.S.hl, hsym: e.S.hsym, input: e.input, confs, settings: generaux(e.S) };
}

/** Ce que le menu regle pour tous (apparence, sons, voix, options, lecteur...) : tout sauf les configurations de panneaux. */
const PAS_GENERAL = new Set([...MAIN_KEYS, ...HELP_KEYS, 'panels', 'confs', 'place', 'input', 'perInput', 'hl', 'hsym']);
export function generaux(S) {
  return copie(Object.fromEntries(Object.entries(S).filter(([k]) => !PAS_GENERAL.has(k))));
}

/**
 * Le cote fixe et le sens d'ouverture d'un panneau, deduits de sa place (pixels reels) : tiers de l'ecran pour le cote,
 * moities pour le sens (en haut il s'ouvre vers le bas, en bas vers le haut).
 */
export function deduit(r, screen) {
  const cx = r.x + (r.rw ?? r.w) / 2 - screen.x;
  const cy = r.y + (r.rh ?? r.h) / 2 - screen.y;
  const anchor = cx < screen.w / 3 ? 'left' : cx > (screen.w * 2) / 3 ? 'right' : 'center';
  const bas = cy >= screen.h / 2;
  return { anchor, pdir: bas ? 'up' : 'down', pop: bas ? 'up' : 'down', vanchor: bas ? 'bottom' : 'top' };
}

/** Ce qui a change depuis `avant` (copie de l'etat a l'ouverture) : [{ quoi, n, ou }], `ou` etant la configuration (« pad/town ») ou rien. */
export function bilan(e, avant) {
  const l = [];
  const un = (c, id) => (id ? c.panels.find((p) => p.id === id) : c.main);
  for (const a of e.S.perInput !== false ? COMMANDES : [e.input]) for (const v of LIEUX) {
    const b = conf(e, a, v);
    const o = conf(avant, avant.S.perInput !== false ? a : avant.input, v);
    if (!b || !o) continue;
    const ids = [0, ...b.panels.map((p) => p.id)];
    const old = [0, ...o.panels.map((p) => p.id)];
    const ou = cle(a, v);
    l.push({ quoi: 'n', ou, n: ids.filter((id) => old.includes(id) && MAIN_KEYS.some((c) => differe(un(b, id)[c], un(o, id)[c]))).length },
      { quoi: 'plus', ou, n: ids.filter((id) => !old.includes(id)).length },
      { quoi: 'moins', ou, n: old.filter((id) => !ids.includes(id)).length },
      { quoi: 'pad', ou, n: HELP_KEYS.some((c) => differe(b.help[c], o.help[c])) ? 1 : 0 });
  }
  l.push({ quoi: 'gen', ou: '', n: ['hl', 'perInput', 'hsym'].some((c) => differe(e.S[c], avant.S[c])) || differe(generaux(e.S), generaux(avant.S)) ? 1 : 0 });
  return l.filter((x) => x.n);
}
const MOTS = { plus: 'ed.plus', moins: 'ed.minus', pad: 'ed.help', gen: 'ed.gen' };
/** Le bilan en une phrase : « Manette, ville : 2 panneaux modifies · options changees ». */
export function dit(l, t, perInput) {
  const mot = ({ quoi, n }) => t(quoi === 'n' ? (n === 1 ? 'ed.one' : 'ed.many') : MOTS[quoi], { n });
  const nom = (ou) => { const [a, v] = ou.split('/'); return perInput ? `${t(`ed.on.${a}`)}, ${t(`ed.${v}`).toLowerCase()}` : t(`ed.${v}`); };
  return [...new Set(l.map((x) => x.ou))].map((ou) => (ou ? `${nom(ou)} : ` : '') + l.filter((x) => x.ou === ou).map(mot).join(', ')).join(' · ');
}

// ---------- les places ----------
const borne = (v, a, b) => Math.max(a, Math.min(b, v));
/** Les memes nombres que geometry.rs : bord colle, et part minimale qui reste a l'ecran. */
const BORD = 4;
const VISIBLE = 40;
const ANCRE = { left: 0, top: 0, center: 1, right: 2, bottom: 2 };

/** Place reelle a retenir pour un panneau dessine en `o` (pixels CSS de la page). */
export const enReel = (o, screen, scale) => ({ x: screen.x + Math.round(o.x * scale), y: screen.y + Math.round(o.y * scale), rw: Math.round(o.w * scale), rh: Math.round(o.h * scale) });

/**
 * Ou dessiner (pixels CSS) un panneau de taille `size` d'apres sa place retenue, exactement comme l'application le pose
 * (geometry.rs : placed puis clamp_to_monitors). Sur un autre ecran, il est montre ici en entier. Aucune place : null.
 */
export function placeCss(p, size, screen, scale) {
  if (p.x == null || p.y == null) return null;
  const w = Math.round(size.w * scale); const h = Math.round(size.h * scale);
  let { x, y } = p;
  const touche = (a, la, b, lb) => Math.min(a + la, b + lb) > Math.max(a, b);
  if (p.rw != null && p.rh != null) {
    let ax = ANCRE[p.anchor] ?? 0; let ay = ANCRE[p.vanchor] ?? 0;
    if (touche(x, p.rw, screen.x, screen.w) && touche(y, p.rh, screen.y, screen.h)) {
      const g = x <= screen.x + BORD; const d = x + p.rw >= screen.x + screen.w - BORD;
      const t = y <= screen.y + BORD; const b = y + p.rh >= screen.y + screen.h - BORD;
      if (g !== d) ax = g ? 0 : 2;
      if (t !== b) ay = t ? 0 : 2;
    }
    x += Math.trunc(((p.rw - w) * ax) / 2); y += Math.trunc(((p.rh - h) * ay) / 2);
  }
  const ici = touche(x, w, screen.x, screen.w) && touche(y, h, screen.y, screen.h);
  const [mx, my] = ici ? [Math.min(VISIBLE, w), Math.min(VISIBLE, h)] : [w, h];
  x = borne(x, screen.x - w + mx, Math.max(screen.x, screen.x + screen.w - mx)); y = borne(y, screen.y - h + my, Math.max(screen.y, screen.y + screen.h - my));
  return { x: (x - screen.x) / scale, y: (y - screen.y) / scale };
}

/** L'aide manette a deux places : en jeu (g…), et pendant que la manette commande (h…). Sans place : en haut, a droite ou au milieu. */
export const placeDeLAide = (S, moment) => { const m = moment === 'game' ? 'g' : 'h'; return { ...Object.fromEntries(PLACE.map((c) => [c, S[m + c] ?? null])), anchor: moment === 'game' ? 'right' : 'center', vanchor: 'top' }; };
export function placeAide(S, moment, size, screen, scale) {
  const w = Math.round(size.w * scale);
  return placeCss(placeDeLAide(S, moment), size, screen, scale) || { x: Math.trunc((screen.w - w) / (moment === 'game' ? 1 : 2)) / scale, y: 0 };
}

const commun = (a, c) => Math.max(0, Math.min(a.x + a.w, c.x + c.w) - Math.max(a.x, c.x)) * Math.max(0, Math.min(a.y + a.h, c.y + c.h) - Math.max(a.y, c.y));
/** Un panneau neuf : le premier endroit libre, de haut en bas puis de gauche a droite. Nulle part : en haut a gauche. */
export function placeLibre({ w, h }, pris, ecran) {
  for (let x = 40; x + w <= ecran.w - 4; x += 40) for (let y = 120; y + h <= ecran.h - 4; y += 20) if (!pris.some((q) => commun({ x: x - 8, y: y - 8, w: w + 16, h: h + 16 }, q))) return { x, y };
  return { x: borne(40, 0, Math.max(0, ecran.w - w)), y: borne(120, 0, Math.max(0, ecran.h - h)) };
}

// ---------- l'accroche : les bords et les autres panneaux d'abord, sinon la grille ----------
/** Marge de la fenetre autour du cadre visible : un cadre colle au bord de l'ecran est a 4 pixels. */
export const MARGE = 4;
export const lignesDe = (ecran, autres) => ({
  ecran, vx: [MARGE, ecran.w / 2, ecran.w - MARGE, ...autres.flatMap((a) => [a.x, a.x + a.w])], vy: [MARGE, ecran.h / 2, ecran.h - MARGE, ...autres.flatMap((a) => [a.y, a.y + a.h])],
});
/** La ligne la plus proche d'un des bords, a 9 pixels au plus : { e: ecart, l: ligne }. */
export function colle(bords, lignes) {
  let m = null;
  for (const b of bords) for (const l of lignes) { const e = l - b; if (Math.abs(e) <= 9 && (!m || Math.abs(e) < Math.abs(m.e))) m = { e, l }; }
  return m;
}
const surGrille = (v, g) => Math.round(v / g) * g;
/** Pas de l'accroche : les panneaux glissent toujours sur la grille extra fine, quelle que soit la grille affichee. */
export const PAS = 10;
/** Deplace le cadre `r` : sa nouvelle place, et les lignes qui l'ont attire (null : la grille, ou rien). */
export function glisse(r, dx, dy, { ecran, vx, vy }, { grille = 40, libre = false } = {}) {
  let x = r.x + dx; let y = r.y + dy; let gx = null; let gy = null;
  if (!libre) {
    gx = colle([x, x + r.w / 2, x + r.w], vx); gy = colle([y, y + r.h / 2, y + r.h], vy);
    x = gx ? x + gx.e : surGrille(x, grille); y = gy ? y + gy.e : surGrille(y, grille);
  }
  const tenir = (v, taille, total) => borne(v, MARGE, Math.max(MARGE, total - MARGE - taille));
  return { x: tenir(x, r.w, ecran.w), y: tenir(y, r.h, ecran.h), gx, gy };
}
/** Tire le coin du cadre `r` : de combien il grandit. `ligne` : la hauteur regle la taille du texte, elle suit la souris sans accroche. */
export function etire(r, dx, dy, { ecran, vx, vy }, { grille = 40, libre = false, ligne = false } = {}) {
  let d = r.x + r.w + dx; let b = r.y + r.h + dy; let gx = null; let gy = null;
  if (!libre) {
    gx = colle([d], vx); d = gx ? d + gx.e : surGrille(d, grille);
    if (!ligne) { gy = colle([b], vy); b = gy ? b + gy.e : surGrille(b, grille); }
  }
  return { dw: Math.min(d, ecran.w - MARGE) - r.x - r.w, dh: Math.min(b, ecran.h - MARGE) - r.y - r.h, gx, gy };
}

// ---------- la fiche : a cote du panneau, du cote ou elle cache le moins les autres ----------
export function placeFiche(o, { w, h }, barre, autres, ecran) {
  const haut = barre.y + barre.h + 8; const droite = o.x + o.w + 14; const gauche = o.x - w - 14;
  const tenir = ([x, y]) => ({ x: Math.max(4, Math.min(ecran.w - w - 4, x)), y: Math.max(4, Math.min(ecran.h - h - 4, y)), w, h });
  const essais = [[droite, o.y], [gauche, o.y], [droite, o.y + o.h - h], [gauche, o.y + o.h - h], [o.x, o.y + o.h + 14], [o.x, o.y - h - 14], [o.x, haut], [droite, haut], [gauche, haut]].map(tenir);
  const gene = (q) => commun(q, o) * 4 + commun(q, barre) * 4 + autres.reduce((s, a) => s + commun(q, a), 0);
  const { x, y } = essais.reduce((m, q) => (gene(q) < gene(m) ? q : m));
  return { x, y };
}
