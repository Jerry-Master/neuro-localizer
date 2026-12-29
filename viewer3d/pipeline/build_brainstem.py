#!/usr/bin/env python3
"""Tronco encefálico REAL -> GLB con _REGION (IDs bs.* y cn.* del registro) + contexto translúcido sin IDs.

Fuentes (descarga: build_brainstem.fetch.sh; procedencia y licencias: docs/asset-sources.md):
  * Superficie exterior, relieves (pedúnculo cerebral, pirámide, oliva, colículos), núcleos de pares craneales y raíces
    III–XII: Z-Anatomy (sobre BodyParts3D, CC BY-SA 4.0) ajustado a ICBM 2009b por Open Neuroanatomy Atlas
    (similaridad + deformación suave; superficie a 0.6 mm de la plantilla). Núcleos = formas simples, posición aproximada.
  * Núcleo rojo, sustancia negra, pedúnculos cerebelosos, pretectum y cerebelo (contexto): Allen Human Reference Atlas 3D
    2020 (CC BY 4.0), ICBM 2009b sym 0.5 mm; solo hemisferio izq. etiquetado -> reflejado en x.
  * PAG y formación reticular mesencefálica/pontina: Harvard AAN v2.0 (CC0), MNI152 1 mm.
  * Lemnisco medial, espinotalámico, FLM y corticoespinal pontino: HCP-YA tract atlas NIfTI (Yeh 2018, CC BY-SA 4.0).
  * 0.4.3 (bs_schematic.py): fascículos intraaxiales del III/VI/VII/XII y tracto espinal del V = parte intraaxial de las raíces
    de Z-Anatomy; locus coeruleus, PPRF, riMLF, FLM bulbar, núcleos del V, grácil/cuneiforme, simpática descendente,
    corticobulbar, trigeminotalámico, decusaciones, rafe y área postrema = esquemas anclados a núcleos/haces reales.
Volúmenes -> marching cubes con suavizado gaussiano + Taubin (sin caras planas). Todo se trata como MNI152 y se pasa a
MNI305 (fsaverage, espacio de la corteza) con la inversa de la matriz MNI305->MNI152 de FreeSurfer; RAS -> three (x, z, -y).
El exterior y el cerebelo van como mallas translúcidas aparte SIN _REGION (material glTF BLEND que el visor conserva).
Entrada: paths.raw_dir() / RAW_DIR / --raw (por defecto pipeline/raw). Salida: pipeline/out/brainstem.{high,low}.raw.glb
"""
import argparse, json, os, struct, sys, pathlib
import numpy as np, nibabel as nb
from scipy import ndimage as ndi
from skimage import measure
import fast_simplification as fs
import trimesh
from bs_schematic import build_schematic
from nextbrain import vestibular

HERE = pathlib.Path(__file__).resolve().parent
OUT = HERE / "out"
DOCS = HERE.parents[1] / "docs"

def raw_root():
    """--raw DIR > RAW_DIR > pipeline/raw (relativas desde viewer3d/), vía pipeline/paths.py."""
    try:
        from paths import raw_dir  # pipeline/paths.py (común a todos los scripts)
        return pathlib.Path(raw_dir())
    except ImportError:
        ap = argparse.ArgumentParser(add_help=False); ap.add_argument("--raw"); a, _ = ap.parse_known_args()
        v = a.raw or os.environ.get("RAW_DIR")
        return (HERE.parent / v).resolve() if v else HERE / "raw"
RAWROOT = raw_root(); RAW = RAWROOT / "bs_sc"; ONA = RAWROOT / "ona" / "dq"

# FreeSurfer (CoordinateSystems): MNI305 -> MNI152. Usamos su inversa (MNI152 -> MNI305 = fsaverage).
M305_152 = np.array([[1.0022, 0.0071, -0.0177, 0.0528], [-0.0146, 0.9990, 0.0027, -1.5519],
                     [0.0129, 0.0094, 1.0027, -1.2012], [0, 0, 0, 1]])
M152_305 = np.linalg.inv(M305_152)

def to_three(v152):
    v = (M152_305 @ np.c_[v152, np.ones(len(v152))].T).T[:, :3]
    return np.stack([v[:, 0], v[:, 2], -v[:, 1]], 1).astype(np.float32)

def load(p):
    im = nb.load(p); return np.asarray(im.dataobj), im.affine

def iso(mask, aff, sigma=0.8, level=0.5, spacing_vox=1):
    """Isosuperficie (RAS mm) de una máscara/probabilidad. Devuelve (v, f) o None."""
    m = np.asarray(mask, np.float32)
    if m.max() <= 0: return None
    idx = np.argwhere(m > 0); lo = np.maximum(idx.min(0) - 4, 0); hi = np.minimum(idx.max(0) + 5, m.shape)
    sub = np.pad(m[lo[0]:hi[0], lo[1]:hi[1], lo[2]:hi[2]], 3)
    if sigma: sub = ndi.gaussian_filter(sub, sigma)
    if sub.max() < level: level = sub.max() * 0.5
    v, f, _, _ = measure.marching_cubes(sub, level, step_size=spacing_vox)
    v = v - 3 + lo
    v = (aff[:3, :3] @ v.T).T + aff[:3, 3]
    if np.linalg.det(aff[:3, :3]) < 0: f = f[:, ::-1]
    return v.astype(np.float64), f.astype(np.int64)

def taubin(v, f, it=25):
    """Suavizado Taubin (no encoge): quita escalones de vóxel y aristas de corte."""
    m = trimesh.Trimesh(v, f, process=False); trimesh.smoothing.filter_taubin(m, lamb=0.5, nu=-0.53, iterations=it)
    return np.asarray(m.vertices, np.float64), f

def round_top(v, f, fade_mm=5.0, pitch=0.4):
    """Redondea el corte plano superior de una malla cerrada (p. ej. el pedúnculo cerebral de Z-Anatomy, cortado en el
    límite mesencéfalo-diencéfalo): voxeliza, atenúa en los últimos `fade_mm` (smoothstep) y vuelve a mallar."""
    m = trimesh.Trimesh(v, f, process=True); vg = m.voxelized(pitch).fill()
    M = vg.matrix.astype(np.float32); T = vg.transform
    z = T[2, 2] * np.arange(M.shape[2]) + T[2, 3]; zt = v[:, 2].max()
    w = np.clip((zt - z) / fade_mm, 0, 1); w = w * w * (3 - 2 * w)
    r = iso(M * w[None, None, :], T, sigma=1.2)
    return taubin(*largest_parts(*r), it=10)

def largest_parts(v, f, keep_frac=0.02):
    n = len(v); import scipy.sparse as sp
    e = np.r_[f[:, [0, 1]], f[:, [1, 2]]]
    g = sp.coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), shape=(n, n))
    nc, lab = sp.csgraph.connected_components(g, directed=False)
    if nc == 1: return v, f
    sizes = np.bincount(lab[f[:, 0]], minlength=nc)
    keep = sizes >= keep_frac * sizes.max(); fk = f[keep[lab[f[:, 0]]]]
    used = np.unique(fk); remap = -np.ones(n, np.int64); remap[used] = np.arange(len(used))
    return v[used], remap[fk]

def decimate(v, f, target):
    if len(f) <= target: return v, f
    vo, fo = fs.simplify(v.astype(np.float32), f.astype(np.int32), target_reduction=1 - target / len(f))
    return vo.astype(np.float64), fo.astype(np.int64)

def normals(pos, tri):
    n = np.zeros_like(pos); fn = np.cross(pos[tri[:, 1]] - pos[tri[:, 0]], pos[tri[:, 2]] - pos[tri[:, 0]])
    for k in range(3): np.add.at(n, tri[:, k], fn)
    return (n / (np.linalg.norm(n, axis=1, keepdims=True) + 1e-12)).astype(np.float32)

class Builder:
    """Una primitiva con pos/tri/_REGION (+ conjuntos secundarios, p. ej. _HEMI) y mallas de contexto translúcidas."""
    def __init__(self, xf=None):
        self.regions, self.idx, self.P, self.F, self.R = [], {}, [], [], []; self.n = 0
        self.sets = {}; self.ctx = []; self.xf = xf or to_three
    def rid(self, rid, table=None):
        regs, idx = table if table else (self.regions, self.idx)
        if rid not in idx: idx[rid] = len(regs); regs.append(rid)
        return idx[rid]
    def add(self, v152, f, region_ids, flip=False, extra=None):
        if isinstance(region_ids, str): r = np.full(len(v152), self.rid(region_ids), np.uint16)
        else: r = np.array([self.rid(x) for x in region_ids], np.uint16)
        for name, ids in (extra or {}).items():
            st = self.sets.setdefault(name, {"regions": [], "idx": {}, "chunks": [], "upto": 0})
            assert st["upto"] == self.n, f"conjunto {name}: todas las piezas deben llevarlo"
            tb = (st["regions"], st["idx"])
            st["chunks"].append(np.full(len(v152), self.rid(ids, tb), np.uint16) if isinstance(ids, str)
                                else np.array([self.rid(x, tb) for x in ids], np.uint16)); st["upto"] += len(v152)
        self.P.append(v152); self.F.append((f[:, ::-1] if flip else f) + self.n); self.R.append(r); self.n += len(v152)
    def add_context(self, v152, f, name, rgba): self.ctx.append((v152, f, name, rgba))
    def set_shell(self, v152, f, rgba=(0.88, 0.82, 0.76, 0.3)): self.add_context(v152, f, "exterior", rgba)
    def arrays(self):
        P = self.xf(np.concatenate(self.P)); F = np.concatenate(self.F).astype(np.uint32); R = np.concatenate(self.R)
        return P, normals(P, F), R, F
    def extra_sets(self):
        return {k: (np.concatenate(s["chunks"]), s["regions"]) for k, s in self.sets.items()}
    def context_arrays(self):
        out = []
        for v, f, name, rgba in self.ctx:
            P = self.xf(v); F = f.astype(np.uint32); out.append((P, normals(P, F), F, name, rgba))
        return out
    def tri_count(self): return sum(len(f) for f in self.F) + sum(len(c[1]) for c in self.ctx)

def write_glb(path, name, P, N, R, F, regions, layer, source, color, sets=None, contexts=()):
    """sets: {ATTR: (uint16 por vértice, ids)} -> atributo extra + mesh.extras.region_sets[attr.lower()] (como _TERR).
    contexts: [(P, N, F, nombre, rgba)] mallas translúcidas sin _REGION (nodos aparte)."""
    bin_ = bytearray(); views, accs = [], []
    def add(arr, target, ctype, typ, minmax=False):
        while len(bin_) % 4: bin_.append(0)
        off = len(bin_); b = arr.tobytes(); bin_.extend(b)
        views.append({"buffer": 0, "byteOffset": off, "byteLength": len(b), "target": target})
        a = {"bufferView": len(views) - 1, "componentType": ctype, "count": int(arr.shape[0]), "type": typ}
        if minmax: a["min"] = arr.min(0).tolist(); a["max"] = arr.max(0).tolist()
        accs.append(a); return len(accs) - 1
    p = add(P, 34962, 5126, "VEC3", True); n = add(N, 34962, 5126, "VEC3"); r = add(R, 34962, 5123, "SCALAR")
    attrs = {"POSITION": p, "NORMAL": n, "_REGION": r}; ex = {"regions": regions, "layer": layer}
    for an, (arr, ids) in (sets or {}).items():
        if len(arr) != len(P): raise ValueError(f"{an}: {len(arr)} etiquetas para {len(P)} vértices")
        attrs[an] = add(arr.astype(np.uint16), 34962, 5123, "SCALAR"); ex.setdefault("region_sets", {})[an.lower()] = ids
    i = add(F.reshape(-1), 34963, 5125, "SCALAR")
    meshes = [{"name": name, "primitives": [{"attributes": attrs, "indices": i, "material": 0}], "extras": ex}]
    nodes = [{"name": name, "mesh": 0}]
    mats = [{"name": layer, "pbrMetallicRoughness": {"baseColorFactor": color, "metallicFactor": 0, "roughnessFactor": 0.8}}]
    for cP, cN, cF, cname, rgba in contexts:
        sp = add(cP, 34962, 5126, "VEC3", True); sn = add(cN, 34962, 5126, "VEC3"); si = add(cF.reshape(-1), 34963, 5125, "SCALAR")
        meshes.append({"name": f"{name}_{cname}", "primitives": [{"attributes": {"POSITION": sp, "NORMAL": sn}, "indices": si,
                       "material": len(mats)}], "extras": {"layer": layer, "role": "context"}})
        nodes.append({"name": f"{name}_{cname}", "mesh": len(meshes) - 1})
        mats.append({"name": f"{layer}_{cname}", "alphaMode": "BLEND", "doubleSided": False,
                     "pbrMetallicRoughness": {"baseColorFactor": list(rgba), "metallicFactor": 0, "roughnessFactor": 0.6}})
    while len(bin_) % 4: bin_.append(0)
    g = {"asset": {"version": "2.0", "generator": f"neuroloc pipeline/{pathlib.Path(sys.argv[0]).name}",
                   "extras": {"source": source, "layer": layer, "space": "MNI305/fsaverage mm, three.js Y-up (x, z, -y)"}},
         "scene": 0, "scenes": [{"nodes": list(range(len(nodes)))}], "nodes": nodes, "meshes": meshes,
         "materials": mats, "accessors": accs, "bufferViews": views, "buffers": [{"byteLength": len(bin_)}]}
    js = json.dumps(g, separators=(",", ":")).encode(); js += b" " * ((4 - len(js) % 4) % 4)
    with open(path, "wb") as fh:
        fh.write(struct.pack("<III", 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(bin_)))
        fh.write(struct.pack("<II", len(js), 0x4E4F534A)); fh.write(js)
        fh.write(struct.pack("<II", len(bin_), 0x004E4942)); fh.write(bin_)

def registry_ids():
    return {r["id"] for r in json.load(open(DOCS / "atlas-registry-draft.json"))["regions"]}

def ona(name):
    """GLB de Open Neuroanatomy Atlas (decodificado) -> {'l': (v, f), 'r': (v, f)} en RAS MNI (ICBM 2009b)."""
    s = trimesh.load(ONA / f"{name}.glb", force="scene"); out = {}
    for node in s.graph.nodes_geometry:
        T, g = s.graph[node]; m = s.geometry[g]
        if not hasattr(m, "faces") or len(m.faces) == 0: continue
        m = m.copy(); m.apply_transform(T)
        side = "l" if m.vertices[:, 0].mean() < 0 else "r"; assert node.lower() == side, (name, node)
        out[side] = (np.asarray(m.vertices, np.float64), np.asarray(m.faces, np.int64))
    return out

LVL = {1: "midbrain", 2: "pons", 3: "medulla"}
LEVEL_OF = {"MTg": 1, "RN": 1, "SN": 1, "SC": 1, "IC": 1, "PTR": 1, "cpd": 1, "Aq": 1,
            "PnBa": 2, "PnTg": 2, "MoPy": 3, "MoTg": 3, "IO": 3, "cec": 3}
# (acrónimo Allen, plantilla de ID, peso de presupuesto). El pedúnculo cerebral, la pirámide, la oliva y el colículo
# superior vienen ahora de Z-Anatomy (relieve de superficie real); de Allen quedan las estructuras internas.
ALLEN_STRUCT = [("cpd", "bs.midbrain.{s}.corticospinal_tract", 1.6), ("RN", "bs.midbrain.{s}.red_nucleus", 1.0), ("SN", "bs.midbrain.{s}.substantia_nigra", 1.0),
                ("scp", "bs.midbrain.{s}.superior_cerebellar_peduncle", 1.0), ("mcp", "bs.pons.{s}.middle_cerebellar_peduncle", 1.4),
                ("icp", "bs.medulla.{s}.inferior_cerebellar_peduncle", 1.0), ("PTR", "bs.midbrain.{s}.pretectum", 0.6)]
AAN = [("PAG", "bs.midbrain.{s}.periaqueductal_gray"), ("mRt", "bs.midbrain.{s}.reticular_formation"),
       ("PnO", "bs.pons.{s}.reticular_formation")]
HCP = [("Cortico_Spinal_Tract", {2: "corticospinal_tract"}),
       ("Medial_Lemniscus", {1: "medial_lemniscus", 2: "medial_lemniscus", 3: "medial_lemniscus"}),
       ("Spinothalamic_Tract", {1: "spinothalamic_tract", 2: "spinothalamic_tract", 3: "spinothalamic_tract"}),
       ("Medial_Longitudinal_Fasciculus", {1: "medial_longitudinal_fasciculus", 2: "medial_longitudinal_fasciculus"})]
# Z-Anatomy (vía Open Neuroanatomy Atlas): fichero -> plantilla de ID, peso
ZA_SURFACE = [("bs_pyramid", "bs.medulla.{s}.corticospinal_tract", 0.9),
              ("bs_olive", "bs.medulla.{s}.inferior_olivary_nucleus", 0.9), ("bs_superior_colliculus", "bs.midbrain.{s}.superior_colliculus", 0.6),
              ("bs_inferior_colliculus", "bs.midbrain.{s}.tectum", 0.6)]
ZA_NUCLEI = [("bs_n_oculomotor", "bs.midbrain.{s}.oculomotor_nucleus"), ("bs_n_trochlear", "bs.midbrain.{s}.trochlear_nucleus"),
             ("bs_n_edinger_westphal", "bs.midbrain.{s}.edinger_westphal_nucleus"), ("bs_n_abducens", "bs.pons.{s}.abducens_nucleus"),
             ("bs_n_facial", "bs.pons.{s}.facial_motor_nucleus"),
             ("bs_n_cochlear_ant", "bs.medulla.{s}.cochlear_nuclei"), ("bs_n_cochlear_post", "bs.medulla.{s}.cochlear_nuclei"),
             ("bs_n_ambiguus", "bs.medulla.{s}.nucleus_ambiguus"), ("bs_n_hypoglossal", "bs.medulla.{s}.hypoglossal_nucleus"),
             ("bs_n_solitary", "bs.medulla.{s}.solitary_nucleus")]
ZA_NERVES = [(f"bs_cn_{n}_nerve", f"cn.{k}.{{s}}.nerve") for n, k in
             [("oculomotor", 3), ("trochlear", 4), ("trigeminal", 5), ("abducens", 6), ("facial", 7), ("vestibulocochlear", 8),
              ("glossopharyngeal", 9), ("vagus", 10), ("accessory", 11), ("hypoglossal", 12)]]

def mirror_x(vol):  # rejilla Allen: x = 0.5 i - 98 -> espejo i' = 392 - i
    out = np.zeros_like(vol); out[:393] = vol[392::-1][:393]; return out

def build(budget, lod="high"):
    known = registry_ids()
    ann, A = load(RAW / "allen_annotation.nii.gz")
    S = json.load(open(RAW / "allen_structures.json"))["msg"]; st = {s["acronym"]: s["id"] for s in S}
    lab = lambda acr: ann == st[acr]
    level = np.zeros(ann.shape, np.uint8)
    for acr, l in LEVEL_OF.items(): level[lab(acr)] = l
    level = np.maximum(level, mirror_x(level))
    dist, ind = ndi.distance_transform_edt(level == 0, return_indices=True)
    near_level = level[tuple(ind)]; Ainv = np.linalg.inv(A)
    def vox(v152):
        ijk = np.rint((Ainv @ np.c_[v152, np.ones(len(v152))].T).T[:, :3]).astype(int)
        return np.clip(ijk, 0, np.array(ann.shape) - 1)
    level_at = lambda v: near_level[tuple(vox(v).T)]
    inside = lambda v, tol=4: dist[tuple(vox(v).T)] <= tol

    B = Builder(); rep = []
    # 0.4.3: fascículos intraaxiales (Z-Anatomy) y esquemas anclados (bs_schematic.py); su coste sale del presupuesto
    hcp_cache = {}
    def hcp(name, s):
        if (name, s) not in hcp_cache:
            d, a = load(RAW / "hcp" / f"{name}_{s.upper()}.nii.gz"); ijk = np.argwhere(d > 0)
            hcp_cache[(name, s)] = (a[:3, :3] @ ijk.T).T + a[:3, 3]
        return hcp_cache[(name, s)]
    def allen_pts(acr):
        ijk = np.argwhere(lab(acr)); return (A[:3, :3] @ ijk.T).T + A[:3, 3]
    shell = np.concatenate([ona(n)[s][0] for n in ("bs_midbrain", "bs_pons", "bs_medulla") for s in "lr"])
    ctx = dict(ona=ona, inside=inside, level_at=level_at, known=known, hcp=hcp, allen_pts=allen_pts, shell=shell,
               decimate=lambda v, f, n: taubin(*decimate(v, f, n), it=5))
    schem, cut_nerves = build_schematic(ctx, lod)
    budget = budget - sum(len(f) for _, f, _, _ in schem)
    W = dict(ext=14, cb=4.5, nucleus=0.45, vest=0.9, nerve=0.9, allen=1.0, aan=0.6, hcp=0.8)
    tot = (W["ext"] + W["cb"] + sum(w for *_, w in ZA_SURFACE) * 2 + len(ZA_NUCLEI) * 2 * W["nucleus"] + 2 * W["vest"]
           + len(ZA_NERVES) * 2 * W["nerve"] + sum(w for *_, w in ALLEN_STRUCT) * 2 + len(AAN) * 2 * W["aan"]
           + sum(len(m) for _, m in HCP) * 2 * W["hcp"])
    unit = budget / tot
    # 1) exterior: superficie Z-Anatomy de mesencéfalo + puente + bulbo (mitades izq./der.), translúcida
    parts = [ona(n)[s] for n in ("bs_midbrain", "bs_pons", "bs_medulla") for s in "lr"]
    tot_f = sum(len(f) for _, f in parts); vs, fs_, off = [], [], 0
    for v, f in parts:
        v, f = decimate(v, f, int(W["ext"] * unit * len(f) / tot_f)); vs.append(v); fs_.append(f + off); off += len(v)
    B.set_shell(np.concatenate(vs), np.concatenate(fs_)); rep.append(("exterior Z-Anatomy (translúcido)", sum(len(f) for f in fs_)))
    # 2) cerebelo (contexto translúcido, Allen, sin IDs: los cb.* son de la capa de profundas)
    cbm = np.isin(ann, [s["id"] for s in S if "/10656/" in s["structure_id_path"]]); cbm = cbm | mirror_x(cbm)
    v, f = iso(ndi.zoom(cbm.astype(np.float32), 0.5, order=1), A @ np.diag([2, 2, 2, 1]), sigma=1.2)
    v, f = largest_parts(v, f); v, f = taubin(*decimate(v, f, int(W["cb"] * unit)), it=10)
    B.add_context(v, f, "cerebellum", (0.80, 0.78, 0.86, 0.16)); rep.append(("cerebelo Allen (contexto translúcido)", len(f)))
    # 3) relieves de superficie, núcleos y raíces de Z-Anatomy
    for items, w_of in ((ZA_SURFACE, None), (ZA_NUCLEI, W["nucleus"]), (ZA_NERVES, W["nerve"])):
        for it in items:
            fn, tpl = it[0], it[1]; w = it[2] if w_of is None else w_of
            for s, (v, f) in (cut_nerves.get(fn) or ona(fn)).items():
                rid = tpl.format(s=s); assert rid in known, rid
                v, f = decimate(v, f, max(60, int(w * unit))); B.add(v, f, rid); rep.append((f"{fn}_{s} -> {rid}", len(f)))
    # 3b) núcleos vestibulares de NextBrain (histología, CC0): una pieza por lado, repartida entre protuberancia y bulbo por
    # nivel. Los de Z-Anatomy quedaban por encima del núcleo del VI y no llegaban al bulbo.
    vest, info = vestibular(RAW, ona, [trimesh.Trimesh(*ona(n)["l"]) for n in ("bs_medulla", "bs_pons")], iso)
    print("vestibulares NextBrain:", info)
    for s, (v, f) in vest.items():
        v, f = decimate(*taubin(v, f, it=20), max(120, int(W["vest"] * unit)))
        ids = [f"bs.{'medulla' if x == 3 else 'pons'}.{s}.vestibular_nuclei" for x in level_at(v)]
        for rid in set(ids): assert rid in known, rid
        B.add(v, f, ids); rep.append((f"NextBrain vestibulares_{s} -> pons {sum('pons' in i for i in ids)} / medulla {sum('medulla' in i for i in ids)} vértices", len(f)))
    # 4) estructuras internas de Allen (izq. + espejo der.), suavizado fuerte
    for acr, tpl, w in ALLEN_STRUCT:
        m = lab(acr).astype(np.float32)
        if acr in ("scp", "mcp", "icp"):
            # los pedúnculos de Allen acaban en un corte plano dentro del cerebelo: se atenúan con la distancia al
            # tronco (empieza a 2 mm, cero a 8 mm) para que terminen en punta redondeada y no en una cara plana
            tw = np.clip(1 - (dist - 4) / 12, 0, 1); m = m * (tw * tw * (3 - 2 * tw))
        if acr == "cpd":
            # el pedúnculo cerebral de Allen acaba en el plano mesencéfalo-diencéfalo: se atenúa en sus 7 mm superiores
            # (smoothstep) para que entre en la cápsula interna en punta redondeada, sin cara plana
            i, j, k = np.ogrid[:m.shape[0], :m.shape[1], :m.shape[2]]
            zw = A[2, 0] * i + A[2, 1] * j + A[2, 2] * k + A[2, 3]; zt = zw[np.broadcast_to(m > 0, m.shape)].max()
            tw = np.clip((zt - zw) / 7.0, 0, 1); m = m * (tw * tw * (3 - 2 * tw))
        for s, vol in (("l", m), ("r", mirror_x(m))):
            rid = tpl.format(s=s); assert rid in known, rid
            r = iso(vol, A, sigma=2.4 if acr == "cpd" else 2.0)
            if r is None: continue
            v, f = largest_parts(*r); v, f = taubin(*decimate(v, f, max(80, int(w * unit))), it=15)
            B.add(v, f, rid); rep.append((rid, len(f)))
    # 5) Harvard AAN
    for key, tpl in AAN:
        if key == "PAG":
            d, a = load(RAW / "aan" / "AAN_PAG.nii.gz"); xs = (a[:3, :3] @ np.indices(d.shape).reshape(3, -1)).reshape((3,) + d.shape)[0] + a[0, 3]
            parts = (("l", (d > 0) & (xs <= 0), a), ("r", (d > 0) & (xs > 0), a))
        else:
            parts = []
            for s, Sd in (("l", "L"), ("r", "R")):
                d, a = load(RAW / "aan" / f"AAN_{key}_{Sd}.nii.gz"); parts.append((s, d > 0, a))
        for s, vol, a in parts:
            rid = tpl.format(s=s); assert rid in known, rid
            r = iso(ndi.zoom(vol.astype(np.float32), 2, order=1), a @ np.diag([0.5, 0.5, 0.5, 1]), sigma=1.6)
            if r is None: continue
            v, f = largest_parts(*r); v, f = taubin(*decimate(v, f, max(80, int(W["aan"] * unit))), it=15)
            B.add(v, f, rid); rep.append((rid, len(f)))
    # 6) haces HCP: recortados al tronco y repartidos por nivel (vértice -> nivel Allen más cercano)
    for name, per_level in HCP:
        for s, Sd in (("l", "L"), ("r", "R")):
            d, a = load(RAW / "hcp" / f"{name}_{Sd}.nii.gz")
            ijk = np.argwhere(d > 0); xyz = (a[:3, :3] @ ijk.T).T + a[:3, 3]
            keep = inside(xyz) & np.isin(level_at(xyz), list(per_level))
            vol = np.zeros(d.shape, np.float32); vol[tuple(ijk[keep].T)] = 1
            r = iso(ndi.zoom(vol, 2, order=1), a @ np.diag([0.5, 0.5, 0.5, 1]), sigma=1.6)
            if r is None: continue
            v, f = largest_parts(*r); v, f = taubin(*decimate(v, f, max(150, int(W["hcp"] * len(per_level) * unit))), it=15)
            near = lambda x: x if x in per_level else min(per_level, key=lambda k: abs(k - x))
            ids = [f"bs.{LVL[near(int(x))]}.{s}.{per_level[near(int(x))]}" for x in level_at(v)]
            for rid in set(ids): assert rid in known, rid
            B.add(v, f, ids); rep.append((f"{name}_{s} -> " + ",".join(sorted(set(ids))), len(f)))
    for v, f, ids, label in schem:
        B.add(v, f, ids); rep.append((label, len(f)))
    return B, rep

SRC = ("Z-Anatomy/BodyParts3D fitted to ICBM2009b by Open Neuroanatomy Atlas (CC BY-SA 4.0) + Allen Human Reference Atlas 3D "
       "2020 (CC BY 4.0) + Harvard AAN v2.0 (CC0) + HCP-YA tract atlas (Yeh 2018, CC BY-SA 4.0) + NextBrain P41-16 histology labels (CC0); MNI152 -> MNI305 (FreeSurfer)")

if __name__ == "__main__":
    OUT.mkdir(exist_ok=True)
    for lod, budget, cap in (("high", 57000, 60000), ("low", 23500, 25000)):
        B, rep = build(budget, lod); P, N, R, F = B.arrays(); ctx = B.context_arrays(); n = B.tri_count()
        write_glb(OUT / f"brainstem.{lod}.raw.glb", "brainstem", P, N, R, F, B.regions, "brainstem", SRC, [0.86, 0.8, 0.74, 1], contexts=ctx)
        print(lod, "tris:", n, "(regiones", len(F), "+ contexto", n - len(F), ") verts:", len(P), "regions:", len(B.regions))
        assert n <= cap, f"{lod}: {n} > {cap}"
        if lod == "high":
            for k, m in rep: print(f"   {m:6d}  {k}")
            print("bbox three:", P.min(0).round(1), P.max(0).round(1))
