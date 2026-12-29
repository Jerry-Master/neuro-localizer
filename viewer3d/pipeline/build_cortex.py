#!/usr/bin/env python3
"""Corteza Desikan-Killiany (fsaverage pial, TemplateFlow) -> GLB con atributos de región.
- `_REGION` (uint16) -> mesh.extras.regions (ctx.*)
- `_TERR`   (uint16) -> mesh.extras.region_sets._terr (terr.*, Liu 2023 proyectado; si raw/liu existe)
Salida: out/cortex.<den>.raw.glb (luego gltf-transform meshopt). RAS mm -> Y-up: (x, z, -y)."""
import sys, pathlib
import numpy as np, nibabel as nb
from glb_lib import normals, write_glb
from paths import raw_dir, OUT
from terr_lib import M305_152
RAW = raw_dir(); OUT.mkdir(exist_ok=True)
# Campo ocular frontal: foco del metaanálisis de Bedini et al. 2023 (MNI152, CC BY 4.0, doi 10.1007/s00429-023-02641-y)
FEF_MNI152 = {"L": (-28, -6, 54), "R": (30, -6, 50)}; FEF_MM = 14.0
DROP = {"unknown", "corpuscallosum"}  # pared medial -> ctx.<lat>.hemisphere

def fef(pos, h):
    """Vértices a <= FEF_MM del foco publicado (MNI152 -> MNI305 con la matriz de FreeSurfer). El registro cuelga grp_fef de
    caudalmiddlefrontal, así que solo se toman vértices de esa parcela: encender la parcela sigue encendiendo también el campo."""
    c = (np.linalg.inv(M305_152) @ [*FEF_MNI152[h], 1])[:3]
    return np.linalg.norm(pos - c, axis=1) <= FEF_MM

def hemi(den, h, atlas=None):
    s = nb.load(RAW / f"tpl-fsaverage_hemi-{h}_den-{den}_pial.surf.gii")
    pos = s.darrays[0].data.astype(np.float32); tri = s.darrays[1].data.astype(np.uint32)
    lab = nb.load(RAW / f"tpl-fsaverage_hemi-{h}_den-{den}_atlas-Desikan2006_seg-aparc_dseg.label.gii")
    names = lab.labeltable.get_labels_as_dict(); v = lab.darrays[0].data
    lat = "l" if h == "L" else "r"
    regions = [f"ctx.{lat}.hemisphere"] + [f"ctx.{lat}.{n}" for k, n in sorted(names.items()) if n not in DROP]
    idx = {r: i for i, r in enumerate(regions)}
    reg = np.array([idx[f"ctx.{lat}.{names[int(k)]}"] if names[int(k)] not in DROP else 0 for k in v], np.uint16)
    reg[fef(pos, h) & (reg == idx[f"ctx.{lat}.caudalmiddlefrontal"])] = len(regions); regions.append(f"ctx.{lat}.grp_fef")
    nrm = normals(pos, tri)
    attrs = {"_REGION": (reg, regions)}
    # Bandas esquemáticas según las notas ctx.*.(pre|post)central.* del registro.
    # Fracciones ilustrativas, no límites funcionales medidos. Conservar _REGION
    # para poder seleccionar el giro entero y sus territorios de forma independiente.
    bands = reg.copy()
    labels = regions.copy()
    for gyrus in ("precentral", "postcentral"):
        parent = f"ctx.{lat}.{gyrus}"
        mask = reg == idx[parent]
        x, _, z = pos[mask].T
        height = (z - z.min()) / np.ptp(z)
        lateral = np.abs(x) / np.abs(x).max()
        part = np.select([height < 1/3, (height < 2/3) | (lateral > .55), lateral > .35], [0, 1, 2], default=3)
        assert set(part) == {0, 1, 2, 3}
        bands[mask] = len(labels) + part
        labels.extend(f"{parent}.{name}" for name in ("face", "hand", "trunk", "leg"))
    attrs["_BAND"] = (bands, labels)
    if atlas is not None:
        import terr_lib
        k = terr_lib.surface_labels(pos, nrm, lat, atlas)
        ks = sorted(set(k.tolist()))
        tids = [terr_lib.label_id(x) for x in ks]
        attrs["_TERR"] = (np.array([ks.index(x) for x in k], np.uint16), tids)
    yup = lambda a: np.stack([a[:, 0], a[:, 2], -a[:, 1]], 1).astype(np.float32)
    return dict(name=f"cortex_{lat}", pos=yup(pos), nrm=yup(nrm), tri=tri, region_attrs=attrs)

if __name__ == "__main__":
    OUT.mkdir(exist_ok=True)
    atlas = None
    if (RAW / "liu/ArterialAtlas.nii").exists():
        import terr_lib; atlas = terr_lib.load_atlas()
    for den in sys.argv[1:] or ["41k", "10k"]:
        ms = [hemi(den, "L", atlas), hemi(den, "R", atlas)]
        write_glb(OUT / f"cortex.{den}.raw.glb", ms, "cortex",
                  "FreeSurfer fsaverage pial + Desikan-Killiany (TemplateFlow); territorios Liu et al. 2023 proyectados")
        print(den, "tris:", sum(len(m["tri"]) for m in ms), "verts:", sum(len(m["pos"]) for m in ms),
              "terr:", [m["region_attrs"].get("_TERR", (0, []))[1] for m in ms])
