#!/usr/bin/env python3
"""Migración idempotente 0.4.0-draft -> 0.4.1-draft.

A) Revisión MedBot ronda 3 (docs/medical-review.md).
B) label_short ≤ 14 caracteres (sin lado) según NeuroDesign / MedBot §3.4.

No borra ni renombra IDs. Rutas vía pipeline/paths.py. Regenera public/registry.json.
"""
from __future__ import annotations

import json
import shutil
import subprocess
import sys
from collections import Counter
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from paths import REGISTRY as REG, DOCS, REGISTRY_PUBLIC  # noqa: E402

BACKUP = DOCS / "_backup" / "atlas-registry-draft.0.4.0-draft.pre-0.4.1.json"
VERSION = "0.4.1-draft"
R3 = "MedBot r3"
MAX_SHORT = 14


def short_base(s: str) -> str:
    for suf in (" izq.", " der."):
        if s.endswith(suf):
            return s[: -len(suf)]
    return s


def assert_short(s: str, where: str):
    b = short_base(s)
    if len(b) > MAX_SHORT:
        raise SystemExit(f"label_short demasiado largo ({len(b)}>{MAX_SHORT}) en {where}: {b!r}")
    if "M1" in b and not b.startswith("ACM"):
        raise SystemExit(f"label_short no debe usar 'M1' para corteza ({where}): {b!r}")
    if "Wallenberg" in b:
        raise SystemExit(f"label_short no debe llevar 'Wallenberg' ({where}): {b!r}")


def set_note(r, text):
    cur = r.get("note") or ""
    if R3 in cur:
        return
    r["note"] = text


def ensure_region(R, order, rec):
    rid = rec["id"]
    if rid in R:
        return False
    R[rid] = rec
    anchor = rec.get("parent")
    i = order.index(anchor) + 1 if anchor in order else len(order)
    order.insert(i, rid)
    return True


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
    names_fixed = []

    # =====================================================================
    # A) MedBot ronda 3
    # =====================================================================

    # 1) Quitar parent=bs.pons.m.gross de cn.5/cn.8; fallback_to display_approx
    for lat in "lr":
        for num, extra in (
            (5, "El V extraaxial (Gasser en el cavum de Meckel; V1–V3 salen por la base del cráneo) no es parte del puente."),
            (8, "El VIII entra en el ángulo pontocerebeloso / unión, no es parte del puente grueso. Fallback al puente = aproximación de visualización (no hay ID de unión)."),
        ):
            r = R[f"cn.{num}.{lat}.nerve"]
            if r.get("parent") == "bs.pons.m.gross":
                r.pop("parent")
            r["fallback_to"] = "bs.pons.m.gross"
            r["fallback_kind"] = "display_approx"
            set_note(r, (
                f"{R3}. {extra} Se retira parent=bs.pons.m.gross (ensuciaba el árbol). "
                "fallback_to el grosor pontino es solo aproximación de visualización "
                "(fallback_kind=display_approx), no identidad anatómica, mientras no haya malla de pares."
            ))

    # STN: no colgar del tálamo; padre subtálamo (sub.*); fallback display_approx al mesencéfalo
    for lat, es, en in (("l", "izq.", "left"), ("r", "der.", "right")):
        gid = f"sub.{lat}.subthalamus"
        if ensure_region(R, order, {
            "id": gid, "type": "group",
            "name_es": f"Subtálamo {es}", "name_en": f"Subthalamus {en}",
            "laterality": lat, "granularity": "medium", "fidelity": "schematic",
            "priority": "basal_ganglia", "status": "draft",
            "members": [f"sub.{lat}.subthalamic_nucleus"],
            "sources": [{"atlas": "inhouse_schematic", "label": "subthalamus"}],
            "note": (
                f"{R3}. Grupo del subtálamo / diencéfalo ventral (no es tálamo). "
                "Miembro: núcleo subtalámico."
            ),
        }):
            added.append(gid)
        else:
            g = R[gid]
            mem = g.setdefault("members", [])
            sid = f"sub.{lat}.subthalamic_nucleus"
            if sid not in mem:
                mem.append(sid)
        stn = R[f"sub.{lat}.subthalamic_nucleus"]
        if stn.get("parent") in (f"sub.{lat}.thalamus", "sub.l.thalamus", "sub.r.thalamus"):
            stn.pop("parent")
        stn["parent"] = gid
        stn["fallback_to"] = "bs.midbrain.m.gross"
        stn["fallback_kind"] = "display_approx"
        # no debe figurar como miembro del tálamo
        thal = R[f"sub.{lat}.thalamus"]
        if f"sub.{lat}.subthalamic_nucleus" in (thal.get("members") or []):
            thal["members"] = [m for m in thal["members"] if m != f"sub.{lat}.subthalamic_nucleus"]
        set_note(stn, (
            f"{R3}. parent = subtálamo (sub.{lat}.subthalamus), no el tálamo (no es un núcleo talámico). "
            "body_side contra (hemibalismo). fallback_to = mesencéfalo rostral / unión "
            "mesencéfalo-diencéfalo (bs.midbrain.m.gross), fallback_kind=display_approx "
            "(vecino tosco, no identidad anatómica)."
        ))

    # Trigeminotalámico: fallback al lemnisco medial, no al espinotalámico.
    # En bulbo, contra es aproximación (aún cruza).
    for lat in "lr":
        for lvl in ("midbrain", "pons", "medulla"):
            r = R[f"bs.{lvl}.{lat}.ventral_trigeminothalamic_tract"]
            r["fallback_to"] = f"bs.{lvl}.{lat}.medial_lemniscus"
            r["fallback_kind"] = "display_approx"
            if lvl in ("midbrain", "pons"):
                r["fallback_to_secondary"] = f"bs.{lvl}.{lat}.spinothalamic_tract"
                set_note(r, (
                    f"{R3}. Una vez cruzado asciende junto al lemnisco medial (hacia el VPM). "
                    "fallback_to = lemnisco medial del mismo lado y nivel "
                    "(fallback_kind=display_approx, no identidad). "
                    "El espinotalámico queda como fallback_to_secondary (vecino más lateral), no como primero. "
                    "body_side=contra (ya cruzado)."
                ))
            else:
                r.pop("fallback_to_secondary", None)
                r["body_side"] = "contra"
                set_note(r, (
                    f"{R3}. En el bulbo el tracto aún está cruzando: body_side=contra vale para las "
                    "fibras ya cruzadas, con nota de aproximación. "
                    "fallback_to = lemnisco medial del mismo nivel (display_approx), "
                    "NO el espinotalámico bulbar (eso sugeriría un Wallenberg, que no es el sitio). "
                    "Si no hubiera malla del lemnisco, caer al grosor de este nivel, no al espinotalámico."
                ))

    # FLM bulbar: fallback al bulbo entero, no al FLM pontino (el parent ya es medulla.m.gross)
    for lat in "lr":
        r = R[f"bs.medulla.{lat}.medial_longitudinal_fasciculus"]
        r["fallback_to"] = "bs.medulla.m.gross"
        # ancestro anatómico (el propio nivel), no display_approx
        r.pop("fallback_kind", None)
        set_note(r, (
            f"{R3}. Continuidad del fascículo; la OIN se localiza con el FLM pontino/mesencefálico. "
            "fallback_to = bs.medulla.m.gross (nivel correcto, grosero). "
            "No usar el FLM pontino (marcaría puente, territorio típico de OIN, cuando la hipótesis es bulbar). "
            "El FLM pontino solo como último recurso, con aviso de que es el tramo rostral, no el sitio de la lesión."
        ))

    # 3) Vestibular: no crear grupo; las notas cruzadas de 0.4 bastan (se conservan / se reafirma)
    # (no-op intencional)

    # 4) FEF: caudalmiddlefrontal (ya lo era); nota y TODO de banda de vértices
    for lat in "lr":
        r = R[f"ctx.{lat}.grp_fef"]
        r["parent"] = f"ctx.{lat}.caudalmiddlefrontal"
        r["fallback_to"] = f"ctx.{lat}.caudalmiddlefrontal"
        r["fallback_kind"] = "display_approx"  # parcela entera ≈ FEF, no identidad
        r["geometry_todo"] = {
            "kind": "vertex_band",
            "where": "unión surco frontal superior – surco precentral (parte posterior del giro frontal medio)",
            "parcels": [f"ctx.{lat}.caudalmiddlefrontal"],
            "may_touch": [f"ctx.{lat}.superiorfrontal", f"ctx.{lat}.precentral"],
            "build": "TODO: extender viewer3d/pipeline/build_cortex.py para recortar vértices en esa unión; no regenerar glb en 0.4.1",
        }
        set_note(r, (
            f"{R3}. Fallback a caudalmiddlefrontal (no superiorfrontal: esa parcela es enorme e incluye "
            "corteza medial, AES/pre-AES). Parte posterior del giro frontal medio en la unión con el "
            "surco precentral (⚑ variable). Enseñanza habitual, a menudo BA 8. Puede rozar el borde "
            "lateral de superiorfrontal y la orilla anterior de precentral; el fallback es aproximación "
            "de visualización (fallback_kind=display_approx). "
            "TODO: cuando build_cortex permita una banda de vértices en la unión surco frontal "
            "superior–surco precentral, usarla en lugar de la parcela entera. No se regeneran los glb en esta versión."
        ))

    # priority_note: ya hay región FEF
    pn = data.get("priority_note") or ""
    if "aún no hay región FEF" in pn:
        data["priority_note"] = pn.replace(
            "frontal_eye_field está en el enum; aún no hay región FEF (v1.5).",
            "frontal_eye_field está en el enum; región: ctx.{l,r}.grp_fef.",
        )

    # 5) Wernicke: recorte operativo (Heschl posterior + bankssts detrás del mismo plano)
    for lat in "lr":
        r = R[f"ctx.{lat}.grp_wernicke"]
        r["parent"] = f"ctx.{lat}.superiortemporal"
        r["fallback_to"] = f"ctx.{lat}.superiortemporal"
        r["optional_shell"] = [f"ctx.{lat}.bankssts"]
        # no incluir transversetemporal
        r["geometry_todo"] = {
            "kind": "vertex_crop",
            "universe": f"ctx.{lat}.superiortemporal",
            "cut_plane": (
                "margen posterior del giro transverso de Heschl (transversetemporal); "
                "hito alternativo en la convexidad: pie del giro poscentral"
            ),
            "keep": "vértices de superiortemporal por detrás de ese plano (STG lateral posterior + planum temporale)",
            "optional_shell_crop": f"vértices de bankssts posteriores al mismo plano ({r['optional_shell'][0]})",
            "exclude": [
                f"ctx.{lat}.transversetemporal",
                f"ctx.{lat}.supramarginal",
                f"ctx.{lat}.inferiorparietal",
            ],
            "note": "criterio MedBot ⚑, sin referencia publicada; no es un recorte publicado sobre DK",
            "build": "TODO: recorte de vértices en pipeline cuando se implemente; no regenerar glb en 0.4.1",
        }
        set_note(r, (
            f"{R3}. Criterio MedBot ⚑, sin referencia publicada, convención operativa (no hay límite de consenso). "
            "Universo = vértices de superiortemporal (no el lóbulo entero). "
            "Plano coronal de corte = margen posterior de Heschl (transversetemporal); "
            "conservar solo lo que queda por detrás (STG posterior + planum temporale). "
            "NO incluir transversetemporal (A1), ni supramarginal, ni inferiorparietal, ni el polo, "
            "ni los dos tercios anteriores del STG. "
            "Cascarón opcional: bankssts por detrás del mismo plano (optional_shell), no members. "
            "El «tercio posterior» es una fracción aproximada; el corte en el margen posterior de Heschl "
            "es más reproducible. Definición geométrica solo como metadato/TODO (geometry_todo); no se regeneran glb."
        ))

    # 6) Onuf vs parasimpático sacro: fallbacks distintos; S3–S4 aproximación; levels_valid [s2,s4]
    pat = data["patterns"]["sc_tract_pattern"]
    for t in pat["tracts"]:
        if t["key"] == "onuf":
            t["levels_valid"] = ["s2", "s4"]
            t["fallback_to_template"] = "sc.{level}.{lat}.ventral_horn"
            t["fallback_kind"] = "display_approx"
            t["mesh_levels"] = ["s2"]
            t["beyond_mesh_fallback"] = {
                "to_template": "sc.s2.{lat}.ventral_horn",
                "fallback_kind": "display_approx",
            }
            t["note"] = (
                f"{R3}. Asta ventral (lámina IX), principalmente S2–S3, rango habitual S2–S4 "
                "(a veces se menciona S1) ⚑. levels_valid [s2, s4] (no recortar a S2 por falta de malla). "
                "fallback_to = asta ventral del mismo nivel, NO el parasimpático sacro. "
                "Geometría PAM50 hasta S2; S3–S4 esquemáticos — aproximación de visualización "
                "(mostrar S2 si es lo único disponible, con rótulo; no mapear en silencio S3–S4 sobre S2)."
            )
        elif t["key"] == "sacral_parasympathetic":
            t["levels_valid"] = ["s2", "s4"]
            t["fallback_to_template"] = "sc.{level}.m.cord"
            t["fallback_kind"] = "display_approx"
            t["mesh_levels"] = ["s2"]
            t["beyond_mesh_fallback"] = {
                "to_template": "sc.s2.m.cord",
                "fallback_kind": "display_approx",
            }
            t["note"] = (
                f"{R3}. Columna intermediolateral sacra, S2–S4 (vejiga, recto). "
                "levels_valid [s2, s4]. fallback_to = segmento medular grueso del mismo nivel "
                "(no hay IML sacro en la malla; IML del patrón es T1–L2). "
                "NO caer a Onuf ni al asta ventral. "
                "Geometría PAM50 hasta S2; S3–S4 esquemáticos — aproximación de visualización "
                "(no fundir Onuf con el parasimpático; no mapear en silencio S3–S4 sobre S2)."
            )

    data.setdefault("fallback_kind_values", [])
    if "display_approx" not in data["fallback_kind_values"]:
        data["fallback_kind_values"] = ["display_approx"]
    data["fallback_kind_note"] = (
        "display_approx: el fallback_to no es ancestro anatómico ni la misma estructura; "
        "el visor debe rotularlo como «aproximación, no es la estructura». "
        "Si fallback_kind se omite y hay fallback_to, se interpreta como ancestro o grupo propio."
    )

    # =====================================================================
    # B) Nombres del registro (MedBot §3.4) + label_short
    # =====================================================================

    # 1. Pares: «Par craneal 5 (Trigémino)» → «Nervio trigémino (V)»
    cn_names = {
        1: ("olfatorio", "olfactory", "I"),
        2: ("óptico", "optic", "II"),
        3: ("oculomotor", "oculomotor", "III"),
        4: ("troclear", "trochlear", "IV"),
        5: ("trigémino", "trigeminal", "V"),
        6: ("abducens", "abducens", "VI"),
        7: ("facial", "facial", "VII"),
        8: ("vestibulococlear", "vestibulocochlear", "VIII"),
        9: ("glosofaríngeo", "glossopharyngeal", "IX"),
        10: ("vago", "vagus", "X"),
        11: ("accesorio", "accessory", "XI"),
        12: ("hipogloso", "hypoglossal", "XII"),
    }
    cn_changed = 0
    for num, (es_n, en_n, rom) in cn_names.items():
        for lat, side_es, side_en in (("l", "izq.", "left"), ("r", "der.", "right")):
            r = R[f"cn.{num}.{lat}.nerve"]
            new_es = f"Nervio {es_n} ({rom}) {side_es}"
            new_en = f"{en_n.capitalize()} nerve ({rom}) {side_en}"
            if r["name_es"] != new_es:
                r["name_es"] = new_es
                r["name_en"] = new_en
                cn_changed += 1
    if cn_changed:
        names_fixed.append(f"pares craneales «Par craneal N (…)» → «Nervio … (I–XII)» ({cn_changed} name_es)")

    # 2. Bulbo lateral sin Wallenberg
    lg_changed = 0
    for lat, es, en in (("l", "izq.", "left"), ("r", "der.", "right")):
        r = R[f"bs.medulla.{lat}.lateral_group"]
        new_es = f"Bulbo lateral {es}"
        new_en = f"Lateral medulla {en}"
        if r["name_es"] != new_es:
            r["name_es"] = new_es
            r["name_en"] = new_en
            lg_changed += 1
        if "Wallenberg" in (r.get("name_es") or ""):
            raise SystemExit("Wallenberg sigue en name_es de lateral_group")
    if lg_changed or True:
        if "Bulbo lateral" not in " ".join(names_fixed):
            names_fixed.append("«Bulbo lateral (grupo Wallenberg)» → «Bulbo lateral»")

    # 3. Precentral / Poscentral
    pc_changed = 0
    for lat, es, en in (("l", "izq.", "left"), ("r", "der.", "right")):
        r = R[f"ctx.{lat}.precentral"]
        nes, nen = f"Corteza motora primaria (giro precentral) {es}", f"Primary motor cortex (precentral gyrus) {en}"
        if r["name_es"] != nes:
            r["name_es"], r["name_en"] = nes, nen
            pc_changed += 1
        r = R[f"ctx.{lat}.postcentral"]
        nes, nen = (
            f"Corteza somatosensitiva primaria (giro poscentral) {es}",
            f"Primary somatosensory cortex (postcentral gyrus) {en}",
        )
        if r["name_es"] != nes:
            r["name_es"], r["name_en"] = nes, nen
            pc_changed += 1
    if pc_changed or "precentral" not in " ".join(names_fixed).lower():
        names_fixed.append(
            "«Precentral/Poscentral» → «Corteza motora primaria (giro precentral)» / "
            "«Corteza somatosensitiva primaria (giro poscentral)»"
        )

    # 4. Médula espinal (completa) → Médula espinal  (el «tercer» nombre junto con pars)
    # 5. Pars opercular/triangular → Porción opercular/triangular
    if R["sc.cord"]["name_es"] != "Médula espinal":
        R["sc.cord"]["name_es"] = "Médula espinal"
        R["sc.cord"]["name_en"] = "Spinal cord"
    names_fixed.append("«Médula espinal (completa)» → «Médula espinal»")

    pars_map = {
        "parsopercularis": ("Porción opercular", "Pars opercularis"),
        "parstriangularis": ("Porción triangular", "Pars triangularis"),
        "parsorbitalis": ("Porción orbitaria", "Pars orbitalis"),
    }
    for lat, es, en in (("l", "izq.", "left"), ("r", "der.", "right")):
        for key, (es_n, en_n) in pars_map.items():
            r = R[f"ctx.{lat}.{key}"]
            r["name_es"] = f"{es_n} {es}"
            r["name_en"] = f"{en_n} {en}"
    names_fixed.append("«Pars opercular/triangular» → «Porción opercular/triangular» (también orbitaria)")

    # ---------- label_short (base, sin lado) ----------
    # Clave = id con {lat} o id exacto, o sufijo tras el último tramo significativo.
    # Se aplica a malla + uso frecuente (y a los IDs nuevos de esta línea).
    SHORT_EXACT = {
        "sc.cord": "Médula",
        "sc.conus": "Cono medular",
        "cn.2.m.chiasm": "Quiasma óptico",
        "cb.m.vermis": "Vermis",
        "wm.m.corpus_callosum": "Cuerpo calloso",
        "bs.midbrain.m.gross": "Mesencéfalo",
        "bs.pons.m.gross": "Protuberancia",
        "bs.medulla.m.gross": "Bulbo",
        "vasc.basilar.m.group": "A. basilar",
        "vasc.basilar.m.proximal": "Basilar prox.",
        "vasc.basilar.m.mid": "Basilar media",
        "vasc.basilar.m.distal_tip": "Basilar punta",
        "vasc.basilar.m.pontine_perforators": "Perf. pontinas",
        "vasc.acomm.m.main": "ACoA",
        "vasc.asa.m.main": "A. esp. ant.",
        "terr.vb.m.basilar": "Terr. basilar",
        "terr.sc.m.anterior_spinal": "T. esp. ant.",
        "terr.sc.m.posterior_spinal": "T. esp. post.",
    }
    # sufijo de ctx / sub / wm / cb / pns / cn / bs estructura
    SHORT_SUFFIX = {
        # corteza
        "hemisphere": "Corteza",
        "lobe_frontal": "Frontal",
        "lobe_parietal": "Parietal",
        "lobe_temporal": "Temporal",
        "lobe_occipital": "Occipital",
        "lobe_limbic": "Cingulado",
        "lobe_insular": "Ínsula",
        "precentral": "C. motora",
        "precentral.face": "Motora, cara",
        "precentral.hand": "Motora, mano",
        "precentral.trunk": "Motora, tronco",
        "precentral.leg": "Motora, pierna",
        "postcentral": "C. sensitiva",
        "postcentral.face": "Sens., cara",
        "postcentral.hand": "Sens., mano",
        "postcentral.trunk": "Sens., tronco",
        "postcentral.leg": "Sens., pierna",
        "paracentral": "Paracentral",
        "paracentral.m1_leg": "Motora, pierna",
        "paracentral.s1_leg": "Sens., pierna",
        "parsopercularis": "P. opercular",
        "parstriangularis": "P. triangular",
        "parsorbitalis": "P. orbitaria",
        "caudalmiddlefrontal": "F. med. caud.",
        "rostralmiddlefrontal": "F. med. rostr.",
        "superiorfrontal": "F. superior",
        "lateralorbitofrontal": "OFC lateral",
        "medialorbitofrontal": "OFC medial",
        "frontalpole": "Polo frontal",
        "superiortemporal": "T. superior",
        "middletemporal": "T. medio",
        "inferiortemporal": "T. inferior",
        "transversetemporal": "Heschl",
        "bankssts": "Banks STS",
        "temporalpole": "Polo temporal",
        "entorhinal": "Entorrinal",
        "parahippocampal": "Parahipocampo",
        "fusiform": "Fusiforme",
        "superiorparietal": "P. superior",
        "inferiorparietal": "P. inferior",
        "supramarginal": "Supramarginal",
        "precuneus": "Precuña",
        "cuneus": "Cúneo",
        "lingual": "Lingual",
        "pericalcarine": "Pericalcarina",
        "pericalcarine.superior_bank": "V1, bco. sup.",
        "pericalcarine.inferior_bank": "V1, bco. inf.",
        "lateraloccipital": "Occ. lateral",
        "insula": "Ínsula",
        "caudalanteriorcingulate": "Cing. ant. c.",
        "rostralanteriorcingulate": "Cing. ant. r.",
        "posteriorcingulate": "Cing. post.",
        "isthmuscingulate": "Istmo cing.",
        "grp_broca": "Broca",
        "grp_wernicke": "Wernicke",
        "grp_fef": "FEF",
        # sub / wm / cb
        "thalamus": "Tálamo",
        "caudate": "Caudado",
        "putamen": "Putamen",
        "globus_pallidus": "G. pálido",
        "hippocampus": "Hipocampo",
        "amygdala": "Amígdala",
        "vpl": "VPL",
        "vpm": "VPM",
        "lateral_geniculate": "CGL",
        "subthalamic_nucleus": "N. subtalámico",
        "subthalamus": "Subtálamo",
        "internal_capsule_anterior_limb": "C. int. ant.",
        "internal_capsule_genu": "C. int. rod.",
        "internal_capsule_posterior_limb": "C. int. post.",
        "corona_radiata": "Corona radiada",
        "corpus_callosum": "Cuerpo calloso",
        "optic_tract": "Tracto óptico",
        "optic_radiation": "Rad. óptica",
        "optic_radiation_meyer": "Asa de Meyer",
        "optic_radiation_parietal": "Rad. parietal",
        "hemisphere": "Cerebelo",  # cb.{lat}.hemisphere — ctx uses cortex above (ctx checked first)
        "dentate_nucleus": "Núcleo dentado",
        "vermis": "Vermis",
        # tronco
        "red_nucleus": "Núcleo rojo",
        "substantia_nigra": "Sust. negra",
        "corticospinal_tract": "Corticoespinal",
        "corticobulbar_tract": "Corticobulbar",
        "superior_cerebellar_peduncle": "Ped. cer. sup.",
        "middle_cerebellar_peduncle": "Ped. cer. med.",
        "inferior_cerebellar_peduncle": "Ped. cer. inf.",
        "superior_colliculus": "Colíc. sup.",
        "pretectum": "Pretectum",
        "periaqueductal_gray": "PAG",
        "reticular_formation": "F. reticular",
        "medial_lemniscus": "Lemn. medial",
        "spinothalamic_tract": "Espinotalámico",
        "medial_longitudinal_fasciculus": "FLM",
        "inferior_olivary_nucleus": "Oliva inferior",
        "oculomotor_nucleus": "Núcleo del III",
        "trochlear_nucleus": "Núcleo del IV",
        "abducens_nucleus": "Núcleo del VI",
        "trigeminal_motor_nucleus": "Núcleo motor V",
        "trigeminal_principal_sensory_nucleus": "N. sens. V pr.",
        "facial_motor_nucleus": "Núcleo facial",
        "nucleus_ambiguus": "Núcleo ambiguo",
        "hypoglossal_nucleus": "Núcleo del XII",
        "solitary_nucleus": "Solitario",
        "nucleus_gracilis": "Núcleo grácil",
        "nucleus_cuneatus": "N. cuneiforme",
        "vestibular_nuclei": "N. vestibular",
        "cochlear_nuclei": "Nuc. cocleares",
        "pontine_nuclei": "Núc. pontinos",
        "lateral_group": "Bulbo lateral",
        "spinal_trigeminal_nucleus": "Núc. espinal V",
        "spinal_trigeminal_tract": "Tr. espinal V",
        "descending_sympathetic": "Simpát. desc.",
        "edinger_westphal_nucleus": "Edinger-W.",
        "pprf": "PPRF",
        "rimlf": "riMLF",
        "tectum": "Tectum",
        "cn3_fascicle": "Fasc. del III",
        "cn6_fascicle": "Fasc. del VI",
        "cn7_fascicle": "Fasc. del VII",
        "cn12_fascicle": "Fasc. del XII",
        "pyramidal_decussation": "Decus. piram.",
        "medial_lemniscus_decussation": "Decus. lemn. m",
        "scp_decussation": "Decus. del PCS",
        "trochlear_decussation": "Decus. trocl.",
        "ventral_trigeminothalamic_tract": "T. trigeminot.",
        # cn
        "gasserian_ganglion": "Ganglio Gasser",
        "v1": "N. oftálmico",
        "v2": "N. maxilar",
        "v3": "N. mandibular",
        "cochlear": "N. coclear",
        "vestibular": "N. vestibular",
        # pns
        "plexus": None,  # especial por dominio
        "sciatic": "N. ciático",
        "common_peroneal": "Peroneo común",
        "deep_peroneal": "Peroneo prof.",
        "superficial_peroneal": "Peroneo sup.",
        "median": "N. mediano",
        "ulnar": "N. cubital",
        "radial": "N. radial",
        "tibial": "N. tibial",
        "femoral": "N. femoral",
        "axillary": "N. axilar",
        "musculocutaneous": "N. musculocut.",
        "sural": "N. sural",
        "obturator": "N. obturador",
        "lateral_femoral_cutaneous": "N. cut. fem. l",
        "superior_gluteal": "N. glút. sup.",
        "inferior_gluteal": "N. glút. inf.",
        "pudendal": "N. pudendo",
        "dorsal_scapular": "N. dors. escáp",
        "anterior_interosseous": "Interos. ant.",
        "posterior_interosseous": "Interos. post.",
        "long_thoracic": "Torácico largo",
        "suprascapular": "N. supraesc.",
        "upper_trunk": "Tronco sup.",
        "middle_trunk": "Tronco medio",
        "lower_trunk": "Tronco inf.",
        "lateral_cord": "Fasc. lateral",
        "medial_cord": "Fasc. medial",
        "posterior_cord": "Fasc. post.",
    }
    CN_SHORT = {
        "cn.1": "N. olfatorio",
        "cn.2": "N. óptico",
        "cn.3": "N. oculomotor",
        "cn.4": "N. troclear",
        "cn.5": "N. trigémino",
        "cn.6": "N. abducens",
        "cn.7": "N. facial",
        "cn.8": "N. VIII",
        "cn.9": "N. IX",
        "cn.10": "N. vago",
        "cn.11": "N. accesorio",
        "cn.12": "N. hipogloso",
    }
    # vasos / territorios (prefijo de arteria)
    VASC_TERR = {
        "vasc.ica.{lat}.group": "ACI",
        "vasc.ica.{lat}.cervical": "ACI cerv.",
        "vasc.ica.{lat}.petrous": "ACI petrosa",
        "vasc.ica.{lat}.cavernous": "ACI cavern.",
        "vasc.ica.{lat}.supraclinoid": "ACI supracl.",
        "vasc.aca.{lat}.group": "ACA",
        "vasc.aca.{lat}.a1": "ACA A1",
        "vasc.aca.{lat}.a2": "ACA A2",
        "vasc.aca.{lat}.a3_distal": "ACA A3",
        "vasc.aca.{lat}.pericallosal": "ACA perical.",
        "vasc.aca.{lat}.callosomarginal": "ACA callosom.",
        "vasc.mca.{lat}.group": "ACM",
        "vasc.mca.{lat}.m1": "ACM M1",
        "vasc.mca.{lat}.m2_insular": "ACM M2",
        "vasc.mca.{lat}.m3_opercular": "ACM M3",
        "vasc.mca.{lat}.m4_cortical": "ACM M4",
        "vasc.mca.{lat}.superior_division": "ACM div. sup.",
        "vasc.mca.{lat}.inferior_division": "ACM div. inf.",
        "vasc.mca.{lat}.lenticulostriates": "ACM lenticul.",
        "vasc.pca.{lat}.group": "ACP",
        "vasc.pca.{lat}.p1": "ACP P1",
        "vasc.pca.{lat}.p2": "ACP P2",
        "vasc.pca.{lat}.p3_p4_cortical": "ACP P3–P4",
        "vasc.pca.{lat}.thalamoperforators": "ACP talamoper",
        "vasc.pca.{lat}.calcarine_branch": "ACP calcarina",
        "vasc.pca.{lat}.posterior_choroidal": "A. cor. post.",
        "vasc.achoroidal.{lat}.group": "A. cor. ant.",
        "vasc.achoroidal.{lat}.main": "A. cor. ant.",
        "vasc.pcomm.{lat}.main": "ACoP",
        "vasc.vertebral.{lat}.group": "A. vertebral",
        "vasc.vertebral.{lat}.v1": "Vertebral V1",
        "vasc.vertebral.{lat}.v2": "Vertebral V2",
        "vasc.vertebral.{lat}.v3": "Vertebral V3",
        "vasc.vertebral.{lat}.v4_intradural": "Vertebral V4",
        "vasc.pica.{lat}.group": "PICA",
        "vasc.pica.{lat}.main": "PICA",
        "vasc.aica.{lat}.group": "AICA",
        "vasc.aica.{lat}.main": "AICA",
        "vasc.sca.{lat}.group": "SCA",
        "vasc.sca.{lat}.main": "SCA",
        "vasc.psa.{lat}.main": "A. esp. post.",
        "vasc.radicularis_magna.{lat}.main": "Adamkiewicz",
        "terr.aca.{lat}.territory": "Terr. ACA",
        "terr.aca.{lat}.main": "Terr. ACA",
        "terr.aca.{lat}.medial_frontoparietal": "ACA med. FP",
        "terr.aca.{lat}.medial_lenticulostriate": "Lentic. med.",
        "terr.mca.{lat}.territory": "Terr. ACM",
        "terr.mca.{lat}.main": "Terr. ACM",
        "terr.mca.{lat}.superior_division": "ACM sup.",
        "terr.mca.{lat}.inferior_division": "ACM inf.",
        "terr.mca.{lat}.lenticulostriate": "Lenticuloestr.",
        "terr.mca.{lat}.frontal": "ACM frontal",
        "terr.mca.{lat}.parietal": "ACM parietal",
        "terr.mca.{lat}.temporal": "ACM temporal",
        "terr.mca.{lat}.occipital": "ACM occipit.",
        "terr.mca.{lat}.insular": "ACM ínsula",
        "terr.pca.{lat}.territory": "Terr. ACP",
        "terr.pca.{lat}.cortical": "ACP cortical",
        "terr.pca.{lat}.temporal": "ACP temporal",
        "terr.pca.{lat}.occipital": "ACP occipit.",
        "terr.pca.{lat}.thalamoperforating": "ACP talamoper",
        "terr.achoroidal.{lat}.territory": "Terr. cor. ant",
        "terr.achoroidal.{lat}.main": "Terr. cor. ant",
        "terr.pica.{lat}.territory": "Terr. PICA",
        "terr.pica.{lat}.main": "Terr. PICA",
        "terr.aica.{lat}.territory": "Terr. AICA",
        "terr.aica.{lat}.main": "Terr. AICA",
        "terr.sca.{lat}.territory": "Terr. SCA",
        "terr.sca.{lat}.main": "Terr. SCA",
        "terr.vb.{lat}.territory": "Terr. VB",
        "terr.vb.{lat}.basilar": "Terr. basilar",
        "terr.vb.{lat}.inferior_cerebellar": "Terr. cer. inf",
    }
    SC_TRACT_SHORT = {
        "lateral_corticospinal": "Corticoespinal",
        "anterior_corticospinal": "CST anterior",
        "fasciculus_gracilis": "Fasc. grácil",
        "fasciculus_cuneatus": "Fasc. cuneif.",
        "lateral_spinothalamic": "Espinotalámico",
        "anterior_spinothalamic": "ST anterior",
        "dorsal_spinocerebellar": "Esp.cer. dors.",
        "ventral_spinocerebellar": "Esp.cer. vent.",
        "rubrospinal": "Rubroespinal",
        "vestibulospinal": "Vestibuloesp.",
        "reticulospinal": "Reticuloesp.",
        "dorsal_horn": "Asta dorsal",
        "ventral_horn": "Asta anterior",
        "intermediolateral_column": "Col. IML",
        "hemicord": "Hemimédula",
        "descending_sympathetic": "Simpát. desc.",
        "onuf": "Onuf",
        "sacral_parasympathetic": "Parasimp.sacr.",
        "anterior_white_commissure": "Comis. ant.",
    }

    def suffix_after_lat(rid: str) -> str | None:
        # ctx.l.precentral.face -> precentral.face; bs.pons.l.pprf -> pprf
        parts = rid.split(".")
        if parts[0] == "ctx" and len(parts) >= 3:
            return ".".join(parts[2:])
        if parts[0] in {"sub", "wm", "cb", "pns"} and len(parts) >= 3:
            return parts[-1] if parts[0] != "pns" else parts[-1]
        if parts[0] == "bs" and len(parts) >= 4:
            return parts[-1]
        if parts[0] == "cn" and len(parts) >= 4:
            return parts[-1]
        return None

    def label_for(rid: str) -> str | None:
        if rid in SHORT_EXACT:
            return SHORT_EXACT[rid]
        for lat in "lr":
            key = rid.replace(f".{lat}.", ".{lat}.")
            # expand templates
        for lat in "lr":
            tmpl = None
            if f".{lat}." in rid:
                tmpl = rid.replace(f".{lat}.", ".{lat}.")
            if tmpl and tmpl in VASC_TERR:
                return VASC_TERR[tmpl]
        # sc segments
        parts = rid.split(".")
        if parts[0] == "sc" and rid.endswith(".m.cord") and rid != "sc.cord":
            lvl = parts[1]
            return f"Seg. {lvl.upper()}" if len(f"Seg. {lvl.upper()}") <= 14 else f"Seg. {lvl}"
        if parts[0] == "sc" and len(parts) == 4:
            return SC_TRACT_SHORT.get(parts[3])
        if parts[0] == "cn" and rid.endswith(".nerve"):
            prefix = ".".join(parts[:2])  # cn.5
            return CN_SHORT.get(prefix)
        if parts[0] == "pns":
            if parts[-1] == "plexus":
                if "brachial" in rid:
                    return "Plexo braquial"
                if "lumbosacral" in rid:
                    return "P. lumbosacro"
            if parts[-1] == "group" and "cauda_equina" in rid:
                return "Cauda equina"
            if parts[-1].startswith("root_"):
                tok = parts[-1][5:].upper()
                return f"Raíz {tok}"
            suf = parts[-1]
            return SHORT_SUFFIX.get(suf)
        # cb hemisphere vs ctx hemisphere
        if rid.startswith("cb.") and rid.endswith(".hemisphere"):
            return "Cerebelo"
        if rid.startswith("ctx.") and rid.endswith(".hemisphere"):
            return "Corteza"
        suf = suffix_after_lat(rid)
        if suf and suf in SHORT_SUFFIX and SHORT_SUFFIX[suf]:
            return SHORT_SUFFIX[suf]
        return None

    # pre-validate the dictionaries
    to_check = list(SHORT_EXACT.values()) + [v for v in SHORT_SUFFIX.values() if v] + list(CN_SHORT.values())
    to_check += list(VASC_TERR.values()) + list(SC_TRACT_SHORT.values())
    to_check += ["Plexo braquial", "P. lumbosacro", "Cauda equina", "Raíz L5", "Raíz C5", "Seg. T12", "Seg. CO1"]
    for s in to_check:
        assert_short(s, "diccionario")

    n_short = 0
    for r in list(R.values()):
        lab = label_for(r["id"])
        if lab:
            assert_short(lab, r["id"])
            r["label_short"] = lab
            n_short += 1

    for t in pat["tracts"]:
        lab = SC_TRACT_SHORT.get(t["key"])
        if lab:
            assert_short(lab, f"pattern:{t['key']}")
            t["label_short"] = lab
    mid = data["patterns"].get("sc_midline_pattern")
    if mid:
        for t in mid.get("tracts") or []:
            lab = SC_TRACT_SHORT.get(t["key"])
            if lab:
                assert_short(lab, f"midline:{t['key']}")
                t["label_short"] = lab

    # validar TODOS los label_short del registro (falla si alguno se pasa)
    bad = []
    for r in R.values():
        if "label_short" in r:
            b = short_base(r["label_short"])
            if len(b) > MAX_SHORT or ("M1" in b and not b.startswith("ACM")) or "Wallenberg" in b:
                bad.append((r["id"], r["label_short"], len(b)))
    if bad:
        raise SystemExit("label_short inválidos:\n" + "\n".join(f"  {a}: {b!r} ({c})" for a, b, c in bad))

    # =====================================================================
    # versión, ensamblar, validar IDs, escribir, regenerar public
    # =====================================================================
    data["registry_version"] = VERSION
    data["status"] = (
        "0.4.1-draft — MedBot ronda 3 (parent/fallback_kind, STN, VTTT, FLM bulbar, FEF, Wernicke, "
        "Onuf/parasimpático) + label_short ≤14 (NeuroDesign / MedBot §3.4) y corrección de name_es."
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

    # no parent pons.gross on cn 5/8
    for lat in "lr":
        for n in (5, 8):
            if R[f"cn.{n}.{lat}.nerve"].get("parent") == "bs.pons.m.gross":
                raise SystemExit("parent pons.gross sigue en un nervio V/VIII")

    Path(REG).write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n")

    # regenerar public/registry.json (build_registry.py, con label_short si el script lo emite;
    # si no, lo añadimos aquí de forma aditiva y compatible).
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
                    if not t.get("label_short"):
                        continue
                    rid = p["id_template"].format(level=lv, lat=lat, tract=t["key"])
                    shorts.setdefault(rid, t["label_short"])
    pub["label_short"] = shorts
    pub_path.write_text(json.dumps(pub, ensure_ascii=False, separators=(",", ":")) + "\n")
    # re-validar publicados
    for i, s in shorts.items():
        assert_short(s, f"public:{i}")

    print(f"registry_version {ver_before} -> {VERSION}")
    print(f"regiones {n_before} -> {len(data['regions'])}  altas: {added}")
    print(f"label_short: {n_short} en el canónico, {len(shorts)} en public/registry.json")
    print("nombres corregidos:")
    for x in names_fixed:
        print(" -", x)
    print("VALIDATION OK")


if __name__ == "__main__":
    main()
