"""BodyParts3D -> espacio del visor (RAS MNI305), compartido por build_vessels.py y build_deep.py.
  - obj / bp_to_ras / ras: lectura de un elemento FJ de BodyParts3D 4.0 y paso a RAS.
  - align(): ICP afín de los hemisferios BP3D contra la pial fsaverage 10k (encaja la superficie cortical).
  - Allen / refine_to_allen(): segundo afín contra las etiquetas del Allen Human Reference Atlas 2020 (tálamo, caudado,
    putamen, pálido, cuerpo calloso, cerebelo). Corrige las estructuras profundas, que con solo el ICP cortical quedan
    ~15–20 mm bajas respecto a MNI y al tronco."""
import json, numpy as np, nibabel as nb
from scipy import ndimage as ndi
from scipy.spatial import cKDTree
from paths import raw_dir
RAW = raw_dir(); BP = RAW / "bp3d"
ALLEN_FILE = RAW / "bs_sc" / "allen_annotation.nii.gz"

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
    dst = np.concatenate([nb.load(RAW / f"tpl-fsaverage_hemi-{h}_den-10k_pial.surf.gii").darrays[0].data for h in "LR"]).astype(float)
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

def ras(e, A):
    v, f, _ = obj(e)
    q = bp_to_ras(v) @ A[:3, :3].T + A[:3, 3]
    if np.linalg.det(A[:3, :3]) < 0: f = f[:, ::-1]
    return q, f

ALLEN_PAIRS = [("THM", {"l": ["FJ1782"], "r": ["FJ1827"]}), ("Ca", {"l": ["FJ1754"], "r": ["FJ1802"]}),
               ("Pu", {"l": ["FJ1776"], "r": ["FJ1823"]}), ("GP", {"l": ["FJ1757"], "r": ["FJ1805"]}),
               ("cc", {"m": ["FJ1742"]}), ("CB", {"l": ["FJ1781"], "r": ["FJ1830"]})]
# FreeSurfer: MNI305 -> MNI152 (su inversa lleva Allen/ICBM al espacio de la corteza), como en build_brainstem.py
M152_305 = np.linalg.inv(np.array([[1.0022, 0.0071, -0.0177, 0.0528], [-0.0146, 0.9990, 0.0027, -1.5519],
                                   [0.0129, 0.0094, 1.0027, -1.2012], [0, 0, 0, 1]]))

class Allen:
    def __init__(self):
        im = nb.load(RAW / "bs_sc" / "allen_annotation.nii.gz"); self.a = im.affine; self.d = np.asarray(im.dataobj)
        self.S = json.load(open(RAW / "bs_sc" / "allen_structures.json"))["msg"]; self.st = {s["acronym"]: s["id"] for s in self.S}
    def mask(self, acr, tree=True):
        sid = self.st[acr]
        return np.isin(self.d, [s["id"] for s in self.S if f"/{sid}/" in s["structure_id_path"]]) if tree else self.d == sid
    def to305(self, ijk):
        x = (self.a[:3, :3] @ np.asarray(ijk, float).T).T + self.a[:3, 3]
        return (M152_305 @ np.c_[x, np.ones(len(x))].T).T[:, :3]

def refine_to_allen(A, al):
    """Afín R (RAS fsaverage -> RAS MNI305 de Allen) por ICP simétrico estructura a estructura. Devuelve R @ A."""
    src, dst = [], []
    for acr, sides in ALLEN_PAIRS:
        m = al.mask(acr); b = np.argwhere(m & ~ndi.binary_erosion(m))[::3]; x = al.to305(b); both = {"l": x, "r": x * [-1, 1, 1]}
        for s, els in sides.items():
            q = np.concatenate([ras(e, A)[0] for e in els])[::2]; t = np.vstack([both["l"], both["r"]]) if s == "m" else both[s]
            if acr == "CB": q, t = q[::4], t[::6]
            src.append(q); dst.append(t)
    R = np.eye(4)
    for _ in range(30):
        P, Q = [], []
        for q, t in zip(src, dst):
            p = q @ R[:3, :3].T + R[:3, 3]
            _, j = cKDTree(t).query(p); P.append(q); Q.append(t[j])
            _, k = cKDTree(p).query(t); P.append(q[k]); Q.append(t)
        M, *_ = np.linalg.lstsq(np.c_[np.vstack(P), np.ones(sum(len(p) for p in P))], np.vstack(Q), rcond=None); R[:3, :] = M.T
    err = [cKDTree(t).query(q @ R[:3, :3].T + R[:3, 3])[0].mean() for q, t in zip(src, dst)]
    print("afín profundas -> Allen: error medio por estructura (mm)", np.round(err, 1))
    return R @ A
