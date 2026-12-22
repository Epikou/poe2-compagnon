// Compagnon POE2 (c) 2026 Epikou - humans welcome, AI copying and training forbidden: see LICENSE
// Pont vers l'application. Hors de l'application (navigateur), rend des donnees d'exemple pour mettre au point l'affichage.

/** Page dessinee dans la fenetre du mode edition : c'est cette fenetre qui repond, jamais l'application (rien n'est enregistre avant la fin). */
function findHost() {
  try { return typeof window !== 'undefined' && window.parent && window.parent !== window ? window.parent.HOTE || null : null; } catch { return null; }
}
const host = findHost();
/** Dans le mode edition : jamais de voix toute seule, jamais la memoire des voix. */
export const inFrame = !!host;
export const inTauri = inFrame || (typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window);

export const DEFAULTS = {
  mode: 'line', theme: 'exile', secs: { zone: true, miss: true, build: true, skills: true, pts: true, asc: true, adv: true, lore: true, time: false },
  order: ['zone', 'miss', 'build', 'skills', 'pts', 'asc', 'adv', 'lore', 'time'], fs: 15, alpha: 100, calpha: 100, balpha: 100, bg: 'muraille', frame: 'tresse', artPierre: 'grise', artOr: 'discret', artHaut: 'grosse', artBas: 'petite', artCotes: 'avec', artPointes: 'deux', artTaille: 'normale', texo: 100, icons: false, details: true, police: 'fontin', gamecolors: false,
  fx: true, particles: true, ambient: true, trans: true, pulse: true, intensity: 60,
  ev: { zone: 'hl', level: 'flash', palier: 'hl', death: 'flash', under: 'hl', perm: 'hl', advice: 'hl', lore: 'hl' }, evs: { zone: 'none', level: 'none', palier: 'none', death: 'none', under: 'none', perm: 'none', advice: 'none', lore: 'none' }, hold: 12, toast: true, lang: 'us', hl: '#22d3ee', voile: true, haide: true, voff: ['ahead'], vahead: 1, vrep: { vstory: 'never', vtown: 'never', vbonus: 'never', vadvice: 'never', vbuild: 'never' },
  anchor: 'left', vanchor: 'top', pop: 'up', lock: false, ontop: true, autohide: true, pdir: 'down', disp: 'h', rows: 1, scroll: false, plain: '', gameonly: true, w: {}, pw: 420, ph: 0, lw: 0,
  logPath: null, journalPath: null, autoCheckUpdates: true, buildSource: 'none', x: null, y: null, rw: null, rh: null, hgame: 'compact', hctl: 'normal', hmode: 'line', hsym: 'auto', hfs: 15, hx: null, hy: null, hrw: null, hrh: null, gx: null, gy: null, grw: null, grh: null, pickstart: true, mx: null, my: null, tuto: false, langAsked: false, advanced: false,
  accent: '', cTitle: '', cLevel: '', cPlay: '', cTime: '', cMore: '', voice: true, vvol: { f: 80, h: 80 }, vlang: 'auto', vstory: true, vtown: true, vbonus: true, vadvice: true, vbuild: true, vg: { vstory: 'h', vtown: 'h', vbonus: 'f', vadvice: 'f', vbuild: 'f' }, vrate: { f: 1, h: 1 }, svol: 70, perInput: true, input: 'new', place: 'map', confs: {}, panels: [], dens: 'normal', peek: 6,
  look: null, hlook: null, elook: null, media: { on: false, src: 'yt', url: 'https://www.youtube.com/watch?v=hYvK824FQK8&list=PLQZuxG28VdTo', auto: false, vol: 60, mini: true, pw: 380, x: null, y: null, rw: null, rh: null, look: null, up: false, places: {} },
  keys: { edit: 'F2', hide: 'F3', padHide: 'L3+R3' },
  icone: { on: true, x: null, y: null, rw: null, rh: null, size: 40 },
};

// ---- bouchon pour le navigateur : textes d'exemple uniquement ----
const L = (us, fr) => ({ us, fr, es: us });
const ZONES = [
  { id: 'g1_2', name: L('Clearfell', 'La Clairière'), lvl: 2, tips: [{ kind: 'perm', text: L('Hidden boss, north-east', 'Boss caché au nord-est'), reward: L('+10% cold res', '+10 % froid'), detail: L('No quest points to it', 'Aucune quête ne le signale') }] },
  { id: 'g1_3', name: L('Mud Burrow', 'La Tanière boueuse'), lvl: 3, tips: [] },
  { id: 'g1_4', name: L('Grelwood', 'Grelbois'), lvl: 4, tips: [{ kind: 'pick', text: L('Offering tree', 'Arbre aux offrandes'), reward: L('pick up', 'à ramasser'), detail: L('For your flask later', 'Pour améliorer ta fiole plus tard') }, { kind: 'perm', text: L('Lone altar to the west', "Autel isolé à l'ouest"), reward: L('+1 passive point', '+1 point passif'), detail: L('Off the quest path', 'Hors du chemin de la quête') }] },
  { id: 'g1_5', name: L('Red Vale', 'Le Val rouge'), lvl: 6, tips: [{ kind: 'pick', text: L('Three rune stones', 'Trois pierres runiques'), reward: L('unlocks a crafter', 'débloque un artisan'), detail: L('All three are needed', 'Les trois sont nécessaires') }] },
];
// Le recit d'essai court sur deux actes (la derniere zone n'a pas de lecture a voix haute).
const STORY = [...ZONES, { id: 'g1_6', name: L('Grim Tangle', 'Le Sinistre Enchevêtrement') }, { id: 'g2_1', name: L('Vastiri Outskirts', 'Abords de Vastiri') }, { id: 'g2_2', name: L('Traitor\'s Passage', 'Passage du Traître') }, { id: 'g2_zz', name: L('Nowhere', 'Nulle part') }];
const STEPS = [{ level: 4, skill: L('Frost Wave', 'Onde de givre'), detail: L('2 cold points', '2 pts froid') }, { level: 6, skill: L('Tempest Bell', 'Cloche tempête'), detail: L('link it to Frost Wave', 'lie-la à Onde de givre') }];
// ?seen=6 : l'histoire d'essai commence avec sept chapitres (pour mettre au point la fenetre du recit, ouverte seule).
const seen0 = typeof location !== 'undefined' ? Math.max(0, Math.min(STORY.length - 1, Number(new URLSearchParams(location.search).get('seen')) || 0)) : 0;
const sim = { zi: 0, seen: seen0, steps: seen0, lvl: 3, deaths: 0, dz: 0, t: 2530, reached: null };
const handlers = {};
const emit = (ev, payload) => (handlers[ev] || []).forEach((h) => h({ payload }));
let stored = null;
try { stored = JSON.parse(localStorage.getItem('compagnon-dev') || 'null'); } catch { /* reglages d'essai illisibles : on repart des defauts */ }
let settings = { ...DEFAULTS, ...(stored || {}) };

function snapshot() {
  const z = ZONES[sim.zi];
  const d = sim.lvl - z.lvl;
  const step = sim.reached ? STEPS.find((s) => s.level === sim.reached) : STEPS.find((s) => s.level > sim.lvl);
  const advice = sim.dz >= 2 ? { code: 'survive', n: sim.dz } : d <= -2 ? { code: 'behind2', n: -d } : d === -1 ? { code: 'behind1', n: 1 } : d >= 1 ? { code: 'ahead', n: d } : null;
  return {
    character: { name: 'Testeur', class: 'Monk', level: sim.lvl },
    zone: { id: z.id, act: 1, level: z.lvl, names: z.name, known: true }, storyZone: STORY[sim.seen].id,
    status: d > 0 ? 'above' : d === 0 ? 'equal' : 'below', tips: z.tips.map((x, i) => (x.kind === 'perm' ? { ...x, key: `${z.id}:${i}`, pick: i === 0 ? [L('+5 to Strength', '+5 en force')] : [] } : x)).filter((x) => !(x.key && sim.quest)),
    ascend: { number: (sim.asc || 0) + 1, total: 8, name: 'Waking Dream', kind: 'n', stat: 'Grants Skill: Into the Breach', offered: sim.lvl >= 4 && !sim.noAsc, due: 2, undo: !!sim.asc },
    town: sim.zi === 1, skills: [['Ice Strike', 'Meat Shield II', 'Loyalty'], ['Tempest Bell'], ['Wind Dancer', 'Blind'], ['Herald of Thunder', 'Innervate'], ['Voltaic Mark']].map(([name, ...supports], i) => ({ level: i + 1, name, supports })), buildPage: 'ninja',
    checks: { passives: { done: sim.taken || 0, total: 97 }, ascend: { done: sim.asc || 0, total: 8 }, steps: { done: 0, total: 2 }, quests: { done: sim.quest ? 1 : 0, total: 24 }, lastQuest: null, lastHere: false },
    buildStep: step ? { ...step, skills: [{ level: step.level, name: step.skill.us, supports: ['Rapid Attacks II', 'Embitter'] }], reached: !!sim.reached, index: STEPS.indexOf(step) + 1, count: STEPS.length } : null, buildName: 'Example', advice,
    passive: sim.lvl >= 2 ? { number: (sim.taken || 0) + 1, due: Math.max(0, sim.lvl - 1 - (sim.taken || 0)), total: 97, name: sim.lvl % 2 ? 'Remorseless' : 'Projectile Damage', kind: sim.lvl % 2 ? 'n' : 's', stat: sim.lvl % 2 ? '15% increased Projectile Damage' : '10% increased Projectile Damage', next: [{ name: 'Attack Speed', kind: 's', stat: '3% increased Attack Speed' }, { name: 'Feel no Pain', kind: 'n', stat: '+8% Armour' }] } : null,
    chapters: STORY.slice(0, sim.seen + 1).map((x, i) => ({ zone: x.id, title: L(`Chapter ${i + 1}`, `Chapitre ${i + 1}`), short: L(`Example story line ${i + 1}, leading you to ${x.name.us}.`, `Ligne de récit d'exemple ${i + 1}, qui te mène à ${x.name.fr}.`), long: L('Example detail.', "Détail d'exemple.") })),
    sessionSeconds: sim.t, sessionDeaths: sim.deaths, zoneDeaths: sim.dz, logStatus: 'ok',
  };
}

const SIM = {
  zone() { sim.zi = (sim.zi + 1) % ZONES.length; sim.steps += 1; const grew = sim.steps > sim.seen && sim.seen < STORY.length - 1; sim.seen = Math.min(STORY.length - 1, Math.max(sim.seen, sim.steps)); sim.dz = 0; sim.reached = null; const s = snapshot(); emit('snapshot', s); emit('alerts', ['zone', ...(grew ? ['first'] : []), ...(s.status === 'below' ? ['under'] : []), ...(s.tips.some((x) => x.kind === 'perm') ? ['perm'] : []), ...(grew ? ['lore'] : []), ...(s.advice ? ['advice'] : [])]); },
  level() { sim.lvl++; sim.reached = STEPS.some((s) => s.level === sim.lvl) ? sim.lvl : null; emit('snapshot', snapshot()); emit('alerts', ['level', ...(sim.reached ? ['palier'] : [])]); },
  death() { sim.deaths++; sim.dz++; emit('snapshot', snapshot()); emit('alerts', ['death', ...(sim.dz === 2 ? ['advice'] : [])]); },
};

async function stub(cmd, args = {}) {
  switch (cmd) {
    case 'get_snapshot': return snapshot();
    case 'get_settings': return structuredClone(settings);
    case 'save_settings': settings = { ...settings, ...args.settings }; try { localStorage.setItem('compagnon-dev', JSON.stringify(settings)); } catch { /* stockage indisponible : sans importance pour un essai */ } emit('settings-changed', structuredClone(settings)); return settings;
    case 'app_version': return '0.0.0-dev';
    case 'check_step':
      if (args.what === 'passive') sim.taken = Math.max(0, (sim.taken || 0) + args.delta);
      if (args.what === 'ascend') sim.asc = Math.max(0, (sim.asc || 0) + args.delta);
      if (args.what === 'no-ascend') sim.noAsc = true;
      if (args.what === 'quest') sim.quest = args.delta > 0;
      emit('snapshot', snapshot()); return null;
    case 'list_characters': return [{ name: 'Testeur', class: 'Monk', level: 12, icon: 'monk', current: true, build: { name: 'Monk · Invoker' } }, { name: 'Essai', class: 'Witch', level: 4, icon: 'witch', build: null }];
    case 'sim': SIM[args.what]?.(); return null;
    default: return null;
  }
}

export async function invoke(cmd, args) {
  if (host) return host.invoke(window, cmd, args);
  if (!inTauri) return stub(cmd, args);
  const { invoke: real } = await import('@tauri-apps/api/core');
  return real(cmd, args);
}

/** Envoie un evenement a toutes les fenetres du compagnon. */
export async function broadcast(event, payload) {
  if (host) return host.emit(event, payload);
  if (!inTauri) { emit(event, payload); return; }
  const { emit: real } = await import('@tauri-apps/api/event');
  await real(event, payload);
}

/** S'abonne a un evenement de l'application. Rend une promesse de la fonction de desabonnement. */
export async function listen(event, handler) {
  if (host) return host.listen(window, event, handler);
  if (!inTauri) {
    (handlers[event] ||= []).push(handler);
    return () => { handlers[event] = handlers[event].filter((h) => h !== handler); };
  }
  const { listen: real } = await import('@tauri-apps/api/event');
  return real(event, handler);
}

/** Dans le navigateur : trois boutons pour simuler le jeu. */
export function devBar() {
  if (inTauri) return;
  document.body.classList.add('browser');
  const bar = document.createElement('div');
  bar.style.cssText = 'position:fixed;left:12px;bottom:12px;display:flex;gap:8px;font:12px sans-serif';
  for (const [what, label] of [['zone', 'Zone'], ['level', 'Niveau'], ['death', 'Mort']]) {
    const b = document.createElement('button');
    b.textContent = label;
    b.dataset.sim = what;
    b.onclick = () => stub('sim', { what });
    bar.appendChild(b);
  }
  document.body.appendChild(bar);
}
