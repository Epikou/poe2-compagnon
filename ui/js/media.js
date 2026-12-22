// Compagnon POE2 (c) 2026 Epikou - humans welcome, AI copying and training forbidden: see LICENSE
// Le lecteur media integre : YouTube, Twitch, fichiers du PC, et la telecommande de Spotify.
// Le lecteur recoit les clics comme une fenetre ordinaire (les autres panneaux les laissent au jeu).
// Seul le volume du lecteur se regle : le son du jeu n'est jamais touche (aucun melangeur, aucune baisse).
import { invoke, listen, broadcast, inTauri, inFrame } from './bridge.js';
import { setLang, t } from './i18n.js';
import { applyLook } from './look.js';
import { isDrag } from './layout.js';
import { lienYoutube, chaineTwitch, adresseFichier, adresseDe, mediaPad, MEDIA_PAD } from './media-liens.js';

const B = document.body;
const $ = (id) => document.getElementById(id);
const win = $('win');
const ecran = $('ecran');
const apercu = new URLSearchParams(location.search).has('apercu');
let C = null;
let M = null;
let cle = '';
/** Le lecteur en place : { lire(), pause(), suiv(), prec(), volume(v), muet(on), joue() }. */
let L = null;
let muet = false;
let sonde = null;
// Mode Play (menu radial) : la manette passe aussi sur les commandes du lecteur ; `padKey` : celle qu'elle vise.
let padOn = false;
let padKey = null;

const SON = /\.(mp3|ogg|opus|wav|flac|m4a|aac)$/i;

const charge = (src) => new Promise((ok, ko) => {
  if (document.querySelector(`script[src="${src}"]`)) return ok();
  const s = document.createElement('script');
  s.src = src; s.onload = ok; s.onerror = ko;
  document.head.append(s);
});

function vide(texte) {
  ecran.innerHTML = '';
  const d = document.createElement('div');
  d.className = 'vide';
  d.textContent = texte;
  ecran.append(d);
}
const quoi = (txt) => { $('quoi').textContent = txt || t('media.name'); };
const etat = (txt) => { $('etat').textContent = txt || ''; fit(); };

function arrete() {
  clearInterval(sonde);
  sonde = null;
  L = null;
  ecran.innerHTML = '';
  ecran.classList.remove('son');
}

// ---------- YouTube : l'API IFrame officielle ----------
// Une playlist introuvable (identifiant tronque) : la video seule se lance, sans erreur bloquante.
async function youtube(seule = false) {
  const l = lienYoutube(adresseDe('yt', M.url));
  if (l && seule) l.liste = null;
  if (!l) return vide(t('media.none'));
  ecran.innerHTML = '<div id="yt"></div>';
  window.onYouTubeIframeAPIReady = () => {};
  await charge('https://www.youtube.com/iframe_api');
  await new Promise((ok) => (window.YT?.Player ? ok() : (window.onYouTubeIframeAPIReady = ok)));
  const vars = { autoplay: 0, playsinline: 1, rel: 0 }; // jamais de lecture qui part seule
  if (l.liste) Object.assign(vars, { listType: 'playlist', list: l.liste });
  const p = new window.YT.Player('yt', {
    videoId: l.video || undefined, playerVars: vars,
    events: {
      onReady: () => { p.setVolume(M.vol); if (muet) p.mute(); quoi(p.getVideoData?.()?.title); },
      onStateChange: () => { quoi(p.getVideoData?.()?.title); boutons(); },
      onError: () => { if (l.liste && l.video && L === ici) { p.destroy?.(); youtube(true); } },
    },
  });
  const ici = L = {
    lire: () => p.playVideo(), pause: () => p.pauseVideo(), suiv: () => p.nextVideo(), prec: () => p.previousVideo(),
    volume: (v) => p.setVolume(v), muet: (on) => (on ? p.mute() : p.unMute()), joue: () => p.getPlayerState?.() === 1,
  };
}

// ---------- Twitch : le lecteur officiel (sa page exige https, d'ou la fenetre a part) ----------
async function twitch() {
  const ch = chaineTwitch(adresseDe('tw', M.url));
  if (!ch) return vide(t('media.none'));
  ecran.innerHTML = '<div id="tw" style="position:absolute;inset:0"></div>';
  await charge('https://player.twitch.tv/js/embed/v1.js');
  const p = new window.Twitch.Player('tw', { channel: ch, parent: [location.hostname], width: '100%', height: '100%', autoplay: false, muted: false });
  p.addEventListener(window.Twitch.Player.READY, () => { p.setVolume(M.vol / 100); p.setMuted(muet); });
  p.addEventListener(window.Twitch.Player.PLAY, boutons);
  p.addEventListener(window.Twitch.Player.PAUSE, boutons);
  quoi(`${ch} · ${t('media.live')}`);
  L = { lire: () => p.play(), pause: () => p.pause(), volume: (v) => p.setVolume(v / 100), muet: (on) => p.setMuted(on), joue: () => !p.isPaused() };
}

// ---------- Fichiers du PC : ceux d'un dossier, a la suite ----------
async function fichiers() {
  let liste = [];
  const dir = adresseDe('pc', M.url);
  try { liste = dir ? await invoke('media_files', { dir }) : []; } catch { liste = []; }
  if (!liste.length) return vide(dir ? t('media.nofiles') : t('media.none'));
  let i = 0;
  const v = document.createElement('video');
  v.playsInline = true;
  ecran.append(v);
  const met = (n, jouer) => {
    i = (n + liste.length) % liste.length;
    v.src = adresseFichier(liste[i]);
    ecran.classList.toggle('son', SON.test(liste[i]));
    quoi(liste[i].split(/[\\/]/).pop());
    etat(t('media.files', { n: liste.length }));
    if (jouer) v.play().catch(() => {});
  };
  v.addEventListener('ended', () => met(i + 1, true));
  v.addEventListener('play', boutons);
  v.addEventListener('pause', boutons);
  v.volume = M.vol / 100;
  v.muted = muet;
  met(0, false);
  L = {
    lire: () => v.play().catch(() => {}), pause: () => v.pause(), suiv: () => met(i + 1, true), prec: () => met(v.currentTime > 3 ? i : i - 1, true),
    volume: (n) => { v.volume = n / 100; }, muet: (on) => { v.muted = on; }, joue: () => !v.paused,
  };
}

// ---------- Spotify : la telecommande de l'appli ouverte sur ce PC ----------
function spotify() {
  ecran.classList.add('son');
  let joue = false;
  const lis = async () => {
    let l = null;
    try { l = await invoke('media_spotify'); } catch { l = null; }
    if (!l) { quoi(t('media.sp')); etat(t('media.sp.off')); joue = false; } else {
      quoi([l.titre, l.artiste].filter(Boolean).join(' — ') || t('media.sp'));
      etat('');
      joue = l.joue;
    }
    boutons();
  };
  const fait = (a) => invoke('media_remote', { action: a }).finally(() => setTimeout(lis, 400));
  L = { lire: () => fait('toggle'), pause: () => fait('toggle'), suiv: () => fait('next'), prec: () => fait('prev'), joue: () => joue };
  lis();
  sonde = setInterval(lis, 2000);
}

function boutons() {
  const sp = M?.src === 'sp';
  $('lire').textContent = L?.joue?.() ? '❚❚' : '▶';
  for (const id of ['prev', 'suiv']) $(id).hidden = !L?.suiv;
  // Une chaine Twitch en direct : ni precedent, ni lecture/pause, ni suivant ; le volume et le muet restent.
  $('lire').hidden = M?.src === 'tw';
  // Spotify garde son propre volume ; le son du jeu n'est jamais touche.
  $('vol').hidden = sp;
  $('muet').hidden = sp;
  $('muet').textContent = muet ? '🔇' : '🔊';
  padAnnonce();
}

async function monte() {
  arrete();
  etat('');
  quoi('');
  if (apercu) {
    vide(`${t(`media.${M.src}`)}${adresseDe(M.src, M.url) ? ` · ${adresseDe(M.src, M.url)}` : ''}\n${t('media.preview')}`);
  } else if (M.src === 'yt') await youtube();
  else if (M.src === 'tw') await twitch();
  else if (M.src === 'pc') await fichiers();
  else spotify();
  boutons();
  fit();
}

function draw() {
  if (!C) return;
  setLang(C.lang);
  M = C.media || {};
  // Son apparence propre passe avant celle de tous : fond, cadre et bordure ont chacun leur transparence.
  const V = { ...C, ...(M.look || {}) };
  const lk = applyLook(win, V);
  B.classList.toggle('lightwin', lk.light);
  B.classList.toggle('mini', !!M.mini);
  B.classList.toggle('apercu', apercu);
  win.classList.toggle('halo', V.alpha < 85 || lk.halo);
  win.style.setProperty('--alpha', (V.alpha ?? 100) / 100);
  win.style.setProperty('--calpha', (V.calpha ?? 100) / 100);
  win.style.setProperty('--balpha', (V.balpha ?? 100) / 100);
  win.style.width = `${M.pw || 380}px`;
  win.style.setProperty('--hl', C.hl && C.hl !== 'none' ? C.hl : '#22d3ee');
  $('vol').value = M.vol;
  $('prev').title = t('media.prev');
  $('lire').title = t('media.toggle');
  $('suiv').title = t('media.next');
  $('muet').title = t('media.mute');
  $('plie').title = t('media.fold');
  // La fleche montre le sens : repliee, celui ou il va se deplier ; depliee, celui ou il va se replier.
  B.classList.toggle('haut', !!M.up);
  $('plie').textContent = M.mini ? (M.up ? '▴' : '▾') : (M.up ? '▾' : '▴');
  source();
  const k = JSON.stringify([M.src, adresseDe(M.src, M.url), apercu]);
  if (k !== cle) { cle = k; monte(); } else { L?.volume?.(M.vol); boutons(); fit(); }
}

let queued = false;
function fit() {
  if (queued || !C) return;
  queued = true;
  requestAnimationFrame(() => {
    queued = false;
    const r = $('desk').getBoundingClientRect();
    invoke('fit_window', { width: Math.ceil(r.width), height: Math.ceil(r.height) });
  });
}
new ResizeObserver(fit).observe(win);

// ---------- les commandes ----------
const garde = async (patch) => {
  const all = await invoke('get_settings');
  invoke('save_settings', { settings: { ...all, media: { ...all.media, ...patch } } });
};
$('lire').addEventListener('click', () => (L?.joue?.() ? L.pause() : L?.lire?.()));
$('prev').addEventListener('click', () => L?.prec?.());
$('suiv').addEventListener('click', () => L?.suiv?.());
$('muet').addEventListener('click', () => { muet = !muet; L?.muet?.(muet); boutons(); });
$('vol').addEventListener('input', (e) => { M.vol = Number(e.target.value); L?.volume?.(M.vol); if (muet && M.vol > 0) { muet = false; L?.muet?.(false); boutons(); } });
$('vol').addEventListener('change', () => garde({ vol: M.vol }));
// ---------- la source a la volee : coller un lien, choisir la source, valider ----------
// La fenetre ne prend le clavier que le temps de taper ; ensuite, il retourne au jeu.
const lien = $('lien');
const srcsel = $('srcsel');
let tape = false;
let choix = null; // la source choisie dans la liste, pas encore validee
const clavier = (on) => { if (tape === on || apercu || inFrame) return; tape = on; invoke('media_keyboard', { on }).catch(() => {}); };
function source() {
  for (const o of srcsel.options) o.textContent = t(`media.${o.value}`);
  srcsel.title = t('media.source.pick');
  const s = choix || M.src || 'yt';
  srcsel.value = s;
  lien.hidden = s === 'sp';
  lien.placeholder = t(`media.url.${s}`);
  if (document.activeElement !== lien) lien.value = adresseDe(s, s === M.src ? M.url : '');
  $('valide').title = t('media.source.go');
}
srcsel.addEventListener('change', () => {
  choix = srcsel.value;
  lien.value = adresseDe(choix, choix === M.src ? M.url : '');
  source();
  if (choix === 'sp') $('source').requestSubmit();
});
for (const x of [lien, srcsel]) {
  x.addEventListener('pointerdown', () => clavier(true));
  x.addEventListener('blur', () => setTimeout(() => { if (![lien, srcsel].includes(document.activeElement)) clavier(false); }, 0));
}
lien.addEventListener('keydown', (e) => { if (e.key === 'Escape') { choix = null; source(); lien.value = adresseDe(M.src, M.url); lien.blur(); clavier(false); } });
$('source').addEventListener('submit', (e) => {
  e.preventDefault();
  const src = choix || M.src || 'yt';
  const url = src === 'sp' ? M.url : lien.value.trim().slice(0, 500);
  choix = null;
  M.src = src; M.url = url;
  garde({ src, url });
  lien.blur(); clavier(false);
  draw();
});
$('plie').addEventListener('click', () => { M.mini = !M.mini; draw(); garde({ mini: M.mini }); });

// Mode edition : la fenetre hote deplace l'apercu ; le coin change la largeur.
if (inFrame) {
  let from = 0;
  const largeur = (w) => { M.pw = Math.max(200, Math.min(1600, Math.round(w))); win.style.width = `${M.pw}px`; fit(); };
  window.TAILLE = { debut: () => { from = M.pw || 380; return win.getBoundingClientRect(); }, ligne: () => true, change: (r, dx) => largeur(from + dx), fin: () => garde({ pw: M.pw }) };
  win.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || e.target.closest('button,input')) return;
    const [x0, y0] = [e.screenX, e.screenY];
    const stop = () => { window.removeEventListener('pointermove', go); window.removeEventListener('pointerup', stop); };
    const go = (m) => { if (isDrag(m.screenX - x0, m.screenY - y0)) { stop(); invoke('drag_start', { mode: 'move' }); } };
    window.addEventListener('pointermove', go);
    window.addEventListener('pointerup', stop);
  });
}
// En jeu : le lecteur seul se deplace (par sa tete) et se redimensionne (coin, bord droit), sans le mode edition.
// La position et la largeur sont gardees dans les reglages ; les autres panneaux restent fixes en jeu.
if (!inFrame && !apercu) {
  let from = 0;
  let tire = false;
  const largeur = (w) => { M.pw = Math.max(200, Math.min(1600, Math.round(w))); win.style.width = `${M.pw}px`; fit(); };
  $('tete').addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || e.target.closest('button,input')) return;
    const [x0, y0] = [e.screenX, e.screenY];
    const stop = () => { window.removeEventListener('pointermove', go); window.removeEventListener('pointerup', stop); };
    const go = (m) => { if (isDrag(m.screenX - x0, m.screenY - y0)) { stop(); invoke('drag_start', { mode: 'move' }); } };
    window.addEventListener('pointermove', go);
    window.addEventListener('pointerup', stop);
  });
  for (const g of win.querySelectorAll('.grip')) {
    g.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || !M) return;
      e.preventDefault();
      from = M.pw || 380; tire = true;
      invoke('drag_start', { mode: 'size' });
    });
  }
  listen('drag', (e) => { if (tire) largeur(from + (e.payload?.dx || 0)); });
  listen('drag-end', () => { if (!tire) return; tire = false; garde({ pw: M.pw }); });
}
document.addEventListener('contextmenu', (e) => { if (inTauri) e.preventDefault(); });

// ---------- mode Play (menu radial) : la manette passe aussi par les commandes du lecteur ----------
// Comme un panneau : le lecteur annonce ses boutons ('pad-list', sous le nom 'media'), le panneau principal tient le curseur.
const PAD_BOUTON = Object.fromEntries(MEDIA_PAD.map(([b, k]) => [k, b])); // mprev -> prev...
const padCles = () => (C?.media?.on && !apercu && !inFrame ? mediaPad(Object.fromEntries(MEDIA_PAD.map(([b]) => [b, !$(b).hidden]))) : []);
function padAnnonce() {
  for (const [b, k] of MEDIA_PAD) $(b).classList.toggle('padcur', padOn && padKey === `${k}#0`);
  if (padOn) broadcast('pad-list', { id: 'media', x: window.screenX, y: window.screenY, keys: padCles() });
}
listen('pad-mode', (e) => { padOn = !!e.payload; padKey = null; padAnnonce(); });
listen('pad-cursor', (e) => { padKey = e.payload?.id === 'media' ? e.payload.key : null; padAnnonce(); });
listen('pad', (e) => { if (e.payload === 'ok' && padOn && padKey) $(PAD_BOUTON[padKey.split('#')[0]])?.click(); });

listen('settings-changed', (e) => { C = e.payload; draw(); });
// Le jeu s'est ferme : pause. Rien ne relance la lecture, sauf le joueur.
listen('media-pause', () => { try { if (L?.joue?.() !== false) L?.pause?.(); } catch { /* lecteur pas encore pret */ } });
(async () => {
  C = await invoke('get_settings');
  draw();
})();
