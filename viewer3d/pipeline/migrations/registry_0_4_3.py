#!/usr/bin/env python3
"""Migración idempotente 0.4.2-draft -> 0.4.3-draft (geometría nueva del visor, NeuroLoc 0.4.0).

1) IDs nuevos: locus coeruleus, núcleo motor dorsal del vago, geniculado medial, área postrema, núcleos del rafe.
2) IDs que ya existían sin malla y ahora la tienen: se actualizan `sources`, `fidelity` y `fallback_*`:
   - Allen HRA 3D 2020 (atlas): VPL, VPM, núcleo subtalámico, geniculado medial.
   - Z-Anatomy/ONA, parte intraaxial de la raíz (atlas): tracto espinal del V. Fascículos III/VI/VII/XII: tubo por el
     trayecto intraaxial de Z-Anatomy (schematic).
   - Esquema anclado a núcleos reales (schematic): el resto (ver pipeline/bs_schematic.py).
   - PAM50 zona intermedia lateral (schematic): columna intermediolateral T1–L2 (patrón sc.*).
Ningún ID se borra ni se renombra. Pendiente de revisión clínica humana (posiciones aproximadas).
Rutas vía pipeline/paths.py. Regenera public/registry.json."""
from __future__ import annotations
import json, shutil, subprocess, sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from paths import REGISTRY as REG, DOCS  # noqa: E402

VERSION = "0.4.3-draft"
BACKUP = DOCS / "_backup" / "atlas-registry-draft.0.4.2-draft.pre-0.4.3.json"
SIDE = {"l": ("izq.", "left"), "r": ("der.", "right")}
ALLEN = {"atlas": "allen_hra_3d", "note": "Allen Human Reference Atlas 3D 2020 (CC BY 4.0), hemisferio izq. reflejado; "
         "trasladado al tálamo de BodyParts3D de la capa profunda"}
ZA = {"atlas": "z_anatomy_ona", "note": "Parte intraaxial de la raíz de Z-Anatomy (Open Neuroanatomy Atlas, CC BY-SA 4.0), "
      "separada con la máscara de niveles de Allen"}
SCHEM = {"atlas": "inhouse_schematic", "note": "Esquema NeuroLoc anclado a núcleos/haces reales (pipeline/bs_schematic.py); posición aproximada"}

def new_regions():
    out = []
    for s, (es, en) in SIDE.items():
        out += [
            dict(id=f"bs.pons.{s}.locus_coeruleus", name_es=f"Locus coeruleus {es}", name_en=f"Locus coeruleus {en}",
                 parent="bs.pons.m.gross", laterality=s, granularity="fine", fidelity="schematic", priority="brainstem_cranial",
                 sources=[dict(SCHEM, label="locus_coeruleus")], label_short="Locus coeruleus",
                 note="Núcleo noradrenérgico de la protuberancia rostral, bajo el suelo del IV ventrículo. Didáctico: "
                      "no lo usa ninguna regla de localización (degeneración precoz en Parkinson/Alzheimer)."),
            dict(id=f"bs.medulla.{s}.dorsal_motor_nucleus_vagus", name_es=f"Núcleo motor dorsal del vago {es}",
                 name_en=f"Dorsal motor nucleus of the vagus {en}", parent="bs.medulla.m.gross", laterality=s, granularity="fine",
                 fidelity="atlas", body_side="ipsi", priority="brainstem_cranial",
                 sources=[{"atlas": "z_anatomy_ona", "label": "bs_n_dorsal_vagal"}], label_short="N. dorsal vago",
                 note="Parasimpático preganglionar del X (vísceras torácicas y abdominales). Suelo del IV ventrículo, lateral al XII."),
            dict(id=f"sub.{s}.medial_geniculate", name_es=f"Cuerpo geniculado medial (CGM) {es}", name_en=f"Medial geniculate body {en}",
                 parent=f"sub.{s}.thalamus", laterality=s, granularity="fine", fidelity="atlas", priority="sensory",
                 sources=[dict(ALLEN, label="MG")], label_short="CGM",
                 note="Relevo talámico de la vía auditiva (colículo inferior -> CGM -> corteza auditiva). Vía auditiva bilateral: "
                      "una lesión unilateral rara vez da hipoacusia."),
        ]
    out.append(dict(id="bs.medulla.m.area_postrema", name_es="Área postrema", name_en="Area postrema", parent="bs.medulla.m.gross",
                    laterality="m", granularity="fine", fidelity="schematic", priority="brainstem_cranial",
                    sources=[dict(SCHEM, label="area_postrema")], label_short="Área postrema",
                    note="Órgano circunventricular del óbex (centro del vómito). Síndrome del área postrema: hipo y vómitos "
                         "incoercibles (p. ej. NMOSD)."))
    for lvl, es, en in (("midbrain", "mesencéfalo", "midbrain"), ("pons", "puente", "pons"), ("medulla", "bulbo", "medulla")):
        out.append(dict(id=f"bs.{lvl}.m.raphe_nuclei", name_es=f"Núcleos del rafe ({es})", name_en=f"Raphe nuclei ({en})",
                        parent=f"bs.{lvl}.m.gross", laterality="m", granularity="fine", fidelity="schematic", priority="brainstem_cranial",
                        sources=[dict(SCHEM, label="raphe_nuclei")], label_short="Rafe",
                        note="Núcleos serotoninérgicos de la línea media. Didáctico: sin regla de localización."))
    for r in out: r.update(type="region", status="draft")
    return out

ATLAS_NOW = {  # id (sin lado) -> fuente
    "sub.{s}.vpl": dict(ALLEN, label="VPL"), "sub.{s}.vpm": dict(ALLEN, label="VPM"),
    "sub.{s}.subthalamic_nucleus": dict(ALLEN, label="STH"),
    "bs.pons.{s}.spinal_trigeminal_tract": dict(ZA, label="bs_cn_trigeminal_nerve"),
    "bs.medulla.{s}.spinal_trigeminal_tract": dict(ZA, label="bs_cn_trigeminal_nerve"),
}
SCHEM_NOW = ["bs.midbrain.{s}.cn3_fascicle", "bs.pons.{s}.cn6_fascicle", "bs.pons.{s}.cn7_fascicle", "bs.medulla.{s}.cn12_fascicle",
             "bs.pons.{s}.locus_coeruleus", "bs.medulla.{s}.spinal_trigeminal_nucleus", "bs.pons.{s}.trigeminal_principal_sensory_nucleus",
             "bs.pons.{s}.trigeminal_motor_nucleus", "bs.pons.{s}.pprf", "bs.midbrain.{s}.rimlf", "bs.medulla.{s}.medial_longitudinal_fasciculus",
             "bs.medulla.{s}.nucleus_gracilis", "bs.medulla.{s}.nucleus_cuneatus",
             *[f"bs.{l}.{{s}}.{k}" for l in ("midbrain", "pons", "medulla") for k in ("descending_sympathetic", "corticobulbar_tract", "ventral_trigeminothalamic_tract")],
             "bs.medulla.m.pyramidal_decussation", "bs.medulla.m.medial_lemniscus_decussation"]

def main():
    reg = json.load(open(REG)); R = reg["regions"]; by = {r["id"]: r for r in R}
    if reg["registry_version"] != VERSION:
        BACKUP.parent.mkdir(exist_ok=True); shutil.copy(REG, BACKUP)
    added = 0
    for r in new_regions():
        if r["id"] not in by: R.append(r); by[r["id"]] = r; added += 1
    def ids(tpl): return [tpl.format(s=s) for s in ("l", "r")] if "{s}" in tpl else [tpl]
    for tpl, src in ATLAS_NOW.items():
        for i in ids(tpl):
            r = by[i]; r["fidelity"] = "atlas"; r["sources"] = [src]
            for k in ("fallback_to", "fallback_kind", "geometry_todo"): r.pop(k, None)
            if r.get("note") and "Sin geometría propia" in r["note"]:
                r["note"] = r["note"].split(" Sin geometría propia")[0] + " Geometría propia desde 0.4.3 (Allen)."
    for tpl in SCHEM_NOW:
        for i in ids(tpl):
            r = by[i]; r["fidelity"] = "schematic"; r["sources"] = [dict(SCHEM, label=r["sources"][0].get("label", i.split(".")[-1]) if r.get("sources") else i.split(".")[-1])]
            r.pop("geometry_todo", None)
    for t in reg["patterns"]["sc_tract_pattern"]["tracts"]:
        if t["key"] == "intermediolateral_column":
            t["note"] = ("0.4.3: malla esquemática = mitad lateral de la zona intermedia de PAM50 (PAM50_atlas_32/33), "
                         "T1–L2. Asta lateral aproximada.")
    reg["registry_version"] = VERSION
    reg["status"] = (f"{VERSION} — geometría nueva del visor: VPL/VPM/subtalámico/CGM (Allen), fascículos III/VI/VII/XII y "
                     "tracto espinal del V (Z-Anatomy intraaxial), esquemas anclados del tronco (locus coeruleus, PPRF, riMLF, "
                     "simpática descendente, corticobulbar, trigeminotalámico, grácil/cuneiforme, decusaciones, rafe, área postrema) "
                     "e IML medular. Pendiente de revisión clínica humana.")
    Path(REG).write_text(json.dumps(reg, ensure_ascii=False, indent=2) + "\n")
    print(f"{VERSION}: +{added} regiones, total {len(R)}")
    subprocess.run([sys.executable, str(Path(__file__).resolve().parents[1] / "build_registry.py")], check=True)

if __name__ == "__main__":
    main()
