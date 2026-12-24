#!/usr/bin/env python3
"""docs/atlas-registry-draft.json (registro canónico) -> public/registry.json (compacto para el visor).
Sin parches: todo sale del registro. Expande los patrones sc.* (id_template con {level} y {lat}).
Formato: {registry_version, regions: {id: [parent|null, name_es, members?]}, fallback: {id: [sustitutos…]}, approx: [id…], cord_levels: {tracto: [desde, hasta]}}
`fallback`: qué dibujar cuando el ID no tiene malla (fallback_to y, si no, fallback_to_secondary). `approx`: el sustituto no es la
misma estructura (fallback_kind=display_approx) y el visor lo rotula así. `cord_levels`: niveles donde existe un tracto medular
(levels_valid); fuera de ellos el visor no dibuja nada. Los IDs se expanden en todos los niveles."""
import json, pathlib
from paths import REGISTRY, REGISTRY_PUBLIC
src = json.load(open(REGISTRY))
out = {}
for r in src["regions"]:
    out[r["id"]] = [r.get("parent"), r["name_es"]] + ([r["members"]] if r.get("members") else [])
SIDE = {"l": "izq.", "r": "der.", "m": ""}
for p in src.get("patterns", {}).values():
    for lv in p["levels"]:
        for lat in p["lat"]:
            for t in p["tracts"]:
                rid = p["id_template"].format(level=lv, lat=lat, tract=t["key"])
                out.setdefault(rid, [p["parent_template"].format(level=lv, lat=lat), f"{t['name_es']} {lv.upper()} {SIDE[lat]}".strip()])
reg = {"schema": "neuroloc.viewer-registry/0.1", "registry_version": src["registry_version"],
       "source": "docs/atlas-registry-draft.json", "regions": out,
       "fallback": {r["id"]: [r[k] for k in ("fallback_to", "fallback_to_secondary") if r.get(k)] for r in src["regions"] if r.get("fallback_to")},
       "approx": [r["id"] for r in src["regions"] if r.get("fallback_kind") == "display_approx"],
       "cord_levels": {t["key"]: t["levels_valid"] for p in src.get("patterns", {}).values() for t in p["tracts"] if t.get("levels_valid")}}
bad = [(k, x) for k, v in reg["fallback"].items() for x in v if x not in out]
assert not bad, f"fallback_to a un ID que no existe: {bad}"
dst = REGISTRY_PUBLIC
json.dump(reg, open(dst, "w"), ensure_ascii=False, separators=(",", ":"))
print(len(out), "ids ->", dst, dst.stat().st_size, "bytes, version", src["registry_version"])
