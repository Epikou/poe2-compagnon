// Compagnon POE2 (c) 2026 Epikou - humans welcome, AI copying and training forbidden: see LICENSE
/**
 * Combien d'astuces tiennent sur la ligne.
 * `available` est la place quand le marqueur « +N » est affiche ; s'il n'y a plus rien a cacher,
 * le marqueur disparait et sa largeur `more` redevient disponible.
 */
export function fitCount(widths, separator, more, available) {
  const n = widths.length;
  if (!n) return 0;
  for (let k = n; k >= 1; k--) {
    const used = widths.slice(0, k).reduce((a, b) => a + b, 0) + separator * (k - 1);
    if (used <= available + (k === n ? more : 0)) return k;
  }
  return 1;
}
