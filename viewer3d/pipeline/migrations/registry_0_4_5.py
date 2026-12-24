#!/usr/bin/env python3
"""Migración idempotente 0.4.4-draft -> 0.4.5-draft (fuentes libres para lo que llevaba «dibujo aproximado»).

1) Núcleos vestibulares: malla propia en protuberancia y bulbo, del atlas histológico NextBrain (CC0), pipeline/nextbrain.py.
   Se quita el fallback del bulbo a la protuberancia.
2) Campo ocular frontal: malla propia (esquemática) = vértices de caudalmiddlefrontal cercanos al foco del metaanálisis de
   Bedini et al. 2023, pipeline/build_cortex.py. Se quita su fallback.
Ningún ID se borra ni se renombra. Rutas vía pipeline/paths.py. Regenera public/registry.json."""
from __future__ import annotations
import json, subprocess, sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from paths import REGISTRY as REG  # noqa: E402

VERSION, PREV = "0.4.5-draft", "0.4.4-draft"
NB = {"atlas": "nextbrain_p41_16", "label": "superior + lateral + medial + inferior vestibular",
      "note": "NextBrain, donante P41-16 (Casamitjana et al., Nature 2025; CC0, doi 10.5522/04/24243835). Unión de los cuatro núcleos, "
              "alineada por núcleos comunes con Z-Anatomy; el lado contrario es su espejo (pipeline/nextbrain.py). Posición aproximada, "
              "pendiente de revisión clínica"}
FEF = {"atlas": "inhouse_schematic", "label": "frontal_eye_field",
       "note": "Foco del metaanálisis de Bedini et al. 2023 (Brain Struct Funct, doi 10.1007/s00429-023-02641-y, CC BY 4.0): MNI152 "
               "−28 −6 54 (izq.) y 30 −6 50 (der.). Se pinta la parte de caudalmiddlefrontal (Desikan) a ≤14 mm del foco "
               "(pipeline/build_cortex.py); el foco real también toca precentral y superiorfrontal, que no se pintan"}
FALLBACK = ("fallback_to", "fallback_to_secondary", "fallback_kind")


def main():
    reg = json.load(open(REG)); by = {r["id"]: r for r in reg["regions"]}
    if reg["registry_version"] not in (VERSION, PREV):
        sys.exit(f"esperaba {PREV}, encontrado {reg['registry_version']}")
    for s in "lr":
        for id_, src, fid in ((f"bs.pons.{s}.vestibular_nuclei", NB, "atlas"), (f"bs.medulla.{s}.vestibular_nuclei", NB, "atlas"),
                              (f"ctx.{s}.grp_fef", FEF, "schematic")):
            r = by[id_]; r["sources"] = [dict(src)]; r["fidelity"] = fid
            for k in FALLBACK: r.pop(k, None)
        r = by[f"ctx.{s}.grp_fef"]
        r["note"] = ("MedBot r3. Parte posterior del giro frontal medio en la unión con el surco precentral (⚑ variable). Enseñanza habitual, "
                     "a menudo BA 8. Desde 0.4.5 tiene malla propia dentro de caudalmiddlefrontal (ver sources).")
    reg["registry_version"] = VERSION
    reg["status"] = (f"{VERSION} — malla propia para los núcleos vestibulares del bulbo (NextBrain, CC0) y el campo ocular frontal "
                     "(Bedini 2023). Pendiente de revisión clínica humana.")
    Path(REG).write_text(json.dumps(reg, ensure_ascii=False, indent=2) + "\n")
    print(VERSION, len(by), "regiones")
    subprocess.run([sys.executable, str(Path(__file__).resolve().parents[1] / "build_registry.py")], check=True)


if __name__ == "__main__":
    main()
