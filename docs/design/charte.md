# Charte graphique — Compagnon PoE2

Direction : **pierre, fer forgé, or terni, étoffes anciennes, braises**. L'overlay doit ressembler à un objet du monde (un reliquaire, une plaque de fer, un feuillet enluminé), jamais à une fenêtre de bureau — et rester lisible en un coup d'œil pendant un combat.

- Ressources : `ui/public/art/` (inventaire et licences dans `ui/public/art/CREDITS.md`).
- Démonstration : `docs/design/planche.html` (servir le dépôt : `python -m http.server 1423`, puis `http://127.0.0.1:1423/docs/design/planche.html`). Le bloc CSS entre `RÉFÉRENCE` et `FIN RÉFÉRENCE` de cette page est l'implémentation de cette charte, vérifiée à l'écran : **le recopier plutôt que le réinventer**.
- Moteur visé : WebView2 (Chromium) et WebKit. Vérifié sous Chromium 156 : `color-mix()` et `-webkit-mask-box-image` fonctionnent ; `mask-border` sans préfixe **ne fonctionne pas** (garder les deux déclarations).

Trois règles passent avant tout le reste :
1. **Le texte gagne toujours.** Texte courant ≥ 7:1 sur le pire point du fond ; sous-texte ≥ 7:1 ; couleurs d'état et d'accent ≥ 4,5:1.
2. **L'ornement ne coûte pas de place.** Format ligne : zéro pixel pour le décor. Format panneau : le cadre se pose *par-dessus* la marge, il ne l'agrandit pas de plus de 16 px.
3. **Un état ne se dit jamais par la seule couleur** : toujours un pictogramme (⚠, ●) ou un mot.

---

## 1. Les six thèmes

Clés inchangées (`data-theme`) : `reliquaire` (défaut), `givre`, `vaal`, `sobre`, `wraeclast`, `exile`.
« Surface » = fond des éléments posés (onglet actif, carte, champ) ; « Bord » = filet du cadre. Les deux se **dérivent** (§ 5) — les valeurs ci-dessous sont le résultat attendu avec les couleurs du thème.

| | reliquaire | givre | vaal | sobre | wraeclast | exile |
|---|---|---|---|---|---|---|
| Fond `--t-fond` | `#120c08` | `#0a121c` | `#140506` | `#0c0c0c` | `#0e0b08` | `#101114` |
| Surface | `#1e1510` | `#132030` | `#230b0d` | `#171717` | `#1a140d` | `#1a1c20` |
| Bord | `#6b5230` | `#3d5f7d` | `#7a2e24` | `#4a4a4a` | `#6b5637` | `#5a5140` |
| Texte `--text` | `#f3ead9` | `#eaf3fa` | `#f6e9dc` | `#ffffff` | `#dcd5c6` | `#e4ded1` |
| Texte secondaire `--dim` | `#b9a98f` | `#9db3c6` | `#c4a898` | `#b4b4b4` | `#b0a793` | `#b0aa9c` |
| Accent `--t-accent` | `#e0b86c` | `#7fe0f2` | `#f0604a` | `#ffffff` | `#b89f79` | `#cdb27a` |
| Sur accent `--on-accent` | `#140d06` | `#04121a` | `#1a0503` | `#000000` | `#0a0806` | `#0c0b09` |
| Bon `--good` | `#9fd08a` | `#7ff2b8` | `#c9d27a` | `#5fd97a` | `#4ae63a` | `#6fcf6a` |
| Mauvais `--bad` | `#ff7a66` | `#ff8aa0` | `#ff9d8a` | `#ff7373` | `#f0624f` | `#f27563` |
| Alerte `--mid` | `#f2b84e` | `#ffd27a` | `#f2b84e` | `#ffd24a` | `#ffff77` | `#ffe36e` |
| **Fond conseillé** | `cuir` | `ardoise` | `damas-cramoisi` | aucun | `muraille` | `obsidienne` |
| Fonds de rechange | `parchemin`, `bois-noirci` | `fer`, `obsidienne` | `brocart`, `fer-rouille` | `fer` | `pierre`, `fer-rouille` | `pierre`, `damas` |
| Voile sur la texture | 38 % | 42 % | 30 % | — | 40 % | 30 % |
| **Cadre conseillé** (panneau) | `cadre-gothique` | `cadre-tresse` | `cadre-rinceaux` | aucun | `cadre-fer-forge` | `cadre-volute` |
| **Séparateur** | `separateur-flamme` | `filet-volute` | `separateur-lances` | filet 1 px | `separateur-acanthe` | `filet-volute` |
| **Puce** | `feuille-aldine` | losange | losange | point | `rosace-fer` | losange |
| **Cul-de-lampe** | `cul-de-lampe-lierre` | `cul-de-lampe-entrelacs` | `cul-de-lampe-entrelacs` | aucun | `penture` | `fronton` |
| Rayon `--radius` | 3 px | 2 px | 0 | 4 px | 0 | 2 px |

Contrastes mesurés (WCAG) sur le **pire point** du fond — le 99ᵉ centile de luminance de la texture conseillée après voile, ou la surface si elle est plus claire :

| | texte | secondaire | accent | bon | mauvais | alerte |
|---|---|---|---|---|---|---|
| reliquaire | 13,9 | 7,2 | 8,9 | 9,4 | 6,5 | 9,3 |
| givre | 14,5 | 7,5 | 10,8 | 11,9 | 7,3 | 11,5 |
| vaal | 14,5 | 7,7 | 5,3 | 10,7 | 8,6 | 9,7 |
| sobre | 17,9 | 8,6 | 17,9 | 10,0 | 6,8 | 12,4 |
| wraeclast | 11,4 | 7,0 | 6,6 | 10,0 | 5,2 | 15,7 |
| exile | 12,4 | 7,2 | 8,1 | 8,6 | 5,9 | 13,0 |

Écarts voulus par rapport à `overlay.css` actuel (à reporter) :
- `--dim` de wraeclast (`#7f7f7f`, 4,6:1) et d'exile (`#8b8679`) sont trop sombres → `#b0a793` et `#b0aa9c`.
- `--bad` de wraeclast (`#d20000`) ne fait que 2,6:1 sur le fond → `#f0624f`. Le rouge exact du jeu reste disponible pour les aplats, pas pour du texte.
- vaal : l'accent et « mauvais » sont deux rouges. L'accent passe à `#f0604a`, « mauvais » à `#ff9d8a`, et **le statut mauvais est toujours une étiquette encadrée** (§ 4.4) dans tous les thèmes.
- `.sec .due` et `.ptok:hover` écrivent `#14100b` en dur : utiliser `var(--on-accent)`.

Le thème **sobre** est la sortie de secours : ni texture, ni cadre, ni ornement, ni Cinzel. Il ne doit jamais hériter d'un décor.

---

## 2. Typographie

Polices embarquées (`ui/public/art/polices/polices.css`, 262 Ko de WOFF2 au total) : plus aucune dépendance à une police installée. Aujourd'hui « Sora » et « Cinzel » sont nommées dans le CSS mais ne sont pas fournies : l'interface s'affiche en réalité en Segoe UI.

| Rôle | Famille | Taille | Graisse | Interlettrage | Autres |
|---|---|---|---|---|---|
| Titre de section, barre de titre du panneau, `h4` des réglages | Cinzel | 10,5 px fixe | 600 | 0,14 em (0,16 em dans la barre de titre) | capitales, couleur accent à 88 % |
| Nom de zone (panneau) | Cinzel | 1,2 em | 700 | 0,02 em | interligne 1,15 |
| Nom de zone (ligne) | Source Sans 3 | 1 em | 700 | 0,005 em | Cinzel est trop large pour la barre |
| Valeur principale (`b`, niveau, nom de compétence) | Source Sans 3 | 1 em | 700 | 0,005 em | couleur accent, chiffres tabulaires |
| Pastille de niveau | Cinzel | 0,9 em | 700 | 0 | |
| Texte courant | Source Sans 3 | `--fs` : 13 px compact, 15 px normal, 16 px maximum | **500** | 0,005 em | interligne 1,3 |
| Sous-texte (`small`, `.zsub`) | Source Sans 3 | 0,82 em, **jamais sous 11 px** | 400 | 0 | interligne 1,35, couleur `--dim` |
| Récit (citation d'histoire) | Spectral italique | 0,95 em | 400 | 0 | interligne 1,5 ; facultatif |
| Réglages : libellé | Source Sans 3 | 13,5 px | 500 | 0 | aide : 11,5 px / 400 |

Règles :
- `font-variant-numeric: tabular-nums lining-nums` sur toute la fenêtre : les compteurs ne dansent pas.
- Graisse 500 pour le texte courant (et non 400) : un texte clair sur fond sombre texturé s'amincit à l'œil.
- Cinzel n'a que des capitales : toujours `text-transform:uppercase`, pour que le repli ait la même allure.
- Jamais de Cinzel sous 10 px, jamais de phrase entière en Cinzel, jamais d'italique synthétique.

Piles de repli :
```css
--title:"Cinzel","Palatino Linotype","Book Antiqua",Georgia,serif;
--ui:"Source Sans 3","Texte repli","Segoe UI Variable Text","Segoe UI",system-ui,sans-serif;
--recit:"Spectral","Palatino Linotype",Georgia,serif;
```
« Texte repli » est déclaré dans `polices.css` : Segoe UI réduite à `size-adjust:93%`. Mesuré : une ligne de 626 px en Source Sans 3 fait 683 px en Segoe UI brute et 626 px avec le repli — si la police ne charge pas, rien ne déborde et rien ne se recalcule. `font-display:swap` partout.

Thèmes `wraeclast` et `exile` : Fontin reste prioritaire **si elle est installée** (`"Fontin SC"` en tête des deux piles). Sinon, ne pas garder `font-variant-caps:small-caps` : de fausses petites capitales à 13 px sont illisibles. Le script teste `document.fonts.check('12px "Fontin SC"')` et pose une classe `fontin` ; sans elle, ces deux thèmes utilisent les piles ci-dessus avec `--caps:normal`.

---

## 3. Le cadre de la fenêtre

### 3.1 Empilement (du fond vers l'avant)

1. **Couleur** : `linear-gradient(180deg, var(--bg1), var(--bg2))`.
2. **Texture** : `.bgl::before{background:var(--tex) 0 0/512px auto}` — tuile répétée, **jamais `cover`**, jamais étirée. Aucun filtre CSS : les images sont déjà assombries et désaturées.
3. **Voile + vignette + ombre intérieure** : `.bgl::after`
   ```css
   background:radial-gradient(120% 90% at 50% 0%,transparent 55%,rgba(0,0,0,.42)),
              linear-gradient(var(--voile),var(--voile));
   box-shadow:inset 0 0 0 1px rgba(0,0,0,.65),
              inset 0 1px 0 1px color-mix(in srgb,var(--accent) 10%,transparent),
              inset 0 0 22px rgba(0,0,0,.55);
   ```
   `--voile` = couleur de fenêtre à l'opacité du thème (30 à 42 %, tableau § 1). Réglages : 55 %. Plafond 60 % (au-delà la texture ne sert plus à rien), plancher 25 %.
4. **Contenu** (`z-index:2`).
5. **Cadre ornemental** (`.win::after`, `z-index:8`, `pointer-events:none`) — panneau seulement.

Filet extérieur, commun aux deux formats — trois anneaux, 3 px en tout :
```css
box-shadow:0 0 0 1px #000, 0 0 0 2px var(--bord), 0 0 0 3px rgba(0,0,0,.75);
```
La fenêtre native ne laisse que **4 px** autour du compagnon (`#desk{padding:4px}`) : aucune ombre portée ni lueur extérieure de plus de 4 px, elle serait coupée net.

Coins : `border-radius` du thème, de 0 à 4 px. Jamais plus : un coin rond de 10 px fait « application », pas « objet forgé » (givre passe de 10 px à 2 px).

### 3.2 Appliquer un cadre

Méthode de référence — **masque à 9 tranches teinté par le métal dérivé de l'accent**, donc recoloré tout seul quand l'utilisateur change d'accent :
```css
.win.pan::after{content:"";position:absolute;inset:0;z-index:8;pointer-events:none;border-radius:inherit;
  background:linear-gradient(135deg,var(--metal-hi),var(--metal) 30%,var(--metal-lo) 62%,var(--metal-hi));
  -webkit-mask-box-image:var(--cadre) var(--cadre-slice) / var(--cadre-w) var(--cadre-rep);
  mask-border:var(--cadre) var(--cadre-slice) / var(--cadre-w) var(--cadre-rep);
  filter:drop-shadow(0 1px 0 rgba(0,0,0,.85)) drop-shadow(0 0 2px rgba(0,0,0,.6))}
```
Méthode de rechange — **`border-image` direct** avec la version `-or.svg` (or terni fixe, non recolorable) :
```css
border:var(--cadre-w) solid transparent;
border-image-source:url(art/cadres/cadre-gothique-or.svg);
border-image-slice:120; border-image-width:50px; border-image-repeat:stretch;
```

Valeurs exactes par cadre (les tranches sont en pixels de l'image, sans unité) :

| Cadre | Taille | `slice` | `width` | `repeat` | Marge du contenu | Caractère |
|---|---|---|---|---|---|---|
| `cadre-gothique.svg` | 255×255 | `120` | `50px` | `stretch` | 13 px | double filet, carré d'angle, écoinçons ajourés |
| `cadre-volute.svg` | 255×255 | `120` | `60px` | `stretch` | 11 px | filet d'un cheveu, coins à volutes gravées |
| `cadre-rinceaux.svg` | 240×240 | `38` | `14px` | `round` | 16 px | frise d'enroulements continue |
| `cadre-tresse.svg` | 240×240 | `44` | `11px` | `round` | 12 px | tresse à quatre brins |
| `cadre-enluminure.svg` | 240×240 | `42` | `17px` | `round` | 19 px | bande d'entrelacs pleine, la plus riche |
| `cadre-fer-forge.svg` | 240×315 | `100 86 100 86` | `48px 41px` | `stretch` | 14 px | double tringle, volutes de ferronnerie aux angles |

- Garder le rapport `width / slice` du tableau si l'on change d'échelle (gothique : 0,42 ; tresse : 0,25). Bornes : gothique 44–60 px, volute 52–72 px, rinceaux 12–18 px, tresse 9–14 px, enluminure 15–22 px.
- **Ne pas descendre sous les `slice` indiqués** pour tresse (44) et enluminure (42) : à 40 et 38, le bord du motif mord sur la tranche centrale, et le masque dessine un quadrillage parasite sur tout le panneau (vu et corrigé sur la planche).
- `stretch` pour les cadres dont les côtés sont des filets droits ; `round` pour les frises. Jamais `repeat` (motif coupé aux angles).
- Les cadres à grands coins (gothique, volute, fer forgé) débordent sur le contenu dans les quatre angles (jusqu'à 34 px) : ne rien mettre de cliquable ni de texte dans un carré de 36 px à chaque coin. La barre de titre centrée et le cul-de-lampe respectent déjà cette règle ; la roue des réglages se place à 16 px du bord droit, hors de l'écoinçon, ou passe dans la barre de titre.
- Les coins seuls (`coin-gothique`, `coin-volute`, `coin-vigne`, `coin-acanthe`, tous dessinés pour l'angle **haut-gauche**) se posent en `position:absolute` de 28 à 48 px et se retournent par `transform:scaleX(-1)` / `scaleY(-1)`. Usage : bulle d'histoire, écran « À propos », tutoriel.
- `cadre-enluminure` est réservé aux moments rares (bulle d'histoire, annonce de niveau) : en permanence, il écrase le contenu.

### 3.3 Format ligne : pas de cadre à coins

La barre fait 23 à 29 px de haut (`--fs` × 1,8). Un coin de 50 px n'y entre pas, une frise de 14 px en mangerait la moitié. **Format ligne = le filet à trois anneaux, la texture, le voile, rien d'autre.** `--cadre` est ignoré. Le décor de la barre tient dans ses séparateurs (§ 4.1) et sa languette.

### 3.4 Opacité réglable

Quand l'utilisateur baisse l'opacité (`--alpha`), le contraste n'est plus garanti par le fond. Sous **0,85**, poser la classe `halo` :
```css
text-shadow:0 1px 1px #000, 0 0 3px #000, 0 0 7px rgba(0,0,0,.85);
```
Remplace la règle actuelle `body.tex .secs{text-shadow…}` : la texture seule n'a plus besoin de halo (contraste ≥ 9,4:1 même sans voile, voir § 6), l'opacité si. Le cadre et les filets ne suivent pas `--alpha` : ils restent pleins.

---

## 4. Séparateurs, titres, puces

### 4.1 Entre deux sections de la barre
Un filet de 1 px qui s'efface en haut et en bas, plus un losange de 5 px à mi-hauteur :
```css
.sec+.sec::before{content:"";position:absolute;left:0;top:14%;bottom:14%;width:1px;
  background:linear-gradient(transparent,var(--line) 25%,var(--line) 75%,transparent)}
.sec+.sec::after{content:"";position:absolute;left:-2.5px;top:50%;width:5px;height:5px;margin-top:-2.5px;
  background:var(--bord);transform:rotate(45deg);box-shadow:0 0 0 1px rgba(0,0,0,.7)}
```
Remplace `border-left:1px solid var(--line)`. Coût en largeur : zéro.

### 4.2 Entre deux blocs du panneau
- Entre sections ordinaires : **rien** qu'un espace (0,42 em de marge interne). Les titres de section font la séparation ; supprimer `border-top:1px solid var(--line)` à chaque ligne.
- Une seule fois par panneau, sous le bloc de zone : le **séparateur orné** du thème, 150 px de large, centré, teinté `linear-gradient(90deg,var(--metal-lo),var(--metal-hi) 50%,var(--metal-lo))` par masque, avec `drop-shadow(0 1px 0 rgba(0,0,0,.8))`. Hauteur = 150 px ÷ rapport du dessin (flamme 4,97 · lances 6,24 · acanthe 6,78 · filet à volute 23,1).
- En bas du panneau, en mode étendu seulement : le **cul-de-lampe**, 120×28 px, même teinte.
- Mode compact : ni séparateur orné ni cul-de-lampe (gain : 44 px de haut).

### 4.3 Titre de section
`[puce 11 px] TITRE EN CINZEL [filet qui s'efface vers la droite]`
```css
.titre{display:flex;align-items:center;gap:.7em;margin:.5em .9em .1em;
  color:color-mix(in srgb,var(--accent) 88%,var(--text));
  font:600 10.5px/1 var(--title);letter-spacing:.14em;text-transform:uppercase}
.titre::after{content:"";flex:1;height:1px;background:linear-gradient(90deg,var(--line),transparent)}
```
La barre de titre du panneau (`.pbar`) suit le même dessin, centrée, entre deux filets symétriques, 26 px de haut, sans fond plein.

### 4.4 Puces, pictogrammes, états
- Puce = ornement en masque, **0,8 em**, couleur accent. Seuls trois dessins tiennent à cette taille : `feuille-aldine`, `rosace-fer`, et le losange CSS (carré de 0,42 em tourné de 45°). Les fleurons larges (`fleuron-tulipe`, `fleuron-lys`) deviennent une tache sous 40 px de large : les garder pour les en-têtes et l'écran « À propos ».
- Pictogrammes de section (`.ic`) : 0,9 em, couleur accent, trait plein. Un seul style dans toute l'application.
- États : pastille ● + texte, 0,86 em, graisse 600. **Mauvais** est en plus une étiquette :
  ```css
  .st.low{color:var(--bad);padding:.08em .45em;border-radius:2px;
    background:color-mix(in srgb,var(--bad) 15%,transparent);
    box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--bad) 50%,transparent)}
  ```
- Dans le panneau, l'état de zone va **sous** le nom de zone, pas à droite : à 420 px de large il fait revenir le nom à la ligne.
- Tout ornement se teinte par masque (`-webkit-mask` + `mask`, `center/contain no-repeat`) ; ne jamais charger un SVG en `<img>` noir sur fond sombre.

### 4.5 Densités
| | Compact | Normal | Étendu |
|---|---|---|---|
| Format | ligne | ligne ou panneau | panneau |
| `--fs` | 13 px | 15 px | 15 px |
| Hauteur de barre | 23 px | 27 px | — |
| Sous-textes | masqués | visibles dans le panneau | visibles |
| Titres de section | — | visibles | visibles |
| Séparateur orné, cul-de-lampe, récit | non | non | oui |
| Cadre ornemental | non | oui | oui |

---

## 5. Couleur d'accent et couleur de fenêtre de l'utilisateur

Le thème fournit deux sources, `--t-accent` et `--t-fond`. Les réglages de l'utilisateur posent **seulement** `--accent-user` et/ou `--win-user` sur `.win` (et les retirent quand le réglage est vide). Tout le reste se calcule :

```css
.win{
  --accent:var(--accent-user,var(--t-accent));
  --win:var(--win-user,var(--t-fond));
  --bg1:color-mix(in oklab,var(--win) 92%,white);      /* haut du dégradé */
  --bg2:color-mix(in oklab,var(--win) 70%,black);      /* bas du dégradé */
  --surface:color-mix(in oklab,var(--win) 88%,white);  /* cartes, champs, onglet actif */
  --line:color-mix(in srgb,var(--accent) 24%,transparent);  /* filets intérieurs */
  --soft:color-mix(in srgb,var(--accent) 14%,transparent);  /* surbrillance, languette */
  --bord:color-mix(in oklab,var(--accent) 45%,var(--win));  /* filet du cadre */
  --metal-hi:color-mix(in oklab,var(--accent) 72%,white);   /* reflet du cadre */
  --metal:color-mix(in oklab,var(--accent) 82%,black);
  --metal-lo:color-mix(in oklab,var(--accent) 40%,black);   /* creux du cadre */
  --voile:color-mix(in srgb,var(--win) var(--tex-voile),transparent);
}
```

- Plus aucune couleur dérivée écrite en dur dans un thème (`--line`, `--soft`, `--glow`, `--frame` disparaissent des blocs de thème) : c'est ce qui rend la combinaison automatique. Vérifié sur la planche : reliquaire + accent vert, vaal + accent or, givre + accent violet et fenêtre prune restent cohérents, cadre compris.
- `--on-accent` ne se dérive pas en CSS : le script le pose avec `isLight()` de `bg.js` (`#140d06` si l'accent est clair, `#ffffff` sinon).
- **Garde-fous à appliquer dans le script quand l'utilisateur choisit** :
  - accent : contraste ≥ 4,5:1 avec `--win`, sinon l'éclaircir par pas de 8 % vers le blanc jusqu'à y arriver ;
  - fenêtre : luminance relative ≤ 0,08 pour garder texture et cadre. Au-delà, la fenêtre est « claire » : texture coupée (`--tex:none`), cadre conservé, `--text:#17130d`, `--dim:#4d463a` — c'est le comportement actuel de `plainVars()`, à conserver.
- `--good`, `--bad`, `--mid` ne suivent jamais l'accent.
- La couleur de fenêtre teinte la texture par le voile, pas par un mode de fusion : `mix-blend-mode` sur une fenêtre transparente posée sur le jeu donne des résultats imprévisibles.
- L'option « couleurs du jeu » (`body.gamecolors`) ne touche que `--c-perm`, `--c-pick`, `--c-skill`, comme aujourd'hui.

---

## 6. Les fonds

Douze tuiles dans `art/fonds/`, toutes sombres et calmes (luminance moyenne 24 à 47 sur 255, écart-type ≈ 7), raccordables, à répéter à `background-size:512px`.

| Fichier | Matière | Contraste du texte `#f3ead9` au pire point, sans voile | Avec voile 45 % |
|---|---|---|---|
| `pierre` | pierre de taille appareillée | 10,9 | 13,6 |
| `ardoise` | dallage d'ardoise irrégulier | 11,6 | 13,8 |
| `obsidienne` | roche noire veinée | 12,2 | 14,3 |
| `muraille` | mur de moellons | 11,5 | 13,8 |
| `cuir` | cuir patiné, une couture | 11,6 | 13,9 |
| `parchemin` | vélin brun | 9,4 | 12,6 |
| `fer` | tôle de fer piquée | 11,5 | 13,8 |
| `fer-rouille` | fer rouillé | 10,5 | 13,3 |
| `bois-noirci` | planches peintes en noir | 11,6 | 13,9 |
| `damas` | damas de soie, XVIe s. (The Met) | 11,7 | 13,9 |
| `damas-cramoisi` | damas cramoisi, v. 1600 (The Met) | 12,2 | 14,3 |
| `brocart` | velours broché de fil d'or, XVIe s. (The Met) | 11,5 | 13,8 |

- Toute texture ajoutée plus tard doit passer le même test : 99ᵉ centile de luminance ≤ `#454545`, écart-type ≤ 9.
- Les cinq photos actuelles de `ui/public/fonds/` (boiserie, ferronnerie, stalle, remplage, frise) sont des vues d'architecture en `cover` : sujet reconnaissable, forts contrastes, et licence CC BY-SA. À retirer du choix par défaut au profit des tuiles ; au minimum les garder derrière un voile de 60 %.
- Les reliefs SVG de `bg.js` (pierre, gothique, damas, fer) peuvent rester comme option « dessinée », avec le même voile.

---

## 7. La fenêtre des réglages

Même famille, un ton plus calme : c'est un outil, on y lit et on y clique longtemps.

- **Mêmes jetons** que la fenêtre du thème en cours (`data-theme` posé aussi sur `.menu`, mêmes dérivées § 5). Plus aucune couleur en dur dans `popup.css` (`#e0b86c`, `#3a3128`, `#15100b`, `#8f8474`… → `var(--accent)`, `var(--bord)`, `var(--win)`, `var(--dim)`).
- Fond : la texture du thème avec le **voile porté à 55 %** (sobre : uni).
- Cadre : celui du thème, à la **borne basse** de sa largeur (gothique 44 px, volute 52 px, fer forgé `44px 38px`, rinceaux 12 px, tresse 9 à 11 px). Marge intérieure de la fenêtre : 9 px ; barre de titre de 36 px avec 20 px de marge latérale, pour que rien de cliquable ne tombe sous un écoinçon.
- Barre de titre : 36 px, `feuille-aldine` 16 px en accent + titre Cinzel 700 / 12 px / 0,14 em, capitales, fond `linear-gradient(180deg,var(--soft),transparent)`, filet bas `var(--line)`.
- Onglets : Source Sans 3 600 / 12 px ; actif = texte accent + soulignement 2 px accent + voile `--soft` montant. Pas de Cinzel dans les onglets (sept onglets ne tiendraient pas sur 456 px).
- `h4` : exactement le titre de section du § 4.3, sans puce.
- Libellé 13,5 px / 500 ; aide 11,5 px / 400 en `--dim` ; hauteur de ligne minimale 30 px ; cible cliquable ≥ 28×28 px.
- Interrupteur : 32×18 px ; éteint = `color-mix(in oklab,var(--win) 70%,white)` + bouton `--dim` ; allumé = fond accent + bouton `--on-accent`.
- Boutons segmentés et cartes de thème : bord `--bord` ou `--line`, rayon 4 px, sélection = fond accent / texte `--on-accent` (segments) ou bord accent (cartes).
- Champs : fond `color-mix(in oklab,var(--win) 70%,black)`, bord `--bord`, focus = bord accent.
- Rayon général 6 px au plus (10 px aujourd'hui).
- Bulle d'histoire (`.story`) : fond `parchemin` voilé à 35 %, texte Spectral 14,5 px / 1,55, titre Cinzel 600 / 17 px, quatre `coin-vigne` de 40 px — ou `cadre-enluminure` (17 px). C'est le seul endroit où le décor passe devant la densité.
- Info-bulle (`.pop`) : pas de texture, pas de cadre ; fond `--surface`, filet à trois anneaux, 13,5 px.

---

## 8. À ne pas faire

1. **Texte sur image non maîtrisée** : photo en `cover`, texture claire ou contrastée, sujet reconnaissable derrière des mots.
2. **Compenser un mauvais fond par un gros halo** : le halo sert à l'opacité réduite, pas à sauver une texture trop bavarde.
3. **Cadre orné sur la barre**, ou cadre qui agrandit la fenêtre : un overlay cache le jeu, chaque pixel se paie. Seule exception, choisie par le joueur : le cadre « Artistique ». Ses ornements dépassent dans une marge transparente que les clics traversent, et gardent toujours la taille choisie ; la place du panneau reste celle de son intérieur.
4. **`cover` ou étirement d'une tuile** : la matière change d'échelle avec la fenêtre et devient floue.
5. **Lueurs, néons, ombres portées larges, dégradés arc-en-ciel**, coins ronds de plus de 4 px : cela fait « appli », pas « objet ».
6. **Or pur (`#ffd700`) ou blanc pur sur un thème chaud** : l'or est terni (`#e0b86c`), le blanc est cassé (`#f3ead9`).
7. **Plus d'une couleur d'accent à l'écran**, ou l'accent utilisé pour un état : bon / mauvais / alerte ont leurs propres couleurs, fixes.
8. **Dire un état par la couleur seule**, ou écrire en rouge sombre (`#d20000`) sur du noir.
9. **Cinzel pour des phrases**, capitales pour du texte courant, fausses petites capitales, texte sous 11 px, graisse 400 sur texture.
10. **Un ornement partout** : un séparateur orné par panneau, un cul-de-lampe, une puce par ligne. Deux frises qui se touchent s'annulent.
11. **Ornement en dessous de sa taille** : volutes sous 52 px, fleurons larges sous 40 px, frises sous 9 px — ce n'est plus un dessin, c'est du bruit.
12. **Animation permanente** sous du texte (braises, respiration du fond) à pleine intensité : ≤ 0,35 d'opacité, coupée par `prefers-reduced-motion` et par le mode compact.
13. **Couleurs écrites en dur** dans une règle : tout passe par les jetons, sinon le réglage d'accent casse la moitié de l'écran.
14. **Ressource sans ligne dans `CREDITS.md`**, image tirée du jeu, capture d'écran, logo : rien n'entre dans `art/` sans licence CC0 / domaine public / OFL vérifiée sur la page source.

---

## 9. Pour l'intégrateur, dans l'ordre

1. Lier `art/polices/polices.css` dans `overlay.html` et `popup.html` ; remplacer les piles `--ui` / `--title`.
2. Remplacer les blocs de thème par les jetons du § 1 et ajouter les dérivées du § 5 ; supprimer `--line`, `--soft`, `--frame`, `--glow` des thèmes.
3. Passer `.bgl::before` en tuile de 512 px, ajouter le voile dans `.bgl::after`, retirer le `filter` de `body.photo`.
4. Ajouter `PHOTOS`/`TEX` pour les douze tuiles (`art/fonds/*.webp`) dans `bg.js`.
5. Ajouter le cadre `.win::after` au format panneau, les séparateurs, les titres, l'étiquette d'état.
6. Reporter les mêmes jetons dans `popup.css`.
7. Recopier le paragraphe « Texte court » de `art/CREDITS.md` dans `data/CREDITS.md` (c'est ce fichier que lit la commande `credits`).
