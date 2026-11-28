#!/usr/bin/env python3
"""Comprobación de alineación entre capas (espacio three.js = fsaverage/MNI305, Y arriba, -Z = posterior RAS)."""
import json, struct, sys, pathlib
import numpy as np
HERE = pathlib.Path(__file__).parent

def positions(p):
    b = open(p, "rb").read(); jl = struct.unpack_from("<I", b, 12)[0]; j = json.loads(b[20:20 + jl]); bin0 = 20 + jl + 8
    out = []
    for m in j["meshes"]:
        for pr in m["primitives"]:
            a = j["accessors"][pr["attributes"]["POSITION"]]; bv = j["bufferViews"][a["bufferView"]]
            o = bin0 + bv.get("byteOffset", 0) + a.get("byteOffset", 0)
            out.append(np.frombuffer(b, np.float32, a["count"] * 3, o).reshape(-1, 3))
    return np.concatenate(out)

bs = positions(HERE / "out" / "brainstem.high.raw.glb"); sc = positions(HERE / "out/spinal.high.raw.glb")
lo = bs[:, 1].min()
bot = bs[bs[:, 1] < lo + 4]; top = sc[(sc[:, 1] > lo) & (sc[:, 1] < lo + 4)]
print("tronco y_min %.1f | médula y_max %.1f -> solape %.1f mm" % (lo, sc[:, 1].max(), sc[:, 1].max() - lo))
print("centro x,z extremo inferior del bulbo:", bot[:, [0, 2]].mean(0).round(1), " centro x,z médula en esa franja:", top[:, [0, 2]].mean(0).round(1))
print("anchura x bulbo inf %.1f mm / médula %.1f mm" % (np.ptp(bot[:, 0]), np.ptp(top[:, 0])))
cx = HERE.parent / "public/assets/cortex.41k.glb"
if cx.exists():
    try:
        c = positions(cx); print("corteza bbox", c.min(0).round(1), c.max(0).round(1), "| tronco bbox", bs.min(0).round(1), bs.max(0).round(1))
    except Exception as e: print("corteza (meshopt, no legible sin decodificar):", e)
