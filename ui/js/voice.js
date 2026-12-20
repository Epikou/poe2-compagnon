// Compagnon POE2 (c) 2026 Epikou - humans welcome, AI copying and training forbidden: see LICENSE
// Voix du conteur : des fichiers audio prepares a l'avance (aucune synthese dans l'application).

/** Les langues lues a voix haute : memes lectures, memes noms de fichier, un dossier par langue. */
export const VOICES = ['fr', 'us'];
/** La langue de la voix : celle que le joueur a choisie, sinon celle de l'application. */
export const voiceLang = (settings) => (VOICES.includes(settings?.vlang) ? settings.vlang : settings?.lang);
/** Dans une langue sans lecture, la voix se tait (le reglage du joueur, lui, est garde). */
export const speaks = (settings, m) => !voiceLang(settings) || (m?.langs || VOICES).includes(voiceLang(settings));
/** Le fichier d'une lecture, dans la langue de la voix. */
export const voiceFile = (id, settings) => `./voix/${VOICES.includes(voiceLang(settings)) ? voiceLang(settings) : VOICES[0]}/${id}.ogg`;

/** Les lectures a enchainer pour ces alertes. `manifest` : ce qui existe en audio. */
export function voiceFor(alerts, snap, settings, manifest, rand = Math.random, toldAt = () => -Infinity) {
  if (!settings?.voice || !manifest || !snap || !speaks(settings, manifest)) return [];
  const out = [];
  const zone = snap.zone?.id;
  if (alerts.includes('lore') && settings.vstory && manifest.zones?.[snap.storyZone]) out.push(manifest.zones[snap.storyZone]);
  if (alerts.includes('first')) {
    if (settings.vtown && manifest.villes?.[zone]) out.push(manifest.villes[zone]);
    if (settings.vbonus && manifest.bonus?.[zone]) out.push(manifest.bonus[zone]);
  } else if (alerts.includes('zone') && settings.vbonus && manifest.reste?.[zone] && (snap.tips || []).some((x) => x.kind === 'perm') && Date.now() - toldAt(zone) > REMIND) {
    // De retour dans une zone : on ne relit que le bonus permanent qui n'est pas coche.
    out.push(manifest.reste[zone]);
  }
  if (alerts.includes('advice') && settings.vadvice) out.push(...one(adviceLines(snap, manifest), rand));
  return out;
}
/** Un rappel (ce qui reste dans une zone, un choix a y faire) n'est redit qu'apres ce delai. */
export const REMIND = 1800000;
const one = (list, rand) => (list?.length ? [list[Math.min(list.length - 1, Math.floor(rand() * list.length))]] : []);
/** « Inutile de tout nettoyer » n'est vrai qu'une fois faites les lignes « A ne pas rater » : s'il y en a, le conseil le precise. */
function adviceLines(snap, manifest) {
  const code = snap.advice?.code;
  const careful = code === 'ahead' && snap.tips?.length ? manifest.conseils?.aheadtips : null;
  return careful || manifest.conseils?.[code];
}

// ---------- annonces : ce qui vient d'apparaitre dans le build ----------
/**
 * Compare l'etat a ce qu'on en savait (`mem`) : ascendance proposee, point cle a prendre, palier atteint, competences a jour en ville,
 * recompense a choisir dans cette zone. `known` : la derniere liste de competences annoncee pour ce personnage.
 * Au premier etat recu, et quand le personnage change, on prend note sans rien dire.
 */
export function buildNews(mem, snap, known = '') {
  const p = snap?.passive;
  const step = snap?.buildStep;
  const level = snap?.character?.level;
  const now = {
    who: snap?.character?.name || '',
    ascend: !!snap?.ascend?.offered,
    keystone: p?.kind === 'k' && p.due > 0 ? `${p.number}:${p.name}` : '',
    palier: step && level != null && step.level <= level ? `${step.index}` : '',
    skills: (snap?.town ? snap.skills || [] : []).map((s) => `${s.name}+${(s.supports || []).join('+')}`).join('|'),
    choice: (snap?.tips || []).some((x) => x.pick?.length) ? snap.zone?.id || '' : '',
  };
  if (!mem || mem.who !== now.who) return { mem: now, news: [] };
  const news = ['ascend', 'keystone', 'palier', 'choice'].filter((k) => now[k] && now[k] !== mem[k]);
  if (now.skills && now.skills !== mem.skills && now.skills !== known) news.push('skills');
  return { mem: now, news };
}
/** Les lectures de ces annonces : une phrase au hasard pour chacune. */
export function newsIds(news, settings, manifest, rand = Math.random) {
  if (!settings?.voice || settings.vbuild === false || !speaks(settings, manifest)) return [];
  return news.flatMap((k) => one(manifest?.annonces?.[k], rand));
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

/** Un conseil fait-il partie de ces lectures ? */
export function adviceSpoken(ids, m) {
  const all = Object.values(m?.conseils || {}).flat();
  return ids.some((id) => all.includes(id));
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
  const all = new Set([m.zones, m.villes, m.bonus].flatMap((g) => Object.values(g || {})).concat(Object.values(m.conseils || {}).flat()));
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
let current = null;
let currentId = null; // la lecture en cours (ou en pause)
let chaining = false; // une lecture vient de finir, la suivante de la file va commencer
let queue = [];
let lastAdvice = 0;
let news = null; // ce que les annonces savent deja
const told = new Map(); // derniere fois qu'un rappel ou une annonce a ete dit
let run = 0; // change a chaque arret : une lecture ou une attente d'avant l'arret ne reprend pas

/** Charge la liste des lectures disponibles (une fois). */
export function loadVoice() {
  loading ||= fetch('./voix/index.json').then((r) => (r.ok ? r.json() : null)).then((m) => { manifest = m; return m; }).catch(() => null);
  return loading;
}

function next(settings, mine) {
  if (mine !== run) return;
  const id = queue.shift();
  chaining = false;
  currentId = id || null;
  if (!id) { current = null; tell(); return; }
  const a = new Audio(voiceFile(id, settings));
  current = a;
  a.volume = Math.max(0, Math.min(1, (settings?.vvol ?? 80) / 100));
  let done = false;
  const then = (wait) => { if (done) return; done = true; if (queue.length) { chaining = true; tell(); } setTimeout(() => next(settings, mine), wait); };
  a.onended = () => then(700);
  a.onerror = () => then(0);
  a.onplay = a.onpause = tell;
  a.play().catch(() => then(0));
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

const skillsKey = (who) => `voix-competences:${who}`;
const stored = (who) => { try { return localStorage.getItem(skillsKey(who)) || ''; } catch { return ''; } };
/** Annonce ce qui vient d'apparaitre dans le build. Passe avant le recit, pas par-dessus la phrase en cours. */
export async function tellNews(snap, settings) {
  const r = buildNews(news, snap, stored(snap?.character?.name || ''));
  news = r.mem;
  // La meme annonce ne revient pas a chaque clic ; un choix deja signale dans cette zone non plus.
  const list = r.news.filter((k) => {
    const key = k === 'choice' ? `choice:${r.mem.choice}` : k;
    if (Date.now() - (told.get(key) ?? -Infinity) < (k === 'choice' ? REMIND : 180000)) return false;
    told.set(key, Date.now());
    return true;
  });
  if (!list.length) return;
  if (list.includes('skills')) { try { localStorage.setItem(skillsKey(r.mem.who), r.mem.skills); } catch { /* sans gravite */ } }
  const ids = newsIds(list, settings, manifest || (await loadVoice()));
  if (!ids.length) return;
  // Les alertes du meme instant (changement de zone) coupent la lecture d'avant : on passe apres elles.
  setTimeout(() => { queue.unshift(...ids); begin(settings); }, 250);
}

/** Lit ce que ces alertes appellent. Un changement de zone coupe la lecture precedente. */
export async function speak(alerts, snap, settings) {
  const m = manifest || (await loadVoice());
  if (alerts.includes('zone')) stopVoice();
  // Les conseils reviennent souvent : la voix n'en dit qu'un toutes les dix minutes au plus.
  const quiet = alerts.includes('advice') && Date.now() - lastAdvice < 600000;
  const ids = voiceFor(quiet ? alerts.filter((a) => a !== 'advice') : alerts, snap, settings, m, Math.random, (z) => told.get(`reste:${z}`) ?? -Infinity);
  if (!ids.length) return;
  if (Object.values(m.reste || {}).some((id) => ids.includes(id))) told.set(`reste:${snap.zone?.id}`, Date.now());
  if (adviceSpoken(ids, m)) lastAdvice = Date.now();
  queue.push(...ids);
  begin(settings);
}

/** Lit un extrait pour regler le volume. */
export async function sample(settings) {
  const m = manifest || (await loadVoice());
  const id = sampleId(m);
  stopVoice();
  if (id && speaks(settings, m)) { queue = [id]; next(settings, run); }
}

/** Tutoriel : fait entendre la voix ; un second clic l'arrete. */
export async function playTuto(settings) {
  const m = manifest || (await loadVoice());
  const again = currentId === m?.tuto;
  stopVoice();
  if (m?.tuto && !again && speaks(settings, m)) { queue = [m.tuto]; next(settings, run); }
}

/** Bouton du recit : met en pause, reprend, ou relit le recit courant depuis le debut. */
export async function toggleStory(snap, settings) {
  if (current && typeof current.pause === 'function') {
    if (current.paused) current.play().catch(() => {}); else current.pause();
    return;
  }
  const m = manifest || (await loadVoice());
  const id = storyId(snap, m);
  if (!id || !speaks(settings, m)) return;
  stopVoice();
  queue = [id];
  next(settings, run);
}

/** Lit cette liste, dans l'ordre, a la place de tout ce qui etait en cours ou en attente. */
export async function playList(ids, settings) {
  const list = speaks(settings, manifest) ? knownIds(ids, manifest || (await loadVoice())) : [];
  if (!list.length) { stopVoice(); return; }
  stopVoice(true);
  queue = list;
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

/** Le recit courant a-t-il une lecture, dans la langue du joueur ? */
export async function hasStory(snap, settings) {
  const m = manifest || (await loadVoice());
  return speaks(settings, m) && !!storyId(snap, m);
}
