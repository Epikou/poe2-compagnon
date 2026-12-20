# Compagnon POE2 (c) 2026 Epikou - humans welcome, AI copying and training forbidden: see LICENSE
"""Convertit la liste des zones d'Exile-UI (licence MIT) au format du compagnon.

Usage : python -I tools/convert_exileui_zones.py "<.../[leveltracker] areas 2.json>" data/zones.json
"""
import json
import sys

SMALL = {"of", "the", "to", "and", "in", "a", "an"}
# Exile-UI abrege certains noms pour tenir dans sa fenetre : formes completes connues.
FULL = {
    "clearfell encamp.": "Clearfell Encampment",
    "ard. caravan": "Ardura Caravan",
    "ziggurat encamp.": "Ziggurat Encampment",
    "manor ramp.": "Manor Ramparts",
    "jiquani's machin.": "Jiquani's Machinarium",
    "sol. confinement": "Solitary Confinement",
    "halani...": "Halani Gates",
}


def title(name: str) -> str:
    if name.strip().lower() in FULL:
        return FULL[name.strip().lower()]
    words = name.strip().split()
    out = []
    for i, w in enumerate(words):
        out.append(w if (i > 0 and w in SMALL) else w[:1].upper() + w[1:])
    return " ".join(out)


def main(src: str, dst: str) -> None:
    with open(src, encoding="utf-8-sig") as f:
        acts = json.load(f)
    zones, order = [], 0
    for act_index, act in enumerate(acts, start=1):
        for z in act:
            zid = str(z["id"]).lower()
            order += 1
            zone = {"id": zid, "act": act_index, "order": order, "town": zid.endswith("_town"), "names": {"us": title(z["name"])}}
            if isinstance(z.get("lvl"), int):
                zone["level"] = z["lvl"]
            zones.append(zone)
    with open(dst, "w", encoding="utf-8", newline="\n") as f:
        json.dump({"source": "Exile-UI (Lailloken), licence MIT", "zones": zones}, f, ensure_ascii=False, indent=1)
        f.write("\n")
    print(f"{len(zones)} zones, {len(acts)} groupes")


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
