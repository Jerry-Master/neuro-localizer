#!/usr/bin/env python3
"""Capa de vasos (vasc.*) desde BodyParts3D 4.0 (OBJ por elemento FJ; conceptos FMA en el registro canónico).
1) Alineación BP3D -> fsaverage: ICP afín entre la corteza BP3D (FMA242182/FMA242180) y la pial fsaverage 10k.
2) Cada elemento FJ -> atlas_id vasc.* (sources[atlas=bodyparts3d_4.0].elements del registro canónico).
-> out/vessels.raw.glb (1 primitiva, _REGION). Los elementos solo derechos (sin espejo 'M') se reflejan."""
import json, pathlib, numpy as np, nibabel as nb
from scipy.spatial import cKDTree
from glb_lib import normals, write_glb
HERE = pathlib.Path(__file__).parent; ROOT = HERE.parents[1]; BP = HERE / "raw/bp3d"; OUT = HERE / "out"
BP3D = "bodyparts3d_4.0"

def obj(e):
    mirror = False
    p = next((d / f"{e}.obj" for d in (BP / "isa_BP3D_4.0_obj_99", BP / "partof_BP3D_4.0_obj_99") if (d / f"{e}.obj").exists()), None)
    if p is None and e.endswith("M"):  # sin espejo publicado: reflejamos el derecho
        return obj(e[:-1])[0] * [-1, 1, 1], obj(e[:-1])[1][:, ::-1], True
    v, f = [], []
    for l in open(p):
        if l.startswith("v "): v.append(l.split()[1:4])
        elif l.startswith("f "): f.append([int(t.split("/")[0]) - 1 for t in l.split()[1:4]])
    return np.array(v, float), np.array(f, np.int64), mirror

def bp_to_ras(v):  # BP3D: +x = izquierda, +y = posterior, +z = craneal (mm)
    return np.c_[-v[:, 0], -v[:, 1], v[:, 2]]

def align():
    els = [l.split("\t")[2] for l in open(BP / "partof_element_parts.txt").read().splitlines()[1:]
           if l.split("\t")[0] in ("FMA61819", "FMA67292")]  # hemisferios cerebrales BP3D
    src = bp_to_ras(np.concatenate([obj(e)[0] for e in els]))[::2]
    dst = np.concatenate([nb.load(HERE / f"raw/tpl-fsaverage_hemi-{h}_den-10k_pial.surf.gii").darrays[0].data for h in "LR"]).astype(float)
    A = np.eye(4); s = np.ptp(dst, 0) / np.ptp(src, 0)  # init: cajas envolventes
    A[:3, :3] = np.diag(s); A[:3, 3] = (dst.min(0) + dst.max(0)) / 2 - s * (src.min(0) + src.max(0)) / 2
    td = cKDTree(dst)
    for it in range(40):  # ICP afín en un sentido (pial fsaverage -> punto BP3D más cercano): ignora la sustancia blanca interior
        p = src @ A[:3, :3].T + A[:3, 3]
        _, j = cKDTree(p).query(dst)
        M, *_ = np.linalg.lstsq(np.c_[src[j], np.ones(len(dst))], dst, rcond=None); A[:3, :] = M.T
    p = src @ A[:3, :3].T + A[:3, 3]; d, _ = cKDTree(p).query(dst)
    print("ICP afín: dist media %.2f mm, p95 %.2f mm" % (d.mean(), np.percentile(d, 95)))
    return A

if __name__ == "__main__":
    reg = json.load(open(ROOT / "docs/atlas-registry-draft.json"))
    elmap = [(r["id"], e) for r in reg["regions"] for s in r.get("sources", []) if s.get("atlas") == BP3D for e in s["elements"]]
    A = align()
    P, N, T, R, ids, off = [], [], [], [], [], 0
    for rid, e in elmap:
        v, f, _ = obj(e)
        q = bp_to_ras(v) @ A[:3, :3].T + A[:3, 3]
        pos = np.c_[q[:, 0], q[:, 2], -q[:, 1]].astype(np.float32)
        if np.linalg.det(A[:3, :3]) < 0: f = f[:, ::-1]
        if rid not in ids: ids.append(rid)
        P.append(pos); N.append(normals(pos, f)); T.append(f + off); R.append(np.full(len(pos), ids.index(rid), np.uint16)); off += len(pos)
    m = dict(name="vessels", pos=np.concatenate(P), nrm=np.concatenate(N), tri=np.concatenate(T).astype(np.uint32),
             region_attrs={"_REGION": (np.concatenate(R), ids)})
    write_glb(OUT / "vessels.raw.glb", [m], "vessels", "BodyParts3D 4.0 (DBCLS), ICP afín a fsaverage", color=(0.75, 0.3, 0.3, 1))
    print("vessels tris:", len(m["tri"]), "verts:", len(m["pos"]), "ids:", len(ids))
