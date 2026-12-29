#!/usr/bin/env python3
"""Médula espinal REAL con curvatura -> GLB con _REGION (IDs sc.* del registro, patrón sc_tract_pattern).

Fuentes (descarga: build_brainstem.fetch.sh; procedencia: docs/asset-sources.md):
  * Sección transversal, tractos y astas: PAM50 r20250730 (Spinal Cord Toolbox, MIT): PAM50_cord, atlas WM/GM
    PAM50_atlas_00..35 (Lévy 2015) y PAM50_spinal_levels (segmentos C1–S5). PAM50 es una plantilla ENDEREZADA.
  * Curvatura y longitud de cada segmento: médula segmentada C1–S5 del varón Visible Human (HRA CCF v1.2,
    VH_M_Spinal_Cord.glb, HuBMAP, CC BY 4.0). BodyParts3D no trae la médula completa (FMA7647 = solo el conducto central).
Deformación: se calcula la línea central de la médula HRA (centroides de cada segmento y puntos de frontera entre
segmentos, suavizados) y se reparametriza PAM50 por tramos: la frontera k de PAM50 (spinal_levels) cae en la frontera k
de la HRA, así cada segmento conserva su identidad y toma la longitud y la curva reales (lordosis cervical, cifosis
torácica, cono). La sección (x, y de PAM50 respecto a su centro) se coloca en el marco (lateral, anteroposterior) de la
curva. La curva se ancla rígidamente al extremo inferior del bulbo de Z-Anatomy/ONA (mismo exterior que el tronco) y se
gira en el plano sagital para continuar su eje. Coordenadas: RAS MNI152 -> MNI305 solo con la traslación de la afín de
FreeSurfer en la unión (su cizalla, extrapolada 500 mm, desviaría ~9 mm) -> three (x, z, -y).
Exterior translúcido aparte (sin _REGION). Hemimédula sc.<nivel>.<l|r>.hemicord = conjunto secundario _HEMI.
Entrada: paths.raw_dir() / RAW_DIR / --raw. Salida: pipeline/out/spinal.{high,low}.raw.glb
"""
import sys, pathlib, json
import numpy as np
from scipy import ndimage as ndi
from scipy.interpolate import splprep, splev
import trimesh
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from build_brainstem import (RAW, RAWROOT, OUT, DOCS, iso, taubin, largest_parts, decimate, Builder, write_glb,
                             registry_ids, load, M152_305, ona)

PAM = RAW / "PAM50"; HRA = RAWROOT / "hra" / "VH_M_Spinal_Cord.glb"
LEVELS = [f"c{i}" for i in range(1, 9)] + [f"t{i}" for i in range(1, 13)] + [f"l{i}" for i in range(1, 6)] + [f"s{i}" for i in range(1, 6)]
HRA_NAMES = ([f"C{i}_segment_of_cervical_spinal_cord" for i in range(1, 9)] +
             [f"{o}_thoracic_spinal_cord_segment" for o in ["first", "second", "third", "fourth", "fifth", "sixth", "seventh",
                                                             "eighth", "ninth", "tenth", "eleventh", "twelfth"]] +
             [f"{o}_lumbar_spinal_cord_segment" for o in ["first", "second", "third", "fourth", "fifth"]] +
             [f"{o}_sacral_spinal_cord_segment" for o in ["first", "second", "third", "fourth", "fifth"]])
TRACTS = [  # (clave del registro, índices PAM50 izq., der., peso)
    ("fasciculus_gracilis", [0], [1], 1), ("fasciculus_cuneatus", [2], [3], 0.8), ("lateral_corticospinal", [4], [5], 1.2),
    ("ventral_spinocerebellar", [6], [7], 0.8), ("rubrospinal", [8], [9], 0.7),
    ("reticulospinal", [10, 16, 20, 26], [11, 17, 21, 27], 1.1),   # lateral + ventrolateral + ventral + medial
    ("lateral_spinothalamic", [12], [13], 1),                         # "spinal lemniscus" (espinotalámico + espinorreticular)
    ("vestibulospinal", [18], [19], 0.7), ("anterior_corticospinal", [22], [23], 0.7),
    ("ventral_horn", [30], [31], 1.4), ("dorsal_horn", [34], [35], 1.4),
    ("intermediolateral_column", [32], [33], 0.5)]                    # 0.4.3: mitad lateral de la zona intermedia (asta lateral, esquema)
# 3D-F-01: haces y núcleos sin etiqueta propia en PAM50. Máscara esquemática derivada corte a corte de etiquetas vecinas
# (fidelity schematic en el registro). (clave del registro, peso, niveles con malla (primero, último) o None = todos)
SCHEM = [("descending_sympathetic", 0.2, ("c1", "t1")),   # hipotalamoespinal: cordón lateral junto a la zona intermedia, hasta la IML
         ("dorsal_spinocerebellar", 0.4, ("c1", "l2")),   # desde la columna de Clarke (C8–L2) sube por la periferia dorsolateral
         ("anterior_spinothalamic", 0.3, None),           # cordón anterior, ventromedial al espinotalámico lateral
         ("sacral_parasympathetic", 0.15, ("s2", "s4")),  # zona intermedia lateral sacra (núcleo parasimpático sacro)
         ("onuf", 0.15, ("s2", "s4"))]                    # asta ventral, grupo ventrolateral (lámina IX)
ZF = 0.25           # submuestreo en z de PAM50 (0.5 -> 2 mm) antes de mallar
PAM_C = np.array([0.0, -45.9])   # centro de la sección de PAM50 (x, y RAS)

def zdown(vol, aff):
    v = ndi.zoom(np.asarray(vol, np.float32), (1, 1, ZF), order=1)
    a = aff.copy(); a[:3, 2] = aff[:3, 2] * (vol.shape[2] - 1) / (v.shape[2] - 1); return v, a

def pam_boundaries():
    lv, a = load(PAM / "template" / "PAM50_spinal_levels.nii.gz"); zs = []
    for k in range(1, 31):
        kk = np.argwhere(lv == k)[:, 2]; zs.append((a[2, 2] * kk.min() + a[2, 3], a[2, 2] * kk.max() + a[2, 3]))
    cuts = [(zs[k][0] + zs[k + 1][1]) / 2 for k in range(29)]
    cord, ca = load(PAM / "template" / "PAM50_cord.nii.gz"); kz = np.argwhere(cord > 0)[:, 2]
    return [ca[2, 2] * kz.max() + ca[2, 3]] + cuts + [ca[2, 2] * kz.min() + ca[2, 3]]   # 31 nudos: techo, 29 cortes, fondo

def hra_centerline():
    """Línea central (RAS mm, origen arbitrario) y longitud de arco de los 31 nudos (techo C1, fronteras, fondo S5)."""
    s = trimesh.load(HRA, force="scene"); seg = {}
    for node in s.graph.nodes_geometry:
        T, g = s.graph[node]; m = s.geometry[g].copy(); m.apply_transform(T)
        v = np.asarray(m.vertices) * 1000.0
        seg[node[5:]] = np.stack([-v[:, 0], v[:, 2], v[:, 1]], 1)   # HRA (x izq., y arriba, z anterior) -> RAS
    V = [seg[n] for n in HRA_NAMES]
    pts = [V[0][V[0][:, 2] > V[0][:, 2].max() - 1.0].mean(0)]                  # techo de C1
    for k in range(30):
        pts.append(V[k].mean(0))
        if k < 29:
            d = trimesh.proximity.nearby_faces if False else None
            a, b = V[k], V[k + 1]
            from scipy.spatial import cKDTree
            dist, _ = cKDTree(b).query(a); near = a[dist < max(1.0, np.percentile(dist, 3))]
            pts.append(near.mean(0))
    pts.append(V[29][V[29][:, 2] < V[29][:, 2].min() + 1.0].mean(0))          # punta de S5 (cono)
    P = np.array(pts)                                                             # 61 puntos: nudos en índices pares
    tck, u = splprep(P.T, s=len(P) * 0.6, k=3)
    uu = np.linspace(0, 1, 4000); C = np.array(splev(uu, tck)).T
    arc = np.r_[0, np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))]
    knots_u = u[0::2]; knots_s = np.interp(knots_u, uu, arc)
    return C, arc, knots_s

class CordMap:
    def __init__(self, junction_dir_target):
        self.zk = np.array(pam_boundaries())                 # decreciente
        C, arc, ks = hra_centerline(); self.C, self.arc, self.ks = C, arc, ks
        # anclaje: techo de C1 en el centro del extremo inferior del bulbo (Z-Anatomy/ONA); giro sagital para seguir su eje
        p0, d_target = junction_dir_target
        t0 = C[min(60, len(C) - 1)] - C[0]; t0 /= np.linalg.norm(t0)
        ang = np.arctan2(d_target[1], -d_target[2]) - np.arctan2(t0[1], -t0[2])   # ángulo en el plano y-z
        # El eje del bulbo en MNI (alineado a AC-PC) está inclinado respecto a la médula HRA (cuerpo en bipedestación).
        # En vez de girar toda la médula (desplazaría el cono cientos de mm), se curva solo C1–C3: la tangente gira
        # `ang` en el techo y vuelve a la orientación HRA a BLEND mm (smoothstep); la curva se reintegra desde el bulbo.
        BLEND = 45.0
        w = np.clip(1 - arc / BLEND, 0, 1); w = w * w * (3 - 2 * w)
        dC = np.diff(C, axis=0); a = ang * 0.5 * (w[1:] + w[:-1])
        c, s = np.cos(a), np.sin(a)
        dC2 = np.stack([dC[:, 0], c * dC[:, 1] - s * dC[:, 2], s * dC[:, 1] + c * dC[:, 2]], 1)
        self.C = p0 + np.r_[np.zeros((1, 3)), np.cumsum(dC2, axis=0)]
        T = np.gradient(self.C, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True)
        L = np.array([1.0, 0, 0]) - T[:, :1] * T; L /= np.linalg.norm(L, axis=1, keepdims=True)
        self.T, self.L, self.A = T, L, np.cross(L, T)
        self.rot_deg = np.degrees(ang)
    def __call__(self, v152):
        s = np.interp(-v152[:, 2], -self.zk, self.ks)     # z PAM50 -> arco HRA, por tramos de segmento
        i = np.clip(np.searchsorted(self.arc, s), 0, len(self.arc) - 1)
        dx = v152[:, 0] - PAM_C[0]; dy = v152[:, 1] - PAM_C[1]
        return self.C[i] + dx[:, None] * self.L[i] + dy[:, None] * self.A[i]

def junction():
    """Centro y eje del extremo inferior del bulbo de Z-Anatomy/ONA (RAS MNI)."""
    v = np.concatenate([p[0] for p in ona("bs_medulla").values()]); zmin = v[:, 2].min()
    lo = v[v[:, 2] < zmin + 2].mean(0); hi = v[(v[:, 2] > zmin + 8) & (v[:, 2] < zmin + 12)].mean(0)
    d = lo - hi; return lo + np.array([0, 0, 1.0]), d / np.linalg.norm(d)   # 1 mm de solape con el bulbo

def make_xf(p0):
    t = (M152_305 @ np.r_[p0, 1])[:3] - p0
    def xf(v):
        v = v + t; return np.stack([v[:, 0], v[:, 2], -v[:, 1]], 1).astype(np.float32)
    return xf

def slabs(v, f, cuts):
    m = trimesh.Trimesh(v, f, process=False); out = []; edges = [np.inf] + list(cuts) + [-np.inf]
    for k in range(len(edges) - 1):
        top, bot = edges[k], edges[k + 1]; part = m
        if np.isfinite(top): part = trimesh.intersections.slice_mesh_plane(part, [0, 0, -1], [0, 0, top], cap=False)
        if part is None or len(part.faces) == 0: continue
        if np.isfinite(bot): part = trimesh.intersections.slice_mesh_plane(part, [0, 0, 1], [0, 0, bot], cap=False)
        if part is None or len(part.faces) == 0: continue
        out.append((k, np.asarray(part.vertices), np.asarray(part.faces)))
    return out

def pattern_ids():
    pat = json.load(open(DOCS / "atlas-registry-draft.json"))["patterns"]["sc_tract_pattern"]; L = pat["levels"]; out = set()
    for t in pat["tracts"]:
        a, b = (L.index(t["levels_valid"][0]), L.index(t["levels_valid"][1])) if t.get("levels_valid") else (0, len(L) - 1)
        out |= {f"sc.{L[i]}.{s}.{t['key']}" for i in range(a, b + 1) for s in pat["lat"]}
    return out

def pam_labels(idxs):
    vol = None
    for i in idxs:
        d, a = load(PAM / "atlas" / f"PAM50_atlas_{i:02d}.nii.gz"); vol = d if vol is None else np.maximum(vol, d)
    return np.asarray(vol, np.float32).copy(), a

def lateral_part(vol, a, q):
    """Deja, corte a corte, la parte de la etiqueta más alejada de la línea media (cuantil q de |x|, ponderado)."""
    xs = a[0, 0] * np.arange(vol.shape[0]) + a[0, 3]; ax = np.abs(xs - PAM_C[0])
    for z in range(vol.shape[2]):
        sl = vol[:, :, z]; wx = sl.sum(1)
        if wx.sum() <= 0: continue
        cut = np.quantile(np.repeat(ax, np.maximum(np.rint(wx * 10).astype(int), 0)), q)
        sl[ax < cut, :] = 0
    return vol

def ventral_part(vol, a, q):
    """Igual que lateral_part pero por y (anterior = +y): deja la parte más ventral (cuantil q)."""
    ys = a[1, 1] * np.arange(vol.shape[1]) + a[1, 3]
    for z in range(vol.shape[2]):
        sl = vol[:, :, z]; wy = sl.sum(0)
        if wy.sum() <= 0: continue
        cut = np.quantile(np.repeat(ys, np.maximum(np.rint(wy * 10).astype(int), 0)), q)
        sl[:, ys < cut] = 0
    return vol

def shift(vol, a, s, lat=0, ant=0):
    """Desplaza la máscara `lat` vóxeles hacia fuera (lado s) y `ant` hacia delante."""
    out = vol
    if lat: out = np.roll(out, int(lat * np.sign(a[0, 0]) * (-1 if s == "l" else 1)), axis=0)
    if ant: out = np.roll(out, int(ant * np.sign(a[1, 1])), axis=1)
    return out

def sacral_nucleus(key, s, zbot, ztop):
    """S2–S4: PAM50 no tiene haces bajo S2. Elipse por corte dentro de la sección del cordón (PAM50_cord), en la zona
    intermedia lateral (parasimpático sacro) o en la parte ventrolateral del asta ventral (Onuf)."""
    cord, a = load(PAM / "template" / "PAM50_cord.nii.gz"); vol = np.zeros(cord.shape, np.float32)
    zs = a[2, 2] * np.arange(cord.shape[2]) + a[2, 3]
    lat = np.sign(a[0, 0]) * (-1 if s == "l" else 1); ant = np.sign(a[1, 1])
    I, J = np.ogrid[:cord.shape[0], :cord.shape[1]]
    for k in np.nonzero((zs >= zbot) & (zs <= ztop))[0]:
        sl = cord[:, :, k] > 0
        if not sl.any(): continue
        ii, jj = np.nonzero(sl); ci, cj = ii.mean(), jj.mean(); hw, hd = (np.ptp(ii) + 1) / 2, (np.ptp(jj) + 1) / 2
        if key == "sacral_parasympathetic": c, r = (ci + lat * 0.30 * hw, cj), (max(1.5, 0.15 * hw), max(1.5, 0.16 * hd))
        else: c, r = (ci + lat * 0.45 * hw, cj + ant * 0.40 * hd), (max(1.5, 0.13 * hw), max(1.5, 0.13 * hd))
        vol[:, :, k] = (((I - c[0]) / r[0]) ** 2 + ((J - c[1]) / r[1]) ** 2 <= 1) & sl
    return vol, a

def schem_volume(key, s, zbot, ztop):
    """Máscara esquemática (vol, afín) de un haz/núcleo de SCHEM."""
    if key == "descending_sympathetic":     # zona intermedia lateral (como la IML) desplazada 1 mm al cordón lateral
        vol, a = pam_labels([32] if s == "l" else [33]); vol = shift(lateral_part(vol, a, 0.6), a, s, lat=2)
    elif key == "dorsal_spinocerebellar":   # borde más lateral del corticoespinal lateral, llevado a la superficie
        vol, a = pam_labels([4] if s == "l" else [5]); vol = shift(lateral_part(vol, a, 0.65), a, s, lat=2)
    elif key == "anterior_spinothalamic":   # parte ventral del lemnisco espinal, 1 mm medial y 0,5 mm ventral
        vol, a = pam_labels([12] if s == "l" else [13]); vol = shift(ventral_part(vol, a, 0.6), a, s, lat=-2, ant=1)
    else:
        vol, a = sacral_nucleus(key, s, zbot, ztop)
    zs = a[2, 2] * np.arange(vol.shape[2]) + a[2, 3]; vol[:, :, (zs < zbot - 1) | (zs > ztop + 1)] = 0
    return vol, a

def build(budget, cmap, k_slice):
    known = registry_ids() | pattern_ids(); cuts = list(cmap.zk[1:-1])
    p0 = cmap.C[0]; B = Builder(xf=make_xf(p0)); B.schem = 0; rep = []
    unit = budget / (7 + sum(w for *_, w in TRACTS) * 2)   # SCHEM va aparte (B.schem): no recorta los haces de PAM50
    cord, a = load(PAM / "template" / "PAM50_cord.nii.gz")
    c, ca = zdown(ndi.binary_dilation(cord > 0), a)
    v, f = iso(c, ca, sigma=0.8); v, f = largest_parts(v, f)
    v, f = decimate(v, f, int(7 * unit)); v_straight, f_straight = v.copy(), f.copy(); v = cmap(v); v, f = taubin(v, f, it=10)
    B.set_shell(v, f, rgba=(0.9, 0.86, 0.78, 0.22)); rep.append(("exterior PAM50 curvado (translúcido)", len(f)))
    dropped = set(); have = set()
    for key, li, ri, w in TRACTS:
        for s, idxs in (("l", li), ("r", ri)):
            vol, a = pam_labels(idxs)
            if key == "intermediolateral_column":
                vol = lateral_part(vol, a, 0.6)   # asta lateral (IML) ≈ parte lateral de la zona intermedia de cada lado
            r = iso(*zdown(vol, a), sigma=0.6, level=0.4)
            if r is None: continue
            v, f = largest_parts(*r, keep_frac=0.01); v, f = decimate(v, f, max(200, int(w * unit * k_slice))); n = 0
            for k, vv, ff in slabs(v, f, cuts):
                rid = f"sc.{LEVELS[k]}.{s}.{key}"
                if rid not in known: dropped.add(rid); continue     # p. ej. cuneiforme bajo T6 (levels_valid)
                hemi = f"sc.{LEVELS[k]}.{s}.hemicord"; assert hemi in known, hemi
                B.add(cmap(vv), ff, rid, extra={"_HEMI": hemi}); n += len(ff); have.add(hemi)
            rep.append((f"{key}_{s}", n))
    for key, w, rng in SCHEM:
        first, last = rng or (LEVELS[0], LEVELS[-1])
        lo, hi = LEVELS.index(first), LEVELS.index(last)
        ztop, zbot = cmap.zk[lo], cmap.zk[hi + 1]
        for s in ("l", "r"):
            r = iso(*zdown(*schem_volume(key, s, zbot, ztop)), sigma=0.6, level=0.4)
            if r is None: rep.append((f"{key}_{s} (sin malla)", 0)); continue
            v2, f2 = largest_parts(*r, keep_frac=0.01); v2, f2 = decimate(v2, f2, max(60, int(w * unit * k_slice))); n = 0
            for k, vv, ff in slabs(v2, f2, cuts):
                rid = f"sc.{LEVELS[k]}.{s}.{key}"
                if not lo <= k <= hi or rid not in known: continue
                # sin have.add: en S3–S4 la hemimédula sigue siendo la superficie del cordón (bloque siguiente)
                B.add(cmap(vv), ff, rid, extra={"_HEMI": f"sc.{LEVELS[k]}.{s}.hemicord"}); n += len(ff)
            rep.append((f"{key}_{s} (esquema)", n)); B.schem += n
    # niveles sin haces en PAM50 (cono, S3–S5): la hemimédula es la propia superficie del cordón PAM50, partida por x
    for k, vv, ff in slabs(v_straight, f_straight, cuts):
        for s, side in (("l", -1), ("r", 1)):
            hemi = f"sc.{LEVELS[k]}.{s}.hemicord"
            if hemi in have or hemi not in known: continue
            keep = ff[np.sign(vv[ff].mean(1)[:, 0]) == side]
            if len(keep) == 0: continue
            B.add(cmap(vv), keep, hemi, extra={"_HEMI": hemi}); have.add(hemi); rep.append((f"{hemi} (superficie)", len(keep)))
    if dropped: rep.append((f"descartados por levels_valid: {len(dropped)} IDs", 0))
    return B, rep

SRC = ("PAM50 r20250730 (Spinal Cord Toolbox, MIT) curved along the HRA CCF v1.2 VH_M_Spinal_Cord centreline (HuBMAP, "
       "CC BY 4.0); anchored to the Z-Anatomy/ONA medulla; MNI152 -> MNI305 (translation)")

if __name__ == "__main__":
    OUT.mkdir(exist_ok=True); cmap = CordMap(junction())
    print("giro sagital en el techo (se disipa en C1–C3): %.1f°  longitud de la médula HRA: %.0f mm" % (cmap.rot_deg, cmap.ks[-1]))
    # el tope cuenta solo PAM50 + exterior; los esquemas de SCHEM (3D-F-01, ~2–4 k triángulos) van fuera: si entraran en el
    # tope, k_slice bajaría y los suelos de diezmado harían desaparecer piezas de haces de PAM50 en el LOD bajo
    for lod, budget, cap in (("high", 57000, 60000), ("low", 23500, 25000)):
        k = 0.62
        for _ in range(4):
            B, rep = build(budget, cmap, k); n = B.tri_count() - B.schem
            if n <= cap: break
            k *= 0.95 * cap / n
        # Cada pieza es un segmento independiente. Si el diezmado previo al corte
        # lo borra por completo, recuperarlo del otro LOD, sin interpolar anatomía.
        if lod == "high":
            high = B
        else:
            missing = set(high.regions) - set(B.regions)
            offset = restored = 0
            for vertices, faces, labels in zip(high.P, high.F, high.R):
                rid = high.regions[labels[0]]
                if rid in missing:
                    assert np.all(labels == labels[0])
                    hemi = rid.rsplit(".", 1)[0] + ".hemicord"
                    B.add(vertices, faces.astype(np.int64) - offset, rid, extra={"_HEMI": hemi})
                    restored += len(faces)
                offset += len(vertices)
            assert not missing.difference(B.regions)
            n += restored
            print("Segmentos recuperados del LOD alto fuera del presupuesto base:", len(missing), "triángulos:", restored)
        P, N, R, F = B.arrays()
        write_glb(OUT / f"spinal.{lod}.raw.glb", "spinal", P, N, R, F, B.regions, "spinal", SRC, [0.9, 0.86, 0.78, 1],
                  sets=B.extra_sets(), contexts=B.context_arrays())
        print(lod, "tris:", n, "(regiones", len(F) - B.schem, "+ exterior", n - len(F) + B.schem, ") + esquemas", B.schem,
              "regions:", len(B.regions), "+ hemicord:", len(B.sets["_HEMI"]["regions"]), "k_slice=%.2f" % k)
        assert n <= cap + (restored if lod == "low" else 0)
        if lod == "high":
            for kk, m in rep: print(f"   {m:6d}  {kk}")
            print("bbox three:", P.min(0).round(1), P.max(0).round(1))
