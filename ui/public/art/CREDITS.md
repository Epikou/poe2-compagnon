# Crédits des ressources graphiques — `ui/public/art/`

Toutes les ressources de ce dossier sont **CC0 / domaine public** (images) ou sous **SIL Open Font License 1.1** (polices), **à l'exception des icônes de classe du dossier `classes/`** (© Grinding Gear Games, voir plus bas) **et de la police Fontin** (© Jos Buivenga, embarquée avec sa permission, voir « Polices »).
Aucune n'exige d'attribution ; elle est donnée ici par correction et pour la traçabilité.
Hors `classes/`, rien ne vient de Path of Exile, de Grinding Gear Games ni d'un autre jeu.

Licences vérifiées le 18 décembre 2026 :
- Poly Haven — page de licence du site : tous les contenus sont CC0 1.0 — https://polyhaven.com/license
- The Metropolitan Museum of Art, Open Access — chaque notice porte `isPublicDomain: true` dans l'API officielle (CC0 1.0) — https://www.metmuseum.org/hubs/open-access
- Openclipart — chaque page de détail porte le lien CC0 1.0 (« Public Domain ») — https://openclipart.org/share
- Google Fonts — fichier `OFL.txt` de chaque famille, recopié dans `polices/`

## Fonds — `fonds/`

Traitement commun (Python + Pillow) : redimensionnement, désaturation partielle, assombrissement (luminance moyenne ≈ 24–47 / 255), contraste réduit (écart-type ≈ 7), export WebP qualité 84. Les tuiles Poly Haven restent raccordables ; elles font 768 px et s'affichent à 512 px (`background-size:512px`).

| Fichier | Auteur | Œuvre | Page source | Licence | Modifications |
|---|---|---|---|---|---|
| `pierre.webp` | Rob Tuytel (Poly Haven) | Marble 01 (carte diffuse 1K) | https://polyhaven.com/a/marble_01 | CC0 1.0 | 768 px, saturation ×0,35, assombri (moy. 36) |
| `ardoise.webp` | Dimitrios Savva (Poly Haven) | Slate Floor 02 (carte diffuse 1K) | https://polyhaven.com/a/slate_floor_02 | CC0 1.0 | 768 px, saturation ×0,25, assombri (moy. 31) |
| `obsidienne.webp` | Amal Kumar (Poly Haven) | Dark Rock (carte diffuse 1K) | https://polyhaven.com/a/dark_rock | CC0 1.0 | 768 px, saturation ×0,5, assombri (moy. 24) |
| `muraille.webp` | Rob Tuytel (Poly Haven) | Castle Wall Slates (carte diffuse 1K) | https://polyhaven.com/a/castle_wall_slates | CC0 1.0 | 768 px, saturation ×0,3, assombri (moy. 31) |
| `cuir.webp` | Rob Tuytel (Poly Haven) | Fabric Leather 02 (carte diffuse 1K) | https://polyhaven.com/a/fabric_leather_02 | CC0 1.0 | 768 px, saturation ×0,55, assombri (moy. 34) |
| `parchemin.webp` | Rob Tuytel (Poly Haven) | Medieval Wall 01 (carte diffuse 1K) — un enduit ancien, employé ici comme vélin sombre | https://polyhaven.com/a/medieval_wall_01 | CC0 1.0 | 768 px, teinte réchauffée (R ×1,16, B ×0,74), assombri (moy. 47) |
| `fer.webp` | Amal Kumar (Poly Haven) | Rusty Metal 04 (carte diffuse 1K) | https://polyhaven.com/a/rusty_metal_04 | CC0 1.0 | 768 px, saturation ×0,3, assombri (moy. 30) |
| `fer-rouille.webp` | Dimitrios Savva, Rico Cilliers (Poly Haven) | Rust Coarse 01 (carte diffuse 1K) | https://polyhaven.com/a/rust_coarse_01 | CC0 1.0 | 768 px, saturation ×0,6, assombri (moy. 34) |
| `bois-noirci.webp` | Dimitrios Savva (Poly Haven) | Black Painted Planks (carte diffuse 1K) | https://polyhaven.com/a/black_painted_planks | CC0 1.0 | 768 px, saturation ×0,5, assombri (moy. 26) |
| `damas.webp` | Tisserand anonyme, première moitié du XVIe siècle (photo : The Met) | Fragment of damask with marriage emblems, soie — inv. 46.156.116, objet 227205 | https://www.metmuseum.org/art/collection/search/227205 | CC0 1.0 (Met Open Access) | recadrage d'un demi-motif, mise en miroir 2×2 pour le raccord, 512×1160 px, flou 0,4 px, saturation ×0,5, assombri (moy. 32) |
| `damas-cramoisi.webp` | Tisserand anonyme, vers 1600 (photo : The Met) | Crimson Silk Damask, soie — inv. 09.50.2759, objet 217363 | https://www.metmuseum.org/art/collection/search/217363 | CC0 1.0 (Met Open Access) | recadrage de la moitié haute, miroir 2×2, 512×506 px, flou 0,3 px, saturation ×0,75, assombri (moy. 30) |
| `brocart.webp` | Tisserand anonyme, début du XVIe siècle (photo : The Met) | Panel of velvet, soie et fil métallique — inv. 53.157, objet 201587 | https://www.metmuseum.org/art/collection/search/201587 | CC0 1.0 (Met Open Access) | recadrage, miroir 2×2, 512×932 px, flou 0,3 px, saturation ×0,7, assombri (moy. 30) |

## Cadres et coins — `cadres/`

Traitement commun : SVG d'origine nettoyé (métadonnées et vues d'éditeur retirées), recadré sur le dessin par `viewBox`, taille intrinsèque fixée (`width`/`height`) pour que `border-image-slice` soit en pixels. Chaque fichier existe en deux versions : `nom.svg` (noir, à utiliser en masque et à teinter en CSS) et `nom-or.svg` (dégradé or terni #e9cf8f → #c9a45c → #8f6f35 → #d9b872 appliqué par masque SVG, à utiliser directement en `border-image`).

| Fichier (+ `-or`) | Auteur | Œuvre | Page source | Licence | Modifications |
|---|---|---|---|---|---|
| `cadre-gothique.svg` | GDJ, d'après RebeccaRead | Corner Ornament 5 By RebeccaRead | https://openclipart.org/detail/282416 | CC0 1.0 | cadre complet bâti par symétrie du coin aux quatre angles, barres prolongées ; 255×255 px ; **slice 120** |
| `coin-gothique.svg` | GDJ, d'après RebeccaRead | Corner Ornament 5 By RebeccaRead | https://openclipart.org/detail/282416 | CC0 1.0 | retourné pour servir de coin haut-gauche, 120×120 px |
| `cadre-volute.svg` | GDJ | Decorative Corner Ornament Line Art | https://openclipart.org/detail/280583 | CC0 1.0 | cadre complet bâti par symétrie du coin, filets prolongés ; 255×255 px ; **slice 120** |
| `coin-volute.svg` | GDJ | Decorative Corner Ornament Line Art | https://openclipart.org/detail/280583 | CC0 1.0 | recadré, 120×120 px (coin haut-gauche) |
| `cadre-rinceaux.svg` | molumen | Vintage Filigree Extended 4 | https://openclipart.org/detail/261392 | CC0 1.0 | recadré, 240×240 px ; **slice 38** |
| `cadre-tresse.svg` | user_758365 | 4-plait border square | https://openclipart.org/detail/213714 | CC0 1.0 | recadré sur le seul cadre carré (pièces détachées de la planche exclues), 240×240 px ; **slice 44** |
| `cadre-enluminure.svg` | Firkin | Decorative Divider 170 Fission 10 | https://openclipart.org/detail/259141 | CC0 1.0 | recadré, 240×240 px ; **slice 42** |
| `cadre-fer-forge.svg` | Arvin61r58 | Wrought Iron Border | https://openclipart.org/detail/247472 | CC0 1.0 | recadré, filtre de flou d'origine retiré, 240×315 px ; **slice 100 86 100 86** |
| `coin-vigne.svg` | Firkin | celtic vine corner | https://openclipart.org/detail/12699 | CC0 1.0 | 120×113 px (coin haut-gauche) |
| `coin-acanthe.svg` | GDJ, d'après RebeccaRead | Corner Ornament 3 By RebeccaRead | https://openclipart.org/detail/281799 | CC0 1.0 | recadré, retourné verticalement pour servir de coin haut-gauche, 120×113 px |

## Cadre artistique — `cadre-artistique/`

Images originales, calculées pour ce projet (relief en pierre et or) ; aucune source extérieure.

## Ornements — `ornements/`

Traitement commun : SVG nettoyé, recadré sur le dessin, une seule couleur (noir) ; à teinter par `mask` CSS.

| Fichier | Auteur | Œuvre | Page source | Licence | Modifications |
|---|---|---|---|---|---|
| `separateur-flamme.svg` | GDJ | Flourish Divider Variation 5 | https://openclipart.org/detail/308076 | CC0 1.0 | recadré, 239×48 px |
| `separateur-lances.svg` | GDJ | Fancy Decorative Divider 2 | https://openclipart.org/detail/309005 | CC0 1.0 | recadré, 250×40 px |
| `separateur-acanthe.svg` | GDJ | Decorative Ornamental Flourish Divider | https://openclipart.org/detail/282469 | CC0 1.0 | recadré, 271×40 px |
| `filet-volute.svg` | GDJ | Vintage Decorative Divider | https://openclipart.org/detail/268262 | CC0 1.0 | recadré, 370×16 px |
| `fronton.svg` | GDJ | Ornamental Divider | https://openclipart.org/detail/291167 | CC0 1.0 | recadré, 225×64 px |
| `penture.svg` | kattekrab | Ornate door hinge | https://openclipart.org/detail/162661 | CC0 1.0 | 120×64 px |
| `rosace-fer.svg` | GDJ | Decorative Wrought Iron Design | https://openclipart.org/detail/280474 | CC0 1.0 | recadré, 100×96 px |
| `feuille-aldine.svg` | frankes | Aldus Leaf | https://openclipart.org/detail/194280 | CC0 1.0 | 58×64 px |
| `fleuron-tulipe.svg` | Gosc | Flower01 | https://openclipart.org/detail/218902 | CC0 1.0 | 125×48 px |
| `fleuron-lys.svg` | Gosc | Flower02 | https://openclipart.org/detail/218903 | CC0 1.0 | 131×48 px |
| `cul-de-lampe-lierre.svg` | Firkin | Decorative divider 2 | https://openclipart.org/detail/222916 | CC0 1.0 | 99×96 px |
| `cul-de-lampe-entrelacs.svg` | Firkin | Decorative divider 3 | https://openclipart.org/detail/223024 | CC0 1.0 | 123×96 px |

## Polices — `polices/`

Fichiers WOFF2 repris tels quels de Google Fonts (sous-ensembles « latin » et « latin-ext »), non modifiés, seulement renommés. Le texte de licence de chaque famille est joint.

| Fichiers | Auteur | Œuvre | Page source | Licence | Modifications |
|---|---|---|---|---|---|
| `cinzel-latin.woff2`, `cinzel-latin-ext.woff2`, `OFL-cinzel.txt` | Natanael Gama — The Cinzel Project Authors | Cinzel (variable, graisses 400–900) | https://fonts.google.com/specimen/Cinzel | SIL OFL 1.1 | aucune (renommage) |
| `sourcesans3-latin.woff2`, `sourcesans3-latin-ext.woff2`, `sourcesans3-italique-latin.woff2`, `sourcesans3-italique-latin-ext.woff2`, `OFL-sourcesans3.txt` | Paul D. Hunt — Adobe | Source Sans 3 (variable, graisses 200–900, romain et italique) | https://fonts.google.com/specimen/Source+Sans+3 | SIL OFL 1.1, nom réservé « Source » | aucune (renommage du fichier ; le nom de la police n'est pas changé) |
| `spectral-latin.woff2`, `spectral-italique-latin.woff2`, `OFL-spectral.txt` | Production Type — The Spectral Project Authors | Spectral (400 romain et italique) | https://fonts.google.com/specimen/Spectral | SIL OFL 1.1 | aucune (renommage) |
| `Fontin-Regular.ttf`, `Fontin-Italic.ttf`, `Fontin-Bold.ttf`, `Fontin-SmallCaps.ttf`, `LICENCE-fontin.txt` | Jos Buivenga — exljbris Font Foundry (conversion TrueType : Charles Dye, 2006) | Fontin (romain, italique, gras, petites capitales) | https://www.exljbris.com/fontin.html (archive `fontin2_pc.zip`, « PC (TTF) new conversion », téléchargée le 21 décembre 2026) ; licence : https://www.exljbris.com/eula.html | exljbris Free Font License (pas une licence libre : pas de redistribution sans la permission de l'auteur) — **embarquée avec la permission de l'auteur**, donnée en décembre 2026 à condition de le mentionner : « Fontin © Jos Buivenga (exljbris) », https://www.exljbris.com | aucune (fichiers TTF tels quels, `LICENCE-fontin.txt` = `ReadMe.txt` de l'archive) |
| `polices.css` | — | déclarations `@font-face` écrites pour ce projet | — | — | — |

## Icônes de classe — `classes/`

**Exception à la règle de ce dossier** : ces dix portraits sont des images du jeu, **© Grinding Gear Games**, reprises du wiki officiel de Path of Exile 2 (poe2wiki.net) le 19 décembre 2026 à la demande expresse de l'auteur du compagnon. Elles ne sont ni CC0 ni libres : elles servent uniquement à identifier les classes, et le compagnon n'est ni affilié à Grinding Gear Games ni approuvé par eux.

| Fichier | Auteur | Œuvre | Page source | Licence | Modifications |
|---|---|---|---|---|---|
| `warrior.webp` | Grinding Gear Games | Portrait de la classe Warrior | https://www.poe2wiki.net/wiki/File:Warrior_portrait.png — image : https://www.poe2wiki.net/images/c/c6/Warrior_portrait.png | © Grinding Gear Games | recadré au carré (centre), 96×96 px, WebP qualité 88 |
| `ranger.webp` | Grinding Gear Games | Portrait de la classe Ranger | https://www.poe2wiki.net/wiki/File:Ranger_portrait.png — image : https://www.poe2wiki.net/images/f/f9/Ranger_portrait.png | © Grinding Gear Games | recadré au carré (centre), 96×96 px, WebP qualité 88 |
| `huntress.webp` | Grinding Gear Games | Portrait de la classe Huntress | https://www.poe2wiki.net/wiki/File:Huntress_portrait.png — image : https://www.poe2wiki.net/images/a/a8/Huntress_portrait.png | © Grinding Gear Games | recadré au carré (centre), 96×96 px, WebP qualité 88 |
| `sorceress.webp` | Grinding Gear Games | Portrait de la classe Sorceress | https://www.poe2wiki.net/wiki/File:Sorceress_portrait.png — image : https://www.poe2wiki.net/images/d/d2/Sorceress_portrait.png | © Grinding Gear Games | recadré au carré (centre), 96×96 px, WebP qualité 88 |
| `mercenary.webp` | Grinding Gear Games | Portrait de la classe Mercenary | https://www.poe2wiki.net/wiki/File:Mercenary_portrait.png — image : https://www.poe2wiki.net/images/3/33/Mercenary_portrait.png | © Grinding Gear Games | recadré au carré (centre), 96×96 px, WebP qualité 88 |
| `monk.webp` | Grinding Gear Games | Portrait de la classe Monk | https://www.poe2wiki.net/wiki/File:Monk_portrait.png — image : https://www.poe2wiki.net/images/e/e9/Monk_portrait.png | © Grinding Gear Games | recadré au carré (centre), 96×96 px, WebP qualité 88 |
| `druid.webp` | Grinding Gear Games | Portrait de la classe Druid | https://www.poe2wiki.net/wiki/File:Druid_portrait.png — image : https://www.poe2wiki.net/images/7/75/Druid_portrait.png | © Grinding Gear Games | recadré au carré (centre), 96×96 px, WebP qualité 88 |
| `witch.webp` | Grinding Gear Games | Portrait de la classe Witch | https://www.poe2wiki.net/wiki/File:Witch_portrait.png — image : https://www.poe2wiki.net/images/7/7e/Witch_portrait.png | © Grinding Gear Games | recadré au carré (centre), 96×96 px, WebP qualité 88 |
| `shadow.webp` | Grinding Gear Games | Portrait de la classe Shadow | https://www.poe2wiki.net/wiki/File:Shadow_portrait.png — image : https://www.poe2wiki.net/images/5/59/Shadow_portrait.png | © Grinding Gear Games | recadré au carré (centre), 96×96 px, WebP qualité 88 |
| `duelist.webp` | Grinding Gear Games | Portrait de la classe Duelist | https://www.poe2wiki.net/wiki/File:Duelist_portrait.png — image : https://www.poe2wiki.net/images/b/bc/Duelist_portrait.png | © Grinding Gear Games | recadré au carré (centre), 96×96 px, WebP qualité 88 |

## Texte court pour l'écran « À propos »

> Textures : Poly Haven (Rob Tuytel, Dimitrios Savva, Amal Kumar, Rico Cilliers), CC0. Étoffes anciennes : The Metropolitan Museum of Art, Open Access, CC0. Cadres et ornements : Openclipart (GDJ, Firkin, RebeccaRead, molumen, Arvin61r58, Gosc, frankes, kattekrab, user_758365), CC0. Polices : Cinzel, Source Sans 3, Spectral — SIL Open Font License 1.1 ; Fontin © Jos Buivenga (exljbris) — embarquée avec la permission de l'auteur, www.exljbris.com. Icônes de classe : © Grinding Gear Games, reprises du wiki officiel de Path of Exile 2, utilisées pour identifier les classes.
