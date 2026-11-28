#!/usr/bin/env python3
"""Territorios profundos/infratentoriales de Liu 2023 como isosuperficies (marching cubes):
lenticuloestriadas medial/lateral, coroidea anterior+talamoperforantes, coroidea post.+talamoperforantes,
basilar (tronco), cerebelosa superior e inferior. -> out/territories_deep.raw.glb (1 primitiva, _REGION)."""
import pathlib
import numpy as np
from scipy import ndimage
from skimage import measure
import terr_lib
from glb_lib import normals, write_glb
from paths import OUT
OUT.mkdir(exist_ok=True)
atlas = terr_lib.load_atlas()
deep = terr_lib.labels("volume")
P, N, T, R, ids = [], [], [], [], []
off = 0
for k in sorted(deep):
    m = ndimage.gaussian_filter((atlas == k).astype(np.float32), 0.9)
    if m.max() < 0.5: continue
    v, f, _, _ = measure.marching_cubes(np.pad(m, 1), 0.5, step_size=1)
    v -= 1
    pos = terr_lib.vox_to_fsavg_yup(v); f = f[:, ::-1].astype(np.uint32)  # winding hacia fuera tras el flip de x
    n = normals(pos, f)
    if np.mean(np.sum(n * (pos - pos.mean(0)), 1)) < 0: f = f[:, ::-1].copy(); n = -n
    ids.append(terr_lib.label_id(k)); P.append(pos); N.append(n); T.append(f + off)
    R.append(np.full(len(pos), len(ids) - 1, np.uint16)); off += len(pos)
mesh = dict(name="territories_deep", pos=np.concatenate(P), nrm=np.concatenate(N), tri=np.concatenate(T),
            region_attrs={"_REGION": (np.concatenate(R), ids)})
write_glb(OUT / "territories_deep.raw.glb", [mesh], "territories", "Liu et al. 2023 Arterial Territories Atlas (JHU), marching cubes")
print("deep tris:", len(mesh["tri"]), "verts:", len(mesh["pos"]), ids)
