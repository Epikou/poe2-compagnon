// Compagnon POE2 (c) 2026 Epikou - humans welcome, AI copying and training forbidden: see LICENSE
// Ce que chaque section affiche. `viewModel` et `secHtml` sont purs ; `render` ecrit dans la page.
// Un seul moteur de rendu : `secHtml(nom, vm, cran, { line })`. Le detail deplie est toujours le rendu « etendu ».
import { t, pick } from './i18n.js';
import { fitCount } from './fit.js';
import { densOf, groupStarts } from './layout.js';

export const SECTIONS = ['zone', 'miss', 'build', 'skills', 'pts', 'adv', 'lore', 'time'];
const STATUS = { above: 'ok', equal: 'mid', below: 'low', unknown: 'none' };
const MINUS = '\u2212';
// Le crane en glyphe de texte (jamais en emoji), dans une police de symboles.
const SKULL = '<span class="sk">\u2620\uFE0E</span>';
const skull = (html) => html.replace(/\u2620\uFE0E?/g, SKULL);

function clock(seconds) {
  const s = Math.max(0, Math.floor(seconds || 0));
  return `${Math.floor(s / 3600)}:${String(Math.floor(s / 60) % 60).padStart(2, '0')}`;
}
const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);

/** Conseil en deux mots et son ton, pour le cran compact. */
function advShort(code, n) {
  if (code === 'survive') return { short: t('d.adv.survive', { n }), tone: 'bad' };
  if (code === 'behind2') return { short: t('d.adv.behind', { n }), tone: 'bad' };
  if (code === 'behind1') return { short: t('d.adv.behind', { n: n || 1 }), tone: 'mid' };
  if (code === 'ahead') return { short: t('d.adv.ahead', { n }), tone: 'good' };
  return { short: '', tone: 'mid' };
}

/**
 * Objet simple, en texte brut (jamais de HTML), decrivant tout l'affichage.
 * `ui` : etat propre a la fenetre (`fresh` : un chapitre du recit vient d'arriver et n'a pas ete lu).
 */
/** Ce contenu se montre-t-il la ou est le joueur ? « town » : en ville seulement, « map » : hors de la ville seulement. */
export const isHere = (name, town, settings) => {
  const when = settings?.when?.[name];
  return when === 'town' ? !!town : when === 'map' ? !town : true;
};
export function viewModel(snapshot, settings, ui = {}) {
  const snap = snapshot || {};
  const vm = { message: null, warning: null, zone: null, miss: null, build: null, skills: [], town: false, asc: null, pts: null, adv: null, lore: null, time: null, away: {}, someAway: false };
  if (snap.logStatus === 'missing') {
    vm.message = t('log.missing');
    return vm;
  }
  if (snap.logStatus === 'unsupportedLanguage') vm.warning = t('log.unsupported');

  const level = num(snap.character?.level);
  const z = snap.zone;
  const zlv = num(z?.level);
  const status = STATUS[snap.status] || 'none';
  let sub = '';
  if (z?.known && z.act != null) sub = z.level != null ? t('zone.sub', { act: z.act, lvl: z.level }) : t('zone.town', { act: z.act });
  const { log, ...names } = z?.names || {};
  vm.zone = {
    lv: level != null ? String(level) : '?',
    name: z ? pick(names, log) || z.id : t('zone.waiting'),
    sub,
    status,
    statusText: status === 'none' ? '' : t(`status.${status}`),
    zlv: zlv != null ? String(zlv) : null,
    delta: level != null && zlv != null ? level - zlv : null,
    act: z?.act ?? null,
  };

  // Les bonus permanents d'abord : ce sont eux qu'on ne retrouve pas plus tard.
  const tips = (snap.tips || []).map((tip) => ({ kind: tip.kind === 'perm' ? 'perm' : 'pick', text: pick(tip.text), reward: pick(tip.reward), detail: pick(tip.detail), key: tip.key || '', take: tip.pick?.length ? t('miss.take', { r: tip.pick.map((x) => pick(x)).join(', ') }) : '' }));
  const items = [...tips.filter((x) => x.kind === 'perm'), ...tips.filter((x) => x.kind !== 'perm')];
  vm.miss = { items, none: t('miss.none'), perm: items.filter((x) => x.kind === 'perm').length, pick: items.filter((x) => x.kind !== 'perm').length, undo: !!snap.checks?.lastHere };

  const step = snap.buildStep;
  if (step) {
    const target = num(step.level);
    vm.build = {
      reached: !!step.reached, level: step.level, skill: pick(step.skill), detail: pick(step.detail),
      in: level != null && target != null ? Math.max(0, target - level) : null,
      idx: num(step.index), total: num(step.count), undo: !!step.undo, skills: step.skills || [],
    };
  }
  // En ville : toutes les competences accessibles, avec leurs soutiens (la section se deplie).
  vm.skills = snap.skills || [];
  vm.town = !!snap.town;

  const p = snap.passive;
  // Point d'attribut au choix : l'attribut retenu par le build, dans la langue de l'interface.
  const ATTR = { Strength: 'attr.str', Dexterity: 'attr.dex', Intelligence: 'attr.int' };
  for (const x of [p, ...(p?.next || [])]) if (x && ATTR[x.stat]) x.stat = t('attr.pick', { a: t(ATTR[x.stat]) });
  const big = (kind) => kind === 'n' || kind === 'k' || kind === 'j';
  // Seuls les points que le joueur peut placer maintenant sont montres.
  if (p && p.due > 0) {
    vm.pts = {
      undo: p.number > 1, undoTitle: t('pts.undo'),
      label: t('pts.now', { n: p.number, t: p.total }), due: p.due, badge: t('pts.due', { n: p.due }), short: t('d.pts', { n: p.due }), done: t('pts.done'), name: p.name, stat: p.stat || '', big: big(p.kind),
      ...(p.kind === 'k' ? { key: true } : {}),
      next: (p.next || []).slice(0, p.due - 1).map((x, i) => ({ ...(x.kind === 'k' ? { key: true } : {}), label: t('pts.then', { n: p.number + i + 1 }), name: x.name, stat: x.stat || '', big: big(x.kind) })),
    };
  }
  // L'ascendance : proposee a la sortie d'une epreuve ; le reste du temps, seulement quand on deplie la section.
  const a = snap.ascend;
  if (a) vm.asc = { offered: !!a.offered, undo: !!a.undo, label: t('asc.now', { n: a.number, t: a.total }), name: a.name, stat: a.stat || '', big: big(a.kind) };
  // Rien a placer a ce niveau : la section disparait jusqu'au prochain point gagne.

  if (snap.advice) vm.adv = { text: t(`adv.${snap.advice.code}${snap.advice.code === 'ahead' && snap.tips?.length ? 'tips' : ''}`, { n: snap.advice.n }), dim: false, code: snap.advice.code, ...advShort(snap.advice.code, snap.advice.n) };
  else if (!settings?.autohide) vm.adv = { text: t('adv.none'), dim: true, code: null, short: '', tone: 'mid' };

  const chapters = snap.chapters || [];
  // Le recit montre est celui de la zone ou l'on vient d'entrer, sinon le plus avance.
  const cur = chapters[snap.currentChapter] || chapters[chapters.length - 1];
  if (cur) vm.lore = { title: pick(cur.title), short: pick(cur.short), hint: t('lore.hint'), fresh: !!ui?.fresh };

  const deaths = snap.sessionDeaths || 0;
  vm.time = {
    clock: clock(snap.sessionSeconds), n: deaths, here: num(snap.zoneDeaths),
    deaths: deaths === 0 ? t('time.deaths.zero') : deaths === 1 ? t('time.deaths.one') : t('time.deaths.many', { n: deaths }),
  };
  // Ville, map ou les deux : ce qui n'est pas d'ici s'efface.
  const here = (n) => isHere(n, snap.town, settings);
  for (const n of SECTIONS) if (!here(n)) vm.away[n] = true;
  if (!here('build')) vm.build = null;
  if (!here('skills')) vm.skills = [];
  vm.someAway = SECTIONS.some((n) => settings?.secs?.[n] !== false && !here(n));
  return vm;
}

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

/** Une astuce : la description (`tx`, c'est elle qui se coupe quand la place manque) puis la recompense (`rw`, jamais coupee). */
const btn = (act, title, key = '') => `<button class="ptok" data-act="${act}"${key ? ` data-key="${esc(key)}"` : ''} title="${esc(title)}"></button>`;
/** Les boutons d'une recompense de quete : « c'est fait », et le retour en arriere a cote de la premiere. */
export const tipActs = (m, undo = false) => (m.key ? (undo ? btn('quest-undo', t('quest.undo')) : '') + btn('quest-done', t('quest.done'), m.key) : '');
export const tipHtml = (m) => `<span class="tx">${esc(m.text)}</span>` + (m.reward ? ` <span class="rw"><span class="dim">→</span> <span class="${m.kind}">${esc(m.reward)}</span></span>` : '') + (m.take ? ` <span class="rw take">${esc(m.take)}</span>` : '');
export const tipsHtml = (items, acts = () => '') => items.map((x, i) => `<div class="item">${tipHtml(x)}${acts(x, i)}${x.detail ? `<small>${esc(x.detail)}</small>` : ''}</div>`).join('');

const ptHtml = (x) => `<span class="dim">${esc(x.label)}</span> ${x.key ? `<span class="keyst">${esc(t('pts.key'))}</span> ` : ''}<span class="${x.big ? 'perm' : 'skill'}">${esc(x.name)}</span>`;
/** La section des points : combien sont a placer, lequel, et le bouton « c'est place ». */
export const ptLineHtml = (pts) => (pts.uptodate ? `<span class="dim">${esc(pts.label)}</span>` : `${pts.badge ? `<span class="due">${esc(pts.badge)}</span> ` : ''}${ptHtml(pts)}${pts.stat ? ` <span class="dim">${esc(pts.stat)}</span>` : ''}`);
/** Les boutons en bout de ligne, toujours visibles : retour arriere, puis « c'est place ». */
export const ptActsHtml = (pts) => (pts.undo ? `<button class="ptok" data-act="pt-undo" title="${esc(pts.undoTitle || '')}">↶</button>` : '') + (pts.uptodate ? '' : `<button class="ptok" data-act="pt-done" title="${esc(pts.done || '')}">✓</button>`);
/** L'ascendance : le point a prendre ; a la sortie d'une epreuve, « c'est pris » et « pas reussi ». */
const ascHtml = (vm, o) => {
  const a = vm.asc;
  const acts = o.bubble ? '' : (a.undo ? btn('asc-undo', t('asc.undo')) : '') + btn('asc-done', t('asc.done')) + (a.offered ? btn('asc-no', t('asc.no')) : '');
  return `<div class="item asc${a.offered ? ' on' : ''}"><span class="dim">${esc(a.label)}</span> <span class="${a.big ? 'perm' : 'skill'}">${esc(a.name)}</span>${a.stat ? ` <span class="dim">${esc(a.stat)}</span>` : ''}${acts}</div>`;
};
/** Des competences et leurs soutiens, une par ligne. */
const supHtml = (list) => list.map((s) => `<div class="item ski"><span class="skill">${esc(s.name)}</span>${s.supports.length ? `<small>${s.supports.map(esc).join(' · ')}</small>` : ''}</div>`).join('');
/** Les competences du personnage et leurs soutiens, en entier. */
const skillsHtml = (vm, titled = true) => `<div class="sklist">${titled ? `<div class="ttl"><span>${esc(t('skills.all'))}</span></div>` : ''}${supHtml(vm.skills)}</div>`;
const SHORT = 3;
/** Hors de la ville : les premieres competences sur une ligne, et combien il en reste. Le compteur n'est jamais coupe. */
const skillsShort = ({ skills }) => `<span class="sks"><span class="tx">${skills.slice(0, SHORT).map((s) => `<span class="skill">${esc(s.name)}</span>`).join(' <span class="dim">·</span> ')}</span>${skills.length > SHORT ? `<b class="n num">+${skills.length - SHORT}</b>` : ''}</span>`;
/** En barre, « Mes competences » a son propre encart sous la ligne : en ville le titre et la liste, ailleurs la ligne courte. Vide = rien. */
export const townSkills = (vm, settings) => {
  if (settings.mode !== 'line' || vm.message || !vm.skills.length || settings.secs?.skills === false) return '';
  return vm.town ? skillsHtml(vm, densOf(settings.dens) !== 'compact') : skillsShort(vm);
};
/** Bulle des points passifs : celui du niveau, puis les suivants. */
export const ptsHtml = (pts) => [pts, ...pts.next].map((x) => `<div class="item">${ptHtml(x)}${x.stat ? `<small>${esc(x.stat)}</small>` : ''}</div>`).join('');

// ---------- rendu par cran ----------
const pill = (text, cls = '') => `<span class="pill${cls ? ` ${cls}` : ''} num">${esc(text)}</span>`;
const dim = (s) => `<span class="dim">${esc(s)}</span>`;
const two = (l1, l2) => `<div class="l1">${l1}</div>${l2 ? `<small class="l2">${l2}</small>` : ''}`;
const dot = (parts) => parts.filter(Boolean).join(' <span class="dim">·</span> ');
/** Texte principal qui suit les pastilles du cran compact quand il y a de la place (format panneau). */
const xtra = (o, html, cls = '') => (o.line || !html ? '' : ` <span class="xtra${cls ? ` ${cls}` : ''}">${html}</span>`);
const title = (o, name) => (o.line || o.bubble ? '' : `<div class="ttl"><span>${esc(t(`d.t.${name}`))}</span></div>`);

/** Cran de la jauge d'ecart (0 a 4) pour un ecart de niveau ; -1 si inconnu. */
export function gaugeIndex(delta) {
  if (delta == null) return -1;
  return Math.max(-2, Math.min(2, delta)) + 2;
}
const toneOf = (delta) => (delta > 0 ? 'good' : delta < 0 ? 'bad' : 'mid');
const fmtDelta = (d) => (d > 0 ? `+${d}` : d < 0 ? `${MINUS}${-d}` : '±0');

const R = {
  zone(vm, dens, o) {
    const z = vm.zone;
    const tone = z.delta == null ? '' : toneOf(z.delta);
    const delta = z.delta == null ? '' : ` <span class="delta ${tone} num">${fmtDelta(z.delta)}</span>`;
    const name = `<span class="zn">${esc(z.name)}</span>`;
    const tail = o.tail ? ` <span class="ztime">${o.tail}</span>` : '';
    if (dens === 'compact') {
      // Sans niveau de zone (ville, zone inconnue) il n'y a rien a comparer : on montre le nom.
      if (z.zlv == null) return { html: name + tail };
      return { html: `<span class="dim arr">▸</span> <span class="zl num">${esc(z.zlv)}</span>${delta}${xtra(o, esc(z.name), 'zn')}${tail}` };
    }
    // Le nom et son ecart forment un bloc (`zh`) qui passe avant la duree : elle va a la ligne plutot que de le couper.
    const head = `<span class="zh">${name}${z.zlv != null ? ` <span class="zl dim num">(${esc(z.zlv)})</span>` : ''}${delta}</span>`;
    if (dens === 'normal') return { html: head + tail };
    const gi = gaugeIndex(z.delta);
    const gauge = gi < 0 ? '' : `<span class="gauge ${tone}">${[0, 1, 2, 3, 4].map((i) => `<i${i === gi ? ' class="on"' : ''}></i>`).join('')}</span>`;
    const st = z.statusText ? `<span class="stt ${tone}">${esc(z.statusText)}</span>` : '';
    return { html: title(o, 'zone') + two(head + tail, [esc(z.sub), gauge, st].filter(Boolean).join(' ')) };
  },

  miss(vm, dens, o) {
    const { items, perm, pick: picks, undo } = vm.miss;
    const acts = (x, i) => (o.bubble ? '' : tipActs(x, undo && i === 0));
    if (!items.length) return { state: 'hide', html: '' };
    const rest = items.length > 1 ? `+${items.length - 1}` : '';
    if (dens === 'compact') {
      const pills = perm > 0 ? `${pill(perm, 'p')} <span class="lbl">${esc(t('d.bonus'))}</span>${picks > 0 ? ` ${pill(`+${picks}`, 'hollow')}` : ''}` : pill(picks, 'hollow');
      return { html: pills + xtra(o, tipHtml(items[0]), 'tip') + (o.line ? '' : tipActs(items[0], undo)) };
    }
    if (dens === 'normal') {
      if (o.line) return { html: `<span class="tip">${tipHtml(items[0])}${acts(items[0], 0)}</span>`, more: rest };
      return { html: items.map((x, i) => `<div class="item">${tipHtml(x)}${acts(x, i)}</div>`).join('') };
    }
    if (o.line) return { html: two(`<span class="tip">${tipHtml(items[0])}${acts(items[0], 0)}</span>`, esc(items[0].detail)), more: rest };
    return { html: title(o, 'miss') + tipsHtml(items, acts) };
  },

  build(vm, dens, o) {
    const b = vm.build;
    if (!b) return { state: 'hide', html: '' };
    const acts = o.bubble ? '' : (b.undo ? `<button class="ptok" data-act="step-undo" title="${esc(t('d.build.undo'))}"></button>` : '') + `<button class="ptok" data-act="step-done" title="${esc(t('d.build.done'))}"></button>`;
    const skill = `<span class="skill">${esc(b.skill)}</span>${acts}`;
    const head = b.reached ? `${esc(t('build.take'))} ${skill}` : `${dim(t('build.next', { n: b.level }))} ${skill}`;
    if (dens === 'compact') return { html: (b.reached ? head : `${pill(b.level)} ${skill}`) + xtra(o, esc(b.detail)) };
    if (dens === 'normal') return { html: head + (b.detail ? ` <span class="dim">+ ${esc(b.detail)}</span>` : '') };
    const when = b.reached ? t('d.build.now') : b.in > 0 ? t(b.in === 1 ? 'd.build.in.one' : 'd.build.in.many', { n: b.in }) : '';
    const rank = b.idx && b.total ? t('d.build.step', { i: b.idx, n: b.total }) : '';
    return { html: title(o, 'build') + two(head, dot([esc(b.detail), esc(when), esc(rank)])) + (o.line ? '' : supHtml(b.skills.filter((s) => s.supports.length))) };
  },

  // En barre, l'encart sous la ligne s'en charge (townSkills). En panneau : la liste en ville ou depliee, sinon la ligne courte.
  skills(vm, dens, o) {
    if (!vm.skills.length || o.line) return { state: 'hide', html: '' };
    const all = vm.town || o.open || o.bubble;
    return { html: all ? skillsHtml(vm, dens !== 'compact') : (dens === 'full' ? title(o, 'skills') : '') + skillsShort(vm) };
  },

  pts(vm, dens, o) {
    const p = vm.pts;
    const asc = vm.asc && (vm.asc.offered || (dens === 'full' && !o.line)) ? ascHtml(vm, o) : '';
    if (!p) return vm.asc?.offered ? { html: (dens === 'full' ? title(o, 'pts') : '') + asc } : { state: 'hide', html: '' };
    // A jour : rien a lire, l'icone grisee suffit (en panneau, le texte tient a cote).
    if (p.uptodate) return { state: 'icon', html: title(dens === 'full' ? o : { line: true }, 'pts') + ptLineHtml(p) };
    if (dens === 'compact') return { html: pill(p.short, 'p') + xtra(o, `<span class="${p.big ? 'perm' : 'skill'}">${esc(p.name)}</span>${p.key ? ` ${esc(p.stat)}` : ''}`) + asc };
    if (dens === 'normal') return { html: asc && !o.line ? `<div class="item">${ptLineHtml(p)}</div>${asc}` : ptLineHtml(p) + asc };
    const badge = `<span class="due">${esc(p.badge)}</span> `;
    if (o.line) {
      const then = p.next.length ? `${esc(t('d.pts.then'))} ${p.next.slice(0, 2).map((x) => esc(x.name)).join(', ')}` : '';
      return { html: two(badge + ptHtml(p) + asc, dot([esc(p.stat), then])) };
    }
    const rows = [p, ...p.next.slice(0, 2)].map((x, i) => `<div class="item">${i === 0 ? badge : ''}${ptHtml(x)}${x.stat ? `<small>${esc(x.stat)}</small>` : ''}</div>`).join('');
    return { html: title(o, 'pts') + rows + asc };
  },

  adv(vm, dens, o) {
    const a = vm.adv;
    if (!a) return { state: 'hide', html: '' };
    const text = a.dim ? dim(a.text) : esc(a.text);
    if (dens === 'compact') {
      if (!a.short) return { state: 'icon', tone: a.tone, html: xtra(o, text).trim() };
      return { tone: a.tone, html: `<span class="short ${a.tone}">${skull(esc(a.short))}</span>${xtra(o, text)}` };
    }
    return { tone: a.dim ? '' : a.tone, html: (dens === 'full' ? title(o, 'adv') : '') + text };
  },

  lore(vm, dens, o) {
    const l = vm.lore;
    if (!l) return { state: 'hide', html: '' };
    const name = l.title || l.short;
    if (dens === 'compact') return { state: 'icon', html: xtra(o, esc(name), 'lt').trim() };
    // Relire le recit a voix haute (le bouton ne se montre que si une lecture existe).
    const play = o.bubble ? '' : `<a class="vplay" data-act="voice" title="${esc(t('d.lore.play'))}"></a>`;
    if (dens === 'normal') return { html: `<span class="lt">${esc(name)}</span>${play}` };
    if (o.line) return { html: two(`<span class="lt">${esc(name)}</span>${play}`, l.title ? esc(l.short) : '') };
    const all = o.bubble ? '' : `<a class="all" data-act="story">${esc(t('d.lore.all'))} ›</a>`;
    return { html: `${title(o, 'lore')}<div class="item"><b class="lt">${esc(name)}${play}</b>${l.title && l.short ? `<small>${esc(l.short)}</small>` : ''}</div>${all}` };
  },

  time(vm, dens, o) {
    const x = vm.time;
    const hot = x.here != null && x.here >= 2;
    const clk = `<b class="num">${esc(x.clock)}</b>`;
    if (dens === 'compact') return { html: clk + (x.n > 0 ? ` <span class="dth${hot ? ' bad' : ''}">${SKULL}<span class="num">${x.n}</span></span>` : '') };
    if (dens === 'normal') return { html: `${clk} <span class="dim">· ${esc(x.deaths)}</span>` };
    const here = x.here > 0 ? `<span class="${hot ? 'bad' : 'dim'}">${esc(t('d.here', { n: x.here }))}</span>` : '';
    if (o.line) return { html: two(clk, dot([esc(x.deaths), here])) };
    return { html: `${title(o, 'time')}${clk} <span class="dim">·</span> ${dot([dim(x.deaths), here])}` };
  },
};

/**
 * Le contenu d'une section a un cran donne.
 * Rend `{ html, state, more, tone }` : `state` vaut 'ok', 'hide' (rien a montrer : 0 px) ou 'icon' (icone seule en barre).
 * `opts.line` : format barre ; `opts.bubble` : pour la bulle native (ni titre, ni lien) ; `opts.tail` : la duree, logee au bout de la ligne zone.
 */
export function secHtml(name, vm, dens, opts = {}) {
  if (vm.away?.[name]) return { state: 'hide', html: '', more: '', tone: '' };
  const r = R[name](vm, densOf(dens), opts);
  return { state: 'ok', more: '', tone: '', ...r };
}

/**
 * La section a deplier toute seule pour ces alertes, ou rien. Une seule a la fois : palier > bonus > conseil > points.
 * `advChanged` : le conseil vient de changer (en plus de l'alerte « advice » que l'application envoie dans ce cas).
 */
/** Duree du depliage automatique quand le reglage `peek` n'existe pas encore. */
export const PEEK_DEFAULT = 6;
export function peekTarget(alerts, vm, settings, advChanged = false) {
  if (!(settings?.peek ?? PEEK_DEFAULT) || densOf(settings?.dens) === 'full' || !vm || vm.message) return null;
  const has = (a) => alerts.includes(a);
  const list = [];
  if (has('palier') && vm.build) list.push('build');
  if (has('zone') && vm.miss?.perm > 0) list.push('miss');
  if (has('death') && vm.adv && !vm.adv.dim && (advChanged || has('advice'))) list.push('adv');
  if ((has('level') && vm.pts?.due > 0) || (has('zone') && vm.asc?.offered)) list.push('pts');
  return list.find((n) => settings.secs?.[n] !== false && !vm.away?.[n]) ?? null;
}

// ---------- ecriture dans la page ----------
/** N'ecrit que si le contenu change : une animation ou un survol en cours ne sont pas interrompus. */
export function setHtml(el, html) {
  if (el._h === html) return;
  el._h = html;
  el.innerHTML = html;
}

const SEP = '<span class="dim sep"> &nbsp;·&nbsp; </span>';

/** En ligne : n'affiche que les astuces qui tiennent, et « +N » pour le reste. Rend le nombre cache. */
export function fitTips(root, vm, all = false) {
  const body = root.querySelector('[data-sec=miss] .body');
  const more = root.querySelector('[data-sec=miss] .more');
  const items = vm.miss.items;
  if (!items.length) return 0;
  body._h = null;
  body.innerHTML = items.map((x) => `<span class="tip">${tipHtml(x)}${tipActs(x, vm.miss.undo && x === items[0])}</span>`).join(SEP);
  more.textContent = `+${items.length}`;
  if (all) { more.textContent = ''; return 0; }
  const widths = [...body.querySelectorAll('.tip')].map((e) => e.getBoundingClientRect().width);
  const sep = body.querySelector('.sep')?.getBoundingClientRect().width || 0;
  const moreW = more.getBoundingClientRect().width + 8;
  const k = fitCount(widths, sep, moreW, body.clientWidth);
  body.innerHTML = items.slice(0, k).map((x) => `<span class="tip">${tipHtml(x)}${tipActs(x, vm.miss.undo && x === items[0])}</span>`).join(SEP);
  more.textContent = k < items.length ? `+${items.length - k}` : '';
  return items.length - k;
}

/** La duree se loge au bout de la ligne zone, en panneau, quand les deux sections sont actives. */
export const timeMerged = (settings) => settings.mode !== 'line' && settings.secs?.zone !== false && settings.secs?.time !== false;

/**
 * Ecrit le modele dans la page. `ui.now` : le palier atteint est encore mis en avant ;
 * `ui.open` : la section depliee (en panneau, elle prend sur place le rendu etendu) ; `ui.pinned` : elle est epinglee ;
 * `ui.fold` : en barre, le repli de chaque section quand la place manque (1 = rendu compact, 2 = icone seule, voir foldPlan).
 * Rend le nombre d'astuces cachees.
 */
export function render(root, vm, settings, ui = {}) {
  const q = (s) => root.querySelector(s);
  const sec = (n) => q(`[data-sec=${n}]`);
  const line = settings.mode === 'line';
  const dens = densOf(settings.dens);
  root.classList.toggle('msg', !!vm.message);
  if (vm.message) root.classList.remove('town');
  q('.notice').textContent = vm.message || '';
  q('.warn').hidden = !vm.warning;
  q('.warn').title = vm.warning || '';
  if (vm.message) return 0;

  q('.lv').textContent = vm.zone.lv;
  const merged = timeMerged(settings) && !vm.away.zone;
  let hidden = 0;
  const shown = [];
  for (const name of SECTIONS) {
    const el = sec(name);
    const open = ui.open === name;
    const fold = line ? ui.fold?.[name] || 0 : 0;
    const d = open && !line ? 'full' : fold ? 'compact' : dens;
    const tail = name === 'zone' && merged ? secHtml('time', vm, d === 'full' ? 'normal' : d, { line: true }).html : '';
    const r = secHtml(name, vm, d, { line, tail, open });
    const gone = r.state === 'hide' || (name === 'time' && merged);
    el.classList.toggle('empty', gone);
    // Repliee a son icone : la zone garde son medaillon de niveau, les autres leur icone et, s'il y en a un, leur compteur.
    const icon = fold === 2 && !gone;
    el.classList.toggle('ico', (r.state === 'icon' && (line || !r.html)) || (icon && name !== 'zone'));
    el.classList.toggle('fold2', icon);
    const count = !icon ? 0 : name === 'miss' ? vm.miss.items.length : name === 'pts' ? vm.pts?.due || 0 : 0;
    if (count > 0) el.dataset.n = count; else delete el.dataset.n;
    el.classList.toggle('open', open);
    el.classList.toggle('pin', open && !!ui.pinned);
    el.dataset.d = d;
    if (r.tone) el.dataset.tone = r.tone; else delete el.dataset.tone;
    if (gone) continue;
    if (settings.secs?.[name] !== false) shown.push(name);
    const body = el.querySelector('.body');
    const more = el.querySelector('.more');
    if (name === 'miss' && line && d === 'normal') hidden = fitTips(root, vm, !!settings.scroll);
    else {
      setHtml(body, r.html);
      if (more) more.textContent = r.more;
      if (name === 'miss' && r.more) hidden = vm.miss.items.length - 1;
    }
  }

  // Sous la ligne d'une barre, sur toute sa largeur : les competences.
  const town = townSkills(vm, settings);
  root.classList.toggle('town', !!town);
  // Rien d'autre dans cette barre : l'encart prend la largeur de son texte.
  root.classList.toggle('solo', !!town && !shown.length);
  setHtml(q('.sktown'), town);

  sec('build').classList.toggle('now', !!(vm.build?.reached && ui.now && settings.ev?.palier !== 'none'));
  const pts = sec('pts');
  // A jour, en barre : l'icone seule, 22 px (le retour arriere reste en panneau et dans le menu).
  const acts = vm.pts && !(vm.pts.uptodate && line) ? ptActsHtml(vm.pts) : '';
  setHtml(pts.querySelector('.ptacts'), acts);
  pts.classList.toggle('due', !!vm.pts?.due);
  sec('lore').classList.toggle('fresh', !!vm.lore?.fresh);
  // Sous-niveau : la zone le signale d'un point (reglage « point rouge »).
  sec('zone').classList.toggle('under', vm.zone.delta != null && vm.zone.delta < 0);

  // Panneau : un filet seulement entre les groupes, dans l'ordre affiche.
  const order = (settings.order || SECTIONS).filter((n) => shown.includes(n));
  const starts = groupStarts(order);
  for (const name of SECTIONS) sec(name).classList.toggle('gs', starts[order.indexOf(name)] === true);
  return hidden;
}
