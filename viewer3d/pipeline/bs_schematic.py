"""Tronco encefálico 0.4.3: estructuras sin etiqueta en los atlas cargados -> geometría.

1) Partes intraaxiales de las raíces de Z-Anatomy (Open Neuroanatomy Atlas): los nervios de Z-Anatomy
   incluyen su trayecto dentro del tronco. Se separan por la máscara de niveles de Allen (vértice a <= 0.5 mm del
   mesencéfalo/puente/bulbo) y se asignan a los fascículos del registro:
     III -> bs.midbrain.{s}.cn3_fascicle · VI -> bs.pons.{s}.cn6_fascicle · VII (rodilla) -> bs.pons.{s}.cn7_fascicle
     XII -> bs.medulla.{s}.cn12_fascicle · V bajo la zona de entrada -> bs.{pons,medulla}.{s}.spinal_trigeminal_tract
   La parte extraaxial sigue siendo cn.N.{s}.nerve. El tracto espinal del V es la malla real; los fascículos III/VI/VII/XII
   son tubos por su trayecto (núcleo -> parte intraaxial -> salida), porque las raicillas finas no sobreviven al diezmado.
2) Esquemas (fidelity: schematic): tubos y elipsoides anclados a núcleos/relieves REALES ya cargados (núcleos de
   Z-Anatomy, haces HCP, pedúnculo de Allen) y a la superficie del tronco — no a coordenadas sueltas de la literatura.
   Posición aproximada; sirven para ver dónde está cada estructura y por qué una lesión la afecta, no para medir.
Todo en RAS MNI152 (el Builder lo pasa a MNI305/three). Lado: sx = -1 izq., +1 der. (lateral = sx * x)."""
import numpy as np

def tube(pts, r, n=10, seg=5, max_rings=36):
    """Tubo Catmull-Rom por una polilínea (RAS); r escalar o por punto. Tapas cerradas. Polilíneas largas: menos
    subdivisiones por tramo (como mucho ~max_rings anillos)."""
    P = np.asarray(pts, float); R = np.broadcast_to(np.asarray(r, float), (len(P),))
    seg = max(1, min(seg, max_rings // max(1, len(P) - 1)))
    Q, RR = [], []
    for i in range(len(P) - 1):
        p0, p1, p2, p3 = P[max(i - 1, 0)], P[i], P[i + 1], P[min(i + 2, len(P) - 1)]
        for t in np.linspace(0, 1, seg, endpoint=False):
            t2, t3 = t * t, t * t * t
            Q.append(0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3))
            RR.append(R[i] + (R[i + 1] - R[i]) * t)
    Q.append(P[-1]); RR.append(R[-1]); Q = np.array(Q)
    V, F = [], []
    for i, c in enumerate(Q):
        d = Q[min(i + 1, len(Q) - 1)] - Q[max(i - 1, 0)]; d /= np.linalg.norm(d) + 1e-9
        a = np.array([1.0, 0, 0]) if abs(d[0]) < 0.9 else np.array([0, 1.0, 0])
        u = np.cross(d, a); u /= np.linalg.norm(u); w = np.cross(d, u)
        for k in range(n):
            th = 2 * np.pi * k / n; V.append(c + RR[i] * (np.cos(th) * u + np.sin(th) * w))
    m = len(Q)
    for i in range(m - 1):
        for k in range(n):
            a, b = i * n + k, i * n + (k + 1) % n; F += [[a, b, a + n], [b, b + n, a + n]]
    V = np.array(V); base = len(V); V = np.vstack([V, Q[0], Q[-1]])
    for k in range(n): F += [[base, k, (k + 1) % n], [base + 1, (m - 1) * n + (k + 1) % n, (m - 1) * n + k]]
    return V, np.array(F, np.int64)

def ellipsoid(c, r, n=12):
    u, v = np.meshgrid(np.linspace(0, 2 * np.pi, n, endpoint=False), np.linspace(0.15, np.pi - 0.15, n // 2))
    V = np.c_[(np.cos(u) * np.sin(v)).ravel(), (np.sin(u) * np.sin(v)).ravel(), np.cos(v).ravel()] * r + c
    V = np.vstack([V, c + [0, 0, r[2]], c - [0, 0, r[2]]]); F = []
    rows, cols = n // 2, n
    for i in range(rows - 1):
        for j in range(cols):
            a, b = i * cols + j, i * cols + (j + 1) % cols; F += [[a, a + cols, b], [b, a + cols, b + cols]]
    top, bot = len(V) - 2, len(V) - 1
    for j in range(cols): F += [[top, j, (j + 1) % cols], [bot, (rows - 1) * cols + (j + 1) % cols, (rows - 1) * cols + j]]
    return np.asarray(V, float), np.array(F, np.int64)

def submesh(v, f, keep_faces):
    fk = f[keep_faces]
    if not len(fk): return None
    used = np.unique(fk); remap = -np.ones(len(v), np.int64); remap[used] = np.arange(len(used))
    return v[used], remap[fk]

def centerline(pts, z0, z1, step=2.0, min_n=5):
    """Centroide por franja de z (de z0 a z1) de una nube de puntos -> polilínea [(x, y, z)]; omite franjas vacías."""
    out = []
    for z in np.arange(z0, z1 + 1e-6, step if z1 > z0 else -step):
        s = np.abs(pts[:, 2] - z) < step * 0.75
        if s.sum() >= min_n: out.append(np.r_[pts[s, :2].mean(0), z])
    return np.array(out)

NUC = {"oculomotor": "oculomotor", "abducens": "abducens", "facial": "facial", "hypoglossal": "hypoglossal"}
FASCICLE = {"oculomotor": "bs.midbrain.{s}.cn3_fascicle", "abducens": "bs.pons.{s}.cn6_fascicle",
            "facial": "bs.pons.{s}.cn7_fascicle", "hypoglossal": "bs.medulla.{s}.cn12_fascicle"}

def build_schematic(ctx, lod):
    """ctx: dict con ona(name) -> {'l','r'}, inside(v, tol), level_at(v), known, hcp(name, S) -> nube RAS,
    allen_pts(acr) -> nube RAS (hemisferio izq.), shell (vértices del exterior).
    Devuelve [(v, f, region_ids, etiqueta)] (region_ids: str o lista por vértice) y nervios recortados {fichero: {s: (v, f)}}."""
    ona, inside, level_at, known, dec = ctx["ona"], ctx["inside"], ctx["level_at"], ctx["known"], ctx["decimate"]
    hi = lod == "high"; T = dict(n=10, seg=5) if hi else dict(n=6, seg=3); EN = 12 if hi else 8
    LV = {1: "midbrain", 2: "pons", 3: "medulla"}
    out, nerves = [], {}
    SH = ctx["shell"]

    def dors(x, z, w=1.5):   # superficie dorsal (y mínima) del tronco en (x, z)
        q = SH[(np.abs(SH[:, 2] - z) < w) & (np.abs(SH[:, 0] - x) < w)]; return q[:, 1].min()
    def vent(x, z, w=1.5):
        q = SH[(np.abs(SH[:, 2] - z) < w) & (np.abs(SH[:, 0] - x) < w)]; return q[:, 1].max()
    def by_level(V, F, tpl, allowed=(1, 2, 3)):
        lv = level_at(V); al = list(allowed)
        near = lambda x: x if x in al else min(al, key=lambda k: abs(k - x))
        ids = [tpl.format(lvl=LV[near(int(x))]) for x in lv]
        for rid in set(ids): assert rid in known, rid
        return ids
    cap = 300 if hi else 120
    def add(V, F, ids, label):
        if isinstance(ids, str):
            assert ids in known, ids
            if len(F) > cap: V, F = dec(V, F, cap)
        out.append((V, F, ids, label))

    # ---- 1) partes intraaxiales de las raíces (Z-Anatomy)
    for nm, tpl in [*FASCICLE.items(), ("trigeminal", None)]:
        fn = f"bs_cn_{nm}_nerve"; nerves[fn] = {}
        for s, (v, f) in ona(fn).items():
            ins = inside(v, 1.0); fin = ins[f].sum(1) >= 2
            if nm == "trigeminal":
                # la zona de entrada y la raíz mesencefálica siguen siendo el nervio; por debajo de la entrada
                # (z < -38 mm, ICBM) el trayecto descendente es el tracto espinal del trigémino
                low = v[f].mean(1)[:, 2] < -38.0; fin = fin & low
                r = submesh(v, f, fin)
                if r is not None:
                    add(*r, by_level(*r, f"bs.{{lvl}}.{s}.spinal_trigeminal_tract", (2, 3)), f"V intraaxial {s} -> tracto espinal del V")
            else:
                # las raicillas intraaxiales son hilos finos que el diezmado deja en «pelos»: el fascículo se dibuja como
                # tubo por su trayecto (núcleo -> centro de la parte intraaxial -> punto de salida de Z-Anatomy)
                vin = v[np.unique(f[fin])]
                if len(vin):
                    from scipy.spatial import cKDTree
                    vout = v[np.unique(f[~fin])]
                    _, j = cKDTree(vin).query(vout); ex = vin[np.bincount(j, minlength=len(vin)).argmax()] if len(vout) else vin[0]
                    nuc = ona(f"bs_n_{NUC[nm]}")[s][0].mean(0); sx = -1.0 if s == "l" else 1.0
                    if nm == "facial":   # rodilla: el fascículo rodea el núcleo del VI por su cara dorsal
                        ab = ona("bs_n_abducens")[s][0].mean(0)
                        pts = [nuc, ab + [sx * 0.2, -1.6, -1.2], ab + [sx * 1.0, -1.9, 0.4], ab + [sx * 2.2, -0.8, 0.8], ex]
                    else:
                        mid = vin.mean(0); pts = [nuc, (nuc + mid) / 2, mid, ex]
                    V, F = tube(pts, 0.6, **T); add(V, F, tpl.format(s=s), f"{nm} intraaxial {s} -> {tpl.format(s=s)} (tubo por el trayecto)")
            rest = submesh(v, f, ~fin)
            nerves[fn][s] = rest if rest is not None else (v, f)

    for s, sx in (("l", -1.0), ("r", 1.0)):
        N = {k: ona(f"bs_n_{k}")[s][0].mean(0) for k in ("oculomotor", "trochlear", "abducens", "facial", "vestibular", "hypoglossal", "ambiguus", "dorsal_vagal")}
        # tracto espinal del V (medular) -> núcleo espinal: mismo trayecto, 1.4 mm medial y 0.4 mm ventral
        v5 = ona("bs_cn_trigeminal_nerve")[s][0]; v5 = v5[inside(v5, 1.0)]
        sp5 = centerline(v5, -45.0, -66.0)
        sp5n = sp5 + [-sx * 1.4, 0.4, 0]
        V, F = tube(sp5n, 1.0, **T); add(V, F, f"bs.medulla.{s}.spinal_trigeminal_nucleus", f"núcleo espinal del V {s}")
        # núcleos sensitivo principal y motor del V: en la zona de entrada (z ≈ -33), dorsomedial a la raíz
        ent = centerline(v5, -31.0, -37.0, step=3.0).mean(0)
        V, F = ellipsoid(ent + [-sx * 1.6, -2.8, 0], np.array([1.4, 1.5, 2.3]), EN); add(V, F, f"bs.pons.{s}.trigeminal_principal_sensory_nucleus", f"sensitivo principal del V {s}")
        V, F = ellipsoid(ent + [-sx * 3.6, -0.2, -0.3], np.array([1.2, 1.3, 2.0]), EN); add(V, F, f"bs.pons.{s}.trigeminal_motor_nucleus", f"motor del V {s}")
        # locus coeruleus: protuberancia rostral, bajo el suelo del IV ventrículo, lateral al FLM (bajo el núcleo del IV)
        tr = N["trochlear"]
        lc = [tr + [sx * 2.4, -2.8, -0.5], tr + [sx * 2.9, -5.2, -5.5], tr + [sx * 3.2, -7.2, -10.0]]
        V, F = tube(lc, [0.8, 1.0, 0.8], **T); add(V, F, f"bs.pons.{s}.locus_coeruleus", f"locus coeruleus {s}")
        # PPRF: paramediana, ventral y rostral al núcleo del VI
        ab = N["abducens"]
        V, F = tube([ab + [sx * 0.6, 2.4, -0.5], ab + [sx * 0.8, 3.4, 4.5], ab + [sx * 0.9, 4.2, 9.0]], [1.1, 1.3, 1.0], **T)
        add(V, F, f"bs.pons.{s}.pprf", f"PPRF {s}")
        # riMLF: unión mesodiencefálica, rostral al núcleo del III
        V, F = ellipsoid(N["oculomotor"] + [sx * 0.6, 1.6, 6.5], np.array([1.1, 1.4, 1.9]), EN); add(V, F, f"bs.midbrain.{s}.rimlf", f"riMLF {s}")
        # FLM bulbar: paramediano, ventral al núcleo del XII; empalma con el FLM pontino de HCP
        mlf = ctx["hcp"]("Medial_Longitudinal_Fasciculus", s); mlf = mlf[inside(mlf, 2.0) & (level_at(mlf) == 2)]
        top = mlf[mlf[:, 2] < mlf[:, 2].min() + 3].mean(0)
        hg = N["hypoglossal"]
        V, F = tube([top, hg + [sx * 0.7, 2.4, 3.5], hg + [sx * 0.7, 2.6, -3.0], hg + [sx * 0.6, 2.8, -12.0]], 0.9, **T)
        add(V, F, by_level(V, F, f"bs.{{lvl}}.{s}.medial_longitudinal_fasciculus", (2, 3)), f"FLM bulbar {s}")
        # núcleos grácil (medial) y cuneiforme (lateral): bulbo caudal, bajo la superficie dorsal (tubérculos)
        for nm, x, rr, zc in (("nucleus_gracilis", 1.6, (1.1, 1.1, 4.5), -66.5), ("nucleus_cuneatus", 4.0, (1.4, 1.3, 5.0), -65.0)):
            c = np.array([sx * x, dors(x, zc) + 1.7, zc])
            V, F = ellipsoid(c, np.array(rr), EN); add(V, F, f"bs.medulla.{s}.{nm}", f"{nm} {s}")
        # vía simpática descendente: hipotálamo -> tegmento lateral (dorsomedial al espinotalámico) -> bulbo lateral
        # (ventral al núcleo espinal del V, lateral al ambiguo) -> médula (columna intermediolateral)
        stt = ctx["hcp"]("Spinothalamic_Tract", s); stt = stt[inside(stt, 2.0) & np.isin(level_at(stt), [1, 2])]
        up = centerline(stt, -8.0, -42.0, step=4.0) + [-sx * 1.5, -1.5, 0]
        lowp = np.array([p + [sx * 0.8, 2.2, 0] for p in sp5n[::3]])
        V, F = tube(np.vstack([up, lowp]), 0.8, **T)
        add(V, F, by_level(V, F, f"bs.{{lvl}}.{s}.descending_sympathetic"), f"simpática descendente {s}")
        # corticobulbar: porción medial del pedúnculo (Allen cpd) -> haces del puente (HCP) -> dorsal a la pirámide,
        # termina a la altura de los núcleos motores bulbares (XII)
        cpd = ctx["allen_pts"]("cpd")                      # Allen etiqueta solo el hemisferio izq.: espejo en x para el der.
        if s == "r": cpd = cpd * [-1, 1, 1]
        cst = ctx["hcp"]("Cortico_Spinal_Tract", s); cst = cst[inside(cst, 2.0) & (level_at(cst) == 2)]
        pyr = ona("bs_pyramid")[s][0]
        a = centerline(cpd, -8.0, -18.0, step=3.0) + [-sx * 3.0, -1.0, 0]
        b = centerline(cst, -24.0, -44.0, step=4.0) + [-sx * 1.6, -1.6, 0]
        c = centerline(pyr, -50.0, -56.0, step=3.0) + [-sx * 0.8, -2.2, 0]
        V, F = tube(np.vstack([a, b, c]), 0.9, **T)
        add(V, F, by_level(V, F, f"bs.{{lvl}}.{s}.corticobulbar_tract"), f"corticobulbar {s}")
        # trigeminotalámico ventral (lado s = opuesto a la cara): núcleo espinal del V del otro lado -> cruza ->
        # dorsomedial al lemnisco medial -> hacia el VPM
        ml = ctx["hcp"]("Medial_Lemniscus", s); ml = ml[inside(ml, 2.0)]
        mlc = centerline(ml, -54.0, -8.0, step=5.0) + [-sx * 0.2, -2.0, 0]
        src = sp5n[len(sp5n) // 2] * [-1, 1, 1]          # núcleo espinal del V del otro lado (simetría)
        cross = np.array([0.0, (src[1] + mlc[0][1]) / 2 + 1.0, src[2] + 1.5])
        V, F = tube(np.vstack([src, cross, mlc]), 0.7, **T)
        add(V, F, by_level(V, F, f"bs.{{lvl}}.{s}.ventral_trigeminothalamic_tract"), f"trigeminotalámico ventral {s}")
        # núcleo motor dorsal del vago (Z-Anatomy, real)
        v, f = ona("bs_n_dorsal_vagal")[s]; add(v, f, f"bs.medulla.{s}.dorsal_motor_nucleus_vagus", f"dorsal del vago {s}")
        # núcleos pontinos (3D-F-01): base del puente de Allen (PnBa) sin el corticoespinal (HCP, 2.5 mm alrededor):
        # lo que queda son los grupos de sustancia gris entre los haces. Se dibujan como racimo de elipsoides (k-medias
        # determinista) para no envolver el corticoespinal que pasa entre ellos.
        pn = ctx["allen_pts"]("PnBa")
        if s == "r": pn = pn * [-1, 1, 1]
        cst_p = ctx["hcp"]("Cortico_Spinal_Tract", s)
        from scipy.spatial import cKDTree
        pn = pn[cKDTree(cst_p).query(pn)[0] > 2.5][::4]
        V, F = _merge([ellipsoid(c, r, EN) for c, r in _clusters(pn, 9)]); add(V, F, f"bs.pons.{s}.pontine_nuclei", f"núcleos pontinos {s}")

    # ---- línea media
    # decusación piramidal: de cada pirámide (ventral) al cordón lateral del otro lado (dorsolateral), bulbo caudal
    parts = []
    for s, sx in (("l", -1.0), ("r", 1.0)):
        pyr = ona("bs_pyramid")[s][0]; pb = pyr[pyr[:, 2] < pyr[:, 2].min() + 3].mean(0)
        z1 = pb[2] - 8.0
        parts.append(tube([pb, np.array([0.0, (pb[1] + dors(0, pb[2] - 4)) / 2 + 2.0, pb[2] - 4.0]),
                           np.array([-sx * 3.8, dors(3.8, z1) + 3.2, z1])], 0.9, **T))
    V, F = _merge(parts); add(V, F, "bs.medulla.m.pyramidal_decussation", "decusación piramidal")
    # decusación del lemnisco (fibras arqueadas internas): de grácil/cuneiforme al lemnisco medial del otro lado
    parts = []
    for s, sx in (("l", -1.0), ("r", 1.0)):
        ml = ctx["hcp"]("Medial_Lemniscus", "r" if s == "l" else "l"); ml = ml[inside(ml, 2.0)]
        mb = ml[ml[:, 2] < ml[:, 2].min() + 3].mean(0); z = -62.0
        g = np.array([sx * 2.8, dors(2.8, z) + 2.4, z])
        parts.append(tube([g, np.array([sx * 2.2, (g[1] + mb[1]) / 2 + 1.5, z + 1.5]), np.array([0.0, (g[1] + mb[1]) / 2 + 3.0, z + 2.5]), mb], 0.6, **T))
    V, F = _merge(parts); add(V, F, "bs.medulla.m.medial_lemniscus_decussation", "decusación del lemnisco medial")
    # decusación del PCS (3D-F-01): del extremo rostral del pedúnculo cerebeloso superior de Allen (izq. + espejo) cruza
    # la línea media en el tegmento, ventral al núcleo del IV (nivel del colículo inferior), hacia el núcleo rojo del otro
    # lado (polo caudal del RN de Allen)
    scp = ctx["allen_pts"]("scp"); rn = ctx["allen_pts"]("RN")
    top = scp[scp[:, 2] > scp[:, 2].max() - 3].mean(0); rn_lo = rn[rn[:, 2] < rn[:, 2].min() + 3].mean(0)
    trn = {k: ona("bs_n_trochlear")[k][0].mean(0) for k in "lr"}
    xc = np.array([0.0, (trn["l"][1] + trn["r"][1]) / 2 + 3.5, (trn["l"][2] + trn["r"][2]) / 2 + 1.5])   # ventral al IV
    parts = []
    for s, sx in (("l", -1.0), ("r", 1.0)):
        # Allen = hemisferio izq. (x < 0): PCS del lado s (x con el signo de sx) -> núcleo rojo del otro lado
        a = top * [-sx, 1, 1]; b = rn_lo * [sx, 1, 1]
        parts.append(tube([a, (a + xc) / 2 + [0, 1.0, -0.5], xc, (xc + b) / 2, b], 0.9, **T))
    V, F = _merge(parts); add(V, F, "bs.midbrain.m.scp_decussation", "decusación del PCS")
    # decusación troclear (3D-F-01): del núcleo del IV (Z-Anatomy) las fibras rodean el acueducto hacia atrás y abajo,
    # cruzan en el velo medular superior (dorsal, línea media) y salen por detrás del colículo inferior del otro lado
    # (punto de la raíz de Z-Anatomy del otro lado a 4–7 mm de la línea media, el más dorsal)
    parts = []
    for s, sx in (("l", -1.0), ("r", 1.0)):
        o = "r" if s == "l" else "l"; nv = ona("bs_cn_trochlear_nerve")[o][0]
        near = nv[(np.abs(nv[:, 0]) > 4) & (np.abs(nv[:, 0]) < 7)]; ex = near[np.argmin(near[:, 1])]
        nuc = trn[s]; zc = nuc[2] - 2.5; vel = np.array([0.0, dors(0, zc) + 0.8, zc])
        parts.append(tube([nuc, nuc + [sx * 1.8, -3.5, -1.2], vel, ex], 0.5, **T))
    V, F = _merge(parts); add(V, F, "bs.midbrain.m.trochlear_decussation", "decusación troclear")
    # área postrema: suelo del IV ventrículo en el óbex, línea media
    zo = -57.5; V, F = ellipsoid(np.array([0.0, dors(0, zo) + 0.9, zo]), np.array([1.6, 0.8, 1.5]), EN)
    add(V, F, "bs.medulla.m.area_postrema", "área postrema")
    # núcleos del rafe: placa de línea media (dorsal del rafe bajo el acueducto -> rafe pontino -> obscuro/pálido)
    pts = []
    for z, fr in ((-9, 0.33), (-15, 0.32), (-22, 0.42), (-30, 0.45), (-38, 0.47), (-45, 0.55), (-52, 0.62), (-60, 0.62), (-67, 0.6)):
        d, vv = dors(0, z), vent(0, z); pts.append([0.0, d + fr * (vv - d), z])
    V, F = tube(pts, 0.7, **T); add(V, F, by_level(V, F, "bs.{lvl}.m.raphe_nuclei"), "núcleos del rafe")
    return out, nerves

def _clusters(P, k, it=12):
    """k-medias determinista (inicio: k puntos repartidos en z) -> [(centro, radios)] con radios = 0.8·desviación (1.2–2.6 mm)."""
    C = P[np.argsort(P[:, 2])][np.linspace(0, len(P) - 1, k).astype(int)].copy()
    for _ in range(it):
        lab = np.argmin(((P[:, None, :] - C[None]) ** 2).sum(2), 1)
        C = np.array([P[lab == j].mean(0) if (lab == j).any() else C[j] for j in range(k)])
    return [(C[j], np.clip(0.8 * P[lab == j].std(0), 1.2, 2.6)) for j in range(k) if (lab == j).sum() > 3]

def _merge(parts):
    V, F, off = [], [], 0
    for v, f in parts: V.append(v); F.append(f + off); off += len(v)
    return np.concatenate(V), np.concatenate(F)
