#!/usr/bin/env python3
"""Capa profunda (sub.*, wm.*, cb.*, cn.1/cn.2) — NeuroLoc v3.
Fuente: BodyParts3D 4.0 (mismas mallas, licencia y alineación afín ICP BP3D -> fsaverage que build_vessels.py).
  - tálamo, caudado, putamen, pálido, cuerpo geniculado lateral, hipocampo, amígdala, cuerpo calloso
  - cápsula interna dividida en brazo anterior / rodilla / brazo posterior: la rodilla es el vértice medial de la «V» axial
  - cerebelo: mitades izquierda/derecha de BP3D; vermis = franja de ±7 mm alrededor de la línea media
  - nervio óptico, quiasma, cintillas ópticas
Esquemáticas (fidelity: schematic en el registro; tubos entre referencias anatómicas del atlas):
  - radiación óptica (asa de Meyer + fibras parietales): CGL -> labios inferior/superior de la cisura calcarina (Desikan)
  - tracto olfatorio: bajo el giro recto (orbitofrontal medial de Desikan)
  - corona radiada: techo de la cápsula interna -> precentral;  núcleo dentado: elipsoide en el hemisferio cerebeloso
Registro 0.4.3: el ICP afín BP3D -> fsaverage encaja la superficie cortical pero dejaba las estructuras profundas
~15–20 mm bajas respecto a MNI (tálamo z −11 en vez de +6; cerebelo −56 en vez de −34). Se añade un segundo afín
(ICP simétrico por estructura) contra las etiquetas del Allen Human Reference Atlas 2020 (ICBM 2009b -> MNI305, el mismo
espacio que el tronco): tálamo, caudado, putamen, pálido, cuerpo calloso y cerebelo. Error medio residual ≈1.4–4.8 mm.
Núcleos talámicos y subtálamo de Allen (atlas): VPL, VPM, geniculado medial, núcleo subtalámico (hemisferio izq. reflejado).
-> out/deep.raw.glb (_REGION). Uso: RAW_DIR=../atlas python3 pipeline/build_deep.py"""
import json, pathlib, numpy as np, nibabel as nb
from scipy import ndimage as ndi
from scipy.spatial import cKDTree
from glb_lib import normals, write_glb
from paths import raw_dir, OUT
from build_vessels import obj, bp_to_ras, align

RAW = raw_dir(); OUT.mkdir(exist_ok=True)
EL = {  # region -> BodyParts3D element files (isa tree)
    "sub.l.thalamus": ["FJ1782"], "sub.r.thalamus": ["FJ1827"], "sub.l.caudate": ["FJ1754"], "sub.r.caudate": ["FJ1802"],
    "sub.l.putamen": ["FJ1776"], "sub.r.putamen": ["FJ1823"], "sub.l.globus_pallidus": ["FJ1757"], "sub.r.globus_pallidus": ["FJ1805"],
    "sub.l.lateral_geniculate": ["FJ1766"], "sub.r.lateral_geniculate": ["FJ1813"], "sub.l.hippocampus": ["FJ1759"], "sub.r.hippocampus": ["FJ1807"],
    "sub.l.amygdala": ["FJ1753"], "sub.r.amygdala": ["FJ1829"], "wm.m.corpus_callosum": ["FJ1742"],
    "cn.2.l.nerve": ["FJ1313", "FJ1772"], "cn.2.r.nerve": ["FJ1364", "FJ1819"], "cn.2.m.chiasm": ["FJ1771", "FJ1818"],
    "wm.l.optic_tract": ["FJ1773"], "wm.r.optic_tract": ["FJ1820"],
}
CAPSULE = {"l": "FJ1750", "r": "FJ1751"}
CEREBELLUM = {"l": "FJ1781", "r": "FJ1830"}   # BP3D +x = izquierda: FJ1781 está a la izquierda

ALLEN_PAIRS = [("THM", {"l": ["FJ1782"], "r": ["FJ1827"]}), ("Ca", {"l": ["FJ1754"], "r": ["FJ1802"]}),
               ("Pu", {"l": ["FJ1776"], "r": ["FJ1823"]}), ("GP", {"l": ["FJ1757"], "r": ["FJ1805"]}),
               ("cc", {"m": ["FJ1742"]}), ("CB", {"l": ["FJ1781"], "r": ["FJ1830"]})]
ALLEN_NUCLEI = {"VPL": "sub.{s}.vpl", "VPM": "sub.{s}.vpm", "MG": "sub.{s}.medial_geniculate", "STH": "sub.{s}.subthalamic_nucleus"}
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

def allen_nuclei(al):
    """VPL/VPM/CGM/subtalámico de Allen (hemisferio izq. etiquetado; el der. por espejo x -> -x). RAS MNI305."""
    from skimage import measure
    import trimesh
    out = []
    for acr, tpl in ALLEN_NUCLEI.items():
        m = al.mask(acr, tree=False).astype(np.float32)
        idx = np.argwhere(m > 0); lo = np.maximum(idx.min(0) - 4, 0); hi = idx.max(0) + 5
        sub = ndi.gaussian_filter(np.pad(m[lo[0]:hi[0], lo[1]:hi[1], lo[2]:hi[2]], 3), 1.2)
        v, f, _, _ = measure.marching_cubes(sub, 0.5); v = al.to305(v - 3 + lo)
        if np.linalg.det(al.a[:3, :3]) < 0: f = f[:, ::-1]
        tm = trimesh.Trimesh(v, f, process=True); trimesh.smoothing.filter_taubin(tm, lamb=0.5, nu=-0.53, iterations=15)
        v, f = np.asarray(tm.vertices), np.asarray(tm.faces)
        out.append((tpl.format(s="l"), v, f)); out.append((tpl.format(s="r"), v * [-1, 1, 1], f[:, ::-1]))
    return out

def ras(e, A):
    v, f, _ = obj(e)
    q = bp_to_ras(v) @ A[:3, :3].T + A[:3, 3]
    if np.linalg.det(A[:3, :3]) < 0: f = f[:, ::-1]
    return q, f

def tube(pts, r, n=14, seg=10):
    """Tubo suave (Catmull-Rom) por una polilínea en RAS; r escalar o lista por punto de control."""
    P = np.asarray(pts, float); R = np.broadcast_to(np.asarray(r, float), (len(P),))
    Q, RR = [], []
    for i in range(len(P) - 1):
        p0, p1, p2, p3 = P[max(i - 1, 0)], P[i], P[i + 1], P[min(i + 2, len(P) - 1)]
        for t in np.linspace(0, 1, seg, endpoint=False):
            t2, t3 = t * t, t * t * t
            Q.append(0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3))
            RR.append(R[i] + (R[i + 1] - R[i]) * t)
    Q.append(P[-1]); RR.append(R[-1]); Q = np.array(Q)
    V, F = [], []
    ref = np.array([0, 0, 1.0])
    for i, c in enumerate(Q):
        d = Q[min(i + 1, len(Q) - 1)] - Q[max(i - 1, 0)]; d /= np.linalg.norm(d) + 1e-9
        a = ref if abs(d @ ref) < 0.9 else np.array([1.0, 0, 0])
        u = np.cross(d, a); u /= np.linalg.norm(u); w = np.cross(d, u)
        for k in range(n):
            th = 2 * np.pi * k / n; V.append(c + RR[i] * (np.cos(th) * u + np.sin(th) * w))
    m = len(Q)
    for i in range(m - 1):
        for k in range(n):
            a, b = i * n + k, i * n + (k + 1) % n; c, d = a + n, b + n
            F += [[a, c, b], [b, c, d]]
    V = np.array(V); base = len(V)
    V = np.vstack([V, Q[0], Q[-1]])                       # tapas
    for k in range(n): F += [[base, (k + 1) % n, k], [base + 1, (m - 1) * n + k, (m - 1) * n + (k + 1) % n]]
    return V, np.array(F)

def ellipsoid(c, r, n=16):
    u, v = np.meshgrid(np.linspace(0, 2 * np.pi, n, endpoint=False), np.linspace(0.08, np.pi - 0.08, n // 2))
    V = np.c_[(np.cos(u) * np.sin(v)).ravel(), (np.sin(u) * np.sin(v)).ravel(), np.cos(v).ravel()] * r + c
    V = np.vstack([V, c + [0, 0, r[2]], c - [0, 0, r[2]]]); F = []
    rows, cols = n // 2, n
    for i in range(rows - 1):
        for j in range(cols):
            a, b = i * cols + j, i * cols + (j + 1) % cols; F += [[a, b, a + cols], [b, b + cols, a + cols]]
    top, bot = len(V) - 2, len(V) - 1
    for j in range(cols): F += [[top, (j + 1) % cols, j], [bot, (rows - 1) * cols + j, (rows - 1) * cols + (j + 1) % cols]]
    return V, np.array(F)

def cortex_landmarks():
    out = {}
    for h, lat in (("L", "l"), ("R", "r")):
        pos = nb.load(RAW / f"tpl-fsaverage_hemi-{h}_den-10k_pial.surf.gii").darrays[0].data.astype(float)
        lab = nb.load(RAW / f"tpl-fsaverage_hemi-{h}_den-10k_atlas-Desikan2006_seg-aparc_dseg.label.gii")
        names = lab.labeltable.get_labels_as_dict(); v = lab.darrays[0].data
        for k, nm in names.items():
            sel = v == k
            if sel.any(): out[f"{lat}.{nm}"] = pos[sel]
    return out

if __name__ == "__main__":
    A = align()
    al = Allen() if (RAW / "bs_sc" / "allen_annotation.nii.gz").exists() else None
    if al: A = refine_to_allen(A, al)
    else: print("AVISO: sin Allen (RAW/bs_sc): capa profunda solo con el ICP cortical (estructuras ~15 mm bajas)")
    parts = []                                  # (region id, verts RAS, faces)
    for rid, els in EL.items():
        for e in els: parts.append((rid, *ras(e, A)))
    centroid = {rid: np.concatenate([p[1] for p in parts if p[0] == rid]).mean(0) for rid in EL}

    # cápsula interna: rodilla = corte axial (y) donde la cápsula está más cerca de la línea media
    for lat, e in CAPSULE.items():
        q, f = ras(e, A)
        ys = np.linspace(q[:, 1].min(), q[:, 1].max(), 40); med = []
        for a, b in zip(ys[:-1], ys[1:]):
            s = (q[:, 1] >= a) & (q[:, 1] < b); med.append(np.abs(q[s, 0]).min() if s.sum() > 20 else 1e9)
        gy = (ys[int(np.argmin(med))] + ys[int(np.argmin(med)) + 1]) / 2
        reg = np.where(q[:, 1] > gy + 3, 0, np.where(q[:, 1] < gy - 3, 2, 1))
        names = [f"wm.{lat}.internal_capsule_anterior_limb", f"wm.{lat}.internal_capsule_genu", f"wm.{lat}.internal_capsule_posterior_limb"]
        for k, nm in enumerate(names):
            keep = np.all(reg[f] == k, axis=1) | ((reg[f] == k).sum(1) >= 2)
            parts.append((nm, q, f[keep]))
        top = q[q[:, 2] > np.percentile(q[:, 2], 92)].mean(0); centroid[f"capsule_top.{lat}"] = top
        print(f"cápsula {lat}: rodilla en y={gy:.1f} mm; vértices ant/rod/post = {[(reg == k).sum() for k in range(3)]}")

    # cerebelo: hemisferios + vermis (±7 mm de la línea media)
    for lat, e in CEREBELLUM.items():
        q, f = ras(e, A)
        vm = np.abs(q[:, 0]) < 7
        parts.append((f"cb.{lat}.hemisphere", q, f[~np.all(vm[f], 1)]))
        parts.append(("cb.m.vermis", q, f[np.all(vm[f], 1)]))
        c = q[~vm].mean(0); side = -1 if lat == "l" else 1
        V, F = ellipsoid(c + [-side * 8, 4, 2], np.array([6, 8, 5])); parts.append((f"cb.{lat}.dentate_nucleus", V, F))

    L = cortex_landmarks()
    for lat in ("l", "r"):
        sx = -1 if lat == "l" else 1                 # lateral = hacia fuera
        lgn = centroid[f"sub.{lat}.lateral_geniculate"]
        calc = L[f"{lat}.pericalcarine"]; cc = calc.mean(0)
        inf = calc[calc[:, 2] < np.median(calc[:, 2])].mean(0) + [-sx * 4, 0, 0]     # labio inferior (lingual)
        sup = calc[calc[:, 2] >= np.median(calc[:, 2])].mean(0) + [-sx * 4, 0, 0]    # labio superior (cuneus)
        tri = lgn + [sx * 14, (cc[1] - lgn[1]) * 0.45, 2]                             # atrio del ventrículo lateral
        meyer = [lgn, lgn + [sx * 9, 12, -6], lgn + [sx * 20, 4, -9], tri + [sx * 4, 4, -6], tri + [0, (cc[1] - tri[1]) * 0.5, -4], inf]
        pariet = [lgn, lgn + [sx * 8, -6, 5], tri + [0, 0, 6], tri + [-sx * 2, (cc[1] - tri[1]) * 0.55, 4], sup]
        V, F = tube(meyer, 2.2); parts.append((f"wm.{lat}.optic_radiation_meyer", V, F))
        V, F = tube(pariet, 2.4); parts.append((f"wm.{lat}.optic_radiation_parietal", V, F))
        # tracto/bulbo olfatorio bajo el giro recto
        mo = L[f"{lat}.medialorbitofrontal"]; low = mo[mo[:, 2] < np.percentile(mo[:, 2], 25)]
        ys = np.percentile(low[:, 1], [92, 55, 15])
        pts = [low[np.argsort(np.abs(low[:, 1] - y))[:25]].mean(0) + [0, 0, -3.5] for y in ys]
        V, F = tube(pts, [2.6, 1.4, 1.2]); parts.append((f"cn.1.{lat}.nerve", V, F))
        # corona radiada: techo de la cápsula -> centro de la precentral, 15 mm hacia dentro
        pre = L[f"{lat}.precentral"]; pc = pre.mean(0); pin = pc + (centroid[f"capsule_top.{lat}"] - pc) * 0.35
        top = centroid[f"capsule_top.{lat}"]
        V, F = tube([top, top + (pin - top) * 0.5 + [sx * 3, 0, 0], pin], [5, 6, 4]); parts.append((f"wm.{lat}.corona_radiata", V, F))

    if al: parts += allen_nuclei(al)
    ids, P, N, T, R, off = [], [], [], [], [], 0
    yup = lambda a: np.stack([a[:, 0], a[:, 2], -a[:, 1]], 1).astype(np.float32)
    for rid, q, f in parts:
        if not len(f): continue
        used = np.unique(f); remap = -np.ones(len(q), np.int64); remap[used] = np.arange(len(used))
        v = yup(q[used]); ff = remap[f]
        if rid not in ids: ids.append(rid)
        P.append(v); N.append(normals(v, ff)); T.append(ff + off); R.append(np.full(len(v), ids.index(rid), np.uint16)); off += len(v)
    m = dict(name="deep", pos=np.concatenate(P), nrm=np.concatenate(N), tri=np.concatenate(T).astype(np.uint32), region_attrs={"_REGION": (np.concatenate(R), ids)})
    write_glb(OUT / "deep.raw.glb", [m], "deep", "BodyParts3D 4.0 (DBCLS), ICP afín a fsaverage + afín a Allen HRA 2020 (subcortical); VPL/VPM/CGM/STN de Allen HRA 2020 (CC BY 4.0) + esquemas NeuroLoc (radiación óptica, tracto olfatorio, corona radiada, dentado)", color=(0.8, 0.72, 0.6, 1))
    json.dump(sorted(ids), open(OUT / "deep.ids.json", "w"), indent=1)
    print("deep tris:", len(m["tri"]), "verts:", len(m["pos"]), "ids:", len(ids))
