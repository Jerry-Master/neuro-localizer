"""Escritor GLB mínimo: mallas con POSITION, NORMAL, indices y atributos de región uint16.
Convención NeuroLoc: atributo `_REGION` -> mesh.extras.regions; atributos extra (p.ej. `_TERR`)
-> mesh.extras.region_sets["_terr"] (nombre en minúsculas, como lo expone three.js GLTFLoader)."""
import json, struct
import numpy as np

def normals(pos, tri):
    n = np.zeros_like(pos); f = np.cross(pos[tri[:, 1]] - pos[tri[:, 0]], pos[tri[:, 2]] - pos[tri[:, 0]])
    for k in range(3): np.add.at(n, tri[:, k], f)
    return (n / (np.linalg.norm(n, axis=1, keepdims=True) + 1e-12)).astype(np.float32)

def write_glb(path, meshes, layer, source, color=(0.85, 0.82, 0.8, 1)):
    """meshes: [{name, pos, nrm, tri, region_attrs: {"_REGION": (uint16[], [ids]), ...}}]"""
    bin_ = bytearray(); views = []; accs = []
    def add(arr, target, ctype, typ, minmax=False):
        while len(bin_) % 4: bin_.append(0)
        off = len(bin_); b = arr.tobytes(); bin_.extend(b)
        v = {"buffer": 0, "byteOffset": off, "byteLength": len(b)}
        if target: v["target"] = target
        views.append(v)
        a = {"bufferView": len(views) - 1, "componentType": ctype, "count": int(arr.shape[0]), "type": typ}
        if minmax: a["min"] = arr.min(0).tolist(); a["max"] = arr.max(0).tolist()
        accs.append(a); return len(accs) - 1
    gm, nodes, extra_mats = [], [], []
    for m in meshes:
        attrs = {"POSITION": add(m["pos"], 34962, 5126, "VEC3", True), "NORMAL": add(m["nrm"], 34962, 5126, "VEC3")}
        extras = {"layer": layer, "region_sets": {}}
        for name, (arr, ids) in m["region_attrs"].items():
            attrs[name] = add(arr.astype(np.uint16), 34962, 5123, "SCALAR")
            if name == "_REGION": extras["regions"] = ids
            else: extras["region_sets"][name.lower()] = ids
        i = add(m["tri"].astype(np.uint32).reshape(-1), 34963, 5125, "SCALAR")
        mat = 0
        if m.get("material"):                     # material propio (p.ej. silueta translúcida sin regiones)
            extra_mats.append(m["material"]); mat = len(extra_mats)
        gm.append({"name": m["name"], "primitives": [{"attributes": attrs, "indices": i, "material": mat}], "extras": extras})
        nodes.append({"name": m["name"], "mesh": len(gm) - 1})
    while len(bin_) % 4: bin_.append(0)
    g = {"asset": {"version": "2.0", "generator": "neuroloc viewer3d/pipeline", "extras": {"source": source, "layer": layer}},
         "scene": 0, "scenes": [{"nodes": list(range(len(nodes)))}], "nodes": nodes, "meshes": gm,
         "materials": [{"name": layer, "pbrMetallicRoughness": {"baseColorFactor": list(color), "metallicFactor": 0, "roughnessFactor": 0.8}}] + extra_mats,
         "accessors": accs, "bufferViews": views, "buffers": [{"byteLength": len(bin_)}]}
    js = json.dumps(g, separators=(",", ":")).encode(); js += b" " * ((4 - len(js) % 4) % 4)
    with open(path, "wb") as fh:
        fh.write(struct.pack("<III", 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(bin_)))
        fh.write(struct.pack("<II", len(js), 0x4E4F534A)); fh.write(js)
        fh.write(struct.pack("<II", len(bin_), 0x004E4942)); fh.write(bin_)
