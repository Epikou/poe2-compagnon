// Compagnon POE2 (c) 2026 Epikou - humans welcome, AI copying and training forbidden: see LICENSE
// Particules d'ambiance : braises, flocons ou poussieres selon le theme.
const KIND = { reliquaire: 'embers', vaal: 'embers', givre: 'snow', wraeclast: 'motes', exile: 'motes', sobre: 'none' };

export function startFx(canvas, getSettings) {
  const cx = canvas.getContext('2d');
  let P = [];
  let kind = 'none';
  const spawn = (any) => ({ x: Math.random() * canvas.width, y: any ? Math.random() * canvas.height : kind === 'snow' ? -6 : canvas.height + 6, r: Math.random() * 1.4 + 0.4, v: Math.random() * 0.4 + 0.12, a: Math.random() * 6.28, o: Math.random() * 0.6 + 0.2 });
  function init() {
    const C = getSettings();
    kind = C.fx && C.particles ? KIND[C.theme] || 'none' : 'none';
    const r = canvas.getBoundingClientRect();
    canvas.width = Math.round(r.width);
    canvas.height = Math.round(r.height);
    const n = kind === 'none' ? 0 : Math.round((Math.max(4, (canvas.width * canvas.height) / 5200) * C.intensity) / 60);
    P = Array.from({ length: Math.min(n, 160) }, () => spawn(true));
  }
  (function tick() {
    const r = canvas.getBoundingClientRect();
    if (Math.round(r.width) !== canvas.width || Math.round(r.height) !== canvas.height) init();
    cx.clearRect(0, 0, canvas.width, canvas.height);
    const theme = getSettings().theme;
    for (const p of P) {
      p.a += 0.012;
      p.x += Math.sin(p.a) * 0.3;
      p.y += kind === 'snow' ? p.v : kind === 'motes' ? -p.v * 0.35 : -p.v * 1.2;
      if (p.y < -8 || p.y > canvas.height + 8) Object.assign(p, spawn(false));
      cx.beginPath();
      cx.arc(p.x, p.y, p.r, 0, 6.28);
      cx.fillStyle = kind === 'snow' ? `rgba(200,238,255,${p.o * 0.6})` : kind === 'motes' ? `rgba(200,180,140,${p.o * 0.35})` : theme === 'vaal' ? `rgba(255,70,50,${p.o})` : `rgba(255,${(130 + p.r * 40) | 0},60,${p.o})`;
      cx.fill();
    }
    requestAnimationFrame(tick);
  })();
  return { init, count: () => P.length };
}
