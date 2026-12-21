// Compagnon POE2 (c) 2026 Epikou - humans welcome, AI copying and training forbidden: see LICENSE
// Textes de l'interface en trois langues. La langue du jeu n'a rien a voir : ici, c'est l'affichage.
import us from '../i18n/us.json';
import es from '../i18n/es.json';
import fr from '../i18n/fr.json';
// Textes des modes d'affichage et du mode edition : fusionnes par-dessus les tables principales.
import dens from '../i18n/dens.json';
import edition from '../i18n/edition.json';
import menuEd from '../i18n/menu-ed.json';

export const DICTS = { us: { ...us, ...dens.us, ...edition.us, ...menuEd.us }, es: { ...es, ...dens.es, ...edition.es, ...menuEd.es }, fr: { ...fr, ...dens.fr, ...edition.fr, ...menuEd.fr } };
let lang = 'us';

export function setLang(code) {
  lang = DICTS[code] ? code : 'us';
}

export function getLang() {
  return lang;
}

/** t("adv.behind2", {n: 3}) : langue courante, sinon anglais, sinon la cle elle-meme. */
export function t(key, params) {
  let s = DICTS[lang][key] ?? DICTS.us[key] ?? key;
  for (const [k, v] of Object.entries(params || {})) s = s.replaceAll(`{${k}}`, String(v));
  return s;
}

/** Texte de donnees : langue courante -> nom lu dans le journal -> anglais -> premiere valeur. */
export function pick(l10n, sceneName) {
  if (!l10n) return sceneName || '';
  return l10n[lang] || sceneName || l10n.us || Object.values(l10n)[0] || '';
}
