# Compagnon POE2 (c) 2026 Epikou - humans welcome, AI copying and training forbidden: see LICENSE
"""Convertit les niveaux de gemmes d'Exile-UI (licence MIT) : nom anglais en minuscules -> niveau de gemme.

Usage : python -I tools/convert_exileui_gems.py "<.../[leveltracker] gems 2.json>" data/gems.json
"""
import json
import sys


def main(src: str, dst: str) -> None:
    with open(src, encoding="utf-8-sig") as f:
        raw = json.load(f)
    out = {}
    for group in ("skill", "spirit"):
        for name, value in raw.get(group, {}).items():
            level = value[0] if isinstance(value, list) and value else 0
            if isinstance(level, int) and level > 0:
                out[name.strip().lower()] = {"gemLevel": level, "spirit": group == "spirit"}
    with open(dst, "w", encoding="utf-8", newline="\n") as f:
        json.dump({"source": "Exile-UI (Lailloken), licence MIT", "gems": out}, f, ensure_ascii=False, indent=1, sort_keys=True)
        f.write("\n")
    print(len(out), "gemmes")


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
