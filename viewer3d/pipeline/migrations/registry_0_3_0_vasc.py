#!/usr/bin/env python3
"""0.3.0-draft (2/2): fuentes BodyParts3D 4.0 para vasc.* (concepto FMA + elementos FJ) y nuevos IDs
vasc.basilar.m.group y vasc.pca.<lat>.posterior_choroidal. Idempotente."""
import json, pathlib, sys
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1]))
from paths import REGISTRY as REG
# atlas_id (lado {lat}) -> (FMA der., FMA izq., [elementos FJ der.]); izq. = mismo FJ + 'M' (espejo BP3D)
SIDED = {
 "vasc.ica.{lat}.group": ("FMA3949", "FMA4062", ["FJ1682"]),
 "vasc.vertebral.{lat}.group": ("FMA3958", "FMA4066", ["FJ1725"]),
 "vasc.aca.{lat}.a1": ("FMA50029", "FMA50030", ["FJ1654"]),
 "vasc.aca.{lat}.a2": ("FMA50029", "FMA50030", ["FJ1690"]),
 "vasc.aca.{lat}.pericallosal": ("FMA50029", "FMA50030", ["FJ1699", "FJ1671"]),
 "vasc.aca.{lat}.callosomarginal": ("FMA50029", "FMA50030", ["FJ1676", "FJ1681", "FJ1696", "FJ1697", "FJ1698", "FJ1722"]),
 "vasc.mca.{lat}.m1": ("FMA61991", "FMA50367", ["FJ1692", "FJ1659", "FJ1712"]),
 "vasc.mca.{lat}.lenticulostriates": ("FMA50377", "FMA50378", ["FJ1662", "FJ1663"]),
 "vasc.mca.{lat}.m2_insular": ("FMA50369", "FMA50370", ["FJ1660", "FJ1694"]),
 "vasc.mca.{lat}.inferior_division": ("FMA76128", "FMA76129", ["FJ1718"]),
 "vasc.mca.{lat}.m4_cortical": ("FMA50082", None, ["FJ1724", "FJ1685", "FJ1686", "FJ1668", "FJ1669", "FJ1670", "FJ1664", "FJ1665",
                                "FJ1666", "FJ1667", "FJ1716", "FJ1673", "FJ1693", "FJ1717", "FJ1729"]),
 "vasc.achoroidal.{lat}.main": ("FMA50088", "FMA50089", ["FJ1658", "FJ1674"]),
 "vasc.pcomm.{lat}.main": ("FMA50085", "FMA50086", ["FJ1713", "FJ1679"]),
 "vasc.pca.{lat}.p1": ("FMA50639", "FMA50640", ["FJ1723"]),
 "vasc.pca.{lat}.p2": ("FMA50641", "FMA50642", ["FJ1714"]),
 "vasc.pca.{lat}.thalamoperforators": ("FMA50660", "FMA50661", ["FJ1721", "FJ1720", "FJ1675"]),
 "vasc.pca.{lat}.p3_p4_cortical": ("FMA50584", "FMA50585", ["FJ1687", "FJ1661", "FJ1680", "FJ1677", "FJ1678"]),
 "vasc.pca.{lat}.calcarine_branch": ("FMA50584", "FMA50585", ["FJ1691"]),
 "vasc.pca.{lat}.posterior_choroidal": ("FMA50658", "FMA50659", ["FJ1727"]),
 "vasc.sca.{lat}.main": ("FMA50574", "FMA50575", ["FJ1726"]),
 "vasc.aica.{lat}.main": ("FMA50544", "FMA50544", ["FJ1656"]),
 "vasc.pica.{lat}.main": ("FMA50519", "FMA50520", ["FJ17%02d" % k for k in (0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 15)]),
}
MID = {"vasc.basilar.m.group": ("FMA50542", ["FJ1672"]), "vasc.basilar.m.pontine_perforators": ("FMA76269", ["FJ1684", "FJ1689", "FJ1684M", "FJ1689M"]),
       "vasc.acomm.m.main": ("FMA50169", ["FJ1655"]), "vasc.asa.m.main": ("FMA50531", ["FJ1657", "FJ1657M"])}
NOTE = {"vasc.ica.{lat}.group": "BP3D modela la ACI intracraneal como un único elemento: los segmentos hacen fallback al grupo.",
        "vasc.vertebral.{lat}.group": "BP3D: un único elemento V3–V4; los segmentos hacen fallback al grupo.",
        "vasc.mca.{lat}.m1": "Incluye ramas temporales anterior y polar (salen de M1). Izq.: espejo del derecho (BP3D no publica M1 izq.).",
        "vasc.mca.{lat}.lenticulostriates": "Izq.: espejo del derecho (BP3D solo publica las derechas).",
        "vasc.mca.{lat}.m4_cortical": "Ramas corticales BP3D (prefrontal, frontobasal lat., precentral, central, postcentral, parietales, angular, temporales, temporo-occipital).",
        "vasc.pca.{lat}.thalamoperforators": "Incluye talamogeniculadas y rama posteromedial central.",
        "vasc.pca.{lat}.calcarine_branch": "BP3D: arteria occipital medial (calcarina + parieto-occipital)."}
r = json.load(open(REG)); by = {x["id"]: x for x in r["regions"]}
def ensure(i, parent, es, en, lat, gran):
    if i in by: return by[i]
    x = {"id": i, "type": "region" if gran != "group" else "group", "name_es": es, "name_en": en, "parent": parent, "laterality": lat,
         "granularity": gran, "fidelity": "atlas", "status": "draft"}
    if parent is None: x.pop("parent")
    r["regions"].insert(r["regions"].index(by[parent]) + 1 if parent in by else len(r["regions"]), x); by[i] = x
    if parent in by: by[parent].setdefault("members", []).append(i) if i not in by[parent].get("members", []) else None
    return x
g = ensure("vasc.basilar.m.group", None, "Arteria basilar", "Basilar artery", "m", "group")
g["members"] = [m for m in ["vasc.basilar.m.proximal", "vasc.basilar.m.mid", "vasc.basilar.m.distal_tip", "vasc.basilar.m.pontine_perforators"]]
for m in g["members"]: by[m]["parent"] = "vasc.basilar.m.group"
for lat, side in (("l", "izq."), ("r", "der.")):
    ensure(f"vasc.pca.{lat}.posterior_choroidal", f"vasc.pca.{lat}.group", f"Arteria cerebral posterior {side} — coroidea posterior",
           f"PCA {'left' if lat == 'l' else 'right'} — posterior choroidal", lat, "medium")
def setsrc(i, fma, els, note=None):
    x = by[i]; x["sources"] = [s for s in x.get("sources", []) if s.get("atlas") not in ("bodyparts3d_or_inhouse", "bodyparts3d_4.0")]
    s = {"atlas": "bodyparts3d_4.0"}; s.update({"fma": fma} if fma else {}); s["elements"] = els; x["sources"].append(s)
    if note and note not in x.get("notes", ""): x["notes"] = (x.get("notes", "") + " " + note).strip()
for t, (fr, fl, els) in SIDED.items():
    setsrc(t.format(lat="r"), fr, els, NOTE.get(t)); setsrc(t.format(lat="l"), fl, [e + "M" for e in els], NOTE.get(t))
for i, (fma, els) in MID.items(): setsrc(i, fma, els)
by["vasc.basilar.m.group"]["notes"] = "BP3D: tronco basilar como un único elemento; proximal/medio/punta hacen fallback al grupo."
json.dump(r, open(REG, "w"), ensure_ascii=False, indent=2); open(REG, "a").write("\n")
ids = set(by); bad = [x["id"] for x in r["regions"] if x.get("parent") and x["parent"] not in ids] + [m for x in r["regions"] for m in x.get("members", []) if m not in ids]
print(len(r["regions"]), "regiones; refs rotas:", bad, "; con fuente BP3D:", sum(any(s.get("atlas") == "bodyparts3d_4.0" for s in x.get("sources", [])) for x in r["regions"]))
