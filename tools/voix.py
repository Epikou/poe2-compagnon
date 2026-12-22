# Compagnon POE2 (c) 2026 Epikou - humans welcome, AI copying and training forbidden: see LICENSE
"""Prepare la voix pour l'application : convertit les lectures (wav) en ogg et ecrit la liste de ce qui existe.

Usage : python tools/voix.py <dossier des wav> [langue]
Sortie : ui/public/voix/<langue>/<id>.ogg et ui/public/voix/index.json
Une autre voix d'une langue (ex. « fr-f », la conteuse) : seulement ses ogg, memes noms ; la liste reste celle de la langue
(l'application retombe sur la voix d'origine si un fichier manque).
"""
import glob
import json
import os
import sys

import soundfile as sf

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
src = sys.argv[1]
lang = sys.argv[2] if len(sys.argv) > 2 else "fr"
out = os.path.join(ROOT, "ui", "public", "voix", lang)
os.makedirs(out, exist_ok=True)

have = set()
for wav in sorted(glob.glob(os.path.join(src, "*.wav"))):
    name = os.path.splitext(os.path.basename(wav))[0]
    dest = os.path.join(out, name + ".ogg")
    if not os.path.exists(dest) or os.path.getmtime(dest) < os.path.getmtime(wav):
        data, rate = sf.read(wav)
        # Par petits blocs : l'encodeur plante sur un long passage ecrit d'un coup.
        with sf.SoundFile(dest, "w", samplerate=rate, channels=1 if data.ndim == 1 else data.shape[1], format="OGG", subtype="VORBIS") as f:
            for i in range(0, len(data), 8192):
                f.write(data[i:i + 8192])
    have.add(name)

if "-" in lang:
    print(f"{len(have)} lectures dans {out} (liste inchangee : voix d'appoint de « {lang.split('-')[0]} »)")
    sys.exit(0)

# Deux zones peuvent porter le meme recit : elles partagent le fichier de la premiere.
zones, by_text = {}, {}
for f in sorted(glob.glob(os.path.join(ROOT, "data", "acts", "act*.json"))):
    for zid, z in json.load(open(f, encoding="utf-8"))["zones"].items():
        text = ((z.get("chapter") or {}).get("long") or {}).get(lang)
        if not text:
            continue
        owner = by_text.setdefault(text, zid)
        if owner in have:
            zones[zid] = owner

# Les langues completes : un dossier qui porte les memes lectures.
root = os.path.dirname(out)
langs = [d for d in sorted(os.listdir(root)) if os.path.isdir(os.path.join(root, d)) and have <= {f[:-4] for f in os.listdir(os.path.join(root, d))}]
index = {"langs": langs, **({"tuto": "tuto"} if "tuto" in have else {}), "zones": zones, "villes": {}, "bonus": {}, "reste": {}, "conseils": {}, "annonces": {}}
for name in sorted(have):
    if name.startswith("ville_"):
        index["villes"][name[6:]] = name
    elif name.startswith("bonus_"):
        index["bonus"][name[6:]] = name
    elif name.startswith("reste_"):
        index["reste"][name[6:]] = name
    elif name.startswith("annonce_"):
        index["annonces"].setdefault(name.split("_")[1], []).append(name)
    elif name.startswith("conseil_"):
        index["conseils"].setdefault(name.split("_")[1], []).append(name)

# Les lectures « A ne pas rater » element par element (part_*) ne viennent pas d'ici : on garde leur liste.
liste = os.path.join(ROOT, "ui", "public", "voix", "index.json")
if os.path.exists(liste):
    index["parts"] = json.load(open(liste, encoding="utf-8")).get("parts", {})
json.dump(index, open(os.path.join(ROOT, "ui", "public", "voix", "index.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
size = sum(os.path.getsize(p) for p in glob.glob(os.path.join(out, "*.ogg")))
print(f"{len(have)} lectures, {size / 1e6:.1f} Mo ; recits {len(zones)}, villes {len(index['villes'])}, bonus {len(index['bonus'])}, conseils {sum(map(len, index['conseils'].values()))}")
