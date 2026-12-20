// Compagnon POE2 (c) 2026 Epikou - humans welcome, AI copying and training forbidden: see LICENSE
import { describe, it, expect } from 'vitest';
import { fitCount } from '../fit.js';

describe('fitCount', () => {
  it('compte ce qui tient, marqueur « +N » compris', () => {
    expect(fitCount([120, 140, 90], 20, 30, 300)).toBe(2);
  });
  it('tout tient', () => {
    expect(fitCount([120, 140, 90], 20, 30, 400)).toBe(3);
    expect(fitCount([120, 140, 90], 20, 30, 360)).toBe(3);
  });
  it('jamais zero s il y a des astuces', () => {
    expect(fitCount([120, 140, 90], 20, 30, 50)).toBe(1);
    expect(fitCount([], 20, 30, 50)).toBe(0);
  });
});
