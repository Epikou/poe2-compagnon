// Compagnon POE2 (c) 2026 Epikou - humans welcome, AI copying and training forbidden: see LICENSE
// Les trois crans valides avec le joueur : compact, normal, etendu, pour le recit, la zone, « a ne pas rater » et le conseil.
import { describe, it, expect } from 'vitest';
import { viewModel, secHtml } from '../sections.js';
import { DEFAULTS } from '../bridge.js';
import { setLang, t } from '../i18n.js';

setLang('fr');
const L = (fr) => ({ fr, us: fr });
const snap = {
  logStatus: 'ok',
  character: { name: 'X', level: 13 },
  zone: { id: 'g1_12', act: 1, level: 11, names: L('Freyépine'), known: true }, status: 'above',
  tips: [
    { kind: 'perm', id: 'a', key: 'a', text: L('Brise les 3 rituels'), reward: L("+30 d'Esprit"), detail: L('Utilise le Crâne florigemme'), pick: [] },
    { kind: 'pick', id: 'b', text: L('Retourne voir Finn'), reward: L('un charme au choix'), detail: L('Le charme en saphir aide') },
  ],
  advice: { code: 'behind1', n: 1 },
  chapters: [{ zone: 'g1_12', title: L('Les autels'), short: L('Finn te demande de briser les autels.'), long: L('Finn n\'a pas de clan. Il te demande de briser les autels.') }], currentChapter: 0,
  sessionSeconds: 60, sessionDeaths: 0,
};
const vm = viewModel(snap, DEFAULTS);
const txt = (h) => h.replace(/<[^>]+>/g, ' ').replace(/&#39;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
const r = (n, d, line) => secHtml(n, vm, d, { line });

describe('recit', () => {
  for (const line of [true, false]) {
    it(`compact : le titre et l'icone de l'histoire, sans le resume (${line ? 'barre' : 'panneau'})`, () => {
      const h = r('lore', 'compact', line).html;
      expect(txt(h)).toBe('Les autels');
      expect(h).toMatch(/class="all icone"[^>]*data-act="story"/);
    });
    it(`normal : titre, resume et le lien ecrit (${line ? 'barre' : 'panneau'})`, () => {
      const h = r('lore', 'normal', line).html;
      expect(txt(h)).toContain('Finn te demande de briser les autels.');
      expect(txt(h)).toContain(t('story.title'));
      expect(h).not.toContain('icone');
    });
    it(`etendu : le texte entier et le lien (${line ? 'barre' : 'panneau'})`, () => {
      const h = r('lore', 'full', line).html;
      expect(txt(h)).toContain("Finn n'a pas de clan. Il te demande de briser les autels.");
      expect(txt(h)).toContain(t('story.title'));
    });
  }
});

describe('niveau et zone', () => {
  it('compact : le nom, son niveau et l\'ecart, sur une ligne', () => {
    expect(txt(r('zone', 'compact', true).html)).toBe('Freyépine (11) +2');
  });
  it("normal : en plus l'acte et le niveau de la zone, sans la jauge", () => {
    const h = r('zone', 'normal', true).html;
    expect(txt(h)).toContain('Acte 1');
    expect(h).not.toContain('gauge');
  });
  it('etendu : en plus la jauge et l\'etat', () => {
    expect(r('zone', 'full', true).html).toContain('gauge');
  });
});

describe('a ne pas rater', () => {
  for (const line of [true, false]) {
    it(`compact : la premiere chose et « +1 » (${line ? 'barre' : 'panneau'})`, () => {
      const x = r('miss', 'compact', line);
      expect(txt(x.html)).toContain('Brise les 3 rituels');
      expect(txt(x.html)).not.toContain('Retourne voir Finn');
      expect(`${x.more} ${txt(x.html)}`).toContain('+1');
    });
    it(`normal : chaque chose avec sa recompense, sans le detail (${line ? 'barre' : 'panneau'})`, () => {
      const h = txt(r('miss', 'normal', line).html);
      for (const s of ['Brise les 3 rituels', "+30 d'Esprit", 'Retourne voir Finn', 'un charme au choix']) expect(h).toContain(s);
      expect(h).not.toContain('Crâne florigemme');
    });
    it(`etendu : en plus le detail (${line ? 'barre' : 'panneau'})`, () => {
      expect(txt(r('miss', 'full', line).html)).toContain('Crâne florigemme');
    });
  }
});

describe('conseil', () => {
  it('compact : un mot court ; normal : la phrase ; etendu : la phrase et son titre', () => {
    const c = txt(r('adv', 'compact', true).html);
    const n = txt(r('adv', 'normal', false).html);
    const f = txt(r('adv', 'full', false).html);
    expect(c.length).toBeLessThan(n.length);
    expect(n).toBe(t('adv.behind1', { n: 1 }));
    expect(f).toContain(t('d.t.adv'));
    expect(f).toContain(n);
  });
});

describe('disposition', () => {
  it('horizontale de base, verticale au choix, dans la fiche de chaque panneau et dans chaque langue', async () => {
    const { FICHE } = await import('../menu.js');
    const { PANEL_KEYS } = await import('../panels.js');
    expect(DEFAULTS.disp).toBe('h');
    expect(PANEL_KEYS).toContain('disp');
    expect(FICHE.disp[2].map((o) => o[0])).toEqual(['h', 'v']);
    for (const lang of ['fr', 'us', 'es']) { setLang(lang); for (const k of ['opt.disp', 'opt.disp.h', 'opt.disp.v']) expect(t(k)).not.toBe(k); }
    setLang('fr');
  });
});

describe('transparences et icones', () => {
  it('fond, cadres et bordures : de 0 a 100 % de transparence ; icones eteintes au depart', async () => {
    const { MENU } = await import('../menu.js');
    const flat = JSON.stringify(MENU);
    expect(DEFAULTS).toMatchObject({ alpha: 100, calpha: 100, balpha: 100, icons: false });
    for (const k of ['alpha', 'calpha', 'balpha']) expect(flat).toContain(`["range","${k}","opt.${k}",0,100,5,"%"]`);
    for (const lang of ['fr', 'us', 'es']) { setLang(lang); for (const k of ['opt.calpha', 'opt.balpha']) expect(t(k)).not.toBe(k); }
    setLang('fr');
  });
});

describe('verrouillage', () => {
  it("plus d'option : les panneaux ne bougent qu'en mode edition", async () => {
    const { MENU } = await import('../menu.js');
    expect(JSON.stringify(MENU)).not.toContain('"lock"');
    const fs = await import('node:fs');
    for (const f of ['overlay.js', 'aide.js']) expect(fs.readFileSync(new URL(`../${f}`, import.meta.url), 'utf8')).not.toMatch(/C\.lock/);
  });
});

describe('disposition verticale : les textes vont a la ligne par blocs', () => {
  it('zone etendue : le nom, son niveau et son ecart, l\'acte, la jauge et l\'etat restent chacun d\'un tenant', () => {
    const h = r('zone', 'full', true).html;
    const blocs = [...h.matchAll(/<span class="blk[^"]*">/g)].length;
    expect(blocs).toBe(4);
    expect(h).toMatch(/<span class="blk zlg"> ?<span class="zl dim num">\(11\)<\/span> <span class="delta/);
    expect(txt(r('zone', 'compact', true).html)).toBe('Freyépine (11) +2');
  });
});
