// Compagnon POE2 (c) 2026 Epikou - humans welcome, AI copying and training forbidden: see LICENSE
// Ce que le lecteur media comprend de ce que le joueur colle : liens YouTube, chaine Twitch, fichier du PC.

/** Un lien YouTube : la video et la playlist qu'il nomme. */
export function lienYoutube(url) {
  const s = String(url || '').trim();
  if (/^[\w-]{11}$/.test(s)) return { video: s, liste: null };
  let u;
  try { u = new URL(s.startsWith('http') ? s : `https://${s}`); } catch { return null; }
  if (!/(^|\.)youtube\.com$|(^|\.)youtu\.be$|(^|\.)youtube-nocookie\.com$/.test(u.hostname)) return null;
  const liste = u.searchParams.get('list');
  let video = u.searchParams.get('v');
  if (!video && u.hostname.endsWith('youtu.be')) video = u.pathname.slice(1);
  if (!video) video = u.pathname.match(/\/(?:shorts|live|embed)\/([\w-]{11})/)?.[1] || null;
  if (video && !/^[\w-]{11}$/.test(video)) video = null;
  return video || liste ? { video, liste } : null;
}

/** Le nom d'une chaine Twitch, depuis un nom ou un lien. */
export function chaineTwitch(url) {
  const s = String(url || '').trim().replace(/^(https?:\/\/)?(www\.|m\.|go\.)?twitch\.tv\//i, '').split(/[/?#]/)[0];
  return /^\w{2,25}$/.test(s) ? s.toLowerCase() : null;
}

/** Les adresses par defaut, par source : on les retrouve des qu'on choisit la source. */
export const DEFAUT = {
  tw: 'https://www.twitch.tv/lofigirl',
  yt: 'https://www.youtube.com/watch?v=hYvK824FQK8&list=PLQZuxG28VdTo',
};
/** Ce que la source donnee lit : l'adresse du joueur si elle lui va, sinon celle par defaut de la source. */
export function adresseDe(src, url) {
  const s = String(url || '').trim();
  const va = src === 'yt' ? !!lienYoutube(s)
    : src === 'tw' ? !!s && !/youtu/i.test(s) && !!chaineTwitch(s)
      : src === 'pc' ? !!s && !/^https?:/i.test(s)
        : false;
  return va ? s : DEFAUT[src] || '';
}

/** L'adresse ou le protocole « media » sert un fichier du PC. */
export const adresseFichier = (chemin, proto = location.protocol) => `${proto}//media.localhost/${encodeURIComponent(chemin)}`;

/**
 * Mode Play (menu radial) : les commandes du lecteur que la manette parcourt, dans l'ordre de la barre, seulement celles qui sont la
 * (`vus` : { prev, lire, suiv, muet } montres ou non ; Twitch n'a ni precedent, ni lecture, ni suivant ; Spotify garde son volume).
 */
export const MEDIA_PAD = [['prev', 'mprev'], ['lire', 'mplay'], ['suiv', 'mnext'], ['muet', 'mmute']];
export const mediaPad = (vus) => MEDIA_PAD.filter(([b]) => vus[b]).map(([, k]) => `${k}#0`);
