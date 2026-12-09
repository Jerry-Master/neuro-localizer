#!/usr/bin/env python3
"""Migración idempotente 0.4.3-draft -> 0.4.4-draft (backlog 3D).

1) 3D-F-04 · `fidelity` según la geometría que de verdad dibuja el visor (antes la decidía una regex del visor y el registro
   se quedó atrás en 137 IDs):
   - atlas -> schematic: `cn.1.*.nerve` (tubo bajo el giro recto, build_deep.py) y `pns.{brachial,lumbosacral}.*.plexus`
     (todo el SNP es procedural, build_pns.py).
   - schematic -> atlas: CGL, tracto óptico y quiasma (mallas de BodyParts3D 4.0, build_deep.py) y núcleos del tronco
     III, IV, Edinger-Westphal, VI, VII, vestibulares, cocleares, ambiguo, XII y solitario + tectum (mallas de
     Z-Anatomy/ONA, build_brainstem.py). Se corrige su `sources` y se quita el `fallback_to` del CGL (ya tiene malla).
   - Cápsula interna: sigue schematic (malla real de BodyParts3D partida en brazos por un corte heurístico); se corrige
     la fuente.
   - El resto de diferencias con la regex son IDs sin malla propia (subdivisiones corticales, grupos `sc.*.m.cord`, ramas
     del V/VIII, territorios…): schematic es correcto y no se ve (no hay geometría que etiquetar).
2) 3D-F-01 · geometría propia (esquemática) para IDs que usaban la del padre:
   - Tronco (pipeline/bs_schematic.py): `bs.pons.{l,r}.pontine_nuclei` (base del puente de Allen sin el corticoespinal),
     `bs.midbrain.m.scp_decussation` (PCS de Allen -> línea media -> núcleo rojo contrario) y
     `bs.midbrain.m.trochlear_decussation` (núcleo del IV -> velo medular superior -> raíz contraria de Z-Anatomy).
   - Médula (pipeline/build_spinal.py, máscaras derivadas de PAM50 corte a corte): `descending_sympathetic` C1–T1,
     `dorsal_spinocerebellar` C1–L2, `anterior_spinothalamic` C1–L5, `sacral_parasympathetic` y `onuf` S2–S4.
     Se fija `mesh_levels` y se quitan los `fallback_*` del parasimpático sacro y de Onuf (ya tienen malla en S2–S4).
Ningún ID se borra ni se renombra. Rutas vía pipeline/paths.py. Regenera public/registry.json."""
from __future__ import annotations
import json, shutil, subprocess, sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from paths import REGISTRY as REG, DOCS  # noqa: E402

VERSION = "0.4.4-draft"
BACKUP = DOCS / "_backup" / "atlas-registry-draft.0.4.3-draft.pre-0.4.4.json"
# Ojo: `bodyparts3d_4.0` (exacto) lo usa build_vessels.py para elegir qué dibujar; las mallas de la capa profunda van
# con otro nombre de atlas y sin `elements` para no colarse en la capa de vasos ni en export_nii.py.
BP3D = {"atlas": "bodyparts3d", "note": "Malla de BodyParts3D 4.0 (DBCLS, CC BY-SA 2.1 JP), capa profunda (pipeline/build_deep.py): "
        "ICP afín a fsaverage + afín a Allen HRA"}
ZA = {"atlas": "z_anatomy_ona", "note": "Malla de Z-Anatomy (Open Neuroanatomy Atlas, CC BY-SA 4.0) en ICBM 2009b "
      "(pipeline/build_brainstem.py)"}

SCHEM_NOW = {  # id -> fuente
    "cn.1.{s}.nerve": {"atlas": "inhouse_schematic", "label": "olfactory",
                       "note": "Tubo bajo el giro recto (orbitofrontal medial de Desikan), pipeline/build_deep.py; posición aproximada"},
    "pns.brachial.{s}.plexus": None, "pns.lumbosacral.{s}.plexus": None,   # grupos: sin fuente propia (hijos procedurales)
    **{f"wm.{{s}}.internal_capsule_{k}": {"atlas": "bodyparts3d", "label": f"internal_capsule_{k}",
       "note": "Malla de cápsula interna de BodyParts3D 4.0 (FJ1750/FJ1751) partida en brazo anterior/rodilla/brazo posterior "
               "por un corte axial heurístico (pipeline/build_deep.py); límites aproximados"} for k in ("anterior_limb", "genu", "posterior_limb")},
}
ATLAS_NOW = {
    "sub.{s}.lateral_geniculate": dict(BP3D, label="lateral_geniculate (FJ1766/FJ1813)"),
    "wm.{s}.optic_tract": dict(BP3D, label="optic_tract (FJ1773/FJ1820)"),
    "cn.2.m.chiasm": dict(BP3D, label="optic_chiasm (FJ1771/FJ1818)"),
    "bs.midbrain.{s}.oculomotor_nucleus": dict(ZA, label="bs_n_oculomotor"),
    "bs.midbrain.{s}.trochlear_nucleus": dict(ZA, label="bs_n_trochlear"),
    "bs.midbrain.{s}.edinger_westphal_nucleus": dict(ZA, label="bs_n_edinger_westphal"),
    "bs.pons.{s}.abducens_nucleus": dict(ZA, label="bs_n_abducens"),
    "bs.pons.{s}.facial_motor_nucleus": dict(ZA, label="bs_n_facial"),
    "bs.pons.{s}.vestibular_nuclei": dict(ZA, label="bs_n_vestibular"),
    "bs.medulla.{s}.cochlear_nuclei": dict(ZA, label="bs_n_cochlear_ant + bs_n_cochlear_post"),
    "bs.medulla.{s}.nucleus_ambiguus": dict(ZA, label="bs_n_ambiguus"),
    "bs.medulla.{s}.hypoglossal_nucleus": dict(ZA, label="bs_n_hypoglossal"),
    "bs.medulla.{s}.solitary_nucleus": dict(ZA, label="bs_n_solitary"),
    "bs.midbrain.{s}.tectum": dict(ZA, label="bs_inferior_colliculus",
                                   note=ZA["note"] + ". La malla propia del grupo es el colículo inferior; el superior y el pretectum "
                                   "tienen la suya"),
}


def ids(tpl):
    return [tpl.format(s=s) for s in ("l", "r")] if "{s}" in tpl else [tpl]


def fidelity_0_4_4(by):
    """3D-F-04. Devuelve el número de filas cambiadas."""
    n = 0
    for tpl, src in SCHEM_NOW.items():
        for i in ids(tpl):
            r = by[i]; r["fidelity"] = "schematic"; n += 1
            if src: r["sources"] = [src]
    for tpl, src in ATLAS_NOW.items():
        for i in ids(tpl):
            r = by[i]; r["fidelity"] = "atlas"; r["sources"] = [src]; n += 1
            for k in ("fallback_to", "fallback_kind", "geometry_todo"): r.pop(k, None)
            if r.get("note"):
                r["note"] = r["note"].replace(" Fallback al tálamo.", "").replace(" Capa wm (profundas) aún sin malla.", "")
    return n


SCHEM_BS = {"bs.pons.{s}.pontine_nuclei": "Racimo de elipsoides en la base del puente de Allen HRA (PnBa) sin el corticoespinal de HCP",
            "bs.midbrain.m.scp_decussation": "Tubo del extremo rostral del PCS de Allen a la línea media (ventral al núcleo del IV) y al núcleo rojo contrario",
            "bs.midbrain.m.trochlear_decussation": "Tubo del núcleo del IV (Z-Anatomy) por el velo medular superior a la raíz contraria de Z-Anatomy"}
SC_MESH = {  # clave del patrón -> (niveles con malla, cómo)
    "descending_sympathetic": (["c1", "t1"], "zona intermedia lateral de PAM50 desplazada 1 mm al cordón lateral"),
    "dorsal_spinocerebellar": (["c1", "l2"], "borde lateral del corticoespinal lateral de PAM50 llevado a la superficie dorsolateral"),
    "anterior_spinothalamic": (["c1", "l5"], "parte ventral del lemnisco espinal de PAM50, 1 mm medial y 0,5 mm ventral"),
    "sacral_parasympathetic": (["s2", "s4"], "elipse en la zona intermedia lateral dentro de la sección del cordón PAM50"),
    "onuf": (["s2", "s4"], "elipse en la parte ventrolateral del asta ventral dentro de la sección del cordón PAM50"),
}


def geometry_0_4_4(reg, by):
    """3D-F-01. Devuelve el número de entradas tocadas."""
    n = 0
    for tpl, how in SCHEM_BS.items():
        for i in ids(tpl):
            r = by[i]; r["fidelity"] = "schematic"; n += 1
            r["sources"] = [{"atlas": "inhouse_schematic", "label": i.split(".")[-1], "note": how + " (pipeline/bs_schematic.py); posición aproximada"}]
            r.pop("geometry_todo", None); r.pop("fallback_to", None)
    for t in reg["patterns"]["sc_tract_pattern"]["tracts"]:
        if t["key"] not in SC_MESH: continue
        (a, b), how = SC_MESH[t["key"]]; n += 1
        L = reg["patterns"]["sc_tract_pattern"]["levels"]
        t["fidelity"] = "schematic"; t["mesh_levels"] = L[L.index(a):L.index(b) + 1]   # lista de niveles, como en 0.4.1
        t["mesh_note"] = f"0.4.4: malla esquemática {a.upper()}–{b.upper()} = {how} (pipeline/build_spinal.py)."
        for k in ("fallback_to_template", "fallback_kind", "beyond_mesh_fallback"): t.pop(k, None)
        if t.get("note"):
            t["note"] = t["note"].split(" fallback_to =")[0].split(" Geometría PAM50 hasta S2")[0]
    pat = reg["patterns"]["sc_tract_pattern"]
    pat["note"] = pat["note"].replace(
        "Sin malla (siguen schematic): dorsal_spinocerebellar, anterior_spinothalamic, intermediolateral_column, descending_sympathetic, Co1, onuf, sacral_parasympathetic.",
        "Esquemáticos (malla derivada de PAM50, ver mesh_levels): dorsal_spinocerebellar, anterior_spinothalamic, intermediolateral_column, "
        "descending_sympathetic, onuf, sacral_parasympathetic. Sin malla: Co1.")
    return n


def main():
    reg = json.load(open(REG)); R = reg["regions"]; by = {r["id"]: r for r in R}
    if reg["registry_version"] not in (VERSION, "0.4.3-draft"):
        sys.exit(f"esperaba 0.4.3-draft, encontrado {reg['registry_version']}")
    if reg["registry_version"] != VERSION:
        BACKUP.parent.mkdir(exist_ok=True); shutil.copy(REG, BACKUP)
    nf = fidelity_0_4_4(by); ng = geometry_0_4_4(reg, by)
    reg["registry_version"] = VERSION
    reg["status"] = (f"{VERSION} — fidelity alineada con la geometría real del visor (3D-F-04); geometría esquemática para "
                     "núcleos pontinos, decusaciones del PCS y troclear, simpático descendente C1–T1, espinotalámico anterior, "
                     "espinocerebeloso dorsal, parasimpático sacro y Onuf S2–S4 (3D-F-01). Pendiente de revisión clínica humana.")
    Path(REG).write_text(json.dumps(reg, ensure_ascii=False, indent=2) + "\n")
    print(f"{VERSION}: fidelity revisada en {nf} filas, geometría nueva en {ng} entradas, total {len(R)} regiones")
    subprocess.run([sys.executable, str(Path(__file__).resolve().parents[1] / "build_registry.py")], check=True)


if __name__ == "__main__":
    main()
