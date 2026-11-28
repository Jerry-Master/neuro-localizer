"""Utilidades: atlas de territorios de Liu 2023 y transformaciones de espacio.
El mapeo intensidad -> atlas_id se lee del registro canónico (sources[atlas=liu_2023_arterial_territories])."""
import json, pathlib
import numpy as np, nibabel as nb
from scipy import ndimage
HERE = pathlib.Path(__file__).parent
ROOT = HERE.parents[1]
LIU = HERE / "raw/liu/ArterialAtlas.nii"
LIU_ATLAS = "liu_2023_arterial_territories"
# fsaverage (MNI305) -> MNI152 (FreeSurfer CoordinateSystems wiki)
M305_152 = np.array([[1.0022, 0.0071, -0.0177, 0.0528], [-0.0146, 0.9990, 0.0027, -1.5519],
                     [0.0129, 0.0094, 1.0027, -1.2012], [0, 0, 0, 1]])
# La cabecera del atlas no trae origen; MNI 181x217x181 estándar (verificado con centroides: impares = izq.)
VOX2MNI = np.array([[-1, 0, 0, 90], [0, 1, 0, -126], [0, 0, 1, -72], [0, 0, 0, 1]], float)

def _mapping():
    reg = json.load(open(ROOT / "docs/atlas-registry-draft.json"))
    m = {}
    for r in reg["regions"]:
        for s in r.get("sources", []):
            if s.get("atlas") == LIU_ATLAS and "intensity" in s: m[int(s["intensity"])] = (r["id"], s["projection"])
    return m
MAPPING = _mapping()  # intensidad -> (atlas_id, 'surface'|'volume')

def label_id(k: int) -> str: return MAPPING[k][0]
def labels(proj, lat=None):
    return sorted(k for k, (i, p) in MAPPING.items() if p == proj and (lat is None or i.split(".")[2] == lat))

def load_atlas():
    return np.asarray(nb.load(LIU).dataobj)[..., 0].astype(np.int16)

def surface_labels(pos_ras, nrm_ras, lat, atlas, depths=(1.0, 2.0, 3.0)):
    """Etiqueta por vértice: muestrea el atlas (relleno por vecino más cercano, solo etiquetas de
    proyección 'surface' del hemisferio) a 1-3 mm bajo la pial; voto mayoritario."""
    a = np.where(np.isin(atlas, labels("surface", lat)), atlas, 0)
    idx = ndimage.distance_transform_edt(a == 0, return_distances=False, return_indices=True)
    filled = a[tuple(idx)]
    inv = np.linalg.inv(VOX2MNI); votes = []
    for d in depths:
        p = pos_ras - nrm_ras * d
        v = np.rint(inv @ (M305_152 @ np.c_[p, np.ones(len(p))].T)).astype(int)[:3]
        for ax in range(3): v[ax] = np.clip(v[ax], 0, atlas.shape[ax] - 1)
        votes.append(filled[v[0], v[1], v[2]])
    votes = np.stack(votes, 1)
    return np.array([np.bincount(r).argmax() for r in votes])

def mni152_to_fsavg_yup(p152):
    p = (np.linalg.inv(M305_152) @ np.c_[p152, np.ones(len(p152))].T)[:3].T
    return np.stack([p[:, 0], p[:, 2], -p[:, 1]], 1).astype(np.float32)

def vox_to_fsavg_yup(verts_vox):
    return mni152_to_fsavg_yup((VOX2MNI @ np.c_[verts_vox, np.ones(len(verts_vox))].T)[:3].T)
