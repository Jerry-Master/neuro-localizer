#!/usr/bin/env python3
"""Migración idempotente 0.3.0-draft -> 0.4.0-draft: revisión MedBot ronda 2
(docs/medical-review.md, 'atlas-registry 0.2.0-draft — revisión MedBot (ronda 2)')
más fidelidad atlas en IDs con malla real (docs/asset-sources.md).

No borra ni renombra IDs. No toca otros scripts del pipeline, UI, App, layers.ts ni assets.
Rutas vía pipeline/paths.py (relativas a ese fichero), no absolutas.
"""
from __future__ import annotations

import json
import shutil
import sys
from collections import Counter
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from paths import REGISTRY as REG, DOCS  # noqa: E402

BACKUP = DOCS / "_backup" / "atlas-registry-draft.0.3.0-draft.pre-0.4.0.json"
VERSION = "0.4.0-draft"
R2 = "MedBot r2"

# 44 bs.* con malla (Allen / AAN / HCP) — asset-sources.md
_MB = (
    "red_nucleus", "substantia_nigra", "corticospinal_tract",
    "superior_cerebellar_peduncle", "superior_colliculus", "pretectum",
    "periaqueductal_gray", "reticular_formation", "medial_lemniscus",
    "spinothalamic_tract", "medial_longitudinal_fasciculus",
)
_PONS = (
    "middle_cerebellar_peduncle", "reticular_formation", "corticospinal_tract",
    "medial_lemniscus", "spinothalamic_tract", "medial_longitudinal_fasciculus",
)
_MED = (
    "inferior_olivary_nucleus", "corticospinal_tract",
    "inferior_cerebellar_peduncle", "medial_lemniscus", "spinothalamic_tract",
)
BS_MESH = [
    f"bs.{lvl}.{lat}.{s}"
    for lat in "lr"
    for lvl, ss in (("midbrain", _MB), ("pons", _PONS), ("medulla", _MED))
    for s in ss
]
assert len(BS_MESH) == 44, len(BS_MESH)

# Patrón medular con malla PAM50 (C1–S5 × l/r) + hemicord (_HEMI). Sin malla: ver SC_NO_MESH.
SC_MESH_TRACTS = {
    "lateral_corticospinal", "anterior_corticospinal", "fasciculus_gracilis",
    "fasciculus_cuneatus", "lateral_spinothalamic", "ventral_spinocerebellar",
    "rubrospinal", "vestibulospinal", "reticulospinal", "dorsal_horn",
    "ventral_horn", "hemicord",
}
SC_NO_MESH = {
    "dorsal_spinocerebellar", "anterior_spinothalamic",
    "intermediolateral_column", "descending_sympathetic",
}

# 48 vasc.* con malla BodyParts3D (los que caen por fallback al grupo se dejan igual)
VASC_MESH = {
    "vasc.aca.l.a1", "vasc.aca.l.a2", "vasc.aca.l.callosomarginal", "vasc.aca.l.pericallosal",
    "vasc.aca.r.a1", "vasc.aca.r.a2", "vasc.aca.r.callosomarginal", "vasc.aca.r.pericallosal",
    "vasc.achoroidal.l.main", "vasc.achoroidal.r.main", "vasc.acomm.m.main",
    "vasc.aica.l.main", "vasc.aica.r.main", "vasc.asa.m.main",
    "vasc.basilar.m.group", "vasc.basilar.m.pontine_perforators",
    "vasc.ica.l.group", "vasc.ica.r.group",
    "vasc.mca.l.inferior_division", "vasc.mca.l.lenticulostriates", "vasc.mca.l.m1",
    "vasc.mca.l.m2_insular", "vasc.mca.l.m4_cortical",
    "vasc.mca.r.inferior_division", "vasc.mca.r.lenticulostriates", "vasc.mca.r.m1",
    "vasc.mca.r.m2_insular", "vasc.mca.r.m4_cortical",
    "vasc.pca.l.calcarine_branch", "vasc.pca.l.p1", "vasc.pca.l.p2",
    "vasc.pca.l.p3_p4_cortical", "vasc.pca.l.posterior_choroidal", "vasc.pca.l.thalamoperforators",
    "vasc.pca.r.calcarine_branch", "vasc.pca.r.p1", "vasc.pca.r.p2",
    "vasc.pca.r.p3_p4_cortical", "vasc.pca.r.posterior_choroidal", "vasc.pca.r.thalamoperforators",
    "vasc.pcomm.l.main", "vasc.pcomm.r.main",
    "vasc.pica.l.main", "vasc.pica.r.main", "vasc.sca.l.main", "vasc.sca.r.main",
    "vasc.vertebral.l.group", "vasc.vertebral.r.group",
}
assert len(VASC_MESH) == 48, len(VASC_MESH)

SIDE = {"l": ("izq.", "left"), "r": ("der.", "right")}
NAV = "Brainstem Navigator NO redistribuible; solo referencia bibliográfica"


def src_inhouse(label, note=None):
    s = {"atlas": "inhouse_schematic", "label": label}
    if note:
        s["note"] = note
    return [s]


def set_note(r, text):
    """Sustituye la nota si aún no lleva la marca de esta ronda (idempotente)."""
    cur = r.get("note") or r.get("notes") or ""
    if R2 in cur:
        return
    r["note"] = text
    if "notes" in r and r["id"].startswith(("vasc.", "terr.")):
        return


def add_member(r, mid):
    ms = r.setdefault("members", [])
    if mid not in ms:
        ms.append(mid)


def insert_after(order, anchor, rid):
    if rid in order:
        return
    i = order.index(anchor) + 1 if anchor in order else len(order)
    order.insert(i, rid)


def region(**kw):
    order = [
        "id", "type", "name_es", "name_en", "parent", "members",
        "laterality", "granularity", "fidelity", "body_side",
        "offset_segments", "priority", "vertebral_range", "vertebral_range_display",
        "status", "sources", "aliases", "also_from", "optional_shell",
        "fallback_to", "deprecated", "replaced_by", "note", "xref_hcpmmp",
    ]
    out = {}
    for k in order:
        if k in kw and kw[k] is not None:
            out[k] = kw[k]
    for k, v in kw.items():
        if k not in out and v is not None:
            out[k] = v
    return out


def fmt_vr(rng):
    def cap(x):
        return x[0].upper() + x[1:]
    a, b = rng[0], rng[1]
    if a == b:
        return f"≈{cap(a)} (±1)"
    return f"≈{cap(a)}–{cap(b)} (±1)"


def ensure(R, order, rec):
    rid = rec["id"]
    if rid in R:
        return R[rid], False
    rec.setdefault("status", "draft")
    rec.setdefault("fidelity", "schematic")
    obj = region(**rec)
    R[rid] = obj
    insert_after(order, rec.get("parent"), rid)
    return obj, True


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

    # ---------- 1) body_side: cocleares ipsi; vacío en riMLF, tectum, ARAS, vermis ----------
    for lat in "lr":
        r = R[f"bs.medulla.{lat}.cochlear_nuclei"]
        r["body_side"] = "ipsi"
        set_note(r, (
            f"{R2}. Hipoacusia nuclear o del VIII es ipsilateral. Las vías se hacen bilaterales "
            "después (cuerpo trapezoide / oliva superior); una lesión central por encima casi nunca "
            "ensordece un solo oído. Unión bulbo-protuberancia; un solo grupo en v1 (dorsal/ventral)."
        ))
        r["status"] = "reviewed_medbot" if r.get("status") == "draft" else r.get("status")

        for rid, note in (
            (f"bs.midbrain.{lat}.rimlf", (
                f"{R2}. La mirada vertical no es un lado corporal: body_side vacío (no usar bilat). "
                "Una lesión estrictamente unilateral del riMLF puede dar un déficit vertical más leve "
                "o transitorio; la parálisis vertical franca (Parinaud, infarto de Percheron) suele ser "
                "bilateral o de la comisura posterior (línea media)."
            )),
            (f"bs.midbrain.{lat}.tectum", (
                f"{R2}. Grupo v1: colículo superior + pretectal (Parinaud / mirada vertical). "
                "body_side vacío: la mirada vertical no es un lado corporal. Colículo inferior = v2."
            )),
            (f"bs.midbrain.{lat}.pretectum", (
                f"{R2}. Interviene en el reflejo fotomotor consensual (cruzado). "
                "body_side vacío: no hay una sola regla ipsi/contra/bilat fiable."
            )),
            (f"bs.midbrain.{lat}.superior_colliculus", (
                f"{R2}. Parte del tectum. body_side vacío (mirada vertical, no un lado corporal)."
            )),
            (f"bs.midbrain.{lat}.reticular_formation", (
                f"{R2}. ARAS / SARA (mesencéfalo). body_side vacío: el coma o el descenso de alerta "
                "exigen por lo general disfunción bilateral o paramediana extensa; no es un lado del cuerpo."
            )),
            (f"bs.pons.{lat}.reticular_formation", (
                f"{R2}. ARAS / SARA (puente). body_side vacío: el coma o el descenso de alerta "
                "exigen por lo general disfunción bilateral o paramediana extensa; no es un lado del cuerpo."
            )),
        ):
            rr = R[rid]
            rr.pop("body_side", None)
            set_note(rr, note)
            if rr.get("status") == "draft":
                rr["status"] = "reviewed_medbot"

    vermis = R["cb.m.vermis"]
    vermis.pop("body_side", None)
    set_note(vermis, (
        f"{R2}. laterality ya es m. Efecto axial / tronco / marcha, no un hemicuerpo ni ataxia "
        "apendicular bilateral (eso serían ambos hemisferios). body_side vacío: bilat confundiría."
    ))

    # ---------- 2) Vestibulares: dos IDs, tramos del mismo complejo ----------
    for lat, es, en in (("l", "izq.", "left"), ("r", "der.", "right")):
        pons = R[f"bs.pons.{lat}.vestibular_nuclei"]
        med = R[f"bs.medulla.{lat}.vestibular_nuclei"]
        set_note(pons, (
            f"{R2}. Tramo rostral (sobre todo núcleo superior; medial y lateral/Deiters también aquí) "
            f"del mismo complejo que {med['id']}. No deprecar ni alias. v1 no subdivide los 4 núcleos. "
            "Wallenberg usa el ID bulbar."
        ))
        set_note(med, (
            f"{R2}. Tramo caudal (sobre todo núcleo inferior; medial y lateral/Deiters también aquí) "
            f"del mismo complejo que {pons['id']}. Wallenberg usa este ID bulbar. v1 no subdivide los 4 núcleos."
        ))
        if med.get("status") == "draft":
            med["status"] = "reviewed_medbot"

    # ---------- 3) lateral_group: lista propuesta, sin cocleares ni motor dorsal del X ----------
    for lat in "lr":
        g = R[f"bs.medulla.{lat}.lateral_group"]
        want = [
            f"bs.medulla.{lat}.spinal_trigeminal_nucleus",
            f"bs.medulla.{lat}.spinal_trigeminal_tract",
            f"bs.medulla.{lat}.descending_sympathetic",
            f"bs.medulla.{lat}.nucleus_ambiguus",
            f"bs.medulla.{lat}.inferior_cerebellar_peduncle",
            f"bs.medulla.{lat}.spinothalamic_tract",
            f"bs.medulla.{lat}.vestibular_nuclei",
        ]
        g["members"] = list(want)
        set_note(g, (
            f"{R2}. Núcleo del Wallenberg clásico: núcleo y tracto espinal del V, simpática descendente, "
            "ambiguo, PCI, espinotalámico, núcleos vestibulares *bulbares*. Sin pirámide, lemnisco medial ni XII. "
            "Sin núcleos cocleares (más AICA / unión) ni núcleo motor dorsal del X (dorsomedial, trígono vagal). "
            "El núcleo del tracto solitario no es miembro: hallazgo ocasional (ageusia ipsilateral), inconstante. "
            "El ambiguo es muy localizador cuando está, pero no siempre se afecta (infartos más dorsales / PICA pura). "
            "Bloque más constante: vestibular, PCI, espinal V, espinotalámico y simpática. "
            "⚑ extensión variable según la arteria (vertebral vs PICA)."
        ))
        if g.get("status") == "draft":
            g["status"] = "reviewed_medbot"

    # ---------- 4) Broca y Wernicke ----------
    for lat, es, en in (("l", "izq.", "left"), ("r", "der.", "right")):
        broca = R[f"ctx.{lat}.grp_broca"]
        broca["members"] = [f"ctx.{lat}.parsopercularis", f"ctx.{lat}.parstriangularis"]
        broca["fidelity"] = "atlas"
        set_note(broca, (
            f"{R2}. Aceptado: pars opercularis + triangularis (BA 44/45). "
            "No incluir parsorbitalis (BA 47) en v1. Fidelidad atlas (parcelas DK). "
            "La dominancia no se asume en el atlas."
        ))
        if broca.get("status") == "draft":
            broca["status"] = "reviewed_medbot"

        wer = R[f"ctx.{lat}.grp_wernicke"]
        wer["parent"] = f"ctx.{lat}.superiortemporal"
        wer.pop("members", None)  # no asignar el STG completo
        wer["optional_shell"] = [f"ctx.{lat}.bankssts"]
        wer["fallback_to"] = f"ctx.{lat}.superiortemporal"
        set_note(wer, (
            f"{R2}. Sin límite de consenso (variabilidad real). v1 esquemático: núcleo = tercio posterior "
            "del giro temporal superior / planum temporale (recorte de vértices de superiortemporal, "
            "no la parcela entera: el STG anterior no es Wernicke). Cascarón opcional: bankssts "
            "(surco temporal superior posterior; comprensión) en optional_shell, no en members. "
            "No incluir supramarginal ni parietal inferior (afasia de conducción / Geschwind; parcelas de lenguaje aparte). "
            "Parent/fallback: superiortemporal (geometría DK). La dominancia no se asume en el atlas."
        ))
        if wer.get("status") == "draft":
            wer["status"] = "reviewed_medbot"

    # ---------- 5) Banda tronco; paracentral.m1_leg / s1_leg; borde cadera/muslo ----------
    for lat, es, en in (("l", "izq.", "left"), ("r", "der.", "right")):
        for gy, pri in (("precentral", "motor"), ("postcentral", "sensory")):
            tag = "M1" if gy == "precentral" else "S1"
            tr = R[f"ctx.{lat}.{gy}.trunk"]
            set_note(tr, (
                f"{R2}. Banda tronco aceptada: tira estrecha entre pierna y mano, cerca del borde superior "
                "de la convexidad. Útil en lesiones parasagitales / frontera ACA–ACM. Es pequeña y variable: "
                "no sobreinterpretar un hallazgo aislado de tronco. Orden medial→lateral: pierna, tronco, "
                "mano/brazo, cara. No es parcela DK (fidelity schematic)."
            ))
            if tr.get("status") == "draft":
                tr["status"] = "reviewed_medbot"
            lg = R[f"ctx.{lat}.{gy}.leg"]
            set_note(lg, (
                f"{R2}. Borde dorsomedial de la convexidad ({tag}): cadera y muslo proximal. "
                "El pie y la pierna distal están en la cara medial (territorio ACA): ver "
                f"ctx.{lat}.paracentral.{'m1' if gy=='precentral' else 's1'}_leg. "
                "⚑ el homúnculo varía entre sujetos. No es parcela DK."
            ))
            if lg.get("status") == "draft":
                lg["status"] = "reviewed_medbot"
            for band in ("face", "hand"):
                b = R[f"ctx.{lat}.{gy}.{band}"]
                if b.get("status") == "draft":
                    b["status"] = "reviewed_medbot"

        para = R[f"ctx.{lat}.paracentral"]
        # parcela DK mixta motor-sensitiva; se conservan los IDs de banda en pre/postcentral
        for key, pri, es_n, en_n in (
            ("m1_leg", "motor", "M1, pie y pierna distal (paracentral)", "M1 foot and distal leg (paracentral)"),
            ("s1_leg", "sensory", "S1, pie y pierna distal (paracentral)", "S1 foot and distal leg (paracentral)"),
        ):
            rid = f"ctx.{lat}.paracentral.{key}"
            _, is_new = ensure(R, order, dict(
                id=rid, type="region",
                name_es=f"{es_n} {es}", name_en=f"{en_n} {en}",
                parent=f"ctx.{lat}.paracentral", laterality=lat,
                granularity="fine", fidelity="schematic",
                body_side="contra", priority=pri, status="draft",
                sources=src_inhouse(f"paracentral_{key}"),
                fallback_to=f"ctx.{lat}.paracentral",
                note=(
                    f"{R2}. Pie y pierna distal en la cara medial del lóbulo paracentral (territorio ACA). "
                    "La parcela DK paracentral es mixta motor-sensitiva. "
                    f"Las bandas {('precentral' if key=='m1_leg' else 'postcentral')}.leg cubren el borde "
                    "dorsomedial (cadera/muslo proximal). ⚑ el homúnculo varía entre sujetos. "
                    "Sin geometría propia: fallback a paracentral (malla DK)."
                ),
            ))
            if is_new:
                added.append(rid)
            add_member(para, rid)
        set_note(para, (
            f"{R2}. Parcela DK mixta motor-sensitiva. Hijos: paracentral.m1_leg y paracentral.s1_leg "
            "(pie y pierna distal, cara medial, ACA). priority motor en la parcela padre es solo un "
            "defecto; cada hijo tiene el suyo. ⚑ homúnculo variable."
        ))

    # ---------- 6) Edinger-Westphal l/r, body_side ipsi ----------
    for lat in "lr":
        r = R[f"bs.midbrain.{lat}.edinger_westphal_nucleus"]
        r["body_side"] = "ipsi"
        r["laterality"] = lat
        set_note(r, (
            f"{R2}. Núcleos pareados paramedianos (l/r, no m). El impar es el subnúcleo caudal central "
            "del elevador, en el III somático. body_side ipsi para la pupila (el III lleva las fibras "
            "preganglionares ipsilaterales). Están muy cerca de la línea media: muchas lesiones "
            "mesencefálicas los afectan a ambos, y el reflejo es consensual, así que la lateralidad "
            "aislada es difícil de demostrar. v1: núcleo parasimpático pupilar emparejado."
        ))
        if r.get("status") == "draft":
            r["status"] = "reviewed_medbot"

    # ---------- 7) Sural: parent tibial + also_from peroneo común ----------
    for lat in "lr":
        r = R[f"pns.lumbosacral.{lat}.sural"]
        r["parent"] = f"pns.lumbosacral.{lat}.tibial"
        r["also_from"] = f"pns.lumbosacral.{lat}.common_peroneal"
        set_note(r, (
            f"{R2}. parent = tibial (ramo cutáneo sural medial, raíz más constante). "
            "also_from = peroneo común (comunicante sural / cutáneo sural lateral). "
            "⚑ la unión es variable (a veces casi solo tibial, a veces el comunicante es dominante o falta). "
            "No colgarlo del plexo ni del peroneo común."
        ))
        if r.get("status") == "draft":
            r["status"] = "reviewed_medbot"

    # ---------- 8) Cauda L2–S5, grupo espacial, parent de raíces = plexo, sin Co1 ----------
    for lat in "lr":
        g = R[f"pns.cauda_equina.{lat}.group"]
        members = [f"pns.lumbosacral.{lat}.root_{lv}" for lv in ("l2", "l3", "l4", "l5", "s1", "s2", "s3", "s4", "s5")]
        g["members"] = members
        set_note(g, (
            f"{R2}. Grupo espacial (raíces en el saco, por debajo del cono), no un segundo padre anatómico. "
            "Members L2–S5 (sin Co1: el par coccígeo no hace falta para el examen; sin miotoma ni dermatoma útil). "
            "Las raíces conservan parent = plexo lumbosacro (el mismo objeto en la cola y en el agujero). "
            "L1 queda en el borde (epicono / cono alto): solo en el plexo, con nota de que una lesión muy alta "
            "de la cola puede rozarlo. Clínica: asimétrico, radicular, arreflexia vs cono simétrico / esfínter precoz."
        ))
        if g.get("status") == "draft":
            g["status"] = "reviewed_medbot"
        for lv in ("l2", "l3", "l4", "l5", "s1", "s2", "s3", "s4", "s5"):
            rr = R[f"pns.lumbosacral.{lat}.root_{lv}"]
            rr["parent"] = f"pns.lumbosacral.{lat}.plexus"
            if rr.get("status") == "draft":
                rr["status"] = "reviewed_medbot"
        l1 = R[f"pns.lumbosacral.{lat}.root_l1"]
        l1["parent"] = f"pns.lumbosacral.{lat}.plexus"
        set_note(l1, (
            f"{R2}. L1 queda en el plexo, no en la cola (borde epicono / cono alto). "
            "Una lesión muy alta de la cola puede rozarlo."
        ))
        if l1.get("status") == "draft":
            l1["status"] = "reviewed_medbot"

    # ---------- 9) CST anterior: levels_valid [c1, t8] ----------
    pat = data["patterns"]["sc_tract_pattern"]
    for t in pat["tracts"]:
        if t["key"] == "anterior_corticospinal":
            t["levels_valid"] = ["c1", "t8"]
            t["note"] = (
                f"{R2}. Cruza a nivel segmentario. levels_valid [c1, t8] (el tracto existe de C1 a T8, "
                "no solo en T6–T8). Extinción ≈T6–T8, variable: la mayoría de las fibras terminan en "
                "cervical y torácico alto (axial/cintura); algunas descripciones admiten fibras más caudales. "
                "No es un corte rígido. Pesa poco para localizar (pesa el corticoespinal lateral)."
            )

    # ---------- 10) vertebral_range: display ≈ y ±1 ----------
    vm = data.setdefault("vertebral_mapping", {})
    vm["display_prefix"] = "≈"
    vm["tolerance"] = "±1"
    vm["display_template"] = "≈{from}–{to} (±1, variable)"
    vm["display_note"] = (
        f"{R2}. El visor debe mostrar siempre «≈, ±1, variable». Regla práctica, no un mapa individual. "
        "C1–C4 en 1:1 con la vértebra (no forzar el +1 en el cervical alto). El desplazamiento empieza "
        "en el cervical bajo: opcional C5≈C4–C5 y C6≈C5–C6 (esta versión mantiene 1:1 en C5–C6). "
        "Distinguir ocupación del cono (S1–Co1 ≈ T12–L1) vs terminación de la médula ≈ L1–L2 "
        "(rango descrito T12–L3 ⚑). sc.conus [t12, l1] es la ocupación, no la punta."
    )
    if "rule_es" in vm and "Mostrar siempre como ≈, ±1, variable." not in vm["rule_es"]:
        vm["rule_es"] = vm["rule_es"].rstrip() + " Mostrar siempre como ≈, ±1, variable."
    for r in R.values():
        if "vertebral_range" in r and isinstance(r["vertebral_range"], list) and len(r["vertebral_range"]) >= 2:
            r["vertebral_range_display"] = fmt_vr(r["vertebral_range"]) + ", variable"

    # ---------- 11) FLM pontino y mesencefálico: priority brainstem_cranial ----------
    for lat in "lr":
        for lvl in ("midbrain", "pons"):
            r = R[f"bs.{lvl}.{lat}.medial_longitudinal_fasciculus"]
            r["priority"] = "brainstem_cranial"
            r.setdefault("body_side", "ipsi")

    # ---------- Patrón: Onuf + parasimpático sacro; fidelidad de plantillas PAM50 ----------
    have = {t["key"] for t in pat["tracts"]}
    if "sacral_parasympathetic" not in have:
        pat["tracts"].append({
            "key": "sacral_parasympathetic",
            "name_es": "Parasimpático sacro (S2–S4)",
            "name_en": "Sacral parasympathetic (S2–S4)",
            "levels_valid": ["s2", "s4"],
            "body_side": "ipsi",
            "priority": "spinal",
            "fidelity": "schematic",
            "note": (
                f"{R2}. Vejiga y recto; cierra el diferencial cono vs cola. "
                "Sin malla propia (los IDs expandidos hacen fallback al segmento / asta). No es un músculo."
            ),
        })
    if "onuf" not in have:
        pat["tracts"].append({
            "key": "onuf",
            "name_es": "Núcleo de Onuf (S2–S4)",
            "name_en": "Onuf's nucleus (S2–S4)",
            "levels_valid": ["s2", "s4"],
            "body_side": "ipsi",
            "priority": "spinal",
            "fidelity": "schematic",
            "note": (
                f"{R2}. Esfínteres (cono vs cola). Sin malla propia. No es un músculo del atlas."
            ),
        })
    for t in pat["tracts"]:
        if t["key"] in SC_MESH_TRACTS:
            t["fidelity"] = "atlas"
        elif t["key"] in SC_NO_MESH or t["key"] in {"sacral_parasympathetic", "onuf"}:
            t.setdefault("fidelity", "schematic")
    extra = pat.get("note") or ""
    mark = f"{R2}: plantillas con malla PAM50 (C1–S5 × l/r, hemicord como _HEMI) pasan a fidelity atlas"
    if mark not in extra:
        pat["note"] = (extra + " " + mark + (
            ". Sin malla (siguen schematic): dorsal_spinocerebellar, anterior_spinothalamic, "
            "intermediolateral_column, descending_sympathetic, Co1, onuf, sacral_parasympathetic."
        )).strip()

    # ---------- Altas (orden pedido por MedBot / brief) ----------
    def add(**kw):
        _, is_new = ensure(R, order, kw)
        if is_new:
            added.append(kw["id"])

    for lat, es, en in (("l", "izq.", "left"), ("r", "der.", "right")):
        # 1. VPL / VPM
        add(id=f"sub.{lat}.vpl", type="region",
            name_es=f"Núcleo ventral posterolateral (VPL) {es}",
            name_en=f"Ventral posterolateral nucleus (VPL) {en}",
            parent=f"sub.{lat}.thalamus", laterality=lat, granularity="fine",
            fidelity="schematic", body_side="contra", priority="sensory",
            sources=src_inhouse("vpl"), fallback_to=f"sub.{lat}.thalamus",
            note=(f"{R2}. Cierra la vía sensitiva del cuerpo. body_side contra. "
                  "Sin geometría propia: fallback al tálamo (capa profundas, cuando exista)."))
        add(id=f"sub.{lat}.vpm", type="region",
            name_es=f"Núcleo ventral posteromedial (VPM) {es}",
            name_en=f"Ventral posteromedial nucleus (VPM) {en}",
            parent=f"sub.{lat}.thalamus", laterality=lat, granularity="fine",
            fidelity="schematic", body_side="contra", priority="sensory",
            sources=src_inhouse("vpm"), fallback_to=f"sub.{lat}.thalamus",
            note=(f"{R2}. Cierra la vía sensitiva de la cara. body_side contra. "
                  "Sin geometría propia: fallback al tálamo."))
        add_member(R[f"sub.{lat}.thalamus"], f"sub.{lat}.vpl")
        add_member(R[f"sub.{lat}.thalamus"], f"sub.{lat}.vpm")

        # 2. Vía visual
        add(id=f"wm.{lat}.optic_tract", type="region",
            name_es=f"Tracto óptico {es}", name_en=f"Optic tract {en}",
            laterality=lat, granularity="medium", fidelity="schematic",
            body_side="contra", priority="visual",
            sources=src_inhouse("optic_tract"),
            note=(f"{R2}. Tras el quiasma; no es un par craneal (no va en cn). "
                  "Lesión: hemianopsia homónima contralateral. Capa wm (profundas) aún sin malla."))
        add(id=f"sub.{lat}.lateral_geniculate", type="region",
            name_es=f"Cuerpo geniculado lateral (CGL) {es}",
            name_en=f"Lateral geniculate nucleus (LGN) {en}",
            parent=f"sub.{lat}.thalamus", laterality=lat, granularity="fine",
            fidelity="schematic", body_side="contra", priority="visual",
            sources=src_inhouse("lateral_geniculate"), fallback_to=f"sub.{lat}.thalamus",
            note=f"{R2}. Estación talámica de la vía visual. Fallback al tálamo.")
        add_member(R[f"sub.{lat}.thalamus"], f"sub.{lat}.lateral_geniculate")
        add(id=f"wm.{lat}.optic_radiation", type="group",
            name_es=f"Radiación óptica {es}", name_en=f"Optic radiation {en}",
            members=[f"wm.{lat}.optic_radiation_meyer", f"wm.{lat}.optic_radiation_parietal"],
            laterality=lat, granularity="medium", fidelity="schematic",
            body_side="contra", priority="visual",
            sources=src_inhouse("optic_radiation"),
            note=f"{R2}. Grupo: asa de Meyer (temporal) + parte parietal/dorsal.")
        add(id=f"wm.{lat}.optic_radiation_meyer", type="region",
            name_es=f"Radiación óptica, asa de Meyer (temporal) {es}",
            name_en=f"Optic radiation, Meyer's loop (temporal) {en}",
            parent=f"wm.{lat}.optic_radiation", laterality=lat, granularity="fine",
            fidelity="schematic", body_side="contra", priority="visual",
            sources=src_inhouse("optic_radiation_meyer"),
            note=(f"{R2}. Asa temporal: campo visual *superior* contralateral («pie en el cielo»)."))
        add(id=f"wm.{lat}.optic_radiation_parietal", type="region",
            name_es=f"Radiación óptica, parte parietal/dorsal {es}",
            name_en=f"Optic radiation, parietal/dorsal part {en}",
            parent=f"wm.{lat}.optic_radiation", laterality=lat, granularity="fine",
            fidelity="schematic", body_side="contra", priority="visual",
            sources=src_inhouse("optic_radiation_parietal"),
            note=f"{R2}. Radiación parietal/dorsal: campo visual *inferior* contralateral.")
        add(id=f"ctx.{lat}.pericalcarine.superior_bank", type="region",
            name_es=f"V1, banco superior (cúneo) {es}",
            name_en=f"V1 superior bank (cuneus) {en}",
            parent=f"ctx.{lat}.pericalcarine", laterality=lat, granularity="fine",
            fidelity="schematic", body_side="contra", priority="visual",
            sources=src_inhouse("v1_superior_bank"), fallback_to=f"ctx.{lat}.pericalcarine",
            note=(f"{R2}. Banco superior de la calcarina (cúneo) ↔ campo visual *inferior*. "
                  "pericalcarine DK ≈ V1 (aproximación). Sin geometría propia: fallback a pericalcarine. "
                  "La mácula se proyecta al polo occipital (respeto macular en PCA)."))
        add(id=f"ctx.{lat}.pericalcarine.inferior_bank", type="region",
            name_es=f"V1, banco inferior (lingual) {es}",
            name_en=f"V1 inferior bank (lingual) {en}",
            parent=f"ctx.{lat}.pericalcarine", laterality=lat, granularity="fine",
            fidelity="schematic", body_side="contra", priority="visual",
            sources=src_inhouse("v1_inferior_bank"), fallback_to=f"ctx.{lat}.pericalcarine",
            note=(f"{R2}. Banco inferior de la calcarina (lingual) ↔ campo visual *superior*. "
                  "Fallback a pericalcarine (malla DK)."))
        add_member(R[f"ctx.{lat}.pericalcarine"], f"ctx.{lat}.pericalcarine.superior_bank")
        add_member(R[f"ctx.{lat}.pericalcarine"], f"ctx.{lat}.pericalcarine.inferior_bank")

        # 3. V1 / V2 / V3 + ganglio de Gasser
        nerve5 = R[f"cn.5.{lat}.nerve"]
        # El nervio no tiene malla en el glb actual: colgarlo de pons.m.gross
        # permite que V1–V3 / Gasser (y el propio nervio) caigan a un ancestro con geometría.
        if not nerve5.get("parent"):
            nerve5["parent"] = "bs.pons.m.gross"
        for key, es_n, en_n, extra in (
            ("gasserian_ganglion", "Ganglio de Gasser (trigémino)", "Gasserian (trigeminal) ganglion",
             "Sensibilidad facial, reflejo corneal."),
            ("v1", "N. oftálmico (V1)", "Ophthalmic nerve (V1)", "Territorio oftálmico; reflejo corneal."),
            ("v2", "N. maxilar (V2)", "Maxillary nerve (V2)", "Territorio maxilar."),
            ("v3", "N. mandibular (V3)", "Mandibular nerve (V3)", "Territorio mandibular (también motor masticatorio)."),
        ):
            rid = f"cn.5.{lat}.{key}"
            add(id=rid, type="region",
                name_es=f"{es_n} {es}", name_en=f"{en_n} {en}",
                parent=f"cn.5.{lat}.nerve", laterality=lat, granularity="fine",
                fidelity="schematic", body_side="ipsi", priority="brainstem_cranial",
                sources=src_inhouse(key), fallback_to=f"cn.5.{lat}.nerve",
                note=(f"{R2}. {extra} Parent/fallback: cn.5.{lat}.nerve "
                      "(la malla actual del tronco no incluye pares craneales; el nervio cuelga de bs.pons.m.gross para fallback con geometría)."))
            add_member(nerve5, rid)

        # 5. VIII dividido (después de parasimpático/Onuf en el patrón)
        nerve8 = R[f"cn.8.{lat}.nerve"]
        if not nerve8.get("parent"):
            nerve8["parent"] = "bs.pons.m.gross"  # salida en la unión; ancestro con malla
        add(id=f"cn.8.{lat}.cochlear", type="region",
            name_es=f"N. coclear (VIII) {es}", name_en=f"Cochlear nerve (VIII) {en}",
            parent=f"cn.8.{lat}.nerve", laterality=lat, granularity="fine",
            fidelity="schematic", body_side="ipsi", priority="brainstem_cranial",
            sources=src_inhouse("cochlear_nerve"), fallback_to=f"cn.8.{lat}.nerve",
            note=(f"{R2}. División coclear del VIII (hipoacusia / AICA). Fallback al nervio VIII."))
        add(id=f"cn.8.{lat}.vestibular", type="region",
            name_es=f"N. vestibular (VIII) {es}", name_en=f"Vestibular nerve (VIII) {en}",
            parent=f"cn.8.{lat}.nerve", laterality=lat, granularity="fine",
            fidelity="schematic", body_side="ipsi", priority="brainstem_cranial",
            sources=src_inhouse("vestibular_nerve"), fallback_to=f"cn.8.{lat}.nerve",
            note=(f"{R2}. División vestibular del VIII (síndrome vestibular periférico). Fallback al nervio VIII."))
        add_member(nerve8, f"cn.8.{lat}.cochlear")
        add_member(nerve8, f"cn.8.{lat}.vestibular")

        # 6. FEF
        add(id=f"ctx.{lat}.grp_fef", type="region",
            name_es=f"Campo ocular frontal (FEF) {es}",
            name_en=f"Frontal eye field (FEF) {en}",
            parent=f"ctx.{lat}.caudalmiddlefrontal", laterality=lat, granularity="fine",
            fidelity="schematic", priority="frontal_eye_field",
            sources=src_inhouse("frontal_eye_field"), fallback_to=f"ctx.{lat}.caudalmiddlefrontal",
            note=(f"{R2}. v1.5. Lesión destructiva: mirada hacia la lesión. "
                  "No es parcela DK (aproximación: caudal middle frontal / cruce precentral–surco frontal superior). "
                  "Sin geometría propia: fallback a caudalmiddlefrontal. body_side vacío (es mirada, no un hemicuerpo)."))

        # 7. STN
        add(id=f"sub.{lat}.subthalamic_nucleus", type="region",
            name_es=f"Núcleo subtalámico {es}", name_en=f"Subthalamic nucleus {en}",
            laterality=lat, granularity="fine", fidelity="schematic",
            body_side="contra", priority="basal_ganglia",
            sources=src_inhouse("subthalamic_nucleus"),
            note=(f"{R2}. v1.5. Hemibalismo contralateral. Capa sub (profundas) aún sin malla."))

        # 8. Trigeminotalámico ventral (por nivel, como el espinotalámico)
        for lvl, es_lvl, en_lvl in (
            ("midbrain", "mesencéfalo", "midbrain"),
            ("pons", "puente", "pons"),
            ("medulla", "bulbo", "medulla"),
        ):
            add(id=f"bs.{lvl}.{lat}.ventral_trigeminothalamic_tract", type="region",
                name_es=f"Tracto trigeminotalámico ventral ({es_lvl}) {es}",
                name_en=f"Ventral trigeminothalamic tract ({en_lvl}) {en}",
                parent=f"bs.{lvl}.m.gross", laterality=lat, granularity="fine",
                fidelity="schematic", body_side="contra", priority="sensory",
                sources=src_inhouse("ventral_trigeminothalamic_tract", NAV),
                fallback_to=f"bs.{lvl}.{lat}.spinothalamic_tract",
                note=(f"{R2}. v1.5. Cara contralateral una vez cruzado (2.ª neurona). "
                      "Sin malla propia: fallback al espinotalámico del mismo nivel (malla Allen), "
                      "que es el vecino de la vía anterolateral, no un ancestro anatómico estricto."))

        # 9. FLM bulbar
        add(id=f"bs.medulla.{lat}.medial_longitudinal_fasciculus", type="region",
            name_es=f"Fascículo longitudinal medial (bulbo) {es}",
            name_en=f"MLF (medulla) {en}",
            parent="bs.medulla.m.gross", laterality=lat, granularity="fine",
            fidelity="schematic", body_side="ipsi", priority="brainstem_cranial",
            sources=src_inhouse("medial_longitudinal_fasciculus"),
            fallback_to=f"bs.pons.{lat}.medial_longitudinal_fasciculus",
            note=(f"{R2}. Continuidad anatómica del FLM (baja prioridad). "
                  "La OIN se localiza con el FLM pontino/mesencefálico, que ya tiene malla. "
                  "Sin malla propia: fallback al FLM pontino (mismo lado)."))

    # ---------- Fidelidad atlas en IDs con malla real ----------
    fid_changed = []
    for rid in BS_MESH:
        r = R[rid]
        if r.get("fallback_to"):
            continue
        if r.get("fidelity") != "atlas":
            r["fidelity"] = "atlas"
            fid_changed.append(rid)
    for rid in VASC_MESH:
        r = R[rid]
        if r.get("fallback_to"):
            continue  # los que caen por fallback se quedan
        if r.get("fidelity") != "atlas":
            r["fidelity"] = "atlas"
            fid_changed.append(rid)
    # terr.* con Liu y geometría propia (sin fallback_to) que siguieran schematic
    for r in R.values():
        if not r["id"].startswith("terr."):
            continue
        if r.get("fallback_to"):
            continue
        srcs = r.get("sources") or []
        has_liu = any(s.get("atlas") == "liu_2023_arterial_territories" for s in srcs)
        if has_liu and r.get("fidelity") != "atlas":
            r["fidelity"] = "atlas"
            fid_changed.append(r["id"])

    # ---------- metadatos de versión ----------
    data["registry_version"] = VERSION
    data["status"] = (
        "0.4.0-draft — revisión MedBot ronda 2 aplicada (body_side, vestibulares, lateral_group, "
        "Broca/Wernicke, bandas M1/S1 y paracentral, EW, sural, cauda, CST anterior, vertebral_range, "
        "FLM, altas de vía sensitiva/visual/V1–V3/VIII/FEF/STN/trigeminotalámico/FLM bulbar/Onuf). "
        "IDs con malla real (44 bs.*, plantillas PAM50 + hemicord, 48 vasc.* BP3D, terr.* Liu sin fallback) "
        "pasan a fidelity atlas. Altas nuevas status=draft. Los que solo tienen fallback conservan fidelity."
    )

    data["regions"] = [R[i] for i in order if i in R]
    # por si algún id nuevo no quedó en order
    for i in R:
        if i not in order:
            data["regions"].append(R[i])

    # ---------- validación ----------
    ids = [r["id"] for r in data["regions"]]
    idset = set(ids)
    dups = [i for i, c in Counter(ids).items() if c > 1]
    missing_p = [(r["id"], r["parent"]) for r in data["regions"] if r.get("parent") and r["parent"] not in idset]
    bad_m = [(r["id"], m) for r in data["regions"] for m in (r.get("members") or []) if m not in idset]
    if dups or missing_p or bad_m:
        raise SystemExit(f"VALIDACIÓN FALLIDA dups={dups} parents={missing_p} members={bad_m}")
    if len(idset) != len(ids):
        raise SystemExit("IDs no únicos")

    Path(REG).write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n")
    print(f"registry_version {ver_before} -> {VERSION}")
    print(f"regiones {n_before} -> {len(data['regions'])}  altas nuevas esta pasada: {len(added)}")
    print(f"fidelity schematic->atlas: {len(fid_changed)}")
    if added:
        print("altas:", ", ".join(added))
    print("BACKUP", BACKUP if BACKUP.exists() else "missing")
    print("VALIDATION OK")


if __name__ == "__main__":
    main()
