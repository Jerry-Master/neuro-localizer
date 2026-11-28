#!/usr/bin/env python3
"""Médula espinal REAL (PAM50, Spinal Cord Toolbox, MIT) -> GLB con atributo _REGION (IDs sc.* del registro).
  * Exterior: PAM50_cord como malla translúcida aparte (sin _REGION); sc.<nivel>.<l|r>.hemicord = conjunto
    secundario _HEMI sobre tractos/astas de ese lado y nivel (mesh.extras.region_sets, como _TERR en la corteza).
  * Interior: atlas WM/GM probabilístico de PAM50 (Lévy 2015): tractos y astas -> sc.<nivel>.<lado>.<tracto>.
  * Niveles: PAM50_spinal_levels (segmentos medulares C1–S5, De Leener 2018 / Frostell 2016); cada malla se corta
    con planos z en los límites de segmento para que el color del nivel no se corra.
PAM50 está alineado con ICBM152 en la unión bulbomedular pero es una plantilla ENDEREZADA (sin lordosis/cifosis).
Espacio: MNI152 -> MNI305 (fsaverage) -> three.js, igual que build_brainstem.py (de donde se importan utilidades).
Salida: out/spinal.{high,low}.raw.glb
"""
import sys, pathlib
import numpy as np, nibabel as nb
from scipy import ndimage as ndi
import trimesh
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from build_brainstem import RAW, OUT, iso, largest_parts, decimate, Builder, write_glb, registry_ids, load, normals, M152_305

# La afín MNI152->MNI305 tiene cizalla (~0.018 mm/mm en x-z): extrapolada a 500 mm desvía la médula ~9 mm.
# Para la médula se usa solo su TRASLACIÓN evaluada en la unión bulbomedular (P0), continua con el tronco.
P0 = np.array([0.0, -45.9, -66.8])
T_CORD = (M152_305 @ np.r_[P0, 1])[:3] - P0
# Ajuste rígido medido con build_spinal.check.py: el centro de la médula PAM50 en la unión quedaba 3.7 mm posterior
# al extremo inferior del bulbo (etiquetas Allen/ICBM2009b). Se desplaza +3.7 mm en y (anterior) para empalmar.
T_CORD = T_CORD + np.array([0.0, 3.7, 0.0])

def cord_to_three(v152):
    v = v152 + T_CORD
    return np.stack([v[:, 0], v[:, 2], -v[:, 1]], 1).astype(np.float32)

PAM = RAW / "PAM50"
LEVELS = [f"c{i}" for i in range(1, 9)] + [f"t{i}" for i in range(1, 13)] + [f"l{i}" for i in range(1, 6)] + [f"s{i}" for i in range(1, 6)]
TRACTS = [  # (clave del registro, índices PAM50 izq., der., peso)
    ("fasciculus_gracilis", [0], [1], 1), ("fasciculus_cuneatus", [2], [3], 1), ("lateral_corticospinal", [4], [5], 1.2),
    ("ventral_spinocerebellar", [6], [7], 0.8), ("rubrospinal", [8], [9], 0.7),
    ("reticulospinal", [10, 16, 20, 26], [11, 17, 21, 27], 1.1),   # lateral + ventrolateral + ventral + medial
    ("lateral_spinothalamic", [12], [13], 1),                         # "spinal lemniscus" (espinotalámico + espinorreticular)
    ("vestibulospinal", [18], [19], 0.7), ("anterior_corticospinal", [22], [23], 0.7),
    ("ventral_horn", [30], [31], 1.4), ("dorsal_horn", [34], [35], 1.4)]
ZF = 0.25  # submuestreo en z (0.5 mm -> 2 mm): la plantilla está enderezada, la sección varía despacio

def zdown(vol, aff):
    v = ndi.zoom(np.asarray(vol, np.float32), (1, 1, ZF), order=1)
    a = aff.copy(); a[:3, 2] = aff[:3, 2] * (vol.shape[2] - 1) / (v.shape[2] - 1)  # ndi.zoom conserva los extremos
    return v, a

def boundaries():
    lv, a = load(PAM / "template" / "PAM50_spinal_levels.nii.gz")
    zs = []
    for k in range(1, 31):
        kk = np.argwhere(lv == k)[:, 2]; zs.append((a[2, 2] * kk.min() + a[2, 3], a[2, 2] * kk.max() + a[2, 3]))
    # límite entre nivel k y k+1 = punto medio
    cuts = [(zs[k][0] + zs[k + 1][1]) / 2 for k in range(29)]
    return zs, cuts   # zs[k] = (zmin, zmax) del nivel k (0 = C1)

def slab_decimate(v, f, cuts, target):
    """Corta la malla a resolución completa en losas por nivel y decima cada losa por separado
    (el corte tras decimar multiplicaba triángulos). Devuelve [(nivel_idx, v, f)]."""
    parts = slabs(v, f, cuts); tot = sum(len(ff) for _, _, ff in parts); out = []
    for k, vv, ff in parts:
        vv, ff = decimate(vv, ff, max(8, int(target * len(ff) / tot))); out.append((k, vv, ff))
    return out

def slabs(v, f, cuts):
    """Corta la malla en losas por los planos z=cut. Devuelve [(nivel_idx, v, f)]."""
    m = trimesh.Trimesh(v, f, process=False); out = []
    edges = [np.inf] + list(cuts) + [-np.inf]
    for k in range(len(edges) - 1):
        top, bot = edges[k], edges[k + 1]; part = m
        if np.isfinite(top): part = trimesh.intersections.slice_mesh_plane(part, [0, 0, -1], [0, 0, top], cap=False)
        if part is None or len(part.faces) == 0: continue
        if np.isfinite(bot): part = trimesh.intersections.slice_mesh_plane(part, [0, 0, 1], [0, 0, bot], cap=False)
        if part is None or len(part.faces) == 0: continue
        out.append((k, np.asarray(part.vertices), np.asarray(part.faces)))
    return out

def pattern_ids():
    """Expande patterns.sc_tract_pattern del registro (respeta levels_valid)."""
    import json
    pat = json.load(open(RAW.parents[2].parent / "docs" / "atlas-registry-draft.json"))["patterns"]["sc_tract_pattern"]
    L = pat["levels"]; out = set()
    for t in pat["tracts"]:
        a, b = (L.index(t["levels_valid"][0]), L.index(t["levels_valid"][1])) if t.get("levels_valid") else (0, len(L) - 1)
        out |= {f"sc.{L[i]}.{s}.{t['key']}" for i in range(a, b + 1) for s in pat["lat"]}
    return out

def build(budget):
    known = registry_ids() | pattern_ids(); _, cuts = boundaries(); B = Builder(xf=cord_to_three); rep = []
    tot_w = 6 + sum(w for *_, w in TRACTS) * 2; unit = budget / tot_w
    # exterior: malla translúcida aparte (sin _REGION). La hemimédula sc.<nivel>.<l|r>.hemicord se resalta como
    # conjunto secundario _HEMI sobre los tractos/astas de ese lado y nivel (vista de hemisección por dentro).
    cord, a = load(PAM / "template" / "PAM50_cord.nii.gz")
    c, ca = zdown(ndi.binary_dilation(cord > 0), a)
    v, f = iso(c, ca, sigma=0.6); v, f = largest_parts(v, f); v, f = decimate(v, f, int(6 * unit))
    B.set_shell(v, f); rep.append(("exterior PAM50_cord (malla translúcida aparte, sin _REGION)", len(f)))
    dropped = set()
    for key, li, ri, w in TRACTS:
        for s, idxs in (("l", li), ("r", ri)):
            vol = None
            for i in idxs:
                d, a = load(PAM / "atlas" / f"PAM50_atlas_{i:02d}.nii.gz"); vol = d if vol is None else np.maximum(vol, d)
            vz, az = zdown(vol, a)
            r = iso(vz, az, sigma=0.5, level=0.4)
            if r is None: continue
            v, f = largest_parts(*r, keep_frac=0.01)
            n = 0
            for k, vv, ff in slab_decimate(v, f, cuts, max(300, int(w * unit))):
                rid = f"sc.{LEVELS[k]}.{s}.{key}"
                if rid not in known: dropped.add(rid); continue   # p. ej. cuneiforme bajo T6 (levels_valid)
                hemi = f"sc.{LEVELS[k]}.{s}.hemicord"; assert hemi in known, hemi
                B.add(vv, ff, rid, extra={"_HEMI": hemi}); n += len(ff)
            rep.append((f"{key}_{s}", n))
    if dropped: rep.append(("descartado (fuera de levels_valid): " + ", ".join(sorted(dropped)), 0))
    return B, rep

if __name__ == "__main__":
    OUT.mkdir(exist_ok=True)
    src = "PAM50 template + WM/GM atlas (Spinal Cord Toolbox r20250730, MIT); MNI152 -> MNI305 (FreeSurfer)"
    for lod, budget in (("high", 66000), ("low", 24000)):
        B, rep = build(budget); P, N, R, F = B.arrays(); sh = B.shell_arrays()
        write_glb(OUT / f"spinal.{lod}.raw.glb", "spinal", P, N, R, F, B.regions, "spinal", src, [0.9, 0.86, 0.78, 1],
                  sets=B.extra_sets(), shell=sh, shell_rgba=(0.9, 0.86, 0.78, 0.2))
        print(lod, "tris:", len(F) + len(sh[2]), "(regiones", len(F), "+ exterior", len(sh[2]), ") verts:", len(P),
              "regions:", len(B.regions), "+ hemicord:", len(B.sets["_HEMI"]["regions"]))
        if lod == "high":
            for k, n in rep: print(f"   {n:6d}  {k}")
            print("bbox three:", P.min(0).round(1), P.max(0).round(1))
