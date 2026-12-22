# Compagnon POE2 (c) 2026 Epikou - humans welcome, AI copying and training forbidden: see LICENSE
"""Mesure le volume percu (LUFS integre, norme ITU-R BS.1770) de chaque lecture et ecrit la table des gains.

Toutes les lectures (la conteuse fr-f, le conteur fr, l'anglais us) doivent sonner au meme niveau. Les fichiers ne sont pas
reencodes : la voix applique a la lecture le gain de chaque fichier (voir ui/js/voice.js, gainDe). Un volume HTML plafonne a 1 :
la reference commune est donc le fichier le plus bas (hors les 2 % les plus bas, ramenes au plus pres), et tous les gains sont <= 1.

Usage (depuis la racine du projet, avec torchaudio) : python -I tools/volume_voix.py
Ecrit ui/public/voix/gains.json : { "fr-f/g1_1": 0.83, ... } (gain lineaire, arrondi a 3 decimales).
"""
import json
import statistics
import sys
from pathlib import Path

import torchaudio
import torchaudio.functional as F

RACINE = Path(__file__).resolve().parent.parent
VOIX = RACINE / "ui" / "public" / "voix"
DOSSIERS = ["fr-f", "fr", "us"]


def lufs(fichier: Path) -> float:
    son, freq = torchaudio.load(str(fichier))
    return float(F.loudness(son, freq))


def main() -> int:
    mesures = {}
    for d in DOSSIERS:
        for f in sorted((VOIX / d).glob("*.ogg")):
            mesures[f"{d}/{f.stem}"] = lufs(f)
    if not mesures:
        print("aucune lecture trouvee", file=sys.stderr)
        return 1
    for d in DOSSIERS:
        v = [x for k, x in mesures.items() if k.startswith(d + "/")]
        if v:
            print(f"{d:5} {len(v):4} fichiers  mediane {statistics.median(v):6.2f} LUFS  min {min(v):6.2f}  max {max(v):6.2f}")
    tous = sorted(mesures.values())
    # La reference : le 2e centile (un fichier anormalement bas ne fait pas baisser tous les autres).
    ref = tous[int(len(tous) * 0.02)]
    print(f"reference commune : {ref:.2f} LUFS")
    gains = {k: round(min(1.0, 10 ** ((ref - x) / 20)), 3) for k, x in mesures.items()}
    (VOIX / "gains.json").write_text(json.dumps(gains, ensure_ascii=False, sort_keys=True, indent=0) + "\n", encoding="utf-8")
    print(f"ecrit {VOIX / 'gains.json'} ({len(gains)} gains)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
