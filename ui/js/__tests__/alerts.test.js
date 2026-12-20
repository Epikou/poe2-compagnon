// Compagnon POE2 (c) 2026 Epikou - humans welcome, AI copying and training forbidden: see LICENSE
import { describe, it, expect } from 'vitest';
import { reaction } from '../alerts.js';

const S = (over = {}) => ({ fx: true, secs: { time: false }, ev: { zone: 'hl', death: 'flash', under: 'none', palier: 'hl' }, ...over });

describe('reaction', () => {
  it('none -> rien', () => expect(reaction('under', S())).toBeNull());
  it('hl -> surbrillance de la section, sans eclair', () => expect(reaction('zone', S())).toMatchObject({ sec: 'zone', flash: false, kind: 'gold' }));
  it('flash -> eclair, sauf si les effets sont coupes', () => {
    expect(reaction('death', S())).toMatchObject({ flash: true, kind: 'red' });
    expect(reaction('death', S({ fx: false }))).toBeNull();
    expect(reaction('zone', S({ fx: false }))).not.toBeNull();
  });
  it('mort : section duree si affichee, sinon zone', () => {
    expect(reaction('death', S()).sec).toBe('zone');
    expect(reaction('death', S({ secs: { time: true } })).sec).toBe('time');
  });
  it('alerte inconnue ou reglage absent -> rien', () => {
    expect(reaction('pirate', S())).toBeNull();
    expect(reaction('lore', S())).toBeNull();
  });
});
