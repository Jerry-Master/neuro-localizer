#!/usr/bin/env python3
"""Tronco encefálico REAL -> GLB con atributo _REGION (IDs bs.* del registro 0.2.0-draft).
Fuentes (pipeline/raw/bs_sc, ver build_brainstem.fetch.sh y docs/asset-sources.md):
  * Exterior + núcleos/haces macroscópicos: Allen Human Reference Atlas 3D 2020 (CC BY 4.0), ICBM 2009b sym, 0.5 mm.
    Solo hemisferio izquierdo etiquetado -> se refleja en x (plantilla simétrica).
  * Núcleos del sistema activador: Harvard AAN v2.0 (Edlow & Kinney 2023, CC0), MNI152 1 mm.
  * Haces: HCP-YA tract atlas NIfTI (Yeh 2018, CC BY-SA 4.0), ICBM152 1 mm (recortado en z >= -50 mm).
Espacio: todo se trata como MNI152 (variantes 2009b/6Asym/2009a, diferencias ~1-2 mm) y se pasa a MNI305 (fsaverage,
el espacio de la corteza) con la inversa de la matriz MNI305->MNI152 de FreeSurfer; luego RAS -> three.js (x, z, -y).
Exterior = segunda malla translúcida SIN _REGION (material glTF BLEND, el visor no lo reemplaza): da el contorno real
sin tapar núcleos/haces (el visor pinta las capas internas opacas y a doble cara). Los IDs bs.<nivel>.m.gross no llevan
vértices propios: al pedirlos (o como ancestro de un ID sin malla) se resaltan sus descendientes renderizados.
Salida: out/brainstem.{high,low}.raw.glb (luego gltf-transform meshopt -> public/assets/).
"""
import json, struct, sys, pathlib
import numpy as np, nibabel as nb
from scipy import ndimage as ndi
from skimage import measure
import fast_simplification as fs

HERE = pathlib.Path(__file__).parent
RAW, OUT = HERE / "raw" / "bs_sc", HERE / "out"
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
    sub = m[lo[0]:hi[0], lo[1]:hi[1], lo[2]:hi[2]]
    sub = np.pad(sub, 2)
    if sigma: sub = ndi.gaussian_filter(sub, sigma)
    if sub.max() < level: level = sub.max() * 0.5
    v, f, _, _ = measure.marching_cubes(sub, level, step_size=spacing_vox)
    v = v - 2 + lo
    v = (aff[:3, :3] @ v.T).T + aff[:3, 3]
    if np.linalg.det(aff[:3, :3]) < 0: f = f[:, ::-1]
    return v.astype(np.float64), f.astype(np.int64)

def largest_parts(v, f, keep_frac=0.02):
    """Quita islas diminutas (ruido de la isosuperficie)."""
    n = len(v); import scipy.sparse as sp
    e = np.r_[f[:, [0, 1]], f[:, [1, 2]]]
    g = sp.coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), shape=(n, n))
    nc, lab = sp.csgraph.connected_components(g, directed=False)
    if nc == 1: return v, f
    sizes = np.bincount(lab[f[:, 0]], minlength=nc)
    keep = sizes >= keep_frac * sizes.max()
    fk = f[keep[lab[f[:, 0]]]]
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
    """Acumula piezas en una sola primitiva: pos/tri/región por vértice (+ conjunto secundario opcional, p. ej. _HEMI)
    y, aparte, un exterior translúcido SIN _REGION (el visor conserva su material glTF: BLEND, sin depthWrite),
    para que el contorno real se vea sin tapar los núcleos y haces de dentro (el visor pinta las capas internas
    opacas y a doble cara)."""
    def __init__(self, xf=None):
        self.regions, self.idx, self.P, self.F, self.R = [], {}, [], [], []; self.n = 0
        self.sets = {}; self.shell = None; self.xf = xf or to_three
    def rid(self, rid, table=None):
        regs, idx = table if table else (self.regions, self.idx)
        if rid not in idx: idx[rid] = len(regs); regs.append(rid)
        return idx[rid]
    def add(self, v152, f, region_ids, flip=False, extra=None):
        """region_ids: str o lista por vértice. extra: {nombre_attr: str o lista} (conjuntos secundarios)."""
        if isinstance(region_ids, str): r = np.full(len(v152), self.rid(region_ids), np.uint16)
        else: r = np.array([self.rid(x) for x in region_ids], np.uint16)
        for name, ids in (extra or {}).items():
            st = self.sets.setdefault(name, {"regions": [], "idx": {}, "chunks": [], "upto": 0})
            if st["upto"] < self.n: st["chunks"].append(np.zeros(self.n - st["upto"], np.uint16)); st["upto"] = self.n
            tb = (st["regions"], st["idx"])
            if isinstance(ids, str): st["chunks"].append(np.full(len(v152), self.rid(ids, tb), np.uint16))
            else: st["chunks"].append(np.array([self.rid(x, tb) for x in ids], np.uint16))
            st["upto"] += len(v152)
        self.P.append(v152); self.F.append((f[:, ::-1] if flip else f) + self.n); self.R.append(r); self.n += len(v152)
    def set_shell(self, v152, f): self.shell = (v152, f)
    def arrays(self):
        P = self.xf(np.concatenate(self.P)); F = np.concatenate(self.F).astype(np.uint32); R = np.concatenate(self.R)
        return P, normals(P, F), R, F
    def extra_sets(self):
        out = {}
        for name, st in self.sets.items():
            ch = st["chunks"] + ([np.zeros(self.n - st["upto"], np.uint16)] if st["upto"] < self.n else [])
            assert st["upto"] == self.n, f"conjunto {name}: todas las piezas deben llevarlo"
            out[name] = (np.concatenate(ch), st["regions"])
        return out
    def shell_arrays(self):
        if self.shell is None: return None
        P = self.xf(self.shell[0]); F = self.shell[1].astype(np.uint32); return P, normals(P, F), F

def write_glb(path, name, P, N, R, F, regions, layer, source, color, sets=None, shell=None, shell_rgba=(0.85, 0.8, 0.74, 0.22)):
    """sets: {ATTR: (uint16 por vértice, ids)} -> atributo extra + mesh.extras.region_sets[attr.lower()] (como _TERR).
    shell: (P, N, F) exterior translúcido como segundo nodo/malla sin _REGION."""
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
        attrs[an] = add(arr.astype(np.uint16), 34962, 5123, "SCALAR"); ex.setdefault("region_sets", {})[an.lower()] = ids
    i = add(F.reshape(-1), 34963, 5125, "SCALAR")
    meshes = [{"name": name, "primitives": [{"attributes": attrs, "indices": i, "material": 0}], "extras": ex}]
    nodes = [{"name": name, "mesh": 0}]
    mats = [{"name": layer, "pbrMetallicRoughness": {"baseColorFactor": color, "metallicFactor": 0, "roughnessFactor": 0.8}}]
    if shell is not None:
        sp = add(shell[0], 34962, 5126, "VEC3", True); sn = add(shell[1], 34962, 5126, "VEC3"); si = add(shell[2].reshape(-1), 34963, 5125, "SCALAR")
        meshes.append({"name": name + "_exterior", "primitives": [{"attributes": {"POSITION": sp, "NORMAL": sn}, "indices": si, "material": 1}],
                       "extras": {"layer": layer, "role": "exterior_context"}})
        nodes.append({"name": name + "_exterior", "mesh": 1})
        mats.append({"name": layer + "_exterior", "alphaMode": "BLEND", "doubleSided": False,
                     "pbrMetallicRoughness": {"baseColorFactor": list(shell_rgba), "metallicFactor": 0, "roughnessFactor": 0.6}})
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
    reg = json.load(open(HERE.parents[1] / "docs" / "atlas-registry-draft.json"))
    return {r["id"] for r in reg["regions"]}

# ---------------------------------------------------------------- tronco
LEVEL_OF = {  # acrónimo Allen -> nivel (1 mesencéfalo, 2 protuberancia, 3 bulbo)
    "MTg": 1, "RN": 1, "SN": 1, "SC": 1, "IC": 1, "PTR": 1, "cpd": 1, "Aq": 1,
    "PnBa": 2, "PnTg": 2, "MoPy": 3, "MoTg": 3, "IO": 3, "cec": 3}
LVL = {1: "midbrain", 2: "pons", 3: "medulla"}
ALLEN_STRUCT = [  # (acrónimo, plantilla de ID, peso de presupuesto)
    ("RN", "bs.midbrain.{s}.red_nucleus", 1), ("SN", "bs.midbrain.{s}.substantia_nigra", 1.2),
    ("IO", "bs.medulla.{s}.inferior_olivary_nucleus", 1), ("cpd", "bs.midbrain.{s}.corticospinal_tract", 1.2),
    ("MoPy", "bs.medulla.{s}.corticospinal_tract", 1), ("scp", "bs.midbrain.{s}.superior_cerebellar_peduncle", 1),
    ("mcp", "bs.pons.{s}.middle_cerebellar_peduncle", 1.4), ("icp", "bs.medulla.{s}.inferior_cerebellar_peduncle", 1),
    ("SC", "bs.midbrain.{s}.superior_colliculus", 0.8), ("PTR", "bs.midbrain.{s}.pretectum", 0.6)]
AAN = [("PAG", "bs.midbrain.{s}.periaqueductal_gray"), ("mRt", "bs.midbrain.{s}.reticular_formation"),
       ("PnO", "bs.pons.{s}.reticular_formation")]
HCP = [("Cortico_Spinal_Tract", {2: "corticospinal_tract"}),  # mesencéfalo y bulbo ya vienen de Allen (cpd, MoPy)
       ("Medial_Lemniscus", {1: "medial_lemniscus", 2: "medial_lemniscus", 3: "medial_lemniscus"}),
       ("Spinothalamic_Tract", {1: "spinothalamic_tract", 2: "spinothalamic_tract", 3: "spinothalamic_tract"}),
       ("Medial_Longitudinal_Fasciculus", {1: "medial_longitudinal_fasciculus", 2: "medial_longitudinal_fasciculus"})]

def mirror_x(vol):  # rejilla Allen: x = 0.5 i - 98 -> espejo i' = 392 - i
    out = np.zeros_like(vol); out[:393] = vol[392::-1][:393]; return out

def build(budget):
    known = registry_ids()
    ann, A = load(RAW / "allen_annotation.nii.gz")
    st = {s["acronym"]: s["id"] for s in json.load(open(RAW / "allen_structures.json"))["msg"]}
    lab = lambda acr: ann == st[acr]
    # mapa de nivel en la rejilla Allen (bilateral) y máscara exterior
    level = np.zeros(ann.shape, np.uint8)
    for acr, l in LEVEL_OF.items(): level[lab(acr)] = l
    level = np.maximum(level, mirror_x(level))
    shell = ndi.binary_fill_holes(ndi.binary_closing(level > 0, iterations=2))
    dist, ind = ndi.distance_transform_edt(level == 0, return_indices=True)
    near_level = level[tuple(ind)]          # nivel del vóxel etiquetado más cercano
    Ainv = np.linalg.inv(A)
    def level_at(v152):
        ijk = np.rint((Ainv @ np.c_[v152, np.ones(len(v152))].T).T[:, :3]).astype(int)
        ijk = np.clip(ijk, 0, np.array(ann.shape) - 1); return near_level[ijk[:, 0], ijk[:, 1], ijk[:, 2]]
    def inside_shell(v152, tol_vox=4):
        ijk = np.rint((Ainv @ np.c_[v152, np.ones(len(v152))].T).T[:, :3]).astype(int)
        ijk = np.clip(ijk, 0, np.array(ann.shape) - 1); return dist[ijk[:, 0], ijk[:, 1], ijk[:, 2]] <= tol_vox

    B = Builder(); report = []
    tot_w = 7.0 + sum(w for *_, w in ALLEN_STRUCT) * 2 + len(AAN) * 2 * 0.6 + sum(len(m) for _, m in HCP) * 2 * 0.8
    unit = budget / tot_w
    # 1) exterior translúcido: dilatado 0.5 mm para que las piezas superficiales queden dentro
    v, f = iso(ndi.binary_dilation(shell), A, sigma=1.5)
    v, f = largest_parts(v, f); v, f = decimate(v, f, int(7.0 * unit))
    B.set_shell(v, f)
    report.append(("exterior Allen (malla translúcida aparte, sin _REGION)", len(f)))
    # 2) estructuras Allen (izq. y espejo der.)
    for acr, tpl, w in ALLEN_STRUCT:
        m = lab(acr)
        for s, vol in (("l", m), ("r", mirror_x(m))):
            rid = tpl.format(s=s); assert rid in known, rid
            r = iso(vol, A, sigma=0.9)
            if r is None: continue
            v, f = largest_parts(*r); v, f = decimate(v, f, max(80, int(w * unit)))
            B.add(v, f, rid); report.append((rid, len(f)))
    # 3) Harvard AAN
    for key, tpl in AAN:
        if key == "PAG":
            d, a = load(RAW / "aan" / "AAN_PAG.nii.gz"); xs = (a[:3, :3] @ np.indices(d.shape).reshape(3, -1)).reshape((3,) + d.shape)[0] + a[0, 3]
            parts = (("l", (d > 0) & (xs <= 0)), ("r", (d > 0) & (xs > 0)))
        else:
            parts = []
            for s, S in (("l", "L"), ("r", "R")):
                d, a = load(RAW / "aan" / f"AAN_{key}_{S}.nii.gz"); parts.append((s, d > 0))
        for s, vol in parts:
            rid = tpl.format(s=s); assert rid in known, rid
            r = iso(vol, a, sigma=0.7)
            if r is None: continue
            v, f = largest_parts(*r); v, f = decimate(v, f, max(80, int(0.6 * unit)))
            B.add(v, f, rid); report.append((rid, len(f)))
    # 4) haces HCP-1065: recortados al tronco y repartidos por nivel (vértice -> nivel Allen más cercano)
    for name, per_level in HCP:
        for s, S in (("l", "L"), ("r", "R")):
            d, a = load(RAW / "hcp" / f"{name}_{S}.nii.gz")
            # recorte: vóxeles dentro del tronco (Allen, tolerancia 2 mm) y en niveles pedidos
            ijk = np.argwhere(d > 0); xyz = (a[:3, :3] @ ijk.T).T + a[:3, 3]
            keep = inside_shell(xyz) & np.isin(level_at(xyz), list(per_level))
            vol = np.zeros(d.shape, np.uint8); vol[tuple(ijk[keep].T)] = 1
            r = iso(vol, a, sigma=0.7)
            if r is None: continue
            v, f = largest_parts(*r); v, f = decimate(v, f, max(150, int(0.8 * len(per_level) * unit)))
            lv = level_at(v)
            near = lambda x: x if x in per_level else min(per_level, key=lambda k: abs(k - x))
            ids = [f"bs.{LVL[near(int(x))]}.{s}.{per_level[near(int(x))]}" for x in lv]
            for rid in set(ids): assert rid in known, rid
            B.add(v, f, ids); report.append((f"{name}_{s} -> " + ",".join(sorted(set(ids))), len(f)))
    return B, report

if __name__ == "__main__":
    OUT.mkdir(exist_ok=True)
    src = ("Allen Human Reference Atlas 3D 2020 (CC BY 4.0) + Harvard AAN v2.0 (CC0) + HCP-YA tract atlas (Yeh 2018, CC BY-SA 4.0); "
           "MNI152 -> MNI305 (FreeSurfer)")
    for lod, budget in (("high", 58000), ("low", 22000)):
        B, rep = build(budget); P, N, R, F = B.arrays(); sh = B.shell_arrays()
        write_glb(OUT / f"brainstem.{lod}.raw.glb", "brainstem", P, N, R, F, B.regions, "brainstem", src, [0.86, 0.8, 0.74, 1], shell=sh)
        print(lod, "tris:", len(F) + len(sh[2]), "(regiones", len(F), "+ exterior", len(sh[2]), ") verts:", len(P), "regions:", len(B.regions))
        if lod == "high":
            for k, n in rep: print(f"   {n:6d}  {k}")
            print("bbox three (x,y,z):", P.min(0).round(1), P.max(0).round(1))
