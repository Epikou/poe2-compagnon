# Compagnon POE2 (c) 2026 Epikou - humans welcome, AI copying and training forbidden: see LICENSE
"""Convertit l'arbre passif de Path of Building (PoE2) en un fichier compact pour le compagnon.

Usage : python -I tools/convert_pob_tree.py <tree.lua> data/tree.json <version>
Source : https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2 (src/TreeData/<version>/tree.lua)
"""
import json
import re
import sys

TOKEN = re.compile(r'\s*(?:(\{)|(\})|(,)|(=)|\[("(?:[^"\\]|\\.)*"|-?[\d.eE+-]+)\]|("(?:[^"\\]|\\.)*")|(-?\d[\d.eE+-]*)|([A-Za-z_]\w*))')


def parse(text):
    pos = text.index("{")
    toks = []
    while True:
        m = TOKEN.match(text, pos)
        if not m:
            break
        toks.append(m)
        pos = m.end()
    i = 0

    def scalar(m):
        if m.group(6) is not None:
            return json.loads(m.group(6).replace("\\\n", "\\n"))
        if m.group(7) is not None:
            return float(m.group(7)) if re.search(r"[.eE]", m.group(7)) else int(m.group(7))
        return {"true": True, "false": False, "nil": None}[m.group(8)]

    def value():
        nonlocal i
        m = toks[i]
        if not m.group(1):
            i += 1
            return scalar(m)
        i += 1
        out = {}
        auto = 1
        while not toks[i].group(2):
            m = toks[i]
            if m.group(5) is not None and toks[i + 1].group(4):
                key = json.loads(m.group(5)) if m.group(5).startswith('"') else int(m.group(5))
                i += 2
            elif m.group(8) is not None and toks[i + 1].group(4):
                key = m.group(8)
                i += 2
            else:
                key = auto
                auto += 1
            out[key] = value()
            if toks[i].group(3):
                i += 1
        i += 1
        return out

    return value()


def main(src, dst, version):
    with open(src, encoding="utf-8") as f:
        tree = parse(f.read())
    nodes, starts = {}, {}
    for nid, n in tree["nodes"].items():
        if n.get("isOnlyImage") or not n.get("name"):
            continue
        for cls in (n.get("classesStart") or {}).values():
            starts[cls] = nid
        kind = "k" if n.get("isKeystone") else "n" if n.get("isNotable") else "j" if n.get("isJewelSocket") else "a" if n.get("isAttribute") else "s"
        out = {"n": n["name"], "k": kind, "c": sorted(c["id"] for c in (n.get("connections") or {}).values())}
        # Le nom interne que le jeu ecrit dans son journal quand un point est pris (« dexterity19 »).
        if n.get("stringId"):
            out["i"] = n["stringId"]
        stats = [s for s in (n.get("stats") or {}).values() if isinstance(s, str)]
        if stats:
            out["s"] = stats[0].replace("\n", " ")
        if n.get("ascendancyName"):
            out["asc"] = n["ascendancyName"]
        nodes[str(nid)] = out
    data = {"source": "Path of Building Community (PoE2), src/TreeData/" + version, "version": version, "starts": dict(sorted(starts.items())), "nodes": dict(sorted(nodes.items(), key=lambda kv: int(kv[0])))}
    with open(dst, "w", encoding="utf-8", newline="\n") as f:
        json.dump(data, f, ensure_ascii=False, separators=(",", ":"))
        f.write("\n")
    print(len(nodes), "points,", len(starts), "departs")


if __name__ == "__main__":
    main(*sys.argv[1:4])
