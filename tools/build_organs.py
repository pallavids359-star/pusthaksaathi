"""Build one GLB + JSON per organ from BodyParts3D (CC BY 4.0).
usage: python build_organs.py <bodyparts3d_dir> <out_dir> [organ ...]
<bodyparts3d_dir> holds element_parts.txt (= partof_element_parts.txt) and objs/partof_BP3D_4.0_obj_99/*.obj
"""
import sys, re, json, os, collections
import numpy as np, trimesh  # pyrefly: ignore
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from organs import ORGANS

d, out = sys.argv[1], sys.argv[2]
only = sys.argv[3:] or list(ORGANS)
rows = [l.rstrip('\n').split('\t') for l in open(f'{d}/element_parts.txt', encoding='utf-8')][1:]
by_name = collections.defaultdict(set)
for c, n, e in rows: by_name[n].add(e)
cache = {}
def load(e):
    if e not in cache:
        cache[e] = trimesh.load(f'{d}/objs/partof_BP3D_4.0_obj_99/{e}.obj', force='mesh', process=True)
    return cache[e]

def select(part):
    els = set()
    for n in part.get('names', []):
        if n not in by_name: print('   !! unknown concept:', n)
        els |= by_name.get(n, set())
    if 'regex' in part:
        rx = re.compile(part['regex'])
        for n, s in by_name.items():
            if rx.search(n): els |= s
    return els

def clip_box(m, lo, hi):
    for ax in range(3):
        n = np.zeros(3); n[ax] = 1
        for origin, normal in ((lo, n), (hi, -n)):
            m = m.slice_plane(origin, normal, cap=False)
            if m is None or len(m.faces) == 0: return None
    return m

def envelope(mesh_list, pitch=3.0, grow=5, smooth=40):
    """Smooth shell wrapped around a set of meshes (used for lung lobes, whose tissue is not in BodyParts3D)."""
    from scipy import ndimage  # pyrefly: ignore
    from skimage import measure
    pts = np.vstack([np.vstack([m.vertices, m.sample(max(2000, len(m.faces) * 2))]) for m in mesh_list])
    lo = pts.min(0) - pitch * (grow + 4)
    idx = np.floor((pts - lo) / pitch).astype(int)
    shape = idx.max(0) + grow + 6
    g = np.zeros(shape, bool); g[tuple(idx.T)] = True
    ball = ndimage.generate_binary_structure(3, 1)
    g = ndimage.binary_dilation(g, ball, iterations=grow)
    g = ndimage.binary_closing(g, ball, iterations=3)
    g = ndimage.binary_fill_holes(g)
    g = ndimage.binary_erosion(g, ball, iterations=1)
    lab, n = ndimage.label(g)
    if n > 1:  # keep the biggest piece
        sizes = ndimage.sum(g, lab, range(1, n + 1)); g = lab == (1 + int(np.argmax(sizes)))
    v, f, _, _ = measure.marching_cubes(np.pad(g, 1).astype(np.float32), 0.5)
    m = trimesh.Trimesh((v - 1) * pitch + lo, f[:, ::-1], process=True)
    trimesh.smoothing.filter_taubin(m, iterations=smooth)
    return m

def lin(c): return 255 * np.power(np.clip(c, 0, 255) / 255.0, 2.2)

os.makedirs(out, exist_ok=True)
for oid in only:
    cfg = ORGANS[oid]; print('==', oid)
    used = set(); raw = {}
    for p in cfg['parts']:
        if 'envelope' in p:
            ms = [load(e) for e in sorted(by_name[p['envelope']])]
            raw[p['id']] = envelope(ms); continue
        els = select(p) - used; used |= els
        ms = [load(e) for e in sorted(els)]
        if not ms: print('   !! empty part', p['id']); continue
        raw[p['id']] = trimesh.util.concatenate(ms)
    # keep only one side of the body (x in mm), e.g. the right eye
    if cfg.get('cropX'):
        x0, x1 = cfg['cropX']
        for k in list(raw):
            m = clip_box(raw[k], np.array([x0, -1e6, -1e6]), np.array([x1, 1e6, 1e6]))
            if m is None: del raw[k]
            else: raw[k] = m
    # trim long vessels/cords to the region of the main organs
    if cfg.get('clipToParts'):
        v = np.vstack([raw[k].vertices for k in cfg['clipToParts'] if k in raw])
        pad = cfg.get('clipPad', 30)
        lo, hi = v.min(0) - pad, v.max(0) + pad
        lo[2] -= cfg.get('clipBelow', 0)
        for p in cfg['parts']:
            if p.get('clip') and p['id'] in raw:
                m = clip_box(raw[p['id']], lo, hi)
                if m is None: del raw[p['id']]
                else: raw[p['id']] = m
    # frame the model on its main parts (e.g. the eyeball, not the eye muscles behind it)
    allv = np.vstack([raw[k].vertices for k in cfg.get('centerOn', raw.keys()) if k in raw])
    lo, hi = allv.min(0), allv.max(0); center = (lo + hi) / 2
    S = cfg['maxSize'] / (hi - lo).max()
    to3 = lambda v: np.c_[v[:, 0] - center[0], v[:, 2] - center[2], -(v[:, 1] - center[1])] * S
    scene = trimesh.Scene(); meta_parts = []
    budget = 300000 // max(1, len(raw))
    rng = np.random.default_rng(1)
    for p in cfg['parts']:
        if p['id'] not in raw: continue
        m = raw[p['id']]; m.merge_vertices()
        cap = min(60000, max(budget, 15000))
        if len(m.faces) > cap:
            m = m.simplify_quadric_decimation(face_count=cap)
        c = np.tile(np.array(p['color'], float), (len(m.vertices), 1)) + (rng.random((len(m.vertices), 1)) - 0.5) * 12
        mm = trimesh.Trimesh(to3(m.vertices), m.faces, process=False)
        _ = mm.vertex_normals
        mm.visual = trimesh.visual.ColorVisuals(mm, vertex_colors=np.c_[lin(c), np.full(len(c), 255)].astype(np.uint8))
        scene.add_geometry(mm, node_name=p['id'], geom_name=p['id'])
        meta_parts.append({k: p[k] for k in ('id', 'name', 'info') if k in p} | {
            'color': '#%02x%02x%02x' % tuple(p['color']), 'opacity': p.get('opacity', 1), 'xray': p.get('xray', p.get('opacity', 1)),
            'faces': int(len(mm.faces))})
        print(f"   {p['id']:<12} {len(mm.faces):>6} faces")
    path = f'{out}/{oid}.glb'; scene.export(path)
    meta = {k: cfg[k] for k in ('title', 'chapter', 'intro', 'tour')} | {'id': oid, 'parts': meta_parts,
            'credit': 'BodyParts3D, (c) The Database Center for Life Science, CC BY 4.0'}
    json.dump(meta, open(f'{out}/{oid}.json', 'w'), indent=1)
    print(f'   -> {path}  {os.path.getsize(path)/1e6:.2f} MB')
