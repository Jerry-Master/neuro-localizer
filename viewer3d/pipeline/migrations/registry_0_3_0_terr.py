#!/usr/bin/env python3
"""Migración única del registro canónico 0.2.0-draft -> 0.3.0-draft (parte territorios, Liu 2023).
Idempotente. Hace copia en docs/_backup/ antes de escribir. No borra ni renombra nada."""
import json, pathlib, shutil, sys
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1]))
from paths import REGISTRY as REG, DOCS
d = json.load(open(REG))
bk = DOCS / "_backup/atlas-registry-draft.0.2.0-draft.pre-0.3.0.json"
bk.parent.mkdir(exist_ok=True)
if not bk.exists(): shutil.copy(REG, bk)
R = {r["id"]: r for r in d["regions"]}
order = [r["id"] for r in d["regions"]]
SIDE = {"l": ("izq.", "left"), "r": ("der.", "right")}
LIU = "liu_2023_arterial_territories"
# acrónimo Liu, intensidad izq. (der. = +1), proyección
MAP = {
 "terr.aca.{lat}.main": ("ACA", 1, "surface"), "terr.aca.{lat}.medial_lenticulostriate": ("MLS", 3, "volume"),
 "terr.mca.{lat}.lenticulostriate": ("LLS", 5, "volume"), "terr.mca.{lat}.frontal": ("MCAF", 7, "surface"),
 "terr.mca.{lat}.parietal": ("MCAP", 9, "surface"), "terr.mca.{lat}.temporal": ("MCAT", 11, "surface"),
 "terr.mca.{lat}.occipital": ("MCAO", 13, "surface"), "terr.mca.{lat}.insular": ("MCAI", 15, "surface"),
 "terr.pca.{lat}.temporal": ("PCAT", 17, "surface"), "terr.pca.{lat}.occipital": ("PCAO", 19, "surface"),
 "terr.pca.{lat}.thalamoperforating": ("PCTP", 21, "volume"), "terr.achoroidal.{lat}.main": ("ACTP", 23, "volume"),
 "terr.vb.{lat}.basilar": ("B", 25, "volume"), "terr.sca.{lat}.main": ("SC", 27, "volume"),
 "terr.vb.{lat}.inferior_cerebellar": ("IC", 29, "volume"),
}
NEW = {  # id: (parent, name_es, name_en, type)
 "terr.aca.{lat}.medial_lenticulostriate": ("terr.aca.{lat}.territory", "Territorio lenticuloestriado medial (ACA) {s}", "Medial lenticulostriate territory (ACA) {e}", "region"),
 "terr.mca.{lat}.frontal": ("terr.mca.{lat}.main", "Territorio ACM, porción frontal {s}", "MCA territory, frontal part {e}", "region"),
 "terr.mca.{lat}.parietal": ("terr.mca.{lat}.main", "Territorio ACM, porción parietal {s}", "MCA territory, parietal part {e}", "region"),
 "terr.mca.{lat}.temporal": ("terr.mca.{lat}.main", "Territorio ACM, porción temporal {s}", "MCA territory, temporal part {e}", "region"),
 "terr.mca.{lat}.occipital": ("terr.mca.{lat}.main", "Territorio ACM, porción occipital {s}", "MCA territory, occipital part {e}", "region"),
 "terr.mca.{lat}.insular": ("terr.mca.{lat}.main", "Territorio ACM, porción insular {s}", "MCA territory, insular part {e}", "region"),
 "terr.pca.{lat}.temporal": ("terr.pca.{lat}.cortical", "Territorio ACP, porción temporal {s}", "PCA territory, temporal part {e}", "region"),
 "terr.pca.{lat}.occipital": ("terr.pca.{lat}.cortical", "Territorio ACP, porción occipital {s}", "PCA territory, occipital part {e}", "region"),
 "terr.vb.{lat}.territory": (None, "Territorio vertebrobasilar {s}", "Vertebrobasilar territory {e}", "group"),
 "terr.vb.{lat}.basilar": ("terr.vb.{lat}.territory", "Territorio basilar {s} (tronco)", "Basilar territory {e} (brainstem)", "region"),
 "terr.vb.{lat}.inferior_cerebellar": ("terr.vb.{lat}.territory", "Territorio cerebeloso inferior (PICA+AICA) {s}", "Inferior cerebellar territory (PICA+AICA) {e}", "region"),
}
PARENT = {"terr.sca.{lat}.territory": "terr.vb.{lat}.territory",
          "terr.pica.{lat}.territory": "terr.vb.{lat}.inferior_cerebellar",
          "terr.aica.{lat}.territory": "terr.vb.{lat}.inferior_cerebellar"}
FALLBACK = {"terr.mca.{lat}.superior_division": "terr.mca.{lat}.territory", "terr.mca.{lat}.inferior_division": "terr.mca.{lat}.territory",
            "terr.aca.{lat}.medial_frontoparietal": "terr.aca.{lat}.territory",
            "terr.pica.{lat}.main": "terr.vb.{lat}.inferior_cerebellar", "terr.aica.{lat}.main": "terr.vb.{lat}.inferior_cerebellar"}

def add_member(g, m):
    r = R[g]; ms = r.setdefault("members", [])
    if m not in ms: ms.append(m)

def insert_after(anchor, rid):
    if rid in order: return
    i = order.index(anchor) + 1 if anchor in order else len(order)
    while i < len(order) and order[i].startswith(anchor + "."): i += 1
    order.insert(i, rid)

for lat in "lr":
    s, e = SIDE[lat]; f = lambda x: x.replace("{lat}", lat) if x else x
    for k, (par, es, en, typ) in NEW.items():
        rid = f(k)
        if rid not in R:
            R[rid] = {"id": rid, "type": typ, "name_es": es.format(s=s), "name_en": en.format(e=e), **({"parent": f(par)} if par else {}),
                      "laterality": lat, "granularity": "coarse" if typ == "group" else "medium", "fidelity": "atlas", "status": "draft"}
            insert_after(f(par) or f("terr.vb.m.basilar").replace(".m.", ".m."), rid)
        if par and R[f(par)].get("type") == "group" or (par and "members" in R[f(par)]): add_member(f(par), rid)
    for k, par in PARENT.items():
        R[f(k)]["parent"] = f(par); add_member(f(par), f(k))
    # padres de tipo region que ahora tienen hijos: members explícitos
    for k, (par, *_ ) in NEW.items():
        if par: add_member(f(par), f(k))
    for k, (acr, inten, proj) in MAP.items():
        r = R[f(k)]
        src = [x for x in r.get("sources", []) if x.get("atlas") != LIU]
        r["sources"] = src + [{"atlas": LIU, "label": acr + ("L" if lat == "l" else "R"), "intensity": inten + (0 if lat == "l" else 1), "projection": proj}]
        r["fidelity"] = "atlas"
    for k, tgt in FALLBACK.items():
        r = R[f(k)]
        r["fallback_to"] = f(tgt)
        note = f"Sin geometría en Liu 2023: el visor resalta {f(tgt)} (fallback al ancestro)."
        if note not in r.get("note", ""): r["note"] = (r.get("note", "") + " | " if r.get("note") else "") + note
add_member("terr.vb.m.basilar", "terr.vb.l.basilar"); add_member("terr.vb.m.basilar", "terr.vb.r.basilar")
d["regions"] = [R[i] for i in order]
d["registry_version"] = "0.3.0-draft"
json.dump(d, open(REG, "w"), ensure_ascii=False, indent=1)
print("regions:", len(d["regions"]))
