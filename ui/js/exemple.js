// Compagnon POE2 (c) 2026 Epikou - humans welcome, AI copying and training forbidden: see LICENSE
// Un contenu d'exemple complet : le mode edition et la surbrillance montrent chaque panneau rempli, meme quand le jeu n'a rien a dire.
// Meme forme que snapshot() de bridge.js. Textes courts ; les noms du jeu restent en anglais, comme dans les vraies donnees.

const L = (us, fr, es) => ({ us, fr, es });

const TIPS = [
  { kind: 'perm', key: 'exemple:0', pick: [], text: L('Kill the hidden boss', 'Tue le boss caché', 'Mata al jefe oculto'), reward: L('+30 Spirit', "+30 d'Esprit", '+30 de Espíritu'), detail: L('In the middle of the zone', 'Au milieu de la zone', 'En el centro de la zona') },
  { kind: 'pick', key: '', pick: [], text: L('Go back to town after the boss', 'Retourne en ville après le boss', 'Vuelve a la ciudad tras el jefe'), reward: L('a charm', 'un charme', 'un amuleto'), detail: L('One of your choice', 'Un seul, au choix', 'Uno a elegir') },
];
const SKILLS = [['Lightning Arrow', 'Martial Tempo', 'Scattershot'], ['Lightning Rod', 'Faster Projectiles'], ['Herald of Thunder', 'Concentrated Area']]
  .map(([name, ...supports], i) => ({ level: i + 1, name, supports }));
const CHAPTER = {
  zone: 'g1_12', title: L('The Altars', 'Les autels', 'Los altares'),
  short: L('Go to Freythorn, and break the altars there.', "Va à Freyépine, et brises-y les autels.", 'Ve a Freythorn y rompe allí los altares.'),
  long: L('Strangers raised altars in the village.', 'Des étrangers ont dressé des autels au village.', 'Unos extraños levantaron altares en el pueblo.'),
};

/**
 * L'instantane d'exemple, neuf a chaque appel. `town` : vu de la ville. Chaque texte porte les trois langues,
 * l'affichage choisit la sienne : `lang` peut etre omis (`exemple(true)`).
 */
export function exemple(lang, town) {
  const inTown = typeof lang === 'boolean' ? lang : !!town;
  return structuredClone({
    character: { name: 'Exile', class: 'Ranger', level: 12 },
    zone: inTown
      ? { id: 'g1_town', act: 1, level: null, names: L('Clearfell Encampment', 'Campement de la Clairière', 'Clearfell Encampment'), known: true }
      : { id: 'g1_12', act: 1, level: 11, names: L('Freythorn', 'Freyépine', 'Freythorn'), known: true },
    storyZone: 'g1_12', status: inTown ? 'equal' : 'above', town: inTown, tips: TIPS, skills: SKILLS,
    buildStep: { level: 12, skill: L('Herald of Thunder', 'Herald of Thunder', 'Herald of Thunder'), detail: L('New gem', 'Nouvelle gemme', 'Gema nueva'), skills: [SKILLS[2]], reached: true, index: 2, count: 9, undo: true },
    buildName: 'Ranger', buildPage: 'ninja',
    passive: { number: 10, due: 2, total: 97, name: 'Projectile Damage', kind: 's', stat: '10% increased Projectile Damage', next: [{ name: 'Attack Speed', kind: 's', stat: '3% increased Attack Speed' }] },
    ascend: { number: 1, total: 8, name: 'Endless Munitions', kind: 'n', stat: '+1 Projectile', offered: true, undo: false, due: 2 },
    advice: { code: 'survive', n: 2 },
    checks: { passives: { done: 9, total: 97 }, ascend: { done: 0, total: 8 }, steps: { done: 1, total: 9 }, quests: { done: 2, total: 24 }, lastQuest: null, lastHere: false },
    chapters: [CHAPTER], currentChapter: 0, sessionSeconds: 4330, sessionDeaths: 2, zoneDeaths: 2, logStatus: 'ok',
  });
}
