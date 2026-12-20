// Compagnon POE2 (c) 2026 Epikou - humans welcome, AI copying and training forbidden: see LICENSE
// Sons des alertes, fabriques sur place (aucun fichier son).

export const SOUNDS = ['bip', 'cloche', 'goutte', 'carillon'];

const SHAPES = {
  bip: [{ freq: 660, at: 0, dur: 0.25, type: 'sine' }],
  cloche: [{ freq: 880, at: 0, dur: 0.9, type: 'sine' }, { freq: 1760, at: 0, dur: 0.5, type: 'sine', gain: 0.4 }, { freq: 2637, at: 0, dur: 0.3, type: 'sine', gain: 0.2 }],
  goutte: [{ freq: 1200, to: 500, at: 0, dur: 0.18, type: 'sine' }],
  carillon: [{ freq: 784, at: 0, dur: 0.35, type: 'triangle' }, { freq: 988, at: 0.12, dur: 0.35, type: 'triangle' }, { freq: 1175, at: 0.24, dur: 0.5, type: 'triangle' }],
};

/** Les notes d'un son. `bad` : la version grave, pour une mauvaise nouvelle (mort, niveau trop bas). */
export function tones(name, bad) {
  const shape = SHAPES[name] || SHAPES.bip;
  const k = bad ? 0.3 : 1;
  return shape.map((n) => ({ gain: 1, ...n, freq: n.freq * k, ...(n.to ? { to: n.to * k } : {}) }));
}

let audio;
export function play(name, bad, volume = 0.7) {
  try {
    audio ||= new AudioContext();
    if (audio.state === 'suspended') audio.resume();
    for (const n of tones(name, bad)) {
      const o = audio.createOscillator();
      const g = audio.createGain();
      const t0 = audio.currentTime + n.at;
      o.type = n.type;
      o.frequency.setValueAtTime(n.freq, t0);
      if (n.to) o.frequency.exponentialRampToValueAtTime(n.to, t0 + n.dur);
      o.connect(g);
      g.connect(audio.destination);
      g.gain.setValueAtTime(Math.max(0.0002, 0.13 * volume * n.gain), t0);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + n.dur);
      o.start(t0);
      o.stop(t0 + n.dur + 0.02);
    }
  } catch { /* pas de son disponible : l'alerte visuelle suffit */ }
}
