#!/usr/bin/env python3
"""Capa de sistema nervioso periférico (pns.*) — NeuroLoc v3. ESQUEMA (fidelity: schematic), no anatomía registrada.
Construida en el marco del visor (mm; +x derecha, +y craneal, +z posterior) a partir de:
  - la médula de spinal.high.glb (centroides de sc.<nivel>.<lado>.hemicord): cada raíz sale de su segmento
  - proporciones corporales estándar de adulto (miembros en posición anatómica, palmas al frente)
Contenido: raíces C5–T1 y L1–S5 (porción intratecal bajo el cono = cola de caballo), plexo braquial (troncos, fascículos),
plexo lumbosacro, nervios de los miembros con sub-regiones de atrapamiento (túnel carpiano, túnel cubital, canal de Guyon,
canal de torsión) y una silueta corporal translúcida sin regiones (contexto, no seleccionable).
-> out/pns.raw.glb.  Uso: python3 pipeline/build_pns.py  (sin datos crudos: lee public/assets/spinal.high.glb vía node)"""
import json, subprocess, pathlib, numpy as np
from glb_lib import normals, write_glb
from paths import OUT, VIEWER
from build_deep import tube, ellipsoid

OUT.mkdir(exist_ok=True)

def cord_centroids():
    js = OUT / "spinal.centroids.json"
    script = VIEWER / "pipeline" / "glb_centroids.mjs"
    subprocess.run(["node", str(script), str(js), str(VIEWER / "public/assets/spinal.high.glb")], check=True, cwd=VIEWER)
    return json.load(open(js))

C = cord_centroids()
def seg(lv, lat):
    k = f"sc.{lv}.{lat}.hemicord"
    return np.array(C[k]["c"]), np.array(C[k]["min"]), np.array(C[k]["max"])

parts = []          # (region id, V, F)
def add(rid, pts, r):
    V, F = tube(pts, r, n=10, seg=7); parts.append((rid, V, F))

def split_tube(pts, r, cut_y, above_id, below_id):
    """Una raíz: los tramos por encima de cut_y van a above_id, los de debajo a below_id (p. ej. cola de caballo)."""
    P = np.asarray(pts, float)
    hi = [p for p in P if p[1] >= cut_y]; lo = [p for p in P if p[1] < cut_y]
    if len(hi) >= 2 and len(lo) >= 1: lo = [hi[-1]] + lo
    if len(hi) >= 2: add(above_id, hi, r)
    if len(lo) >= 2: add(below_id, lo, r)

# ---------------------------------------------------------------- puntos de referencia del cuerpo (lado derecho; x se refleja)
SH = np.array([195, -195, 45]); AX = np.array([165, -235, 45]); ELB = np.array([220, -490, 45]); WR = np.array([240, -740, 38])
HIP = np.array([90, -640, 35]); KNEE = np.array([95, -1070, 45]); ANK = np.array([95, -1490, 52])
CONUS_Y = C["sc.s5.l.hemicord"]["min"][1]     # extremo caudal del cono en el modelo
LUMBAR_FORAMEN = {"l1": -500, "l2": -530, "l3": -560, "l4": -590, "l5": -615, "s1": -640, "s2": -660, "s3": -675, "s4": -688, "s5": -698}

for lat, sx in (("l", -1), ("r", 1)):
    X = lambda p: np.array([sx * p[0], p[1], p[2]], float)
    # ---------------- raíces cervicales y plexo braquial
    trunk_join = {"c5": [62, -150, 40], "c6": [62, -150, 40], "c7": [64, -166, 40], "c8": [58, -186, 42], "t1": [58, -186, 42]}
    for lv in ("c5", "c6", "c7", "c8", "t1"):
        c, mn, mx = seg(lv, lat)
        start = np.array([mx[0] if sx > 0 else mn[0], c[1], c[2] - 2])
        foramen = np.array([sx * 22, c[1] - 7, c[2] - 10])
        add(f"pns.brachial.{lat}.root_{lv}", [start, foramen, X(trunk_join[lv])], 1.6 if lv != "t1" else 1.4)
    add(f"pns.brachial.{lat}.upper_trunk", [X([62, -150, 40]), X([95, -178, 40]), X([128, -205, 38])], 2.4)
    add(f"pns.brachial.{lat}.middle_trunk", [X([64, -166, 40]), X([98, -190, 42]), X([130, -213, 44])], 2.2)
    add(f"pns.brachial.{lat}.lower_trunk", [X([58, -186, 42]), X([95, -205, 45]), X([130, -222, 48])], 2.4)
    add(f"pns.brachial.{lat}.lateral_cord", [X([128, -205, 36]), X([150, -226, 34]), X([172, -246, 34])], 2.6)
    add(f"pns.brachial.{lat}.posterior_cord", [X([130, -213, 48]), X([152, -228, 54]), X([172, -242, 58])], 2.6)
    add(f"pns.brachial.{lat}.medial_cord", [X([130, -222, 50]), X([150, -236, 50]), X([166, -248, 50])], 2.6)
    add(f"pns.brachial.{lat}.dorsal_scapular", [X([30, -132, 60]), X([62, -175, 78]), X([82, -235, 92])], 1.2)
    add(f"pns.brachial.{lat}.suprascapular", [X([100, -182, 36]), X([140, -186, 68]), X([152, -208, 86])], 1.4)
    add(f"pns.brachial.{lat}.long_thoracic", [X([40, -160, 48]), X([110, -235, 42]), X([128, -300, 38]), X([132, -390, 34])], 1.3)
    # ---------------- nervios del miembro superior
    add(f"pns.brachial.{lat}.axillary", [X([172, -242, 58]), X([196, -232, 64]), X([214, -218, 52])], 1.8)
    add(f"pns.brachial.{lat}.musculocutaneous", [X([172, -246, 34]), X([190, -300, 30]), X([206, -390, 27]), X([228, -480, 26]), X([242, -580, 30])], 1.6)
    median = [X([168, -248, 40]), X([190, -340, 36]), X([212, -482, 25]), X([232, -620, 30]), X([238, -725, 28])]
    add(f"pns.brachial.{lat}.median", median, 2.0)
    add(f"pns.brachial.{lat}.median.carpal_tunnel", [X([238, -725, 28]), X([240, -745, 27]), X([242, -767, 27])], 2.3)
    add(f"pns.brachial.{lat}.median", [X([242, -767, 27]), X([252, -800, 25]), X([266, -830, 22])], 1.6)
    add(f"pns.brachial.{lat}.anterior_interosseous", [X([222, -520, 30]), X([232, -610, 36]), X([238, -705, 37])], 1.1)
    add(f"pns.brachial.{lat}.ulnar", [X([166, -248, 50]), X([186, -360, 54]), X([188, -470, 58])], 2.0)
    add(f"pns.brachial.{lat}.ulnar.cubital_tunnel", [X([188, -470, 58]), X([187, -492, 60]), X([192, -515, 56])], 2.3)
    add(f"pns.brachial.{lat}.ulnar", [X([192, -515, 56]), X([203, -620, 46]), X([212, -735, 37])], 1.9)
    add(f"pns.brachial.{lat}.ulnar.guyon_canal", [X([212, -735, 37]), X([214, -752, 35]), X([217, -770, 33])], 2.1)
    add(f"pns.brachial.{lat}.ulnar", [X([217, -770, 33]), X([222, -805, 31]), X([226, -840, 28])], 1.5)
    add(f"pns.brachial.{lat}.radial", [X([172, -242, 58]), X([196, -290, 64]), X([206, -300, 64])], 2.2)
    add(f"pns.brachial.{lat}.radial.spiral_groove", [X([206, -300, 64]), X([226, -360, 64]), X([246, -420, 56])], 2.5)
    add(f"pns.brachial.{lat}.radial", [X([246, -420, 56]), X([250, -470, 42]), X([250, -510, 38]), X([262, -690, 36]), X([268, -770, 30])], 1.9)
    add(f"pns.brachial.{lat}.posterior_interosseous", [X([250, -510, 40]), X([248, -580, 54]), X([246, -700, 54])], 1.3)

    # ---------------- raíces lumbosacras, cola de caballo y plexo lumbosacro
    lumbar_join = {"l1": [40, -560, 52], "l2": [42, -585, 50], "l3": [44, -605, 48], "l4": [46, -625, 50], "l5": [40, -648, 62],
                   "s1": [34, -662, 72], "s2": [30, -674, 76], "s3": [26, -684, 78], "s4": [22, -694, 76], "s5": [18, -702, 72]}
    for lv, fy in LUMBAR_FORAMEN.items():
        c, mn, mx = seg(lv, lat)
        start = np.array([mx[0] if sx > 0 else mn[0], c[1], c[2] + 1])
        canal = np.array([sx * (3 + (int(lv[1]) if lv[0] == "s" else 0) * 0.6 + (int(lv[1]) if lv[0] == "l" else 0) * 0.9), fy + 6, c[2] + 2])
        foramen = np.array([sx * 24, fy, canal[2] - 18])
        # intratecal (dentro del saco dural): por encima del cono = raíz; por debajo = cola de caballo. Desde el agujero: raíz.
        n_in = max(2, int((start[1] - canal[1]) / 12))
        intra = [start + (canal - start) * t for t in np.linspace(0, 1, n_in + 1)]
        split_tube(intra, 1.25, CONUS_Y, f"pns.lumbosacral.{lat}.root_{lv}", f"pns.cauda_equina.{lat}.group")
        add(f"pns.lumbosacral.{lat}.root_{lv}", [canal, foramen, X(lumbar_join[lv])], 1.3)
    add(f"pns.lumbosacral.{lat}.femoral", [X([44, -605, 48]), X([58, -640, 32]), X([75, -668, 14]), X([86, -790, 10]), X([90, -880, 14])], 2.4)
    add(f"pns.lumbosacral.{lat}.obturator", [X([44, -605, 50]), X([40, -650, 46]), X([46, -690, 32]), X([66, -820, 34])], 1.8)
    add(f"pns.lumbosacral.{lat}.lateral_femoral_cutaneous", [X([42, -585, 48]), X([88, -658, 16]), X([118, -760, 18]), X([126, -860, 24])], 1.3)
    add(f"pns.lumbosacral.{lat}.sciatic", [X([34, -662, 72]), X([58, -690, 86]), X([92, -760, 84]), X([96, -900, 80]), X([96, -1035, 70])], 3.2)
    add(f"pns.lumbosacral.{lat}.tibial", [X([96, -1035, 70]), X([95, -1065, 70]), X([94, -1250, 72]), X([79, -1488, 62]), X([88, -1525, 46])], 2.4)
    add(f"pns.lumbosacral.{lat}.sural", [X([95, -1150, 76]), X([108, -1340, 74]), X([116, -1482, 66]), X([122, -1522, 52])], 1.1)
    add(f"pns.lumbosacral.{lat}.common_peroneal", [X([98, -1035, 70]), X([118, -1070, 64]), X([131, -1104, 56]), X([132, -1120, 46])], 2.3)
    add(f"pns.lumbosacral.{lat}.deep_peroneal", [X([132, -1120, 44]), X([118, -1300, 30]), X([102, -1488, 28]), X([92, -1520, 6])], 1.5)
    add(f"pns.lumbosacral.{lat}.superficial_peroneal", [X([133, -1122, 48]), X([128, -1300, 45]), X([112, -1450, 22]), X([106, -1512, 8])], 1.4)
    add(f"pns.lumbosacral.{lat}.superior_gluteal", [X([40, -650, 64]), X([70, -660, 90]), X([110, -640, 86])], 1.5)
    add(f"pns.lumbosacral.{lat}.inferior_gluteal", [X([36, -670, 76]), X([70, -692, 96]), X([102, -700, 102])], 1.5)
    add(f"pns.lumbosacral.{lat}.pudendal", [X([26, -684, 78]), X([40, -705, 82]), X([24, -735, 46])], 1.3)

# ---------------------------------------------------------------- silueta (contexto translúcido, sin regiones)
sil = []
def cap(pts, r): sil.append(tube(pts, r, n=20, seg=6))
for sx in (-1, 1):
    X = lambda p: np.array([sx * p[0], p[1], p[2]], float)
    cap([X([150, -190, 45]), X(SH), X([210, -340, 45]), X(ELB)], [55, 48, 44, 38])
    cap([X(ELB), X([232, -620, 40]), X(WR)], [38, 32, 26])
    cap([X(WR), X([248, -790, 30]), X([252, -860, 28])], [24, 30, 22])
    cap([X([88, -640, 50]), X([92, -860, 50]), X(KNEE)], [85, 70, 52])
    cap([X(KNEE), X([95, -1250, 55]), X(ANK)], [50, 44, 30])
    cap([X(ANK), X([97, -1515, 30]), X([100, -1520, -60])], [30, 26, 22])
cap([np.array([0, -150, 55]), np.array([0, -200, 55]), np.array([0, -420, 50]), np.array([0, -560, 48]), np.array([0, -660, 50])], [70, 160, 145, 135, 150])
cap([np.array([0, -95, 55]), np.array([0, -160, 52])], [52, 60])

ids, P, N, T, R, off = [], [], [], [], [], 0
for rid, V, F in parts:
    v = V.astype(np.float32)
    if rid not in ids: ids.append(rid)
    P.append(v); N.append(normals(v, F)); T.append(F + off); R.append(np.full(len(v), ids.index(rid), np.uint16)); off += len(v)
nerves = dict(name="pns", pos=np.concatenate(P), nrm=np.concatenate(N), tri=np.concatenate(T).astype(np.uint32), region_attrs={"_REGION": (np.concatenate(R), ids)})
SP, ST, so = [], [], 0
for V, F in sil: SP.append(V.astype(np.float32)); ST.append(F + so); so += len(V)
sp = np.concatenate(SP); body = dict(name="pns_body", pos=sp, nrm=normals(sp, np.concatenate(ST)), tri=np.concatenate(ST).astype(np.uint32), region_attrs={},
    material={"name": "body", "alphaMode": "BLEND", "doubleSided": False, "pbrMetallicRoughness": {"baseColorFactor": [0.82, 0.86, 0.9, 0.1], "metallicFactor": 0, "roughnessFactor": 1}})
write_glb(OUT / "pns.raw.glb", [nerves, body], "pns", "NeuroLoc: esquema de raíces, plexos y nervios periféricos sobre la médula de spinal.high.glb (no anatómico)", color=(0.95, 0.85, 0.35, 1))
json.dump(sorted(ids), open(OUT / "pns.ids.json", "w"), indent=1)
print("pns tris:", len(nerves["tri"]), "ids:", len(ids), "| silueta tris:", len(body["tri"]), "| cono y =", CONUS_Y)
