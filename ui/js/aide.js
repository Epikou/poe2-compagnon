// Compagnon POE2 (c) 2026 Epikou - humans welcome, AI copying and training forbidden: see LICENSE
// L'aide manette a l'ecran : un petit panneau qui suit la manette branchee et ce qu'elle commande.
import { invoke, listen, inTauri, inFrame } from './bridge.js';
import { setLang } from './i18n.js';
import { applyLook, artCadre, ART } from './look.js';
import { habilleur } from './cadre.js';
import { isDrag } from './layout.js';
import { helpHtml, padFamily, helpDens } from './pad.js';

const B = document.body;
const win = document.getElementById('win');
const box = document.getElementById('help');
const q = new URLSearchParams(location.search);
const habit = habilleur(win, artCadre);
let over = [0, 0, 0, 0]; // ce que le cadre artistique depasse
let C = null;
let H = { kind: q.get('kind') || 'none', ctx: q.get('ctx') || 'game' };

function draw() {
  if (!C) return;
  setLang(C.lang);
  const dens = helpDens(H.ctx, C);
  const shown = dens === 'off' ? 'compact' : dens;
  B.classList.toggle('line', C.hmode !== 'panel');
  for (const d of ['compact', 'normal', 'full']) B.classList.toggle(`d-${d}`, d === shown);
  // Une apparence propre a l'aide manette passe avant celle de tous.
  const V = { ...C, ...(C.hlook || {}) };
  const lk = applyLook(win, V);
  B.classList.toggle('lightwin', lk.light);
  win.classList.toggle('halo', V.alpha < 85 || lk.halo);
  win.style.setProperty('--fs', `${C.hfs}px`);
  win.style.setProperty('--alpha', (V.alpha ?? 100) / 100);
  win.style.setProperty('--calpha', (V.calpha ?? 100) / 100);
  win.style.setProperty('--balpha', (V.balpha ?? 100) / 100);
  box.innerHTML = helpHtml(H.ctx, padFamily(H.kind, C.hsym), shown, C.keys);
  habit.prepare(C, lk.frame === ART ? { panneau: C.hmode === 'panel', serre: shown === 'compact', jeu: 1 } : null);
  fit();
}
let queued = false;
function fit() {
  if (queued || !C) return;
  queued = true;
  requestAnimationFrame(() => {
    queued = false;
    over = habit.pose();
    document.getElementById('desk').style.padding = `${over[1] + 4}px ${over[2] + 4}px ${over[3] + 4}px ${over[0] + 4}px`;
    const r = document.getElementById('desk').getBoundingClientRect();
    invoke('fit_window', { width: Math.ceil(r.width), height: Math.ceil(r.height), over });
  });
}
new ResizeObserver(fit).observe(win);

// Se deplace comme les autres panneaux ; le coin change la taille.
let resize = null;
/** Le coin tire de `dx` pixels depuis `from` : la taille du texte suit la largeur. */
const grow = (from, dx) => { C.hfs = Math.max(10, Math.min(34, Math.round(from.fs * (from.w + dx) / from.w))); draw(); };
const sizeNow = () => ({ fs: C.hfs, w: win.getBoundingClientRect().width });
const keep = async () => { const all = await invoke('get_settings'); invoke('save_settings', { settings: { ...all, hfs: C.hfs } }); };
win.addEventListener('pointerdown', (e) => {
  // Toujours verrouillee en jeu : elle se deplace dans le mode edition.
  if (!C || !inFrame || e.button !== 0) return;
  if (e.target.closest('.grip')) {
    const from = sizeNow();
    resize = (dx) => grow(from, dx);
    invoke('drag_start', { mode: 'track' });
    return;
  }
  const [x0, y0] = [e.screenX, e.screenY];
  const stop = () => { window.removeEventListener('pointermove', go); window.removeEventListener('pointerup', stop); };
  const go = (m) => { if (isDrag(m.screenX - x0, m.screenY - y0)) { stop(); invoke('drag_start', { mode: 'move' }); } };
  window.addEventListener('pointermove', go);
  window.addEventListener('pointerup', stop);
});
// En jeu, un clic sur l'aide ouvre le menu, c'est-a-dire le mode edition (comme l'icone du compagnon).
win.addEventListener('click', (e) => { if (!inFrame && e.button === 0) invoke('edit_start', { id: 0 }); });
listen('drag', (e) => resize?.(e.payload.dx / (window.devicePixelRatio || 1)));
listen('drag-end', () => {
  if (!resize) return;
  resize = null;
  keep();
});
// Mode edition : la fenetre hote tire le coin elle-meme, avec les memes fonctions qu'un panneau (overlay.js).
if (inFrame) {
  let from = null;
  window.TAILLE = { debut: () => { from = sizeNow(); return win.getBoundingClientRect(); }, ligne: () => true, change: (r, dx) => { if (from) grow(from, dx); }, fin: keep };
}
document.addEventListener('contextmenu', (e) => { if (inTauri) e.preventDefault(); });

listen('pad-help', (e) => { H = e.payload; draw(); });
listen('settings-changed', (e) => { C = e.payload; draw(); });
document.fonts?.addEventListener?.('loadingdone', fit);
(async () => {
  C = await invoke('get_settings');
  for (const k of ['hgame', 'hctl', 'hmode', 'hsym']) if (!inTauri && q.get(k)) C[k] = q.get(k);
  H = (await invoke('pad_state')) || H;
  draw();
})();
