// Compagnon POE2 (c) 2026 Epikou - humans welcome, AI copying and training forbidden: see LICENSE
// Voix du conteur : des fichiers audio prepares a l'avance (aucune synthese dans l'application).

/** Les langues lues a voix haute : memes lectures, memes noms de fichier, un dossier par langue. */
export const VOICES = ['fr', 'us'];
/** La langue de la voix : celle que le joueur a choisie, sinon celle de l'application. */
export const voiceLang = (settings) => (VOICES.includes(settings?.vlang) ? settings.vlang : settings?.lang);
/** Dans une langue sans lecture, la voix se tait (le reglage du joueur, lui, est garde). */
export const speaks = (settings, m) => !voiceLang(settings) || (m?.langs || VOICES).includes(voiceLang(settings));
/** En francais, deux voix : la conteuse (dossier fr-f) et le conteur (dossier fr). Chaque type de lecture a la sienne. */
export const GENRES = ['f', 'h'];
/** Les voix de base : recit et ville en homme ; a ne pas rater, conseils et annonces du build en femme. */
export const VG_BASE = { vstory: 'h', vtown: 'h', vbonus: 'f', vadvice: 'f', vbuild: 'f' };
/** Le type d'une lecture, d'apres son nom (les passages d'un element « A ne pas rater », part_, suivent « A ne pas rater »). */
export const typeDe = (id) => (/^ville_/.test(id) ? 'vtown' : /^(bonus_|reste_|part_|annonce_choice)/.test(id) ? 'vbonus' : /^conseil_/.test(id) ? 'vadvice' : /^annonce_/.test(id) ? 'vbuild' : 'vstory');
/** La voix de cette lecture : celle de son type ; le tutoriel reste en voix d'homme. */
export function genreDe(id, settings) {
  if (id === 'tuto') return 'h';
  const cat = typeDe(id);
  const g = settings?.vg?.[cat];
  return GENRES.includes(g) ? g : VG_BASE[cat];
}
/** Vitesse reelle : 1x pour le joueur vaut 0,90 pour la conteuse et 1,08 pour le conteur ; la reglette multiplie (0,90 a 1,10). */
export const BASE_VITESSE = { f: 0.9, h: 1.08 };
export const VITESSE = { min: 0.9, max: 1.1, pas: 0.02 };
const reglette = (v) => (Number.isFinite(v) ? Math.min(VITESSE.max, Math.max(VITESSE.min, v)) : 1);
/** La vitesse d'un fichier : celle de la voix qui le lit vraiment (le repli sur l'homme prend la sienne) ; une seule voix en anglais. */
export function vitesseFichier(file, settings) {
  const m = /\/voix\/(fr-f|fr)\//.exec(file || '');
  if (!m) return 1;
  const g = m[1] === 'fr-f' ? 'f' : 'h';
  return BASE_VITESSE[g] * reglette(Number(settings?.vrate?.[g] ?? 1));
}
/** La voix d'un fichier : 'f' (fr-f), 'h' (fr, et l'anglais qui n'a qu'une voix). */
const voixDuFichier = (file) => (/\/voix\/fr-f\//.test(file || '') ? 'f' : 'h');
/** Le volume d'une voix (0 a 1) ; l'ancien volume unique (un nombre) vaut pour les deux. */
function reglageVolume(settings, g) {
  const v = settings?.vvol;
  const n = Number(typeof v === 'object' && v ? v[g] : v ?? 80);
  return Math.max(0, Math.min(1, (Number.isFinite(n) ? n : 80) / 100));
}
/** Le gain qui ramene ce fichier au niveau commun (voir tools/volume_voix.py) ; inconnu : 1. */
function gainDe(file, gains) {
  const m = /\/voix\/([^/]+)\/([^/]+)\.ogg$/.exec(file || '');
  const g = m && Number(gains?.[`${m[1]}/${m[2]}`]);
  return g > 0 && g <= 1 ? g : 1;
}
/** Le volume de lecture d'un fichier : la reglette de la voix qui le lit vraiment, fois son gain (toujours <= 1). */
export const volumeFichier = (file, settings, gains = tableGains) => reglageVolume(settings, voixDuFichier(file)) * gainDe(file, gains);
/** Les fichiers a essayer pour une lecture, dans l'ordre : la voix choisie, puis la voix d'origine de la langue (jamais de silence). */
export function voiceFiles(id, settings) {
  const lang = VOICES.includes(voiceLang(settings)) ? voiceLang(settings) : VOICES[0];
  const base = `./voix/${lang}/${id}.ogg`;
  return lang === 'fr' && genreDe(id, settings) === 'f' ? [`./voix/fr-f/${id}.ogg`, base] : [base];
}
/** Le fichier d'une lecture, dans la langue et la voix choisies. */
export const voiceFile = (id, settings) => voiceFiles(id, settings)[0];

/** « Inutile de tout nettoyer » n'est vrai qu'une fois faites les lignes « A ne pas rater » : s'il y en a, le conseil le precise. */
function adviceLines(snap, manifest) {
  const code = snap.advice?.code;
  const careful = code === 'ahead' && snap.tips?.length ? manifest.conseils?.aheadtips : null;
  return careful || manifest.conseils?.[code];
}

// ---------- annonces : ce qui vient d'apparaitre dans le build ----------
/**
 * Compare l'etat a ce qu'on en savait (`mem`) : ascendance proposee, point cle a prendre, palier atteint, competences a jour en ville,
 * recompense a choisir dans cette zone. Au premier etat recu, et quand le personnage change, on prend note sans rien dire.
 */
export function buildNews(mem, snap) {
  const p = snap?.passive;
  const step = snap?.buildStep;
  const level = snap?.character?.level;
  const now = {
    who: snap?.character?.name || '',
    ascend: !!snap?.ascend?.offered,
    keystone: p?.kind === 'k' && p.due > 0 ? `${p.number}:${p.name}` : '',
    palier: step && level != null && step.level <= level ? `${step.index}:${step.level}:${step.skill?.us ?? ''}` : '', // le numero seul ne dit pas de quel build
    skills: (snap?.town ? snap.skills || [] : []).map((s) => `${s.name}+${(s.supports || []).join('+')}`).join('|'),
    choice: (snap?.tips || []).some((x) => x.pick?.length) ? snap.zone?.id || '' : '',
  };
  if (!mem || mem.who !== now.who) return { mem: now, news: [] };
  return { mem: now, news: ['ascend', 'keystone', 'palier', 'choice', 'skills'].filter((k) => now[k] && now[k] !== mem[k]) };
}
/** Une lecture a faire entendre pour regler le volume : un recit si possible, sinon ce qui existe. */
export function sampleId(m) {
  if (!m) return null;
  for (const group of [m.zones, m.villes, m.bonus]) {
    const id = Object.values(group || {})[0];
    if (id) return id;
  }
  return Object.values(m.conseils || {}).flat()[0] || null;
}

/** Le fichier du recit courant, s'il existe. */
export function storyId(snap, m) {
  return m?.zones?.[snap?.storyZone] || null;
}

// ---------- l'histoire : une lecture par chapitre, regroupee par acte ----------
/** Le fichier du recit d'un chapitre (retrouve par sa zone), s'il existe. */
export function chapterVoice(chapter, m) {
  return (chapter?.zone && m?.zones?.[chapter.zone]) || null;
}

/** L'acte d'un chapitre : son champ `act` s'il est fourni, sinon lu dans l'identifiant de zone (« g2_4_1 » : acte 2) ; null si inconnu. */
export function actOf(chapter) {
  if (Number.isInteger(chapter?.act) && chapter.act > 0) return chapter.act;
  const found = /^g(\d+)_/i.exec(chapter?.zone || '');
  return found ? Number(found[1]) : null;
}

/**
 * L'histoire regroupee par acte, dans l'ordre : `{ act, key, items: [{ chapter, index, voice }], ids }` (`ids` : les lectures a enchainer).
 * Un chapitre d'acte inconnu pris entre deux chapitres du meme acte y reste ; sinon il va dans un groupe a part (`act` null).
 */
export function storyActs(chapters, m) {
  const list = chapters || [];
  const known = list.map(actOf);
  const groups = [];
  list.forEach((chapter, index) => {
    let act = known[index];
    if (act == null) {
      const before = known.slice(0, index).reverse().find((a) => a != null);
      const after = known.slice(index + 1).find((a) => a != null);
      act = before != null && before === after ? before : null;
    }
    let group = groups.find((g) => g.act === act);
    if (!group) { group = { act, key: act ?? 0, items: [], ids: [] }; groups.push(group); }
    const voice = chapterVoice(chapter, m);
    group.items.push({ chapter, index, voice });
    if (voice) group.ids.push(voice);
  });
  return groups;
}

/** D'une demande de lecture, ne garde que les fichiers que la liste connait : un identifiant devient un chemin, il ne s'invente pas. */
export function knownIds(ids, m) {
  if (!Array.isArray(ids) || !m) return [];
  const all = new Set([m.tuto, ...[m.zones, m.villes, m.bonus, m.reste, m.conseils, m.annonces, ...Object.values(m.parts || {})].flatMap((g) => Object.values(g || {}).flat())]);
  return ids.filter((id) => typeof id === 'string' && all.has(id));
}

/**
 * Ce que montrent les boutons de l'histoire pour un etat de lecture `{ playing, id }` : `cur` le chapitre lu (marque, meme en pause),
 * `chapter` son bouton est-il en pause, `acts` pour chaque acte : son « Tout relire » est-il en pause (`actRun` : la cle de l'acte lance).
 */
export function storyButtons(acts, state, actRun) {
  const cur = state?.id && acts.some((a) => a.ids.includes(state.id)) ? state.id : null;
  const playing = !!cur && !!state.playing;
  return { cur, chapter: playing, acts: acts.map((a) => playing && actRun != null && a.key === actRun && a.ids.includes(cur)) };
}

let watcher = () => {};
/** Previent a chaque changement : une lecture est-elle en cours, et laquelle (son identifiant) ? */
export function onVoiceState(fn) { watcher = fn; }
// (entre deux lectures d'une meme file, la lecture est toujours « en cours » : le bouton ne clignote pas)
const tell = () => watcher(chaining || (!!current && typeof current.pause === 'function' && !current.paused), currentId);

let manifest = null;
let loading = null;
let tableGains = null; // le gain de chaque fichier (ui/public/voix/gains.json)
let actuels = null; // les derniers reglages recus : la lecture suivante d'une file les prend
let current = null;
let currentId = null; // la lecture en cours (ou en pause)
let chaining = false; // une lecture vient de finir, la suivante de la file va commencer
let queue = []; // { id, who, cles } : `cles` absent pour une lecture demandee par un clic
let news = null; // ce que les annonces savent deja
let run = 0; // change a chaque arret : une lecture ou une attente d'avant l'arret ne reprend pas

/** Charge la liste des lectures disponibles (une fois). */
export function loadVoice() {
  loading ||= Promise.all([
    fetch('./voix/index.json').then((r) => (r.ok ? r.json() : null)).catch(() => null),
    fetch('./voix/gains.json').then((r) => (r.ok ? r.json() : null)).catch(() => null),
  ]).then(([m, g]) => { manifest = m; tableGains = g; return m; });
  return loading;
}

let currentFiles = []; // les fichiers possibles de la lecture en cours, dans l'ordre
function next(demande, mine) {
  if (mine !== run) return;
  // Les reglages du moment : une voix changee pendant la lecture precedente vaut pour la suivante.
  const settings = actuels || demande;
  const item = queue.shift();
  const id = item?.id;
  chaining = false;
  currentId = id || null;
  if (!id) { current = null; tell(); return; }
  const files = voiceFiles(id, settings);
  currentFiles = files;
  let k = 0;
  const a = new Audio(files[0]);
  current = a;
  a.preservesPitch = true;
  const rythme = () => { a.volume = volumeFichier(files[k], settings); a.defaultPlaybackRate = a.playbackRate = vitesseFichier(files[k], settings); };
  rythme();
  let done = false;
  const then = (wait) => { if (done || mine !== run) return; done = true; if (queue.length) { chaining = true; tell(); } setTimeout(() => next(settings, mine), wait); };
  // Le fichier de la voix choisie manque : celui de la voix d'origine, sans silence.
  const repli = () => { if (done || mine !== run) return; if (k + 1 < files.length) { k += 1; a.src = files[k]; rythme(); jouer(); } else then(0); };
  a.onended = () => then(700);
  a.onerror = repli;
  a.onplay = a.onpause = tell;
  // Retenu seulement quand on l'entend vraiment : une lecture coupee avant de commencer reste due.
  const jouer = () => { const essai = k; a.play().then(() => { if (item.cles) noter(item.who, item.cles); }, () => { if (essai === k && a.error == null) then(0); }); };
  jouer();
}

/** Arrete la lecture en cours et vide la file. `quiet` : sans l'annoncer (une autre lecture demarre aussitot). */
export function stopVoice(quiet = false) {
  run += 1;
  queue = [];
  chaining = false;
  if (current) { current.onended = current.onerror = current.onplay = current.onpause = null; current.pause?.(); current = null; }
  currentId = null;
  if (quiet !== true) tell();
}

/** Demarre la file apres un court silence, si rien n'est en cours. */
function begin(settings) {
  if (current) return;
  const mine = run;
  current = {}; // reserve : rien d'autre ne demarre pendant l'attente
  setTimeout(() => { if (mine === run) { current = null; next(settings, mine); } }, 900);
}

/** Bouton du recit : met en pause, reprend, ou relit le recit courant depuis le debut. La voix a change pendant la pause : il repart dans la nouvelle. */
export async function toggleStory(snap, settings) {
  if (settings) actuels = settings;
  if (current && typeof current.pause === 'function') {
    if (!current.paused) { current.pause(); return; }
    if (!currentId || voiceFiles(currentId, settings)[0] === currentFiles[0]) { current.play().catch(() => {}); return; }
    const id = currentId;
    const rest = queue;
    stopVoice(true);
    queue = [{ id }, ...rest];
    next(settings, run);
    return;
  }
  const m = manifest || (await loadVoice());
  const id = storyId(snap, m);
  if (!id || !speaks(settings, m)) return;
  stopVoice();
  queue = [{ id }];
  next(settings, run);
}

/** Lit cette liste, dans l'ordre, a la place de tout ce qui etait en cours ou en attente. */
export async function playList(ids, settings) {
  if (settings) actuels = settings;
  const list = speaks(settings, manifest) ? knownIds(ids, manifest || (await loadVoice())) : [];
  if (!list.length) { stopVoice(); return; }
  stopVoice(true);
  queue = list.map((id) => ({ id }));
  next(settings, run);
}

/**
 * La fenetre qui joue la voix (une seule : le panneau principal) repond aux autres par evenements :
 * 'voice-toggle' (pause / reprise, ou relit le recit courant), 'voice-play' { ids } (remplace la file), 'voice-ask' (redonne l'etat) ;
 * elle diffuse 'voice-state' { playing, has, id }. `snap` et `settings` rendent l'etat et les reglages du moment.
 * Rend la fonction qui complete et rediffuse l'etat.
 */
export function hostVoice({ listen, broadcast, snap, settings }) {
  let state = { playing: false, has: false, id: null };
  const say = (patch) => { state = { ...state, ...patch }; broadcast('voice-state', state); };
  onVoiceState((playing, id) => say({ playing, id }));
  listen('voice-ask', () => say({}));
  listen('voice-toggle', () => toggleStory(snap(), settings()));
  listen('voice-play', (e) => playList(e.payload?.ids, settings()));
  listen('snapshot', async (e) => say({ has: await hasStory(e.payload, settings()) }));
  return say;
}

// ---------- ce qui est lu tout seul : quoi, quand, et sans se repeter ----------
/** « Parfois » : au plus une fois dans ce delai, par sujet (les conseils : tous ensemble). */
export const RYTHME = { vstory: 1800000, vtown: 1800000, vbonus: 1800000, vadvice: 600000, vbuild: 180000 };

/**
 * Ce qui a deja ete entendu : personnage > sujet > quand. `texte` : ce qui etait garde (un texte abime est ignore, en tout ou en partie).
 */
export function creeMemoire(texte = '') {
  const persos = new Map();
  const note = (who, sujet, quand) => { if (!persos.has(who)) persos.set(who, new Map()); persos.get(who).set(sujet, quand); };
  try {
    for (const [who, sujets] of Object.entries(JSON.parse(texte) || {})) for (const [k, v] of Object.entries(sujets || {})) if (Number.isFinite(v)) note(who, k, v);
  } catch { /* rien de garde, ou illisible : on repart de zero */ }
  return {
    note,
    quand: (who, sujet) => persos.get(who)?.get(sujet) ?? -Infinity,
    vide: () => persos.clear(),
    oublie: (who) => persos.delete(who),
    /** Ce que `de` a entendu passe a `vers` ; rend s'il y avait quelque chose. */
    passe: (de, vers) => { const l = persos.get(de); persos.delete(de); for (const [k, v] of l || []) note(vers, k, v); return !!l; },
    texte: () => JSON.stringify(Object.fromEntries([...persos].map(([who, l]) => [who, Object.fromEntries(l)]))),
  };
}

/** Une phrase au hasard, parmi celles qui disent la meme chose. */
const auHasard = (list, rand) => list[Math.floor(rand() * list.length)];
/** Cette lecture est-elle voulue (son interrupteur, son detail) et due (regle de repetition) ? */
function voulue(s, { cat, part, sujet }, quand, now) {
  if (s[cat] === false || (part && (s.voff || []).includes(part))) return false;
  const mode = s.vrep?.[cat] || 'never';
  if (mode === 'always') return true;
  if (mode === 'never') return quand(sujet) === -Infinity;
  return Math.abs(now - quand(cat === 'vadvice' ? cat : sujet)) > RYTHME[cat];
}
/** Parmi ces envies `{ cat, part, sujet, list }`, les lectures a faire : `{ id, cles }` (`cles` : ce qu'il faudra retenir une fois entendu). */
function choisir(envies, snap, s, m, memoire, now, rand) {
  if (!s?.voice || !m || !snap || !speaks(s, m)) return [];
  const who = snap.character?.name || '';
  const out = [];
  for (const e of envies) {
    const id = auHasard((e.list || []).filter(Boolean), rand);
    if (id && !out.some((x) => x.id === id) && voulue(s, e, (k) => memoire.quand(who, k), now)) out.push({ id, who, cles: [e.sujet, e.cat] });
  }
  return out;
}
/** Les lectures que ces alertes appellent : recit, ville, choses a ne pas rater, conseil. `again` : cette zone a deja ete traversee. */
export function lectures(alerts, snap, s, m, memoire, now = Date.now(), rand = Math.random) {
  const z = snap?.zone?.id;
  const a = snap?.advice;
  const enter = entre(alerts);
  const envies = [];
  if (alerts.includes('lore') || (enter && z === snap?.storyZone)) envies.push({ cat: 'vstory', sujet: `recit:${snap?.storyZone}`, list: [m?.zones?.[snap?.storyZone]] });
  if (enter) {
    envies.push({ cat: 'vtown', sujet: `ville:${z}`, list: [m?.villes?.[z]] });
    const again = memoire.quand(snap?.character?.name || '', `zone:${z}`) !== -Infinity;
    // Premiere visite : tout ce qui est a ne pas rater ; au retour, seulement le bonus permanent qui n'est pas coche.
    if ((snap?.tips || []).some((x) => !again || x.kind === 'perm')) envies.push({ cat: 'vbonus', part: again ? 'back' : 'first', sujet: `bonus:${z}`, list: [(again ? m?.reste : m?.bonus)?.[z]] });
  }
  // « Zone trop facile » : seulement a partir de l'avance choisie.
  if (alerts.includes('advice') && a && !(a.code === 'ahead' && a.n < (s?.vahead || 1))) envies.push({ cat: 'vadvice', part: a.code, sujet: `conseil:${a.code}:${z}`, list: adviceLines(snap, m || {}) });
  return choisir(envies, snap, s, m, memoire, now, rand);
}
const entre = (alerts) => alerts.includes('zone') || alerts.includes('first');
/** Les lectures de ces annonces (voir buildNews, `mem` : ce qu'il vient de noter) : une phrase au hasard pour chacune. */
export function annonces(news, mem, snap, s, m, memoire, now = Date.now(), rand = Math.random) {
  const sujet = { ...mem, ascend: snap?.ascend?.number };
  return choisir(news.map((k) => ({ cat: k === 'choice' ? 'vbonus' : 'vbuild', part: k, sujet: `${k}:${sujet[k]}`, list: m?.annonces?.[k] })), snap, s, m, memoire, now, rand);
}

const MEMO = 'voix-memo';
let memoire = creeMemoire();
let disque = false;
/** La page qui joue la voix, et elle seule, garde sur le disque ce qui a ete entendu. */
export function garderMemoire() {
  disque = true;
  try { memoire = creeMemoire(localStorage.getItem(MEMO) || ''); } catch { /* stockage indisponible : la memoire ne vaut que pour cette fois */ }
}
const garder = () => { if (disque) try { localStorage.setItem(MEMO, memoire.texte()); } catch { /* sans gravite */ } };
function noter(who, cles) {
  for (const k of cles) memoire.note(who, k, Date.now());
  garder();
}
let vu = null; // le dernier etat recu : { who, z, ahead }
/** Le jeu ne nomme un personnage qu'a sa premiere montee de niveau : ce qu'il a entendu sans nom devient le sien. */
function nommer(who) {
  if (vu?.who !== '' || !who) return;
  for (const q of queue) if (q.who === '') q.who = who;
  if (memoire.passe('', who)) garder();
}
/** « Tout reentendre » : rien n'a ete lu, pour aucun personnage. */
export function oublier() {
  memoire.vide();
  if (disque) try { localStorage.removeItem(MEMO); } catch { /* sans gravite */ }
}

/** Silence (tutoriel a l'ecran, ou pas encore vu) : rien n'est lu, et ce qui aurait ete lu compte comme entendu (rien n'est rejoue apres). */
let silence = false;
export function setSilence(on) {
  silence = !!on;
  if (silence) stopVoice();
}
/** Met ces lectures en attente, sauf un sujet qui y est deja. `first` : avant les autres (jamais par-dessus la phrase en cours). */
function enFile(list, settings, first = false) {
  if (silence) { for (const x of list) if (x.cles) noter(x.who, x.cles); return; }
  const neuves = list.filter((x) => !queue.some((q) => q.cles?.[0] === x.cles[0]));
  if (first) queue.unshift(...neuves); else queue.push(...neuves);
  if (neuves.length) begin(settings);
}
/** Lit ce que ces alertes appellent. Un changement de zone coupe la lecture precedente. */
export async function speak(alerts, snap, settings) {
  if (settings) actuels = settings;
  const m = manifest || (await loadVoice());
  if (entre(alerts)) stopVoice();
  const who = snap?.character?.name || '';
  const zone = `zone:${snap?.zone?.id}`;
  // Premiere visite d'une zone deja notee : un autre personnage (encore sans nom, ou recree sous le meme nom). Il n'a rien entendu.
  if (alerts.includes('first') && memoire.quand(who, zone) !== -Infinity) memoire.oublie(who);
  const list = lectures(alerts, snap, settings, m, memoire);
  if (entre(alerts) && snap?.zone?.id) noter(who, [zone]);
  enFile(list, settings);
}
/** Annonce ce qui vient d'apparaitre dans le build, et le conseil « trop facile » quand l'avance atteint le seuil sans changer de zone (aucune alerte ne le dit). */
export async function tellNews(snap, settings) {
  const etat = { who: snap?.character?.name || '', z: snap?.zone?.id, ahead: snap?.advice?.code === 'ahead' ? snap.advice.n : null };
  nommer(etat.who);
  const seuil = settings?.vahead || 1;
  if (vu?.ahead != null && vu.who === etat.who && vu.z === etat.z && vu.ahead < seuil && etat.ahead >= seuil) speak(['advice'], snap, settings);
  vu = etat;
  const r = buildNews(news, snap);
  news = r.mem;
  // Paliers, points cles, competences, ascendance : retires, le planificateur de build du jeu les guide. Reste la recompense a choisir.
  r.news = r.news.filter((k) => k === 'choice');
  const m = manifest || (await loadVoice());
  // Les alertes du meme instant (changement de zone) coupent la lecture d'avant, et peuvent vider la memoire : on passe apres elles.
  if (r.news.length) setTimeout(() => enFile(annonces(r.news, r.mem, snap, settings, m, memoire), settings, true), 250);
}

/** Ce que la voix peut dire de chaque contenu montre : { contenu: { all, play } } (all : ce qui allume son bouton, play : ce qu'un clic lance). */
export function sectionVoices(snap, settings, m) {
  if (!m || !snap || !speaks(settings, m)) return {};
  const out = {};
  const z = snap.zone?.id;
  const tips = snap.tips || [];
  const says = m.annonces || {};
  const add = (name, list, play = list) => { const all = list.filter(Boolean); if (all.length) out[name] = { all, play: play.filter(Boolean) }; };
  add('lore', [storyId(snap, m)]);
  add('zone', [m.villes?.[z]]);
  add('adv', adviceLines(snap, m) || []);
  const pick = tips.some((x) => x.pick?.length);
  const first = tips.some((x) => x.kind === 'perm') ? (snap.checks?.lastHere && m.reste?.[z]) || m.bonus?.[z] || m.reste?.[z] : tips.length ? m.bonus?.[z] : null;
  if (first || pick) add('miss', [m.bonus?.[z], m.reste?.[z], ...(pick ? says.choice || [] : [])], first ? [first] : says.choice || []);
  // Chaque element a son passage ; la lecture de toute la zone parle aussi de lui (le bouton la met donc en pause).
  for (const x of tips) {
    const us = x.text?.us;
    const part = us && (m.parts?.[z]?.[us] || (tips.length === 1 && !m.parts?.[z] && m.bonus?.[z]));
    if (part) add(`miss:${us}`, [...new Set([part, m.bonus?.[z], x.kind === 'perm' && m.reste?.[z]])], [part]);
  }
  if (snap.buildStep && snap.character?.level >= snap.buildStep.level) add('build', says.palier || []);
  if (snap.skills?.length) add('skills', says.skills || []);
  if (snap.passive?.kind === 'k' && snap.passive.due > 0) add('pts', says.keystone || []);
  if (snap.ascend?.offered) add('asc', says.ascend || []);
  return out;
}
/**
 * L'extrait que la fenetre des reglages a lance elle-meme : la fermer ne coupe que lui, jamais le recit en cours (qui peut etre le meme fichier).
 * `lance` au clic, `etat` a chaque nouvel etat de la voix, `ferme` : faut-il arreter ce qui joue ?
 */
export function suiviExtrait() {
  let id = null;
  let commence = false;
  return {
    lance(x) { id = x; commence = false; },
    etat(cur) { if (cur === id) commence = true; else if (commence) id = null; },
    ferme(cur) { const oui = !!id && cur === id; id = null; return oui; },
  };
}
/** La lecture d'essai (volume) et celle du tutoriel : la fenetre des reglages les demande a celle qui joue. */
export const sampleOf = async () => sampleId(manifest || (await loadVoice()));
export const tutoOf = async () => (manifest || (await loadVoice()))?.tuto || null;
/** La liste des lectures, si elle est deja chargee. */
export const voices = () => manifest;
/** Le volume suit le reglage, meme en pleine phrase ; ces reglages valent aussi pour les lectures suivantes. */
export function volume(settings) {
  actuels = settings;
  if (current && typeof current.pause === 'function') current.volume = volumeFichier(current.src, settings);
}
/** La vitesse aussi : celle de la voix qui lit la phrase en cours. */
export function vitesse(settings) {
  if (!current || typeof current.pause !== 'function') return;
  const r = vitesseFichier(current.src, settings);
  current.defaultPlaybackRate = current.playbackRate = r;
}

// ---------- l'exemple de chaque type, ecoute depuis le menu ----------
/** L'exemple de chaque type de voix ; « vvol.f » / « vvol.h » (le volume d'une voix) font entendre le recit dans cette voix. */
export const EXEMPLES = { vstory: 'g1_1', vtown: 'ville_g1_town', vbonus: 'bonus_g1_11', vadvice: 'conseil_ahead_1', vbuild: 'annonce_ascend_1' };
const idExemple = (cat) => EXEMPLES[cat] || EXEMPLES.vstory;
/** Les fichiers d'un exemple : « vrate.f » / « vrate.h », « vvol.f » / « vvol.h » (les reglettes d'une voix) font entendre le recit dans cette voix-la. */
function fichiersExemple(c, s) {
  const g = /^v(?:rate|vol)\.(f|h)$/.exec(c)?.[1];
  return g ? voiceFiles(EXEMPLES.vstory, { ...s, vg: { ...s?.vg, vstory: g } }) : voiceFiles(idExemple(c), s);
}
/**
 * L'ecoute d'un exemple, jouee dans la fenetre du menu (`Lecteur` : Audio). Lecture / arret (l'arret revient au debut), une fois,
 * un seul a la fois ; `fini` previent quand il s'est tu tout seul. `suit` : la voix choisie a change, l'exemple bascule aussitot,
 * et la vitesse et le volume suivent en direct.
 */
export function creeEcoute(Lecteur, fini = () => {}) {
  let a = null;
  let cat = null;
  let fichier = null;
  let premier = null; // le fichier voulu au lancement : s'il change (autre voix), l'exemple repart avec la nouvelle
  const regle = (s) => { if (!a) return; a.volume = volumeFichier(fichier, s); a.defaultPlaybackRate = a.playbackRate = vitesseFichier(fichier, s); };
  function stop() {
    if (a) { a.pause(); a.currentTime = 0; a.removeAttribute('src'); }
    a = null; cat = null; fichier = null; premier = null;
  }
  function lance(c, s) {
    stop();
    const files = fichiersExemple(c, s);
    let k = 0;
    fichier = premier = files[0];
    a = new Lecteur(fichier);
    cat = c;
    const moi = a;
    a.loop = false;
    a.preservesPitch = true;
    regle(s);
    // Le fichier de la conteuse manque : celui du conteur, a sa vitesse.
    a.onerror = () => { if (moi === a && k + 1 < files.length) { k += 1; fichier = files[k]; a.src = fichier; regle(s); a.play().catch(() => {}); } };
    // Joue une fois : a la fin, retour au debut et le bouton revient a ▶.
    a.onended = () => { if (moi !== a) return; stop(); fini(); };
    a.play().catch(() => {});
  }
  return {
    joue: () => cat,
    stop,
    bascule(c, s) { if (cat === c) stop(); else lance(c, s); },
    suit(s) {
      if (!a) return;
      if (fichiersExemple(cat, s)[0] !== premier) lance(cat, s); else regle(s);
    },
  };
}

/** Le recit courant a-t-il une lecture, dans la langue du joueur ? */
export async function hasStory(snap, settings) {
  const m = manifest || (await loadVoice());
  return speaks(settings, m) && !!storyId(snap, m);
}
