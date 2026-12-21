// Compagnon POE2 (c) 2026 Epikou - humans welcome, AI copying and training forbidden: see LICENSE
// L'icone du compagnon : un clic ouvre le mode edition. Ce n'est pas un panneau : elle se deplace et se redimensionne dans le mode edition.
import { invoke, listen, broadcast, inTauri, inFrame } from './bridge.js';
import { setLang, t } from './i18n.js';

const ico = document.getElementById('ico');
let C = null;
let size = 40;

/** La taille de l'icone, bornee comme dans les reglages. */
export const borne = (n) => Math.max(20, Math.min(160, Math.round(n)));

function draw() {
  if (!C) return;
  setLang(C.lang);
  size = borne(C.icone?.size || 40);
  document.body.style.setProperty('--s', `${size}px`);
  ico.title = t('icone.title');
  ico.setAttribute('aria-label', ico.title);
  invoke('fit_window', { width: size, height: size });
}

// En jeu : un clic ouvre le mode edition (le menu).
ico.addEventListener('click', () => { if (!inFrame) invoke('edit_start', { id: 0 }); });

// Dans le mode edition : le coin change la taille, toujours carree ; l'edition la garde.
if (inFrame) {
  document.body.classList.add('apercu');
  let from = 40;
  window.TAILLE = {
    debut: () => { from = size; return ico.getBoundingClientRect(); },
    ligne: () => false,
    change: (r, dw, dh = dw) => { size = borne(from + Math.max(dw, dh)); document.body.style.setProperty('--s', `${size}px`); invoke('fit_window', { width: size, height: size }); },
    fin: () => broadcast('icone-taille', size),
  };
}
document.addEventListener('contextmenu', (e) => { if (inTauri) e.preventDefault(); });
listen('update-available', () => ico.classList.add('dot'));
listen('settings-changed', (e) => { C = e.payload; draw(); });
(async () => {
  C = await invoke('get_settings');
  draw();
})();
