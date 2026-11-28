#!/usr/bin/env python3
"""Migración idempotente 0.4.1-draft -> 0.4.2-draft.

1) Siglas visibles en español (MCA→ACM, PCA→ACP, ICA→ACI, PICA→ACPI,
   AICA→ACAI, SCA→ACS, …). No se tocan los IDs.
2) IDs de atrapamiento y padre medial de la cola de caballo (NeuroAlgo),
   adaptados a la gramática existente pns.<plexo>.<lat>.<elemento>.

Rutas vía pipeline/paths.py. Regenera public/registry.json.
"""
from __future__ import annotations

import json
import re
import shutil
import subprocess
import sys
from collections import Counter
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from paths import REGISTRY as REG, DOCS, REGISTRY_PUBLIC  # noqa: E402

BACKUP = DOCS / "_backup" / "atlas-registry-draft.0.4.1-draft.pre-0.4.2.json"
VERSION = "0.4.2-draft"
MAX_SHORT = 14

# Más largas primero (PICA/AICA antes que ICA). ACA no cambia.
# BA/VA (basilar/vertebral) no se aplican a «BA 8» / «BA 44» (áreas de Brodmann).
ACRONYM_MAP = [
    (r"\bPICA\b", "ACPI"),
    (r"\bAICA\b", "ACAI"),
    (r"\bMCA\b", "ACM"),
    (r"\bPCA\b", "ACP"),
    (r"\bSCA\b", "ACS"),
    (r"\bICA\b", "ACI"),
]


def short_base(s: str) -> str:
    for suf in (" izq.", " der."):
        if s.endswith(suf):
            return s[: -len(suf)]
    return s


def assert_short(s: str, where: str):
    b = short_base(s)
    if len(b) > MAX_SHORT:
        raise SystemExit(f"label_short demasiado largo ({len(b)}>{MAX_SHORT}) en {where}: {b!r}")


def spanish_acronyms(text: str) -> str:
    if not text:
        return text
    out = text
    for pat, repl in ACRONYM_MAP:
        out = re.sub(pat, repl, out)
    # BA / VA como arterias, no como área de Brodmann (BA 8, BA 44/45, BA 47)
    out = re.sub(r"\bBA\b(?!\s*\d)", "AB", out)
    out = re.sub(r"\bVA\b(?!\s*/\s*VL)", "AV", out)
    return out


def apply_acronyms(obj, fields, counters):
    """Reemplaza siglas inglesas en campos visibles. Devuelve si name_es cambió."""
    name_changed = False
    if isinstance(obj, dict):
        for f in fields:
            v = obj.get(f)
            if isinstance(v, str):
                nv = spanish_acronyms(v)
                if nv != v:
                    obj[f] = nv
                    counters[f] += 1
                    if f == "name_es":
                        name_changed = True
    return name_changed


def ensure(R, order, rec):
    rid = rec["id"]
    if rid in R:
        return False
    R[rid] = rec
    anchor = rec.get("parent")
    i = order.index(anchor) + 1 if anchor in order else len(order)
    order.insert(i, rid)
    return True


def add_member(r, mid):
    ms = r.setdefault("members", [])
    if mid not in ms:
        ms.append(mid)


def main():
    data = json.loads(Path(REG).read_text())
    n_before = len(data["regions"])
    ver_before = data["registry_version"]

    BACKUP.parent.mkdir(parents=True, exist_ok=True)
    if not BACKUP.exists():
        shutil.copy(REG, BACKUP)

    R = {r["id"]: r for r in data["regions"]}
    order = [r["id"] for r in data["regions"]]
    added = []
    field_counts = Counter()
    name_es_changed = 0
    visible = ("name_es", "label_short", "note", "notes")

    # --- 1) Siglas en español (campos visibles; IDs intactos) ---
    for r in R.values():
        if apply_acronyms(r, visible, field_counts):
            name_es_changed += 1
    # patrones (name_es / label_short / note de tractos)
    for p in data.get("patterns", {}).values():
        for t in p.get("tracts") or []:
            apply_acronyms(t, visible, field_counts)

    # --- 2) IDs nuevos (gramática: pns.<plexo>.<lat>.<elemento>[.<sitio>]) ---
    # Los nervios existentes son pns.brachial.{l,r}.{median,ulnar,radial},
    # no pns.{l,r}.median. Los IDs de atrapamiento se cuelgan de esos padres.
    sites = [
        {
            "nerve": "median",
            "site": "carpal_tunnel",
            "name_es": "N. mediano en el túnel carpiano",
            "name_en": "Median nerve at the carpal tunnel",
            "label_short": "Túnel carpiano",  # 14
            "note": (
                "Sitio de atrapamiento típico (túnel del carpo). Fidelidad schematic, sin malla: "
                "el visor resalta el nervio mediano (padre)."
            ),
        },
        {
            "nerve": "ulnar",
            "site": "cubital_tunnel",
            "name_es": "N. cubital en el túnel cubital (codo)",
            "name_en": "Ulnar nerve at the cubital tunnel (elbow)",
            "label_short": "Túnel cubital",  # 13
            "note": (
                "Sitio de atrapamiento típico en el codo (túnel cubital). Fidelidad schematic, "
                "sin malla: el visor resalta el nervio cubital (padre)."
            ),
        },
        {
            "nerve": "ulnar",
            "site": "guyon_canal",
            "name_es": "N. cubital en el canal de Guyon",
            "name_en": "Ulnar nerve at Guyon's canal",
            "label_short": "Canal de Guyon",  # 14
            "note": (
                "Sitio de atrapamiento típico en la muñeca (canal de Guyon). Fidelidad schematic, "
                "sin malla: el visor resalta el nervio cubital (padre)."
            ),
        },
        {
            "nerve": "radial",
            "site": "spiral_groove",
            "name_es": "N. radial en el canal espiral",
            "name_en": "Radial nerve at the spiral groove",
            "label_short": "Canal espiral",  # 13
            "note": (
                "Sitio de atrapamiento típico en el canal espiral del húmero. Fidelidad schematic, "
                "sin malla: el visor resalta el nervio radial (padre)."
            ),
        },
    ]
    for spec in sites:
        assert_short(spec["label_short"], spec["site"])
        for lat, es, en in (("l", "izq.", "left"), ("r", "der.", "right")):
            parent = f"pns.brachial.{lat}.{spec['nerve']}"
            if parent not in R:
                raise SystemExit(f"padre inexistente: {parent}")
            rid = f"{parent}.{spec['site']}"
            rec = {
                "id": rid,
                "type": "region",
                "name_es": f"{spec['name_es']} {es}",
                "name_en": f"{spec['name_en']} {en}",
                "parent": parent,
                "laterality": lat,
                "granularity": "fine",
                "fidelity": "schematic",
                "status": "draft",
                "label_short": spec["label_short"],
                "fallback_to": parent,
                "sources": [{"atlas": "inhouse_schematic", "label": spec["site"]}],
                "note": spec["note"],
            }
            if ensure(R, order, rec):
                added.append(rid)
            add_member(R[parent], rid)

    # Padre de línea media de la cola. NeuroAlgo pidió pns.m.cauda_equina;
    # los grupos existentes son pns.cauda_equina.{l,r}.group (lat en 3.ª posición).
    # Se crea exactamente pns.m.cauda_equina (excepción de línea media, como sc.conus)
    # y se asigna como parent de los grupos l y r, sin tocar esos IDs.
    mid = "pns.m.cauda_equina"
    kids = ["pns.cauda_equina.l.group", "pns.cauda_equina.r.group"]
    if mid not in R:
        rec = {
            "id": mid,
            "type": "group",
            "name_es": "Cola de caballo",
            "name_en": "Cauda equina",
            "members": list(kids),
            "laterality": "m",
            "granularity": "medium",
            "fidelity": "schematic",
            "priority": "spinal",
            "status": "draft",
            "label_short": "Cauda equina",
            "sources": [{"atlas": "inhouse_schematic", "label": "cauda_equina"}],
            "note": (
                "Grupo de línea media que agrupa pns.cauda_equina.{l,r}.group. "
                "Los IDs laterales no cambian; solo se les asigna este parent. "
                "Gramática: excepción (lat en 2.ª posición), pedida por NeuroAlgo."
            ),
        }
        assert_short(rec["label_short"], mid)
        # insert before the first child if present
        if kids[0] in order:
            order.insert(order.index(kids[0]), mid)
            R[mid] = rec
        else:
            ensure(R, order, rec)
        added.append(mid)
    else:
        mem = R[mid].setdefault("members", [])
        for k in kids:
            if k not in mem:
                mem.append(k)
    for k in kids:
        if k not in R:
            raise SystemExit(f"grupo de cola inexistente: {k}")
        R[k]["parent"] = mid

    # --- ensamblar, validar, escribir ---
    data["registry_version"] = VERSION
    data["status"] = (
        "0.4.2-draft — siglas vasculares en español en textos visibles "
        "(MCA→ACM, PCA→ACP, ICA→ACI, PICA→ACPI, AICA→ACAI, SCA→ACS); "
        "IDs de atrapamiento (mediano/cubital/radial) y pns.m.cauda_equina."
    )
    data["regions"] = [R[i] for i in order if i in R]
    have = {r["id"] for r in data["regions"]}
    for i, r in R.items():
        if i not in have:
            data["regions"].append(r)

    ids = [r["id"] for r in data["regions"]]
    idset = set(ids)
    dups = [i for i, c in Counter(ids).items() if c > 1]
    missing_p = [(r["id"], r["parent"]) for r in data["regions"] if r.get("parent") and r["parent"] not in idset]
    bad_m = [(r["id"], m) for r in data["regions"] for m in (r.get("members") or []) if m not in idset]
    if dups or missing_p or bad_m:
        raise SystemExit(f"VALIDACIÓN FALLIDA dups={dups} parents={missing_p} members={bad_m}")

    # ningún ID viejo debe haber sido renombrado: el conjunto previo ⊆ el nuevo
    # (se comprueba por ausencia de dups y por no borrar)

    bad_short = []
    for r in data["regions"]:
        if "label_short" in r:
            b = short_base(r["label_short"])
            if len(b) > MAX_SHORT:
                bad_short.append((r["id"], r["label_short"], len(b)))
    if bad_short:
        raise SystemExit("label_short inválidos: " + str(bad_short))

    # no deben quedar siglas inglesas en name_es / label_short
    leftover = []
    chk = re.compile(r"\b(MCA|PCA|ICA|PICA|AICA|SCA)\b")
    for r in data["regions"]:
        for f in ("name_es", "label_short"):
            v = r.get(f) or ""
            if chk.search(v):
                leftover.append((r["id"], f, v))
    if leftover:
        raise SystemExit(f"siglas inglesas pendientes en textos visibles: {leftover}")

    Path(REG).write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n")

    pipe = Path(__file__).resolve().parents[1]
    subprocess.check_call([sys.executable, str(pipe / "build_registry.py")], cwd=str(pipe))
    pub_path = Path(REGISTRY_PUBLIC)
    pub = json.loads(pub_path.read_text())
    shorts = {}
    for r in data["regions"]:
        if r.get("label_short"):
            shorts[r["id"]] = r["label_short"]
    for p in data.get("patterns", {}).values():
        for lv in p["levels"]:
            for lat in p["lat"]:
                for t in p["tracts"]:
                    if t.get("label_short"):
                        rid = p["id_template"].format(level=lv, lat=lat, tract=t["key"])
                        shorts.setdefault(rid, t["label_short"])
    pub["label_short"] = shorts
    pub_path.write_text(json.dumps(pub, ensure_ascii=False, separators=(",", ":")) + "\n")

    print(f"registry_version {ver_before} -> {VERSION}")
    print(f"regiones {n_before} -> {len(data['regions'])}")
    print("IDs creados:", added)
    print(f"name_es cambiados: {name_es_changed}")
    print(f"campos visibles tocados (conteo de campos, no de regiones): {dict(field_counts)}")
    print("VALIDATION OK")


if __name__ == "__main__":
    main()
