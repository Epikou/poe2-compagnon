// Compagnon POE2 (c) 2026 Epikou - humans welcome, AI copying and training forbidden: see LICENSE
// « Quel personnage joues-tu ? » : une fenetre a part, au lancement et a la connexion. Fleches ou stick, Entree ou le bouton de validation, ou un clic.
import { invoke, listen, inTauri } from './bridge.js';
import { setLang, t } from './i18n.js';
import { esc } from './sections.js';
import { applyLook, artUrl } from './look.js';

const root = document.getElementById('root');
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
let open = false;
let mouseOnly = false; // message du plein ecran : en jeu, un bouton de manette ne doit pas y repondre
let buttons = [];
let at = 0;

function light(i) {
  if (!buttons.length) return;
  at = (i + buttons.length) % buttons.length;
  buttons.forEach((b, k) => b.classList.toggle('padcur', k === at));
  buttons[at].scrollIntoView({ block: 'nearest' });
}
async function choose(name) {
  if (!open) return;
  open = false;
  if (name != null) await invoke('pick_character', { name });
  invoke('pick_close');
}

async function show() {
  mouseOnly = false;
  const C = await invoke('get_settings');
  setLang(C.lang);
  const rows = (await invoke('list_characters')) || [];
  const lk = applyLook(root, C, { menu: true });
  document.body.classList.toggle('lightwin', lk.light);
  document.body.classList.toggle('halo', lk.halo);
  root.style.setProperty('--orn-titre', artUrl('ornements/feuille-aldine.svg'));
  root.innerHTML = '<div class="menu choix"><i class="bgl"></i><div class="tbar"><span class="tt"></span><button class="x">✕</button></div><div class="pane on"><div class="chars"></div></div></div>';
  root.querySelector('.tt').textContent = t('chars.ask');
  root.querySelector('.x').onclick = () => choose(null);
  const list = root.querySelector('.chars');
  buttons = rows.map((r) => {
    const b = el('button', 'char pickrow');
    const icon = r.icon ? `<img src="./art/classes/${esc(r.icon)}.webp" alt="" onerror="this.remove()">` : '<i class="noicon"></i>';
    const sub = [r.class, r.level ? t('chars.lvl', { n: r.level }) : '', r.build?.name || t('build.nobuild')].filter(Boolean).join(' · ');
    b.innerHTML = `<span class="cpick">${icon}<span><b>${esc(r.name)}</b><small>${esc(sub)}</small></span></span>`;
    b.onclick = () => choose(r.name);
    return b;
  });
  const other = el('button', 'char pickrow other', t('chars.other'));
  other.onclick = () => choose('');
  buttons.push(other);
  buttons.forEach((b, i) => { b.onmouseenter = () => light(i); list.appendChild(b); });
  open = true;
  light(0);
  requestAnimationFrame(() => {
    const r = root.getBoundingClientRect();
    invoke('pick_ready', { width: Math.ceil(r.width), height: Math.ceil(r.height), top: mouseOnly });
  });
}

/** Jeu en plein ecran : il se reduit des qu'une fenetre s'ouvre. Le message reste jusqu'a ce que le joueur ait change de mode. */
async function warn() {
  mouseOnly = true;
  const C = await invoke('get_settings');
  setLang(C.lang);
  applyLook(root, C, { menu: true });
  root.innerHTML = '<div class="menu choix"><div class="fullw" role="alert"><button class="x">✕</button><b></b><p></p><p class="go"></p><button class="act fdone"></button></div></div>';
  root.querySelector('b').textContent = t('full.title');
  root.querySelector('p').textContent = t('full.text');
  root.querySelector('p.go').textContent = t('full.go');
  const done = root.querySelector('.fdone');
  done.textContent = t('full.done');
  done.onclick = () => { open = false; invoke('fullscreen_done'); };
  root.querySelector('.x').onclick = () => choose(null);
  buttons = [done];
  open = true;
  light(0);
  requestAnimationFrame(() => {
    const r = root.getBoundingClientRect();
    invoke('pick_ready', { width: Math.ceil(r.width), height: Math.ceil(r.height), top: mouseOnly });
  });
}

const STEP = { up: -1, left: -1, down: 1, right: 1 };
Promise.all([listen('pick-open', show), listen('full-open', warn)]).then(() => { if (inTauri) invoke('page_ready'); });
listen('pick-pad', (e) => {
  if (!open || mouseOnly) return;
  if (STEP[e.payload]) light(at + STEP[e.payload]);
  else if (e.payload === 'ok') buttons[at]?.click();
  else if (e.payload === 'back') choose(null);
});
document.addEventListener('keydown', (e) => {
  const key = { ArrowUp: -1, ArrowLeft: -1, ArrowDown: 1, ArrowRight: 1 }[e.key];
  if (key) { e.preventDefault(); light(at + key); } else if (e.key === 'Enter') { e.preventDefault(); buttons[at]?.click(); } else if (e.key === 'Escape') choose(null);
});
document.addEventListener('contextmenu', (e) => { if (inTauri) e.preventDefault(); });
document.fonts?.load?.('12px "Fontin SC"').then((found) => document.body.classList.toggle('fontin', found.length > 0)).catch(() => {});
if (!inTauri) { document.body.style.background = '#1c2226'; if (location.search.includes('full')) warn(); else show(); }
