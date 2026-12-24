"""Núcleos vestibulares del atlas histológico NextBrain (Casamitjana et al., Nature 2025; datos CC0, doi 10.5522/04/24243835).

Donante P41-16 (un solo hemisferio): segmentación manual sobre histología en bloques de ~0.1 x 0.1 x 0.3 mm. El tronco del
donante no está en espacio MNI, así que se lleva al nuestro por los núcleos que comparten NextBrain y Z-Anatomy (VI, VII, XII,
dorsal del vago, solitario, ambiguo y cocleares): semejanza con reflexión + corrección suave (thin-plate spline).
El complejo es la unión de los cuatro núcleos cerrada CLOSE_MM (NextBrain deja sin etiqueta la sustancia entre ellos), recortada
a la superficie del tronco. El otro lado es su espejo. La posición es aproximada; la forma y la vecindad son las del atlas.
Todo en RAS MNI152 (ICBM 2009b)."""
import numpy as np, nibabel as nb, trimesh
from scipy import ndimage as ndi
from scipy.interpolate import RBFInterpolator
from scipy.spatial import cKDTree

BLOCKS = (6, 16, 38)
# número de etiqueta en LABELS.nii.gz: NextBrain no publica la tabla; se obtuvo leyendo el volumen en el centro de cada
# región de image_ontology_hierarchical.json (y invertida)
VEST = {"superior": 683, "lateral": 690, "medial": 694, "inferior": 703}
ANCHORS = {"abducens": 682, "facial": 666, "hypoglossal": 724, "dorsal_vagal": 725, "solitary": 717, "ambiguus": 693,
           "cochlear_ant": 689, "cochlear_post": 731}
SMOOTH, PITCH, CLOSE_MM, SKIN_MM, STRAY_MM = 30, 0.25, 1.0, 0.4, 2.0

def _points(raw):
    """{etiqueta: puntos RAS del donante, ya reflejados al lado izquierdo}"""
    out = {}
    for b in BLOCKS:
        im = nb.load(raw / "nextbrain" / f"P41-16_block{b:02d}_LABELS.nii.gz"); d = np.asarray(im.dataobj)
        for l in (*VEST.values(), *ANCHORS.values()):
            i = np.argwhere(d == l)
            if len(i): out.setdefault(l, []).append((i @ im.affine[:3, :3].T + im.affine[:3, 3]) * [-1, 1, 1])
    return {l: np.concatenate(p) for l, p in out.items()}

def _similarity(X, Y):
    a, b = X.mean(0), Y.mean(0); U, S, Vt = np.linalg.svd((X - a).T @ (Y - b))
    E = np.diag([1, 1, np.sign(np.linalg.det(Vt.T @ U.T))]); s = (S * np.diag(E)).sum() / ((X - a) ** 2).sum()
    R = s * Vt.T @ E @ U.T; return R, b - R @ a, s

def _drop_strays(P):
    """Quita trozos mal etiquetados (p. ej. un corte de la oliva con el número del vestibular medial): se conserva la
    pieza conexa mayor del complejo, uniendo puntos a <= STRAY_MM."""
    import scipy.sparse as sp
    pr = cKDTree(P).query_pairs(0.45, output_type="ndarray"); n = len(P)
    _, lab = sp.csgraph.connected_components(sp.coo_matrix((np.ones(len(pr)), pr.T), shape=(n, n)), directed=False)
    size = np.bincount(lab); keep = {int(size.argmax())}; grow = True
    while grow:
        grow = False; T = cKDTree(P[np.isin(lab, list(keep))])
        for k in range(len(size)):
            if k not in keep and T.query(P[lab == k])[0].min() <= STRAY_MM: keep.add(k); grow = True
    m = np.isin(lab, list(keep)); return P[m], int((~m).sum())

def vestibular(raw, ona, shell_meshes, iso, report=None):
    """-> {'l': (v, f), 'r': (v, f)} del complejo vestibular, y un dict con las medidas de comprobación."""
    P = _points(raw)
    src = np.array([P[l].mean(0) for l in ANCHORS.values()])
    dst = np.array([(ona(f"bs_n_{k}")["l"][0].mean(0) + ona(f"bs_n_{k}")["r"][0].mean(0) * [-1, 1, 1]) / 2 for k in ANCHORS])
    R, t, s = _similarity(src, dst); q = src @ R.T + t
    rbf = RBFInterpolator(q, dst - q, kernel="thin_plate_spline", smoothing=SMOOTH)
    warp = lambda x: (lambda y: y + rbf(y))(x @ R.T + t)
    V, dropped = _drop_strays(np.concatenate([P[l] for l in VEST.values()])); W = warp(V)
    lo = W.min(0) - 3; shape = np.ceil((W.max(0) + 3 - lo) / PITCH).astype(int)
    # distancia de cada celda a los puntos -> cierre morfológico (dilatar y erosionar) sin huecos entre cortes
    g = np.indices(shape).reshape(3, -1).T * PITCH + lo
    near = (cKDTree(W).query(g, distance_upper_bound=CLOSE_MM)[0] <= CLOSE_MM).reshape(shape)
    vol = ndi.distance_transform_edt(near) * PITCH > CLOSE_MM - 0.25
    # dentro del tronco y a SKIN_MM de su superficie exterior (la cara común entre protuberancia y bulbo no es superficie:
    # se cierra antes de medir la distancia)
    inside = np.zeros(len(g), bool)
    todo = np.flatnonzero(ndi.binary_dilation(vol, iterations=5))   # solo el complejo y 1.25 mm alrededor
    for m in shell_meshes:
        for k in np.array_split(todo, len(todo) // 5000 + 1):   # por tandas: closest_point gasta mucha memoria
            c, _, tri = trimesh.proximity.closest_point(m, g[k])
            inside[k] |= np.einsum("ij,ij->i", g[k] - c, m.face_normals[tri]) < 0
    trunk = ndi.binary_closing(inside.reshape(shape), iterations=3) | inside.reshape(shape)
    trunk = trunk | ~ndi.binary_dilation(vol, iterations=5)   # lo no evaluado queda lejos: no cuenta como superficie
    trunk = np.pad(trunk, 1, mode="edge"); deep = (ndi.distance_transform_edt(trunk) * PITCH)[1:-1, 1:-1, 1:-1] > SKIN_MM
    clipped = vol & deep; outside = 1 - clipped.sum() / vol.sum()
    lab, n = ndi.label(clipped, np.ones((3, 3, 3)))
    sizes = np.bincount(lab.ravel())[1:]; clipped = (lab == sizes.argmax() + 1).astype(np.float32)
    A = np.diag([PITCH] * 3 + [1.0]); A[:3, 3] = lo
    v, f = iso(clipped, A, sigma=2.0, level=0.42)
    mesh = trimesh.Trimesh(v, f)
    info = dict(scale=round(float(s), 2), anchor_mm=np.linalg.norm(warp(src) - dst, axis=1).round(1).tolist(), dropped=dropped,
                raw_mm3=round(len(V) * 0.00305 * s ** 3, 1), mm3=round(abs(mesh.volume), 1), outside=round(float(outside), 3), pieces=sorted((sizes * PITCH ** 3).round(1).tolist())[::-1], bounds=mesh.bounds.round(1).tolist())
    return {"l": (v, f), "r": (v * [-1, 1, 1], f[:, ::-1])}, info
