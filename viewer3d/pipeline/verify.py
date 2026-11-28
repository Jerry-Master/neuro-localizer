#!/usr/bin/env python3
"""Verificación del pipeline.
  python3 pipeline/verify.py raw       [--raw DIR] [--strict]   sha256 de los atlas originales vs pipeline/raw.sha256
  python3 pipeline/verify.py outputs   [--only a,b]             GLBs/registry de public/ vs pipeline/expected.json
  python3 pipeline/verify.py --update raw|outputs [--only=a]    regenera el manifiesto con el estado actual (con --only, solo esas capas)
Salidas: sha256 idéntico -> OK exacto. Si el sha difiere pero la TOLERANCIA se cumple -> OK (aviso 'sha distinto'):
  - triángulos y vértices por GLB: ±TOL_PCT % (0,5 %),
  - conjunto de IDs de región (mesh.extras.regions y region_sets) IDÉNTICO,
  - nº de mallas y de IDs del registry.json idénticos.
La tolerancia existe porque el sha256 de un GLB depende de las versiones de numpy/scipy/scikit-image/meshoptimizer."""
import hashlib, json, pathlib, struct, sys
from paths import PIPELINE, ASSETS, REGISTRY_PUBLIC, raw_dir

TOL_PCT = 0.5
EXPECTED = PIPELINE / "expected.json"
RAW_MANIFEST = PIPELINE / "raw.sha256"
RAW_GLOBS = ["tpl-fsaverage_hemi-*_den-*", "template_description.json", "liu/*", "bp3d/*.txt", "bp3d/*.zip",
             "bs_sc/allen_*", "bs_sc/aan/*", "bs_sc/hcp/*", "bs_sc/PAM50.zip", "hra/*.glb", "ona/*.glb", "mni152/*.nii.gz"]
VOLATILE = {"bs_sc/allen_structures.json"}   # respuesta de una API: puede cambiar sin que cambie el atlas


def sha(p, chunk=1 << 22):
    h = hashlib.sha256()
    with open(p, "rb") as f:
        while b := f.read(chunk): h.update(b)
    return h.hexdigest()


def glb_info(p):
    b = pathlib.Path(p).read_bytes()
    n = struct.unpack_from("<I", b, 12)[0]; j = json.loads(b[20:20 + n])
    tris = verts = 0; regions = set(); meshes = len(j["meshes"])
    for m in j["meshes"]:
        for pr in m["primitives"]:
            tris += j["accessors"][pr["indices"]]["count"] // 3; verts += j["accessors"][pr["attributes"]["POSITION"]]["count"]
        ex = m.get("extras", {}); regions.update(ex.get("regions", []))
        for ids in ex.get("region_sets", {}).values(): regions.update(ids)
    return {"sha256": sha(p), "bytes": len(b), "meshes": meshes, "triangles": tris, "vertices": verts, "regions": sorted(regions)}


def outputs():
    d = {}
    for p in sorted(ASSETS.glob("*.glb")): d[f"assets/{p.name}"] = glb_info(p)
    r = json.load(open(REGISTRY_PUBLIC))
    d["registry.json"] = {"sha256": sha(REGISTRY_PUBLIC), "bytes": REGISTRY_PUBLIC.stat().st_size, "ids": len(r["regions"]), "registry_version": r["registry_version"]}
    return d


def raw_files(root):
    fs = set()
    for g in RAW_GLOBS: fs.update(p for p in root.glob(g) if p.is_file())
    return sorted(fs)


def cmd_raw(update, strict):
    root = raw_dir(); bad = 0
    if update:
        lines = [f"{sha(p)}  {p.relative_to(root).as_posix()}" for p in raw_files(root)]
        RAW_MANIFEST.write_text("\n".join(lines) + "\n"); print(f"{len(lines)} ficheros -> {RAW_MANIFEST.name}"); return 0
    for l in RAW_MANIFEST.read_text().splitlines():
        h, rel = l.split("  ", 1); p = root / rel
        if not p.exists(): print("FALTA   ", rel); bad += 1; continue
        if sha(p) != h:
            tag = "VOLATIL" if rel in VOLATILE else "DIFIERE "
            print(tag, rel); bad += rel not in VOLATILE
    print("raw:", "OK, sha256 de todos los atlas coinciden" if not bad else f"{bad} fichero(s) distintos o ausentes")
    return 1 if (bad and strict) else 0


def cmd_outputs(update, only):
    cur = outputs()
    if update:
        files = cur
        if only:  # --update outputs --only=brainstem: solo esas entradas; el resto se conserva
            files = json.load(open(EXPECTED))["files"]; files.update({k: v for k, v in cur.items() if any(o in k for o in only)})
        EXPECTED.write_text(json.dumps({"tolerance_pct": TOL_PCT, "files": files}, indent=1, ensure_ascii=False) + "\n"); print("expected.json actualizado:", len(files), "ficheros"); return 0
    exp = json.load(open(EXPECTED))["files"]; fail = 0
    for k, e in exp.items():
        if only and not any(o in k for o in only): continue
        c = cur.get(k)
        if c is None: print("FALTA        ", k); fail += 1; continue
        if c["sha256"] == e["sha256"]: print("OK exacto    ", k); continue
        errs = []
        if "ids" in e:
            if c["ids"] != e["ids"]: errs.append(f"ids {c['ids']} != {e['ids']}")
        else:
            for f in ("triangles", "vertices"):
                if abs(c[f] - e[f]) > e[f] * TOL_PCT / 100: errs.append(f"{f} {c[f]} vs {e[f]}")
            if c["meshes"] != e["meshes"]: errs.append(f"mallas {c['meshes']} vs {e['meshes']}")
            if c["regions"] != e["regions"]:
                errs.append(f"regiones: faltan {sorted(set(e['regions']) - set(c['regions']))[:4]} sobran {sorted(set(c['regions']) - set(e['regions']))[:4]}")
        if errs: print("FALLA        ", k, "; ".join(errs)); fail += 1
        else: print("OK tolerancia", k, f"(sha distinto; tri {c.get('triangles', '-')}, vért. {c.get('vertices', '-')})")
    print("outputs:", "OK" if not fail else f"{fail} fallo(s)")
    return 1 if fail else 0


if __name__ == "__main__":
    a = [x for x in sys.argv[1:] if not x.startswith("--raw")]
    # quita el valor de "--raw DIR" (lo lee paths.py)
    if "--raw" in sys.argv: a = [x for x in a if x != sys.argv[sys.argv.index("--raw") + 1]]
    upd = "--update" in a; strict = "--strict" in a
    only = next((x.split("=", 1)[1].split(",") for x in a if x.startswith("--only=")), None)
    what = next((x for x in a if x in ("raw", "outputs")), None)
    if not what: sys.exit(__doc__)
    sys.exit(cmd_raw(upd, strict) if what == "raw" else cmd_outputs(upd, only))
