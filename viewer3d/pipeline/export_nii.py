#!/usr/bin/env python3
"""Exporta UN NIfTI de etiquetas por atlas (+ tablas de etiquetas) para abrirlo en 3D Slicer, ITK-SNAP o FSLeyes.

    python3 pipeline/export_nii.py [--raw DIR] [--out DIR] [--only liu,aan,...] [--list] [--verify-only]

Entrada: RAW_DIR / --raw (misma regla que paths.py; por defecto pipeline/raw). Salida: --out o NII_DIR, por defecto
$RAW_DIR/nii. Funciona SIN red: solo lee RAW_DIR. Si falta un fichero de un atlas, ese atlas se omite con un mensaje
(qué falta y cómo bajarlo) y el script sigue con los demás; al final sale con código 3 si alguno no se pudo generar.

Por cada atlas escribe:
  <atlas>.nii.gz   un único volumen entero (uint16; MNI152.nii.gz es intensidad int16), qform = sform con código
                   4 (MNI) si el espacio es de la familia MNI152, 5 (plantilla) para PAM50 y 2 (otro) para espacios nativos
  <atlas>.txt      tabla de etiquetas de ITK-SNAP:  IDX R G B A VIS MSH "nombre"
  <atlas>.ctbl     la misma tabla como color table de 3D Slicer (idx nombre R G B A)
  <atlas>.lut      la misma tabla como lookup table de FSLeyes (idx r g b nombre, 0..1)
y además LEEME.md (qué es cada fichero, espacio, vóxel, fuente, nº de etiquetas y cómo abrirlo) y resumen.json.
Nombres en español cuando están en el registro (docs/atlas-registry-draft.json / viewer3d/public/registry.json).
Las mallas se voxelizan rellenando superficies cerradas (relleno de huecos tras cerrar 1 vóxel); las abiertas quedan como
cáscara de 1-2 vóxeles. Nada se registra a MNI si la fuente no lo está: se exporta en su espacio nativo (ver LEEME.md).
"""
import argparse, json, os, pathlib, sys, time
import numpy as np

HERE = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from paths import raw_dir, REGISTRY, REGISTRY_PUBLIC, resolve  # noqa: E402

try:
    import nibabel as nb
    from scipy import ndimage as ndi
except ImportError as e:  # mensaje claro en un Mac sin venv
    sys.exit(f"ERROR: falta un paquete de Python ({e.name}). Instala el venv:  cd viewer3d && make venv  "
             f"(o .venv/bin/pip install -r pipeline/requirements.txt) y usa PYTHON=.venv/bin/python")

# ---------------------------------------------------------------- utilidades ---------------------------------------
MNI_AFF = np.array([[1, 0, 0, -91], [0, 1, 0, -126], [0, 0, 1, -72], [0, 0, 0, 1]], float)  # MNI152NLin6Asym 1 mm
MNI_SHAPE = (182, 218, 182)          # = rejilla de FSL MNI152_T1_1mm (misma rejilla en mundo; x guardado en RAS+)
MNI_T1 = "mni152/tpl-MNI152NLin6Asym_res-01_T1w.nii.gz"
# Liu 2023: la cabecera no trae origen; rejilla MNI 181x217x181 estándar (igual que terr_lib.VOX2MNI)
LIU_VOX2MNI = np.array([[-1, 0, 0, 90], [0, 1, 0, -126], [0, 0, 1, -72], [0, 0, 0, 1]], float)
# FreeSurfer (CoordinateSystems): MNI305 (fsaverage) -> MNI152, lineal publicada (misma que terr_lib / build_brainstem)
M305_152 = np.array([[1.0022, 0.0071, -0.0177, 0.0528], [-0.0146, 0.9990, 0.0027, -1.5519],
                     [0.0129, 0.0094, 1.0027, -1.2012], [0, 0, 0, 1]])
SC_LEVELS = [f"c{i}" for i in range(1, 9)] + [f"t{i}" for i in range(1, 13)] + [f"l{i}" for i in range(1, 6)] + \
            [f"s{i}" for i in range(1, 6)]
SIDE_ES = {"l": "izq.", "r": "der."}
CODE = {"mni": 4, "template": 5, "native": 2}


class Missing(Exception):
    pass


def log(*a):
    print(*a, flush=True)


def need(raw, *rels):
    miss = [r for r in rels if not (raw / r).exists()]
    if miss:
        raise Missing(miss)
    return [raw / r for r in rels]


_NAMES = None


def name_es(rid, default=None):
    """Nombre en español de un ID del registro (canónico + público expandido)."""
    global _NAMES
    if _NAMES is None:
        _NAMES = {}
        try:
            for k, v in json.load(open(REGISTRY_PUBLIC, encoding="utf-8"))["regions"].items():
                if isinstance(v, list) and len(v) > 1 and v[1]: _NAMES[k] = v[1]
        except Exception: pass
        try:
            for r in json.load(open(REGISTRY, encoding="utf-8"))["regions"]:
                if r.get("name_es"): _NAMES[r["id"]] = r["name_es"]
        except Exception: pass
    return _NAMES.get(rid, default if default is not None else rid)


def color(i):
    """Color estable por índice (ángulo áureo en HSV)."""
    import colorsys
    h = (i * 0.618033988749895) % 1.0
    r, g, b = colorsys.hsv_to_rgb(h, 0.55 + 0.35 * ((i * 7) % 3) / 2, 0.95 - 0.15 * ((i * 5) % 2))
    return int(r * 255), int(g * 255), int(b * 255)


def resample_nn(data, src_aff, dst_aff, dst_shape):
    """Remuestreo por vecino más cercano de una rejilla a otra (exacto si solo hay traslación/volteo enteros)."""
    M = np.linalg.inv(src_aff) @ dst_aff
    ijk = np.indices(dst_shape, dtype=np.float32).reshape(3, -1)
    src = (M[:3, :3] @ ijk + M[:3, 3:4])
    return ndi.map_coordinates(data, src, order=0, mode="constant", cval=0).reshape(dst_shape)


def lattice(lo, hi, pitch, origin):
    """Rejilla RAS alineada a `origin` (+k·pitch) que cubre [lo, hi] -> (affine, shape)."""
    lo = np.asarray(lo, float); hi = np.asarray(hi, float); origin = np.asarray(origin, float)
    a = origin + np.floor((lo - origin) / pitch) * pitch
    b = origin + np.ceil((hi - origin) / pitch) * pitch
    shape = tuple(int(x) for x in np.round((b - a) / pitch).astype(int) + 1)
    aff = np.eye(4); aff[:3, :3] *= pitch; aff[:3, 3] = a
    return aff, shape


def surface_points(v, f, step):
    """Puntos sobre todos los triángulos con separación <= step (rasterizado exhaustivo)."""
    a, b, c = v[f[:, 0]], v[f[:, 1]], v[f[:, 2]]
    e = np.maximum(np.maximum(np.linalg.norm(b - a, axis=1), np.linalg.norm(c - b, axis=1)), np.linalg.norm(a - c, axis=1))
    n = np.maximum(1, np.ceil(e / step)).astype(int)
    out = [v]
    for k in np.unique(n):
        sel = n == k
        i, j = np.meshgrid(np.arange(k + 1), np.arange(k + 1), indexing="ij"); m = (i + j) <= k
        u = (i[m] / k).astype(np.float32); w = (j[m] / k).astype(np.float32)
        A, B, C = a[sel], b[sel], c[sel]
        # chunks para no agotar memoria
        for s in range(0, len(A), max(1, 2_000_000 // len(u))):
            A_, B_, C_ = A[s:s + 2_000_000 // len(u) or 1], B[s:s + 2_000_000 // len(u) or 1], C[s:s + 2_000_000 // len(u) or 1]
            p = A_[:, None, :] + u[None, :, None] * (B_ - A_)[:, None, :] + w[None, :, None] * (C_ - A_)[:, None, :]
            out.append(p.reshape(-1, 3))
    return np.concatenate(out)


def _parity_fill(vv, f, shape):
    """Relleno exacto de una malla cerrada (coordenadas en vóxeles): rayos paralelos a z por el centro de cada columna
    (x, y) y regla par-impar. Devuelve None si alguna columna tiene un nº impar de cortes (malla no cerrada)."""
    eps = np.array([1.37e-4, 2.71e-4])               # desplazamiento para no pasar justo por aristas/vértices
    a, b, c = vv[f[:, 0]], vv[f[:, 1]], vv[f[:, 2]]
    lo = np.ceil(np.minimum(np.minimum(a, b), c)[:, :2] - eps).astype(np.int64)
    hi = np.floor(np.maximum(np.maximum(a, b), c)[:, :2] - eps).astype(np.int64)
    ext = hi - lo
    cols, zs = [], []
    for dx in range(int(ext[:, 0].max(initial=-1)) + 1):
        for dy in range(int(ext[:, 1].max(initial=-1)) + 1):
            t = np.nonzero((ext[:, 0] >= dx) & (ext[:, 1] >= dy))[0]
            if len(t) == 0: continue
            px = lo[t, 0] + dx + eps[0]; py = lo[t, 1] + dy + eps[1]
            A, B, C = a[t], b[t], c[t]
            d = (B[:, 1] - C[:, 1]) * (A[:, 0] - C[:, 0]) + (C[:, 0] - B[:, 0]) * (A[:, 1] - C[:, 1])
            ok = np.abs(d) > 1e-12; d = np.where(ok, d, 1)
            l1 = ((B[:, 1] - C[:, 1]) * (px - C[:, 0]) + (C[:, 0] - B[:, 0]) * (py - C[:, 1])) / d
            l2 = ((C[:, 1] - A[:, 1]) * (px - C[:, 0]) + (A[:, 0] - C[:, 0]) * (py - C[:, 1])) / d
            l3 = 1 - l1 - l2
            inside = ok & (l1 >= 0) & (l2 >= 0) & (l3 >= 0)
            if not inside.any(): continue
            z = l1 * A[:, 2] + l2 * B[:, 2] + l3 * C[:, 2]
            ix = (lo[t, 0] + dx)[inside]; iy = (lo[t, 1] + dy)[inside]
            cols.append(ix * shape[1] + iy); zs.append(z[inside])
    vol = np.zeros(shape, bool)
    if not cols: return vol
    col = np.concatenate(cols); z = np.concatenate(zs)
    o = np.lexsort((z, col)); col, z = col[o], z[o]
    uc, start, cnt = np.unique(col, return_index=True, return_counts=True)
    if np.any(cnt % 2): return None
    pos = np.arange(len(col)) - np.repeat(start, cnt)
    z0, z1, cc = z[pos % 2 == 0], z[pos % 2 == 1], col[pos % 2 == 0]
    k0 = np.clip(np.ceil(z0), 0, shape[2]).astype(np.int64); k1 = np.clip(np.floor(z1) + 1, 0, shape[2]).astype(np.int64)
    good = (k1 > k0) & (cc // shape[1] >= 0) & (cc // shape[1] < shape[0]) & (cc % shape[1] >= 0)
    acc = np.zeros((shape[0], shape[1], shape[2] + 1), np.int16)
    ii, jj = cc[good] // shape[1], cc[good] % shape[1]
    np.add.at(acc, (ii, jj, k0[good]), 1); np.add.at(acc, (ii, jj, k1[good]), -1)
    return np.cumsum(acc, axis=2)[:, :, :shape[2]] > 0


def voxelize(v, f, aff, shape, fill=True):
    """Máscara booleana (shape) de una malla (v en mm RAS).
    Malla cerrada -> relleno exacto par-impar (rayos en z) + vóxeles de superficie.
    Malla abierta -> superficie, cierre de 1 vóxel y relleno de huecos (3D y, si no basta, corte a corte en los 3 ejes).
    Devuelve (mask, rellena?)."""
    inv = np.linalg.inv(aff)
    vv = (inv[:3, :3] @ np.asarray(v, float).T + inv[:3, 3:4]).T
    f = np.asarray(f, np.int64)
    p = surface_points(vv, f, 0.4)
    ijk = np.rint(p).astype(np.int64)
    ok = np.all((ijk >= 0) & (ijk < np.array(shape)), axis=1); ijk = ijk[ok]
    mask = np.zeros(shape, bool)
    if len(ijk) == 0: return mask, False
    lo = np.maximum(ijk.min(0) - 2, 0); hi = np.minimum(ijk.max(0) + 3, shape)
    sub = np.zeros(tuple(hi - lo), bool); q = ijk - lo; sub[q[:, 0], q[:, 1], q[:, 2]] = True
    closed = False
    if fill:
        par = _parity_fill(vv - lo, f, sub.shape)
        if par is not None and par.sum() > 0:
            sub = sub | par; closed = True
        else:
            cl = ndi.binary_closing(np.pad(sub, 2), iterations=1)[2:-2, 2:-2, 2:-2] | sub
            filled = ndi.binary_fill_holes(cl)
            closed = filled.sum() > cl.sum() * 1.02
            if not closed:  # malla abierta (p. ej. tubo sin tapas): relleno 2D corte a corte en los 3 ejes
                filled = cl.copy()
                for ax in range(3):
                    for k in range(cl.shape[ax]):
                        sl = [slice(None)] * 3; sl[ax] = k; sl = tuple(sl)
                        if cl[sl].any(): filled[sl] |= ndi.binary_fill_holes(cl[sl])
                closed = filled.sum() > cl.sum() * 1.02
            sub = filled if closed else cl
    mask[lo[0]:hi[0], lo[1]:hi[1], lo[2]:hi[2]] = sub
    return mask, closed


def paint(items, shape):
    """items: [(label, mask)] -> volumen uint16; pinta de mayor a menor volumen (lo pequeño queda encima)."""
    vol = np.zeros(shape, np.uint16)
    for lab, m in sorted(items, key=lambda t: -int(t[1].sum())):
        vol[m] = lab
    return vol


def crop_to(vol, aff, margin=4):
    nz = np.argwhere(vol > 0)
    if len(nz) == 0: return vol, aff
    lo = np.maximum(nz.min(0) - margin, 0); hi = np.minimum(nz.max(0) + margin + 1, vol.shape)
    a = aff.copy(); a[:3, 3] = aff[:3, :3] @ lo + aff[:3, 3]
    return vol[lo[0]:hi[0], lo[1]:hi[1], lo[2]:hi[2]], a


# ---------------------------------------------------------------- escritura ---------------------------------------
def save(out, name, vol, aff, labels, space_code, meta):
    """labels: {idx: nombre}. Se eliminan de la tabla las etiquetas sin vóxeles (y se avisa)."""
    present = set(np.unique(vol).tolist()) - {0}
    if labels is not None:
        gone = sorted(set(labels) - present)
        if gone:
            log(f"   aviso: {len(gone)} etiqueta(s) sin vóxeles a esta resolución, fuera de la tabla: "
                + ", ".join(labels[g] for g in gone[:6]) + (" ..." if len(gone) > 6 else ""))
        extra = sorted(present - set(labels))
        assert not extra, f"{name}: valores sin nombre {extra[:10]}"
        labels = {k: labels[k] for k in sorted(present)}
    img = nb.Nifti1Image(vol, aff)
    img.set_qform(aff, code=space_code); img.set_sform(aff, code=space_code)
    img.header["descrip"] = meta["source_short"][:79].encode("ascii", "replace")
    if labels is not None: img.header.set_intent("label")
    path = out / f"{name}.nii.gz"; nb.save(img, path)
    if labels is not None:
        cols = {k: color(i + 1) for i, k in enumerate(labels)}
        clean = {k: v.replace('"', "'") for k, v in labels.items()}
        with open(out / f"{name}.txt", "w", encoding="utf-8") as fh:
            fh.write("################################################\n# ITK-SnAP Label Description File\n"
                     f"# Atlas: {name} — {meta['title']}\n# Fuente: {meta['source_short']}\n"
                     "# File format:\n# IDX   -R-  -G-  -B-  -A--  VIS MSH  LABEL\n################################################\n")
            fh.write('    0     0    0    0        0  0  0    "Clear Label"\n')
            for k, n in clean.items():
                r, g, b = cols[k]; fh.write(f'{k:5d} {r:5d}{g:5d}{b:5d}        1  1  1    "{n}"\n')
        with open(out / f"{name}.ctbl", "w", encoding="utf-8") as fh:
            fh.write(f"# Color table de 3D Slicer — {name}\n0 Background 0 0 0 0\n")
            for k, n in clean.items():
                r, g, b = cols[k]; fh.write(f"{k} {n.replace(' ', '_')} {r} {g} {b} 255\n")
        with open(out / f"{name}.lut", "w", encoding="utf-8") as fh:
            for k, n in clean.items():
                r, g, b = cols[k]; fh.write(f"{k} {r / 255:.5f} {g / 255:.5f} {b / 255:.5f} {n}\n")
    else:
        for ext in ("txt", "ctbl", "lut"):
            (out / f"{name}.{ext}").unlink(missing_ok=True)
    zooms = tuple(float(abs(z)) for z in np.sqrt((aff[:3, :3] ** 2).sum(0)))
    info = dict(meta, file=path.name, shape=list(vol.shape), voxel_mm=[round(z, 3) for z in zooms],
                dtype=str(vol.dtype), labels=(len(labels) if labels is not None else 0),
                bytes=path.stat().st_size, qform_sform_code=space_code)
    log(f"   -> {path.name}: {vol.shape} {zooms[0]:g} mm, {info['labels']} etiquetas, {info['bytes'] / 1e6:.2f} MB")
    return info


# ---------------------------------------------------------------- atlas --------------------------------------------
def a_mni152(raw, out):
    p, = need(raw, MNI_T1)
    im = nb.load(p); d = np.asarray(im.dataobj).astype(np.int16)
    return save(out, "MNI152", d, im.affine, None, CODE["mni"], dict(
        title="Plantilla T1 MNI152NLin6Asym 1 mm (intensidad, no etiquetas; = FSL MNI152_T1_1mm)",
        space="MNI152NLin6Asym (FSL MNI152 1 mm)", source_short="TemplateFlow tpl-MNI152NLin6Asym res-01 T1w",
        url="https://templateflow.s3.amazonaws.com/tpl-MNI152NLin6Asym/tpl-MNI152NLin6Asym_res-01_T1w.nii.gz",
        notes="Fondo de referencia para liu, aan, hcp y desikan (misma rejilla)."))


def a_liu(raw, out):
    p, t = need(raw, "liu/ArterialAtlas.nii", "liu/ArterialAtlasLables.txt")
    d = np.asarray(nb.load(p).dataobj)
    d = d[..., 0] if d.ndim == 4 else d
    vol = resample_nn(d.astype(np.int16), LIU_VOX2MNI, MNI_AFF, MNI_SHAPE).astype(np.uint16)
    assert int((vol > 0).sum()) == int((d > 0).sum()), "Liu: el cambio de rejilla debería ser exacto"
    en = {}
    for line in open(t, encoding="utf-8", errors="replace"):
        c = line.rstrip("\n").split("\t")
        if len(c) > 2 and c[1].strip().isdigit(): en[int(c[1])] = c[0].strip()
    es = {}
    try:
        for r in json.load(open(REGISTRY, encoding="utf-8"))["regions"]:
            for s in r.get("sources", []):
                if s.get("atlas") == "liu_2023_arterial_territories" and "intensity" in s:
                    es[int(s["intensity"])] = r["name_es"]
    except Exception: pass
    labels = {k: es.get(k, en.get(k, f"label {k}")) for k in sorted(set(np.unique(vol).tolist()) - {0})}
    return save(out, "liu", vol, MNI_AFF, labels, CODE["mni"], dict(
        title="Territorios arteriales (Liu et al. 2023, JHU), nivel 1: 30 territorios + ventrículos laterales",
        space="MNI152 1 mm (rejilla de MNI152.nii.gz)", source_short="Liu 2023 Arterial Atlas (JHU) ArterialAtlas.nii",
        url="https://github.com/Chin-Fu-Liu/Arterial_Atlas",
        notes="La cabecera original no trae origen; se usa la rejilla MNI estándar 181x217x181 (impares = izquierda, "
              "verificado por centroides) y se copia a la rejilla 182x218x182 sin interpolar."))


def a_aan(raw, out):
    parts = [("PAG", "bs.midbrain.l.periaqueductal_gray", None), ("mRt_L", "bs.midbrain.l.reticular_formation", "l"),
             ("mRt_R", "bs.midbrain.r.reticular_formation", "r"), ("PnO_L", "bs.pons.l.reticular_formation", "l"),
             ("PnO_R", "bs.pons.r.reticular_formation", "r")]
    files = need(raw, *[f"bs_sc/aan/AAN_{k}.nii.gz" for k, _, _ in parts])
    items, labels = [], {}
    for i, ((k, rid, side), p) in enumerate(zip(parts, files), 1):
        im = nb.load(p); d = np.asarray(im.dataobj) > 0
        items.append((i, resample_nn(d.astype(np.uint8), im.affine, MNI_AFF, MNI_SHAPE) > 0))
        n = name_es(rid, k)
        if side is None: n = n.replace(" izq.", "")
        labels[i] = f"{n} (AAN {k})"
    return save(out, "aan", paint(items, MNI_SHAPE), MNI_AFF, labels, CODE["mni"], dict(
        title="Harvard Ascending Arousal Network v2.0 (núcleos del tronco disponibles en RAW_DIR)",
        space="MNI152 1 mm (rejilla de MNI152.nii.gz)", source_short="Harvard AAN v2.0 (Edlow/Kinney), MNI152 1 mm",
        url="https://datadryad.org/dataset/doi:10.5061/dryad.zw3r228d2 (espejo canlab fijado a commit)",
        notes="Solo los 5 núcleos AAN que usa el proyecto (PAG, mRt izq./der., PnO izq./der.)."))


def a_hcp(raw, out):
    tracts = [("Cortico_Spinal_Tract", "Tracto corticoespinal"), ("Medial_Lemniscus", "Lemnisco medial"),
              ("Spinothalamic_Tract", "Tracto espinotalámico"),
              ("Medial_Longitudinal_Fasciculus", "Fascículo longitudinal medial")]
    rels = [f"bs_sc/hcp/{t}_{s}.nii.gz" for t, _ in tracts for s in "LR"]
    files = need(raw, *rels)
    items, labels, i = [], {}, 0
    for (t, es), in_ in zip([(t, es) for t, es in tracts for _ in "LR"], zip(files, "LRLRLRLR")):
        p, s = in_; i += 1
        im = nb.load(p); d = (np.asarray(im.dataobj) > 0).astype(np.uint8)
        items.append((i, resample_nn(d, im.affine, MNI_AFF, MNI_SHAPE) > 0))
        labels[i] = f"{es} {SIDE_ES[s.lower()]}"
    vol = paint(items, MNI_SHAPE)
    ov = int(sum(m.sum() for _, m in items) - (vol > 0).sum())
    meta = dict(title="HCP-1065 tract atlas (Yeh 2018/2022): 8 haces del tronco en un solo volumen",
                space="MNI152 1 mm (rejilla de MNI152.nii.gz; el atlas HCP-1065 está en ICBM152)",
                source_short="HCP-YA/HCP-1065 tract atlas NIfTI (Yeh), Zenodo 3627772",
                url="https://zenodo.org/records/3627772",
                notes=f"Máscaras binarias de la fuente; donde se solapan ({ov} vóxeles) gana el haz más pequeño.")
    return save(out, "hcp", vol, MNI_AFF, labels, CODE["mni"], meta)


MNI_MASK = "mni152/tpl-MNI152NLin6Asym_res-01_desc-brain_mask.nii.gz"


def _kmeans3(x, it=30):
    c = np.percentile(x, [10, 50, 90]).astype(float)
    for _ in range(it):
        k = np.argmin(np.abs(x[:, None] - c[None, :]), 1)
        c = np.array([x[k == i].mean() if np.any(k == i) else c[i] for i in range(3)])
    return np.argsort(np.argsort(c))[k], np.sort(c)   # 0 = LCR, 1 = SG, 2 = SB


def a_desikan(raw, out, den="41k", max_mm=5.0, depth_mm=3.0):
    from scipy.spatial import cKDTree
    rels = [f"tpl-fsaverage_hemi-{h}_den-{den}_{k}" for h in "LR" for k in
            ("pial.surf.gii", "atlas-Desikan2006_seg-aparc_dseg.label.gii")]
    need(raw, *rels)
    V, K, labels, surf = [], [], {}, []
    for h, base in (("L", 1000), ("R", 2000)):
        lat = h.lower()
        s = nb.load(raw / f"tpl-fsaverage_hemi-{h}_den-{den}_pial.surf.gii")
        v305 = s.darrays[0].data.astype(float); f = s.darrays[1].data.astype(np.int64)
        v = (M305_152 @ np.c_[v305, np.ones(len(v305))].T)[:3].T
        lab = nb.load(raw / f"tpl-fsaverage_hemi-{h}_den-{den}_atlas-Desikan2006_seg-aparc_dseg.label.gii")
        names = lab.labeltable.get_labels_as_dict(); key = lab.darrays[0].data.astype(int)
        drop = np.array([names.get(int(x), "unknown").lower() in ("unknown", "corpuscallosum") for x in key])
        V.append(v); K.append(np.where(drop, 0, base + key)); surf.append((v, f))
        for kk in np.unique(key[~drop]):
            n = names[int(kk)]; labels[base + int(kk)] = name_es(f"ctx.{lat}.{n}", f"{n} {SIDE_ES[lat]}")
    V = np.concatenate(V); K = np.concatenate(K); tree = cKDTree(V)
    vol = np.zeros(MNI_SHAPE, np.uint16)
    if (raw / MNI_T1).exists() and (raw / MNI_MASK).exists():
        # Corteza = sustancia gris de la propia plantilla MNI152 (k-medias de 3 clases dentro de la máscara cerebral)
        # a <= max_mm de la pial de fsaverage; etiqueta del vértice más cercano. Se excluyen tronco y cerebelo
        # (territorios basilar/cerebelosos de Liu, si está) para no etiquetar el cerebelo pegado al tentorio.
        t1 = np.asarray(nb.load(raw / MNI_T1).dataobj).astype(np.float32)
        brain = np.asarray(nb.load(raw / MNI_MASK).dataobj) > 0
        cls, _ = _kmeans3(t1[brain]); gm = np.zeros(MNI_SHAPE, bool); gm[brain] = cls == 1
        if (raw / "liu/ArterialAtlas.nii").exists():
            d = np.asarray(nb.load(raw / "liu/ArterialAtlas.nii").dataobj); d = d[..., 0] if d.ndim == 4 else d
            liu = resample_nn(d.astype(np.int16), LIU_VOX2MNI, MNI_AFF, MNI_SHAPE)
            gm &= ~np.isin(liu, [25, 26, 27, 28, 29, 30])
        idx = np.argwhere(gm); xyz = (MNI_AFF[:3, :3] @ idx.T + MNI_AFF[:3, 3:4]).T
        dist, nn = tree.query(xyz, distance_upper_bound=max_mm)
        ok = np.isfinite(dist); k = np.zeros(len(idx), np.int64); k[ok] = K[nn[ok]]
        sel = k > 0; vol[tuple(idx[sel].T)] = k[sel]
        method = (f"sustancia gris de MNI152 (k-medias de 3 clases en la máscara cerebral) a <= {max_mm:g} mm de la "
                  "pial de fsaverage llevada a MNI152; cada vóxel toma la parcela del vértice más cercano; se excluyen "
                  "tronco y cerebelo (territorios basilar y cerebelosos de Liu)")
    else:
        # sin plantilla: banda de depth_mm bajo la pial media de fsaverage
        for v, f in surf:
            hemi, _ = voxelize(v, f, MNI_AFF, MNI_SHAPE)
            ribbon = hemi & (ndi.distance_transform_edt(hemi) <= depth_mm)
            idx = np.argwhere(ribbon); xyz = (MNI_AFF[:3, :3] @ idx.T + MNI_AFF[:3, 3:4]).T
            k = K[tree.query(xyz)[1]]; sel = k > 0; vol[tuple(idx[sel].T)] = k[sel]
        method = (f"(sin {MNI_T1} / máscara) banda de {depth_mm:g} mm bajo la pial media de fsaverage: cae dentro de la "
                  "sustancia blanca de MNI152 en muchos giros, porque la pial media tiene surcos anchos")
    return save(out, "desikan", vol, MNI_AFF, labels, CODE["mni"], dict(
        title=f"Corteza Desikan-Killiany (fsaverage {den}) proyectada a la sustancia gris de MNI152",
        space="MNI152 1 mm (rejilla de MNI152.nii.gz) vía la transformación lineal MNI305->MNI152 publicada por FreeSurfer",
        source_short="FreeSurfer fsaverage pial + Desikan-Killiany (TemplateFlow tpl-fsaverage)",
        url="https://templateflow.s3.amazonaws.com/tpl-fsaverage/",
        notes="Aproximación, no un atlas volumétrico oficial: " + method + ". Códigos 1000+i izq. y 2000+i der. "
              "(convención aparc de FreeSurfer). Los límites entre parcelas son aproximados (±algunos mm)."))


def a_allen(raw, out):
    p, js = need(raw, "bs_sc/allen_annotation.nii.gz", "bs_sc/allen_structures.json")
    im = nb.load(p); ann = np.asarray(im.dataobj); A = im.affine
    S = json.load(open(js, encoding="utf-8"))["msg"]; by = {s["id"]: s for s in S}
    roots = {s["id"] for s in S if s["acronym"] in ("M", "Pn", "Mo")}
    keep_acr = {"icp", "mcp", "4V", "cec"}
    reg = {"cpd": "bs.midbrain.l.corticospinal_tract", "RN": "bs.midbrain.l.red_nucleus",
           "SN": "bs.midbrain.l.substantia_nigra", "scp": "bs.midbrain.l.superior_cerebellar_peduncle",
           "mcp": "bs.pons.l.middle_cerebellar_peduncle", "icp": "bs.medulla.l.inferior_cerebellar_peduncle",
           "PTR": "bs.midbrain.l.pretectum"}
    vals = [int(x) for x in np.unique(ann) if x and int(x) in by]
    sel = [x for x in vals if keep_acr & {by[x]["acronym"]} or
           roots & {int(t) for t in by[x]["structure_id_path"].strip("/").split("/")}]
    vol = np.zeros(ann.shape, np.uint16); labels = {}
    for i, x in enumerate(sorted(sel, key=lambda x: by[x]["structure_id_path"]), 1):
        m = ann == x; vol[m] = i; acr = by[x]["acronym"]
        xs = A[0, 0] * np.argwhere(m)[:, 0] + A[0, 3]
        side = " izq." if xs.max() < 0 else ""
        labels[i] = name_es(reg[acr]) + f" (Allen {acr})" if acr in reg else f"{by[x]['name']}{side} (Allen {acr})"
    vol, aff = crop_to(vol, A)
    return save(out, "allen_brainstem", vol, aff, labels, CODE["mni"], dict(
        title="Allen Human Reference Atlas 3D 2020: estructuras del tronco (mesencéfalo, puente, bulbo, pedúnculos, 4.º ventrículo)",
        space="ICBM 2009b simétrico 0,5 mm (familia MNI152), recortado al tronco; la rejilla original no se remuestrea",
        source_short="Allen Human Reference Atlas 3D 2020 annotation.nii.gz",
        url="https://download.alleninstitute.org/informatics-archive/allen_human_reference_atlas_3d_2020/version_1/",
        notes="Allen etiqueta las estructuras pares solo en el hemisferio IZQUIERDO (las de línea media, p. ej. tegmento o "
              "4.º ventrículo, cruzan): no se refleja (el visor 3D sí lo refleja). Etiquetas "
              "renumeradas 1..N (los IDs de Allen no caben en uint16); el ID original va entre paréntesis por acrónimo."))


def a_ona(raw, out, pitch=0.5):
    files = [l.split()[1] for l in open(HERE / "ona.sha256") if l.strip()]
    need(raw, *[f"ona/dq/{f}" for f in files])   # ona/dq/ = GLB descuantizados que crea fetch_raw.sh (gltf-transform)
    import build_brainstem as BB
    tpl = {}
    for n, t, *_ in BB.ZA_SURFACE + BB.ZA_NUCLEI + BB.ZA_NERVES: tpl[n] = t
    # piezas que no están en el registro: nombre traducido del fichero ONA
    ext = {"bs_midbrain": "Mesencéfalo (superficie)", "bs_pons": "Protuberancia (superficie)",
           "bs_medulla": "Bulbo raquídeo (superficie)", "bs_crus": "Pedúnculo cerebral (crus)",
           "bs_n_accessory": "Núcleo del nervio accesorio (XI)", "bs_n_dorsal_vagal": "Núcleo motor dorsal del vago",
           "bs_n_sup_salivatory": "Núcleo salivatorio superior", "bs_n_inf_salivatory": "Núcleo salivatorio inferior"}
    meshes = []
    for fn in files:
        n = fn[:-4]
        for s, (v, f) in sorted(BB.ona(n).items()):
            nm = name_es(tpl[n].format(s=s)) if n in tpl else f"{ext.get(n, n)} {SIDE_ES[s]}"
            meshes.append((nm, v, f))
    allv = np.concatenate([m[1] for m in meshes])
    aff, shape = lattice(allv.min(0) - 2, allv.max(0) + 2, pitch, (-98, -134, -72))
    names = sorted({m[0] for m in meshes}, key=lambda x: [m[0] for m in meshes].index(x))
    lab = {n: i for i, n in enumerate(names, 1)}
    items, opened = [], 0
    for nm, v, f in meshes:
        m, closed = voxelize(v, f, aff, shape); opened += not closed
        items.append((lab[nm], m))
    vol = paint(items, shape)
    return save(out, "ona_brainstem", vol, aff, {i: n for n, i in lab.items()}, CODE["mni"], dict(
        title="Open Neuroanatomy Atlas (Z-Anatomy/BodyParts3D ajustado a ICBM 2009b): tronco, núcleos y raíces III-XII",
        space=f"ICBM 2009b (familia MNI152, ajuste hecho por ONA), {pitch:g} mm, retícula alineada con allen_brainstem (otro recorte)",
        source_short="Open Neuroanatomy Atlas brainstem GLB (Z-Anatomy sobre BodyParts3D)",
        url="https://openneuroatlas.net/brainstem/",
        notes=f"Mallas voxelizadas a {pitch:g} mm (superficie + relleno; {opened} malla(s) abiertas quedan como cáscara). "
              "Las estructuras pequeñas se pintan encima de las grandes (núcleos dentro del tronco). "
              "Núcleos = formas simples de posición aproximada (como en el visor)."))


def a_hra(raw, out, pitch=0.5):
    p, = need(raw, "hra/VH_M_Spinal_Cord.glb")
    import trimesh
    s = trimesh.load(p, force="scene"); segs = {}
    for node in s.graph.nodes_geometry:
        T, g = s.graph[node]; m = s.geometry[g].copy(); m.apply_transform(T)
        v = np.asarray(m.vertices) * 1000.0
        segs[node] = (np.stack([-v[:, 0], v[:, 2], v[:, 1]], 1), np.asarray(m.faces, np.int64))  # HRA -> RAS mm
    order = ([f"C{i}_segment_of_cervical_spinal_cord" for i in range(1, 9)] +
             [f"{o}_thoracic_spinal_cord_segment" for o in ["first", "second", "third", "fourth", "fifth", "sixth",
                                                           "seventh", "eighth", "ninth", "tenth", "eleventh", "twelfth"]] +
             [f"{o}_lumbar_spinal_cord_segment" for o in ["first", "second", "third", "fourth", "fifth"]] +
             [f"{o}_sacral_spinal_cord_segment" for o in ["first", "second", "third", "fourth", "fifth"]])
    allv = np.concatenate([v for v, _ in segs.values()])
    aff, shape = lattice(allv.min(0) - 2, allv.max(0) + 2, pitch, (0, 0, 0))
    items, labels = [], {}
    for i, (key, lvl) in enumerate(zip(order, SC_LEVELS), 1):
        node = next(n for n in segs if n.endswith(key))
        m, _ = voxelize(*segs[node], aff, shape); items.append((i, m))
        labels[i] = name_es(f"sc.{lvl}.m.cord", f"Segmento medular {lvl.upper()}")
    return save(out, "hra_spinal_cord", paint(items, shape), aff, labels, CODE["native"], dict(
        title="Médula espinal segmentada C1-S5 del varón Visible Human (HRA CCF v1.2)",
        space=f"NATIVO HRA/Visible Human varón (mm, RAS, origen arbitrario), {pitch:g} mm. NO registrado a MNI",
        source_short="HuBMAP HRA CCF v1.2 VH_M_Spinal_Cord.glb",
        url="https://github.com/hubmapconsortium/ccf-releases/tree/main/v1.2/models",
        notes="Coordenadas de la fuente (metros, x izq., y arriba, z anterior) pasadas a RAS en mm. No hay "
              "registro publicado a MNI/PAM50: no se inventa (el visor 3D la ancla al bulbo de forma aproximada)."))


def a_bp3d(raw, out, pitch=0.5):
    need(raw, "bp3d/partof_element_parts.txt")
    if not ((raw / "bp3d/isa_BP3D_4.0_obj_99").is_dir() or (raw / "bp3d/partof_BP3D_4.0_obj_99").is_dir()):
        raise Missing(["bp3d/isa_BP3D_4.0_obj_99/ (descomprime bp3d/isa.zip y partof.zip: fetch_raw.sh lo hace)"])
    os.environ["RAW_DIR"] = str(raw)
    import build_vessels as BV
    reg = json.load(open(REGISTRY, encoding="utf-8"))["regions"]
    elmap = [(r["id"], r["name_es"], e) for r in reg for s in r.get("sources", [])
             if str(s.get("atlas", "")).startswith("bodyparts3d") for e in s.get("elements", [])]
    meshes, missing = [], []
    for rid, nm, e in elmap:
        try:
            v, f, _ = BV.obj(e)
        except Exception:
            missing.append(e); continue
        meshes.append((rid, nm, BV.bp_to_ras(v), f))
    if missing: log(f"   aviso: {len(missing)} elemento(s) BP3D no encontrados: {', '.join(missing[:8])}")
    allv = np.concatenate([m[2] for m in meshes])
    aff, shape = lattice(allv.min(0) - 2, allv.max(0) + 2, pitch, (0, 0, 0))
    ids = list(dict.fromkeys(m[0] for m in meshes)); lab = {r: i for i, r in enumerate(ids, 1)}
    names = {lab[r]: nm for r, nm, *_ in meshes}
    acc = {}
    for rid, nm, v, f in meshes:
        m, _ = voxelize(v, f, aff, shape)
        acc[lab[rid]] = acc[lab[rid]] | m if lab[rid] in acc else m
    vol = paint(list(acc.items()), shape)
    return save(out, "bp3d_vessels", vol, aff, names, CODE["native"], dict(
        title="Arterias del encéfalo y cuello de BodyParts3D 4.0 (las que usa el visor, IDs vasc.* del registro)",
        space=f"NATIVO BodyParts3D (mm, ejes pasados a RAS, origen arbitrario), {pitch:g} mm. NO registrado a MNI",
        source_short="BodyParts3D 4.0 (DBCLS) OBJ por elemento FJ",
        url="https://dbarchive.biosciencedbc.jp/en/bodyparts3d/download.html",
        notes="Tubos voxelizados (superficie + relleno). El visor alinea BodyParts3D a fsaverage con un ICP afín "
              "propio y aproximado; aquí NO se aplica para no presentar como registro algo que no lo es. "
              "Los elementos solo derechos sin espejo publicado se reflejan como en el visor."))


def a_pam50(raw, out, thr=0.3):
    T = "bs_sc/PAM50/template"; Aa = "bs_sc/PAM50/atlas"
    if not (raw / Aa / "info_label.txt").exists() and (raw / "bs_sc/PAM50.zip").exists():
        raise Missing(["bs_sc/PAM50/ (descomprime bs_sc/PAM50.zip: bash pipeline/fetch_raw.sh --only bs_sc lo hace sin red "
                       "si el zip ya está)"])
    need(raw, f"{Aa}/info_label.txt", f"{T}/PAM50_cord.nii.gz", f"{T}/PAM50_wm.nii.gz", f"{T}/PAM50_gm.nii.gz",
         f"{T}/PAM50_spinal_levels.nii.gz", *[f"{Aa}/PAM50_atlas_{i:02d}.nii.gz" for i in range(37)])
    src = {}
    for line in open(raw / Aa / "info_label.txt", encoding="utf-8"):
        c = [x.strip() for x in line.split(",")]
        if len(c) == 3 and c[0].isdigit() and c[2].startswith("PAM50_atlas"): src[int(c[0])] = c[1]
    # índice PAM50 -> clave del registro sc.<nivel>.<lado>.<clave> (misma tabla que build_spinal.TRACTS)
    key = {0: "fasciculus_gracilis", 1: "fasciculus_gracilis", 2: "fasciculus_cuneatus", 3: "fasciculus_cuneatus",
           4: "lateral_corticospinal", 5: "lateral_corticospinal", 6: "ventral_spinocerebellar", 7: "ventral_spinocerebellar",
           8: "rubrospinal", 9: "rubrospinal", 12: "lateral_spinothalamic", 13: "lateral_spinothalamic",
           18: "vestibulospinal", 19: "vestibulospinal", 22: "anterior_corticospinal", 23: "anterior_corticospinal",
           30: "ventral_horn", 31: "ventral_horn", 34: "dorsal_horn", 35: "dorsal_horn"}
    im0 = nb.load(raw / Aa / "PAM50_atlas_00.nii.gz"); aff = im0.affine; shape = im0.shape
    cord = np.asarray(nb.load(raw / T / "PAM50_cord.nii.gz").dataobj) > 0
    best = np.zeros(shape, np.float32); arg = np.zeros(shape, np.uint8)
    for i in range(37):
        p = np.asarray(nb.load(raw / Aa / f"PAM50_atlas_{i:02d}.nii.gz").dataobj, dtype=np.float32)
        if i < 36: p = np.where(cord, p, 0)
        up = p > best; best[up] = p[up]; arg[up] = i + 1
    vol = np.where(best >= thr, arg, 0).astype(np.uint16)
    wm = np.asarray(nb.load(raw / T / "PAM50_wm.nii.gz").dataobj, dtype=np.float32)
    gm = np.asarray(nb.load(raw / T / "PAM50_gm.nii.gz").dataobj, dtype=np.float32)
    rest = cord & (vol == 0)
    vol[rest & (gm > wm)] = 52; vol[rest & (gm <= wm)] = 51
    labels = {}
    for i, en in src.items():
        side = "l" if " left " in f" {en} " else ("r" if " right " in f" {en} " else None)
        es = name_es(f"sc.c1.{side}.{key[i]}", None) if (i in key and side) else None
        labels[i + 1] = (es.replace(" C1 ", " ").replace(" C1", "") + f" (PAM50: {en})") if es else en
    labels[51] = "Sustancia blanca sin haz asignado (PAM50 wm)"; labels[52] = "Sustancia gris sin región asignada (PAM50 gm)"
    meta = dict(title=f"PAM50 (Spinal Cord Toolbox r20250730): 36 haces/regiones WM-GM + LCR por argmax (p >= {thr}) "
                      "+ resto de médula como SB/SG",
                space="Plantilla PAM50 (médula ENDEREZADA, 0,5 mm). NO es MNI (solo el extremo craneal se solapa con ICBM152)",
                source_short="PAM50 r20250730 atlas/PAM50_atlas_00..36 + template/PAM50_cord, _wm, _gm",
                url="https://github.com/spinalcordtoolbox/PAM50/releases/tag/r20250730")
    i1 = save(out, "pam50_tracts", vol, aff, labels, CODE["template"], dict(meta, notes=(
        "Etiqueta = mapa de probabilidad máximo (argmax) si supera el umbral; los vóxeles de médula sin haz dominante "
        "pasan a 51 (SB) o 52 (SG) según el mayor de PAM50_wm/gm. Etiquetas 1..37 = índice PAM50 + 1 "
        "(info_label.txt). Los niveles van en pam50_levels.nii.gz porque un vóxel no puede ser a la vez haz y nivel.")))
    del best, arg, wm, gm
    lv = np.asarray(nb.load(raw / T / "PAM50_spinal_levels.nii.gz").dataobj).astype(np.uint16)
    labels = {k: name_es(f"sc.{SC_LEVELS[k - 1]}.m.cord", SC_LEVELS[k - 1].upper()) for k in range(1, 31)}
    i2 = save(out, "pam50_levels", lv, aff, labels, CODE["template"], dict(
        meta, title="PAM50: segmentos medulares C1-S5 (PAM50_spinal_levels)", source_short="PAM50 r20250730 "
        "template/PAM50_spinal_levels", notes="Segmentos MEDULARES (no vertebrales: PAM50_levels no se exporta). "
        "Misma rejilla que pam50_tracts: ábrelos juntos."))
    return [i1, i2]


ATLASES = [("MNI152", a_mni152), ("liu", a_liu), ("aan", a_aan), ("hcp", a_hcp), ("desikan", a_desikan),
           ("allen_brainstem", a_allen), ("ona_brainstem", a_ona), ("pam50", a_pam50),
           ("hra_spinal_cord", a_hra), ("bp3d_vessels", a_bp3d)]
FETCH_HINT = {"MNI152": "mni152", "liu": "liu", "aan": "bs_sc", "hcp": "bs_sc", "desikan": "fsaverage",
              "allen_brainstem": "bs_sc", "ona_brainstem": "bs_sc", "pam50": "bs_sc", "hra_spinal_cord": "bs_sc",
              "bp3d_vessels": "bp3d"}
MNI_GRID = {"liu", "aan", "hcp", "desikan"}


# ---------------------------------------------------------------- verificación y LEEME --------------------------------
def verify(out, infos):
    bad = 0
    for i in infos:
        p = out / i["file"]; im = nb.load(p); d = np.asarray(im.dataobj)
        u = set(np.unique(d).tolist()) - {0}; name = i["file"][:-7]
        ok = d.ndim == 3 and all(8 <= s <= 2000 for s in d.shape) and all(0.1 <= z <= 1.0 for z in im.header.get_zooms())
        if (out / f"{name}.txt").exists():
            txt = {int(l.split()[0]) for l in open(out / f"{name}.txt", encoding="utf-8")
                   if l.strip() and not l.startswith("#")} - {0}
            ok = ok and len(u) > 0 and u == txt and d.dtype == np.uint16
        else:
            ok = ok and float(d.max()) > 0
        ok = ok and int(im.header["sform_code"]) == i["qform_code"] == int(im.header["qform_code"]) if "qform_code" in i else ok
        log(f"   {'OK ' if ok else 'MAL'} {i['file']:<24} {str(d.shape):<18} {im.header.get_zooms()[0]:.2f} mm  "
            f"{len(u) if (out / f'{name}.txt').exists() else 0:4d} etiquetas  {p.stat().st_size / 1e6:7.2f} MB")
        bad += not ok
    return bad


def leeme(out, infos, missing):
    L = ["# Atlas en NIfTI — un fichero por atlas", "",
         "Generado por `viewer3d/pipeline/export_nii.py` (no editar a mano). Prototipo, no apto para uso clínico.", "",
         "Cada `<atlas>.nii.gz` es UN volumen entero de etiquetas (salvo `MNI152.nii.gz`, que es la plantilla T1 de fondo).",
         "Junto a cada uno: `<atlas>.txt` (tabla de ITK-SNAP), `<atlas>.ctbl` (color table de 3D Slicer) y `<atlas>.lut`",
         "(lookup table de FSLeyes): mismo índice, nombre y color.", "",
         "## Qué fichero abrir", "",
         "- **Cerebro en MNI152**: `MNI152.nii.gz` de fondo + `liu` (territorios arteriales), `desikan` (corteza), "
         "`hcp` (haces del tronco) o `aan` (formación reticular/PAG). Misma rejilla de 1 mm: se superponen sin remuestrear.",
         "- **Tronco en detalle (0,5 mm, ICBM 2009b)**: `allen_brainstem` y `ona_brainstem`.",
         "- **Médula**: `pam50_tracts` + `pam50_levels` (plantilla PAM50 enderezada), `hra_spinal_cord` (médula real curvada, espacio nativo).",
         "- **Arterias (mallas)**: `bp3d_vessels` (espacio nativo BodyParts3D).", "",
         "## Ficheros", "",
         "| Fichero | Qué es | Espacio | Forma | Vóxel (mm) | Etiquetas | Tamaño | Fuente |",
         "|---|---|---|---|---|---|---|---|"]
    for i in infos:
        L.append(f"| `{i['file']}` | {i['title']} | {i['space']} | {'×'.join(map(str, i['shape']))} | "
                 f"{i['voxel_mm'][0]:g} | {i['labels'] or '— (intensidad)'} | {i['bytes'] / 1e6:.1f} MB | {i['url']} |")
    L += ["", "## Notas por atlas", ""]
    for i in infos:
        L.append(f"- **{i['file']}**: {i.get('notes', '')}")
    if missing:
        L += ["", "## No generados (faltan ficheros en RAW_DIR)", ""] + [f"- `{a}`: faltan {len(m)} fichero(s), p. ej. `{m[0]}`" for a, m in missing]
    L += ["", "## Espacios: qué está registrado y qué no", "",
          "- `MNI152`, `liu`, `aan`, `hcp`, `desikan`: rejilla MNI152NLin6Asym 1 mm (= FSL MNI152_T1_1mm). `desikan` "
          "llega desde fsaverage (MNI305) con la matriz lineal MNI305→MNI152 de FreeSurfer: aproximación de pocos mm.",
          "- `allen_brainstem`, `ona_brainstem`: ICBM 2009b (familia MNI152; difiere de MNI152NLin6Asym en ~1–3 mm). "
          "Se ven bien sobre `MNI152.nii.gz` en Slicer/FSLeyes (alinean por coordenadas de mundo).",
          "- `pam50_*`: plantilla PAM50 (médula enderezada). NO está en MNI.",
          "- `hra_spinal_cord`, `bp3d_vessels`: espacio NATIVO de su fuente (origen arbitrario). NO están registrados "
          "a MNI ni entre sí; no se ha inventado ningún registro. Ábrelos solos.", "",
          "## Cómo abrirlos", "",
          "### ITK-SNAP", "",
          "La segmentación debe tener la misma rejilla que la imagen principal:", "", "```",
          "itksnap -g MNI152.nii.gz -s liu.nii.gz -l liu.txt",
          "itksnap -g MNI152.nii.gz -s desikan.nii.gz -l desikan.txt",
          "itksnap -g MNI152.nii.gz -s hcp.nii.gz -l hcp.txt        # igual con aan",
          "# atlas con rejilla propia: el propio atlas como imagen principal",
          "itksnap -g pam50_tracts.nii.gz -s pam50_tracts.nii.gz -l pam50_tracts.txt",
          "itksnap -g ona_brainstem.nii.gz -s ona_brainstem.nii.gz -l ona_brainstem.txt",
          "```", "En macOS, si `itksnap` no está en el PATH: `/Applications/ITK-SNAP.app/Contents/bin/itksnap` "
          "(o en la app: File → Open Main Image y Segmentation → Open Segmentation, luego Segmentation → Import Label Descriptions).", "",
          "### FSLeyes", "", "```",
          "fsleyes MNI152.nii.gz liu.nii.gz -ot label -l liu.lut",
          "fsleyes MNI152.nii.gz allen_brainstem.nii.gz -ot label -l allen_brainstem.lut ona_brainstem.nii.gz -ot label -l ona_brainstem.lut",
          "fsleyes pam50_tracts.nii.gz -ot label -l pam50_tracts.lut pam50_levels.nii.gz -ot label -l pam50_levels.lut",
          "```", "", "### 3D Slicer", "",
          "Arrastra a la ventana `MNI152.nii.gz`, `liu.ctbl` y luego `liu.nii.gz`; en el diálogo marca *Show Options*, "
          "elige *Segmentation* (o *Volume* + *LabelMap*) y como *Color node* `liu`. Desde la consola de Python:", "", "```python",
          "ct = slicer.util.loadColorTable('liu.ctbl')",
          "slicer.util.loadVolume('MNI152.nii.gz')",
          "slicer.util.loadLabelVolume('liu.nii.gz', {'colorNodeID': ct.GetID()})",
          "```", "(Con la extensión *Sandbox*, Slicer también lee el `.txt` de ITK-SNAP.)", ""]
    (out / "LEEME.md").write_text("\n".join(L), encoding="utf-8")


def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--raw"); ap.add_argument("--out"); ap.add_argument("--only", default="")
    ap.add_argument("--list", action="store_true", help="lista los atlas y sale")
    a = ap.parse_args()
    if a.list:
        for n, _ in ATLASES: print(n)
        return 0
    raw = raw_dir()
    if not raw.is_dir():
        sys.exit(f"ERROR: RAW_DIR no existe: {raw}  (ejecuta antes: bash pipeline/fetch_raw.sh --raw {raw})")
    out = resolve(a.out or os.environ.get("NII_DIR") or (raw / "nii")); out.mkdir(parents=True, exist_ok=True)
    only = {x.strip() for x in a.only.split(",") if x.strip()}
    unknown = only - {n for n, _ in ATLASES}
    if unknown: sys.exit(f"ERROR: atlas desconocido(s): {', '.join(sorted(unknown))}. Válidos: {', '.join(n for n, _ in ATLASES)}")
    log(f"== export_nii: RAW_DIR={raw}\n   salida: {out}")
    infos, missing, failed = [], [], []
    old = out / "resumen.json"
    prev = {i["file"]: i for i in json.load(open(old))["files"]} if (only and old.exists()) else {}
    t00 = time.time()
    for n, fn in ATLASES:
        if only and n not in only: continue
        t0 = time.time(); log(f"== {n}")
        try:
            r = fn(raw, out); infos += r if isinstance(r, list) else [r]
            log(f"   ({time.time() - t0:.0f} s)")
        except Missing as e:
            ms = e.args[0]; missing.append((n, ms))
            extra = (" (ona/dq/ lo crea fetch_raw.sh sin red a partir de ona/*.glb si existe node_modules: "
                     "cd viewer3d && npm ci)") if any(m.startswith("ona/dq/") for m in ms) else ""
            log(f"   FALTA en RAW_DIR ({len(ms)} fichero(s)): {', '.join(ms[:4])}{' ...' if len(ms) > 4 else ''}\n"
                f"   -> con red:  bash pipeline/fetch_raw.sh --raw \"{raw}\" --only {FETCH_HINT[n]}{extra}\n"
                f"      sin red: copia esos ficheros a {raw} (rutas y sha256 en pipeline/raw.sha256; sección MANUAL de pipeline/README.md)")
        except ModuleNotFoundError as e:
            failed.append(n); log(f"   ERROR en {n}: falta el paquete de Python '{e.name}'. Usa el venv: "
                                  "cd viewer3d && make venv && make nii  (o PYTHON=.venv/bin/python)")
        except Exception as e:  # un atlas roto no impide los demás
            failed.append(n); log(f"   ERROR en {n}: {type(e).__name__}: {e}")
    for i in infos: prev[i["file"]] = i
    order = [n for n, _ in ATLASES]
    rank = lambda f: next((i for i, n in enumerate(order) if f.startswith(n)), len(order))
    allinfo = [prev[k] for k in sorted(prev, key=lambda f: (rank(f), f))]
    json.dump({"raw_dir": str(raw), "files": allinfo}, open(out / "resumen.json", "w"), indent=1, ensure_ascii=False)
    leeme(out, allinfo, missing)
    log("== verificación (nibabel)"); bad = verify(out, infos)
    log(f"== export_nii: {len(infos)} fichero(s) en {out} ({time.time() - t00:.0f} s)")
    if missing: log("FALTAN fuentes para: " + ", ".join(n for n, _ in missing))
    if failed: log("FALLARON: " + ", ".join(failed))
    return 3 if (missing or failed or bad) else 0


if __name__ == "__main__":
    sys.exit(main())
