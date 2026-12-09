#!/usr/bin/env python3
"""Capa de vasos (vasc.*) desde BodyParts3D 4.0 (OBJ por elemento FJ; conceptos FMA en el registro canónico).
1) Alineación BP3D -> fsaverage: ICP afín entre la corteza BP3D (FMA61819/FMA67292) y la pial fsaverage 10k (A).
2) Refinamiento Allen ponderado por profundidad (3D-B-01). Con solo A, la basilar, las vertebrales y el polígono de Willis
   quedaban ~15–20 mm bajos y por delante del tronco (como la capa profunda antes de 0.4.3). La capa profunda usa R·A
   (R = afín contra Allen HRA, bp3d_lib.refine_to_allen). Aquí cada vértice mezcla las dos: p' = (1−w)·A·p + w·R·A·p, con
   w = dp² / (dp² + dd²), dp = distancia a la pial fsaverage y dd = distancia al tronco y a las profundas de BP3D (tálamo,
   estriado, pálido, vía óptica), ambas medidas tras A. Sobre la corteza w ≈ 0 (las ramas corticales no se mueven);
   pegado al tronco o al quiasma w ≈ 1 (basilar, vertebrales, AICA/SCA, Willis y lenticuloestriadas siguen a la capa
   profunda y al tronco). w es continuo, así que cada vaso se deforma sin cortes.
3) Cada elemento FJ -> atlas_id vasc.* (sources[atlas=bodyparts3d_4.0].elements del registro canónico).
-> out/vessels.raw.glb (1 primitiva, _REGION). Los elementos solo derechos (sin espejo 'M') se reflejan."""
import json, numpy as np, nibabel as nb
from scipy.spatial import cKDTree
from glb_lib import normals, write_glb
from bp3d_lib import ALLEN_FILE, Allen, obj, bp_to_ras, align, ras, refine_to_allen  # noqa: F401  (export_nii.py usa obj/bp_to_ras vía build_vessels)
from paths import raw_dir, REGISTRY, OUT
RAW = raw_dir(); OUT.mkdir(exist_ok=True)
BP3D = "bodyparts3d_4.0"
# Anclas «profundas» (BodyParts3D, espacio A): tronco (FMA79876) y estructuras de la capa profunda que R lleva a Allen
BRAINSTEM = ["FJ1738", "FJ1762", "FJ1769", "FJ1770", "FJ1775", "FJ1779", "FJ1810", "FJ1817", "FJ1822", "FJ1826", "FJ1831"]
DEEP = ["FJ1782", "FJ1827", "FJ1754", "FJ1802", "FJ1776", "FJ1823", "FJ1757", "FJ1805", "FJ1771", "FJ1818", "FJ1773", "FJ1820"]
REPORT = ["vasc.basilar.m.group", "vasc.vertebral.l.group", "vasc.aica.l.main", "vasc.acomm.m.main", "vasc.pcomm.l.main",
          "vasc.mca.l.m1", "vasc.mca.l.m4_cortical", "vasc.aca.l.callosomarginal", "vasc.pca.l.calcarine_branch"]


def depth_weight(A):
    """w(q) para puntos q en el espacio A: 0 sobre la pial fsaverage, 1 pegado al tronco o a las profundas."""
    pial = cKDTree(np.concatenate([nb.load(RAW / f"tpl-fsaverage_hemi-{h}_den-10k_pial.surf.gii").darrays[0].data
                                   for h in "LR"]).astype(float))
    deep = cKDTree(np.concatenate([ras(e, A)[0][::3] for e in BRAINSTEM + DEEP]))
    def w(q):
        dp, dd = pial.query(q)[0], deep.query(q)[0]
        return dp ** 2 / (dp ** 2 + dd ** 2 + 1e-9)
    return w


if __name__ == "__main__":
    reg = json.load(open(REGISTRY))
    elmap = [(r["id"], e) for r in reg["regions"] for s in r.get("sources", []) if s.get("atlas") == BP3D for e in s["elements"]]
    A = align()
    if ALLEN_FILE.exists():
        R = refine_to_allen(A, Allen()) @ np.linalg.inv(A); weight = depth_weight(A)
        src = "BodyParts3D 4.0 (DBCLS), ICP afín a fsaverage + afín a Allen HRA ponderado por profundidad"
    else:
        R, weight = np.eye(4), None
        src = "BodyParts3D 4.0 (DBCLS), ICP afín a fsaverage"
        print("AVISO: sin Allen (RAW/bs_sc): vasos solo con el ICP cortical (basilar y Willis ~15–20 mm bajos)")
    P, N, T, Rg, ids, off, rep = [], [], [], [], [], 0, {}
    for rid, e in elmap:
        q, f = ras(e, A)
        if weight is not None:
            w = weight(q)[:, None]; qr = q @ R[:3, :3].T + R[:3, 3]; q2 = (1 - w) * q + w * qr
            if rid in REPORT: rep.setdefault(rid, []).append((w[:, 0], np.linalg.norm(q2 - q, axis=1)))
            q = q2
        pos = np.c_[q[:, 0], q[:, 2], -q[:, 1]].astype(np.float32)
        if rid not in ids: ids.append(rid)
        P.append(pos); N.append(normals(pos, f)); T.append(f + off); Rg.append(np.full(len(pos), ids.index(rid), np.uint16)); off += len(pos)
    for rid in REPORT:
        if rid in rep:
            w, d = (np.concatenate(x) for x in zip(*rep[rid]))
            print(f"  {rid:30s} w mediana {np.median(w):.2f}  desplazamiento mediana {np.median(d):4.1f} mm, máx {d.max():4.1f} mm")
    m = dict(name="vessels", pos=np.concatenate(P), nrm=np.concatenate(N), tri=np.concatenate(T).astype(np.uint32),
             region_attrs={"_REGION": (np.concatenate(Rg), ids)})
    write_glb(OUT / "vessels.raw.glb", [m], "vessels", src, color=(0.75, 0.3, 0.3, 1))
    print("vessels tris:", len(m["tri"]), "verts:", len(m["pos"]), "ids:", len(ids))
