#!/usr/bin/env python3
"""docs/atlas-registry-draft.json (registro canónico) -> public/registry.json (compacto para el visor).
Sin parches: todo sale del registro. Expande los patrones sc.* (id_template con {level} y {lat}).
Formato: {registry_version, regions: {id: [parent|null, name_es, members?]}}"""
import json, pathlib
ROOT = pathlib.Path(__file__).resolve().parents[2]
src = json.load(open(ROOT / "docs/atlas-registry-draft.json"))
out = {}
for r in src["regions"]:
    out[r["id"]] = [r.get("parent"), r["name_es"]] + ([r["members"]] if r.get("members") else [])
SIDE = {"l": "izq.", "r": "der.", "m": ""}
for p in src.get("patterns", {}).values():
    for lv in p["levels"]:
        for lat in p["lat"]:
            for t in p["tracts"]:
                if "levels_valid" in t and False: pass  # (se expanden todos; el visor no valida rangos)
                rid = p["id_template"].format(level=lv, lat=lat, tract=t["key"])
                out.setdefault(rid, [p["parent_template"].format(level=lv, lat=lat), f"{t['name_es']} {lv.upper()} {SIDE[lat]}".strip()])
reg = {"schema": "neuroloc.viewer-registry/0.1", "registry_version": src["registry_version"],
       "source": "docs/atlas-registry-draft.json", "regions": out}
dst = ROOT / "viewer3d/public/registry.json"
json.dump(reg, open(dst, "w"), ensure_ascii=False, separators=(",", ":"))
print(len(out), "ids ->", dst, dst.stat().st_size, "bytes, version", src["registry_version"])
