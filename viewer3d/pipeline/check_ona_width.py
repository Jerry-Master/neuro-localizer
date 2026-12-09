#!/usr/bin/env python3
"""Comprobación (solo lectura) de la anchura del tronco de Z-Anatomy/ONA frente al Allen Human Reference Atlas 2020 (3D-R-01).

Ambos están en ICBM 2009b (MNI152). Allen etiqueta solo el hemisferio izquierdo: se compara con el lado izquierdo de ONA.
Imprime el centroide x de la oliva y de la pirámide, y la anchura máxima |x| del tronco por franjas de z (bulbo, puente,
mesencéfalo). Si ONA fuera más estrecho que MNI, sus |x| serían menores que los de Allen.
Uso (desde viewer3d/): RAW_DIR=../atlas .venv/bin/python pipeline/check_ona_width.py"""
import json, sys, pathlib
import numpy as np
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from build_brainstem import RAW, LEVEL_OF, load, ona

BANDS = [("bulbo", -58, -52, 3), ("puente", -36, -30, 2), ("mesencéfalo", -16, -10, 1)]   # nivel de LEVEL_OF (build_brainstem)
ONA_LEVEL = {"bulbo": "bs_medulla", "puente": "bs_pons", "mesencéfalo": "bs_midbrain"}


def main():
    ann, A = load(RAW / "allen_annotation.nii.gz")
    S = json.load(open(RAW / "allen_structures.json"))["msg"]; st = {s["acronym"]: s["id"] for s in S}
    def allen(acr, tree=False):
        sid = st[acr]
        m = np.isin(ann, [s["id"] for s in S if f"/{sid}/" in s["structure_id_path"]]) if tree else ann == sid
        ijk = np.argwhere(m); return (A[:3, :3] @ ijk.T).T + A[:3, 3]
    rows = []
    for name, ona_name, acr in (("oliva inferior", "bs_olive", "IO"), ("pirámide", "bs_pyramid", "MoPy")):
        o = ona(ona_name)["l"][0]; a = allen(acr, tree=True)
        rows.append((f"{name}: centroide x", o[:, 0].mean(), a[:, 0].mean()))
    for name, z0, z1, lvl in BANDS:
        o = ona(ONA_LEVEL[name])["l"][0]; a = np.vstack([allen(x) for x, l in LEVEL_OF.items() if l == lvl and x in st])
        so, sa = o[(o[:, 2] >= z0) & (o[:, 2] <= z1)], a[(a[:, 2] >= z0) & (a[:, 2] <= z1)]
        rows.append((f"{name} z {z0}…{z1}: máx |x|", np.abs(so[:, 0]).max(), np.abs(sa[:, 0]).max()))
    print(f"{'medida (mm, ICBM 2009b, lado izq.)':44s} {'ONA':>7s} {'Allen':>7s} {'ONA−Allen':>10s}")
    for k, o, a in rows:
        d = abs(o) - abs(a)
        print(f"{k:44s} {o:7.1f} {a:7.1f} {d:+10.1f}")


if __name__ == "__main__":
    main()
