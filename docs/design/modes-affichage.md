# Modes d'affichage : densité, dépliage, préréglages

Modèle unique : **la densité décide de ce qui reste visible ; tout le reste est à un survol (aperçu) ou un clic (épinglé).** Le détail déplié est toujours le rendu « Étendu » de la section : un seul moteur `renderSec(nom, dens, line)`.

## 1. Densité par panneau (`dens`)

Classe `d-compact | d-normal | d-full` sur `body`. Exemple : personnage 4, Le Val rouge (zone 6), 3 morts dont 2 ici.

| Section | Compact | Normal | Étendu |
|---|---|---|---|
| zone | `lv`, `zlv`, `delta` coloré, sans nom : **`4 ▸ 6 −2`** | `lv` en médaillon, `name`, `(zlv)`, `delta` : **`④ Le Val rouge (6) −2`** | Normal + `statusText` ; 2e ligne : `sub` + barre d'écart 5 crans : **`Acte 1 · zone niv. 6  ▮▯▯▯▯ sous-niveau`** |
| miss | Icône + pastille pleine `perm` + pastille creuse `pick` : **`◆ 1 bonus +2`** | 1re astuce (bonus d'abord) `text → reward`, ellipse, `+N` : **`◆ Beira de la Meute… → +10 % froid +2`** | Toutes les astuces ; `detail` dessous (barre : 1re astuce + son `detail` en 2e ligne, `+N`) |
| build | Pastille `level` + `skill` : **`▲ 6 Cloche tempête`** ; atteint : fond accent **`▲ Prends Cloche…`** | + `detail` : **`▲ Niv. 6 : Cloche tempête + lie-la à Onde…`** | + 2e ligne : `detail` entier, **`dans 2 niveaux · palier 3/14`** |
| pts | Pastille `due` + ✓ : **`◎ 3 pts ✓`** ; à jour : icône seule grisée | `badge`, `label`, `name`, ↶ ✓ : **`◎ 3 à placer · Point 12/97 : Remorseless ↶ ✓`** | + `stat` dessous + 2 `next` |
| adv | Icône teintée (`tone`) + `short` : **`⚑ −2 niv.`**, **`☠ 2 ici`**, **`▲ +1`** | `text`, ellipse : **`⚑ 2 niveaux de retard : refais la zone…`** | `text` entier (panneau : retour à la ligne ; barre : 2 lignes) |
| lore | Icône seule, point accent si `fresh` : **`▤•`** | `title` : **`▤ Le campement`** | `title` + `short` + lien « Toute l'histoire » |
| time | `clock` + `n` : **`0:42 ☠3`** | **`0:42 · 3 morts`** | **`0:42 · 3 morts · 2 ici`** |

Couleurs de statut identiques partout : `--good` (avance), `--mid` (au niveau), `--bad` (retard, morts ≥ 2 ici). Jamais la couleur seule : le signe ou le chiffre l'accompagne.

## 2. Dépliage

| Geste | Effet | Délai |
|---|---|---|
| Survol | Aperçu : rendu Étendu de la section | ouvre à 250 ms, ferme 150 ms après la sortie |
| Clic | Épingle l'aperçu (liseré accent 2 px) ; reste ouvert souris partie | immédiat |
| Reclic, Échap, clic sur une autre section | Referme (une seule section épinglée par panneau) | immédiat |
| Glisser > 3 px | Déplace, n'ouvre rien | — |

- **Où** : en panneau, la section s'étend sur place, les autres se décalent. En barre, le détail s'accroche à la barre, aligné sur la section, largeur 16–26 em, 8 lignes max. Sens unique `dir` (`down`/`up`), le même que l'empilement des lignes et du panneau.
- L'épinglage n'est pas enregistré : pour du permanent, on passe en Étendu.
- En Étendu : pas d'aperçu (tout est déjà là) ; seul le récit garde son clic (histoire complète).
- Récit : le clic épingle comme les autres ; le lien « Toute l'histoire » est dans le détail.
- **Automatique** : dépliage `peek` secondes (défaut 6 ; 0 = jamais), puis repli. La souris dessus suspend le compte.

| Événement | Section dépliée | Condition |
|---|---|---|
| Nouvelle zone | miss | au moins un `perm` ; sinon simple surbrillance |
| Palier atteint | build | toujours |
| Niveau | pts | `due` > 0 |
| Mort | adv | le conseil vient de changer ; sinon ☠ clignote 1 fois |

Un seul dépliage automatique à la fois (priorité palier > bonus > conseil > points), jamais par-dessus une section épinglée ni pendant un glisser. Une nouvelle zone referme tout ce qui n'est pas épinglé.

## 3. Chasse aux pertes

| Règle | Compact | Normal | Étendu |
|---|---|---|---|
| Hauteur d'une ligne de barre (× texte) | 1,45 | 1,7 | 2,65 (2 lignes de texte) |
| **Barre à 15 px** (aujourd'hui 27 px) | **22 px** | **26 px** | **40 px** |
| Remplissage horizontal par section | 0,4 em (6 px) | 0,6 em (9 px) | 0,7 em (10 px) |
| Écart icône–texte | 0,3 em | 0,4 em | 0,45 em |
| Icône | 0,8 em (12 px) | 0,85 em | 0,9 em |
| Largeur d'une section | 22 px – 11 em | 4 – 18 em | 6 – 20 em |
| Panneau : remplissage vertical | 2 px | 4 px | 6 px |
| Panneau : hauteur d'une section d'une ligne | 23 px | 28 px | 32 px + titre 13 px |
| Languette de réglages | 8 px | 10 px | 10 px |
| Largeur typique de barre, 5 sections (estimation à mesurer) | ≈ 520 px | ≈ 880 px | ≈ 900 px |

- Séparateur : filet 1 px `--line`, sans marge propre. Cadre de fenêtre : 4 px, inchangé.
- **Section vide** : `adv` et `miss` sans contenu, `build` sans build → masquées (0 px). `pts` à jour et `lore` → icône seule grisée, 22 px. `zone` et `time` jamais vides.
- **Troncature** : ellipse `…` partout ; le défilement est supprimé (un texte qui bouge attire l'œil en combat). Une section tronquée se lit au survol.
- Ordre de cession quand la place manque : lore, adv, miss, build, pts ; zone et time ne cèdent jamais.
- Panneau : retour à la ligne en Normal et Étendu (3 lignes max puis ellipse) ; Compact : 1 ligne par section.
- Chiffres : `font-variant-numeric: tabular-nums` sur `lv`, `zlv`, `delta`, `clock`, pastilles ; `delta` sur 3 caractères fixes pour que la barre ne tressaute pas.
- Pastilles : hauteur 1,2 em, remplissage 0 0,4 em, texte 0,8 em. Boutons ↶ ✓ : 1,3 em de côté.
- Compact : le médaillon rond du niveau disparaît (chiffre gras seul).

## 4. Format panneau

- **Barre de titre supprimée** (24 px gagnés). À la place : bandeau de 6 px en surimpression, visible au survol après 150 ms, portant la roue des réglages ; il n'occupe aucune hauteur. Tout le panneau se déplace en glissant, comme la barre.
- Titres de section : aucun en Compact et Normal (l'icône suffit) ; en Étendu, titre 0,7 em en capitales, couleur `--dim`.
- Regroupement : `time` se loge à droite de la ligne `zone` quand les deux sont actives (une ligne gagnée). Filet seulement entre groupes : [zone, time] · [build, pts] · [miss, adv, lore] ; 2 px d'espace à l'intérieur d'un groupe.
- Colonnes : dès `pw` ≥ 34 em (510 px à 15 px), grille `repeat(auto-fit, minmax(17em, 1fr))` ; `zone` occupe toute la largeur.
- Poignées : droite, bas et coin, invisibles, 8 px, curseur seul ; double-clic = taille automatique. Les poignées de largeur par section disparaissent.

## 5. Préréglages

`applyPreset(settings, nom)` (fonction pure, nouveau `ui/js/presets.js`) écrit les réglages une fois ; rien n'est mémorisé. Le menu affiche 4 vignettes et « Annuler » pendant 10 s. Ordre commun : `['zone','miss','build','pts','adv','lore','time']`. Positions (`x`, `y`) remises à `null` ; `w` vidé.

| Préréglage | Panneau | mode | rows | dens | secs actives | Taille, ancrage |
|---|---|---|---|---|---|---|
| Discret | principal | line | 1 | compact | zone, miss, build, pts, adv | `lw` 0, centre-haut ; `panels: []` |
| Équilibré (défaut) | principal | line | 1 | normal | zone, miss, build, pts, adv | `lw` 0, centre-haut ; `panels: []` |
| Complet | principal | panel | 1 | full | les 7 | `pw` 420, `ph` 0, droite-milieu ; `panels: []` |
| Deux panneaux | principal | line | 1 | compact | zone, miss, adv | `lw` 0, centre-haut |
| | n° 1 | panel | 1 | normal | build, pts, time | `pw` 300, `ph` 0, droite-milieu |

## 6. À ajouter, à retirer

**vm** : `zone.zlv`, `zone.delta` (nombre signé ou `null`), `zone.act` ; `miss.perm`, `miss.pick` (compteurs) ; `build.in` (niveaux restants), `build.idx`, `build.total` ; `pts.short` (« 3 pts ») ; `adv.short`, `adv.tone` (`bad`/`mid`/`good`) ; `lore.title`, `lore.fresh` ; `time.n`, `time.here`.

**Journal → état** (côté Rust) : `zoneDeaths`, `buildStep.index`, `buildStep.count`.

**Réglages** : `dens` (par panneau, dans `PANEL_KEYS`, défaut `normal`), `dir` (par panneau), `peek` (commun). `LINE_RATIO` devient `{compact: 1.45, normal: 1.7, full: 2.65}`.

**À retirer** :

| Retiré | Remplacé par |
|---|---|
| `details`, `icons`, `autohide` | la densité |
| `pop` + `pdir` | `dir` |
| `hold` | `peek` |
| `scroll` et `marquee.js` | ellipse + survol |
| `w` (largeur par section) et la classe `mini` | la densité |
| `rows` 4 | 1 à 3 |
| barre de titre « Compagnon » | bandeau au survol |
| bascule Simple/Avancé | les préréglages en tête de menu |

## 7. Recette (texte 15 px, thème Reliquaire, échelle 100 %)

1. Barre Compact : hauteur ≤ 22 px ; Normal ≤ 26 px ; Étendu ≤ 40 px (hors cadre).
2. « Discret », 5 sections pleines : largeur ≤ 560 px.
3. Aucune section vide n'occupe plus de 22 px de large ; `adv` sans conseil occupe 0 px.
4. Entre le texte et le filet de séparation : ≤ 6 px en Compact, ≤ 9 px en Normal.
5. En Compact, chacune des 7 sections affiche au moins un chiffre ou une pastille quand elle a du contenu.
6. Passer de −2 à +1 ne change pas la largeur de la section zone (± 0 px).
7. Aucun texte ne défile ; tout texte coupé finit par « … ».
8. Survol 250 ms (± 50) : l'aperçu apparaît ; sortie : disparu en ≤ 200 ms.
9. Clic : l'aperçu reste, souris partie ; reclic ou Échap le ferme ; cliquer une 2e section ferme la 1re.
10. Glisser de 10 px sur une section : la fenêtre bouge, rien ne s'ouvre.
11. Entrée dans une zone avec bonus : miss se déplie puis se replie seule en 6 s (± 0,5) ; avec `peek` 0, rien ne se déplie.
12. Deux événements simultanés : un seul dépliage visible.
13. `dir: up` : détail et lignes supplémentaires au-dessus ; le bas de la fenêtre ne bouge pas (± 1 px).
14. Panneau au repos : aucune barre de titre ; le bandeau apparaît au survol sans changer la hauteur (± 0 px).
15. Panneau Compact, 7 sections pleines : hauteur ≤ 150 px ; section d'une ligne ≤ 23 px.
16. Panneau de 520 px : 2 colonnes ; de 500 px : 1 colonne.
17. Chaque préréglage s'applique en 1 clic et donne exactement le tableau du § 5 ; « Annuler » restitue l'état précédent à l'identique.
18. « Deux panneaux » : 2 fenêtres, aucune section en double.
19. Les boutons ↶ ✓ restent cliquables dans les 3 densités, cible ≥ 18 × 18 px.
20. Texte de 10 à 34 px : hauteur de barre = arrondi(texte × ratio) ± 1 px.
