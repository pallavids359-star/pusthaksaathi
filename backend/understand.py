"""Understand a screenshot of a textbook page.

  text only        -> key points + flowchart
  diagram only     -> the diagram, linked to a 3D model
  text + diagram   -> key points + flowchart + "View diagram in 3D"

Known pages (the hackathon's prepared pages) live in backend/known_pages/<id>.json together
with a perceptual hash of the page image, so a screenshot of one of them is recognised instantly
and works with no internet or API key. Any other page is analysed by Gemini.
"""
from __future__ import annotations

import hashlib
import io
import json
import logging
import pathlib
import re

import llm

log = logging.getLogger("pusthaksaathi.understand")
KNOWN = pathlib.Path(__file__).parent / "known_pages"

# 3D models the app can show, and the physics scenes inside "physics"
MODELS = ["heart", "lungs", "digestive", "kidneys", "brain", "eye", "skeleton", "molecules", "physics", "excretory", "atom", "carbonyl", "rotation", "magnetism", "maths"]
PHYSICS_SCENES = ["drift", "slab", "ohm", "cell", "cells", "kirchhoff", "cube", "network", "wheatstone", "ex37", "transmission"]
SCENES = {"physics": PHYSICS_SCENES, "excretory": ["kidney-ls", "nephron", "corpuscle", "reabsorb", "counter"],
          "atom": ["cathode", "cathode-em", "millikan", "thomson", "rutherford", "emwave", "blackbody", "photoelectric", "spectrum", "bohr",
                   "orbitals-1s", "orbitals-2s", "orbitals-2p", "orbitals-3d", "aufbau-10", "aufbau-24", "aufbau-26", "aufbau-79"],
          "carbonyl": ["orbital", "mechanism-nucleophilic", "mechanism-acetal", "mechanism-aldol", "mechanism-cannizzaro", "mechanism-esterification", "reaction-rosenmund", "reaction-stephen", "reaction-dibal-nitrile", "reaction-dibal-ester", "reaction-etard", "reaction-cro3-acetic", "reaction-side-chain", "reaction-gattermann-koch", "reaction-dialkylcadmium", "reaction-nitrile-grignard", "reaction-friedel-crafts", "reaction-ex81-i", "reaction-ex81-ii", "reaction-ex81-iii", "reaction-ex81-iv", "reaction-ex81-v", "reaction-ex81-vi", "reaction-in82-i", "reaction-in82-ii", "reaction-in82-iii", "reaction-in82-iv", "reaction-hcn", "reaction-bisulphite", "reaction-acetal", "reaction-ketal", "reaction-imine", "reaction-schiff", "reaction-oxime", "reaction-hydrazone", "reaction-phenylhydrazone", "reaction-dnp", "reaction-semicarbazone", "reaction-reduce-alcohol", "reaction-clemmensen", "reaction-wolff-kishner", "reaction-oxid-aldehyde", "reaction-oxid-ketone", "reaction-tollens", "reaction-fehling", "reaction-haloform", "reaction-ex84", "reaction-ex84-iodoform", "reaction-ex84-oxid", "reaction-aldol", "reaction-ketol", "reaction-cross-aldol", "reaction-claisen-schmidt", "reaction-cannizzaro-hcho", "reaction-cannizzaro-phcho", "reaction-nitration-ald", "reaction-in85-i", "reaction-in85-ii", "reaction-in85-iii", "reaction-in85-iv", "reaction-kmno4-alcohol", "reaction-jones", "reaction-alkylbenzene", "reaction-propylbenzene", "reaction-nitrile-hydrolysis", "reaction-benzamide-hydrolysis", "reaction-grignard-co2", "reaction-acyl-hydrolysis", "reaction-anhydride-hydrolysis", "reaction-mixed-anhydride", "reaction-ester-acid", "reaction-ester-base", "reaction-ex85-i", "reaction-ex85-ii", "reaction-ex85-iii", "reaction-ex85-iv", "reaction-ex85-v", "reaction-ex85-vi", "reaction-in87-i", "reaction-in87-ii", "reaction-in87-iii", "reaction-in87-iv", "reaction-acid-na", "reaction-acid-naoh", "reaction-acid-nahco3", "reaction-acid-dissociation", "reaction-anhydride", "reaction-esterification", "reaction-pcl5", "reaction-pcl3", "reaction-socl2", "reaction-acid-ammonia", "reaction-benzoic-ammonia", "reaction-phthalimide", "reaction-acid-reduction", "reaction-decarboxylation", "reaction-hvz", "reaction-ring-nitration", "reaction-ring-bromination", "hbond-dimer", "hbond-acid-water", "hbond-carbonyl-water", "acidity-series", "acidity-carboxylate", "acidity-phenoxide", "acidity-carboxyl", "acidity-enolate", "acidity-benzaldehyde", "tests-tollens", "tests-fehling", "tests-iodoform", "tests-dnp", "tests-bicarb", "molecules-classes", "molecules-natural", "molecules-common", "molecules-iupac", "molecules-table81", "molecules-table83"],
          "rotation": ["motion-translate", "motion-roll", "motion-compare", "axis-body", "axis-fan", "axis-wheel", "axis-vector", "top-top", "top-fan", "top-rim", "com-two", "com-triangle", "com-lamina", "com-lshape", "com-rod", "com-cardboard", "com-pencil", "explosion", "decay", "binary", "cross", "cross-ex64", "torque", "torque-ex65", "angmom", "couple-a", "couple-b", "couple-lid", "couple-compass", "lever-seesaw", "lever-knife", "lever-ladder", "lever-strings", "inertia-table", "inertia-dumbbell", "inertia-race", "kinematics", "flywheel", "skater"],
          "magnetism": ["filings", "lines-magnet", "lines-solenoid", "lines-dipole", "equiv", "needle", "cut-across", "cut-along", "analogy", "dipoles", "gauss", "wrong-a", "wrong-b", "wrong-c", "wrong-d", "wrong-e", "wrong-f", "wrong-g", "magnetisation", "materials", "levitate", "domains"],
          "maths": ["cart-colours", "cart-plates", "cart-points", "cart-cube", "arrow-names", "arrow-plus1", "arrow-square", "arrow-minus2", "arrow-ex11a", "arrow-ex11b", "arrow-ex23c", "fn-identity", "fn-constant", "fn-square", "fn-cube", "fn-reciprocal", "fn-modulus", "fn-signum", "fn-floor", "fn-linear", "fn-piecewise", "fn-relation", "fn-algebra", "angle-positive", "angle-negative", "angle-units", "radian-arc", "radian-wrap", "radian-table", "unit-circle", "unit-negative", "unit-signs", "trig-sin", "trig-cos", "trig-tan", "trig-cot", "trig-sec", "trig-cosec", "sum", "identity"]}

PROMPT = """You are helping a school student understand a screenshot of a textbook page.

1. Decide what the screenshot contains:
   "text"    = only written text (paragraphs, headings, lists, equations), no real diagram
   "diagram" = only a diagram / figure / labelled picture (little or no running text)
   "both"    = running text AND at least one diagram or figure
2. Write 4-8 short key points that capture what the text teaches (simple language, exam-useful).
3. Make a flowchart of the main idea or process in the text: 4-10 nodes, each label under 8 words.
   Use kind "start" for the first node, "end" for the last, "decision" for yes/no questions, otherwise "step".
   Edges go from one node id to another; add a short edge label only when it helps.
4. For every diagram: a caption, a 2-sentence description, its box_2d = [ymin, xmin, ymax, xmax]
   normalised 0-1000 on the screenshot, its labelled parts (name, one-line description, box_2d),
   and the best matching 3D model from this list, or null if none fits:
   heart, lungs, digestive, kidneys (whole urinary system), brain, eye, skeleton,
   excretory (inside the kidney: kidney section, nephron, Malpighian body, reabsorption, counter-current) with
   "scene" one of: kidney-ls, nephron, corpuscle, reabsorb, counter,
   atom (structure of atom: cathode ray tube, Millikan, Thomson/Rutherford models, EM waves, black body, photoelectric effect,
   atomic spectra, Bohr orbits, orbital shapes, electronic configuration) with "scene" one of: cathode, cathode-em, millikan,
   thomson, rutherford, emwave, blackbody, photoelectric, spectrum, bohr, orbitals-1s, orbitals-2p, orbitals-3d, aufbau-24,
   maths (relations, functions and their graphs, Cartesian products, angles, radians, unit circle, trigonometric graphs and identities)
   with "scene" one of: cart-colours, cart-cube, arrow-names, fn-square, fn-modulus, fn-floor, angle-positive, radian-arc, radian-wrap,
   unit-circle, unit-signs, trig-sin, trig-cos, trig-tan, sum, identity,
   magnetism (bar magnets, field lines, magnetic dipoles, Gauss's law for magnetism, magnetisation, dia/para/ferromagnetism)
   with "scene" one of: filings, lines-magnet, lines-solenoid, lines-dipole, equiv, needle, cut-across, analogy, dipoles, gauss,
   wrong-a..wrong-g, magnetisation, materials, levitate, domains,
   rotation (systems of particles and rotational motion: centre of mass, rolling, torque, couples, levers, moment of inertia,
   angular momentum) with "scene" one of: motion-roll, axis-body, top-top, com-two, com-triangle, com-lshape, explosion, cross,
   torque, couple-b, lever-seesaw, lever-knife, lever-ladder, inertia-table, kinematics, flywheel, skater,
   carbonyl (aldehydes, ketones, carboxylic acids: carbonyl orbitals, reactions, mechanisms, tests) with "scene" one of: orbital,
   mechanism-nucleophilic, mechanism-aldol, mechanism-cannizzaro, mechanism-esterification, mechanism-acetal, tests-tollens,
   tests-fehling, tests-iodoform, hbond-dimer, acidity-series, acidity-carboxylate, molecules-table81, molecules-table83,
   or reaction-<name> such as reaction-rosenmund, reaction-etard, reaction-friedel-crafts, reaction-clemmensen, reaction-hvz,
   molecules (any chemical structure / molecule),
   physics (electric circuits, current, resistance, cells, Wheatstone bridge, Kirchhoff, drift of electrons).
   For physics also give "scene", one of: drift, slab, ohm, cell, cells, kirchhoff, cube, network, wheatstone, ex37, transmission.
If the content type is "diagram", key_points may describe the diagram and flowchart may be empty.

Return JSON only:
{"title": str, "subject": str, "chapter": str, "content_type": "text"|"diagram"|"both",
 "summary": str,
 "key_points": [str],
 "flowchart": {"title": str, "nodes": [{"id": str, "label": str, "kind": "start"|"step"|"decision"|"end"}],
               "edges": [{"from": str, "to": str, "label": str}]},
 "diagrams": [{"caption": str, "description": str, "box_2d": [int, int, int, int],
               "labels": [{"name": str, "description": str, "box_2d": [int, int, int, int]}],
               "model": str|null, "scene": str|null}]}"""

MODEL_WORDS = {
    "maths": ("cartesian product", "ordered pair", "relation", "codomain", "trigonometric", "radian", "unit circle", "greatest integer", "signum", "modulus function"),
    "magnetism": ("bar magnet", "magnetic field lines", "magnetisation", "magnetization", "diamagnet", "paramagnet", "ferromagnet", "susceptibility", "permeability", "magnetic dipole", "monopole", "magnetic intensity", "domains"),
    "rotation": ("centre of mass", "center of mass", "torque", "moment of inertia", "angular momentum", "rotational motion", "rigid body", "radius of gyration", "couple"),
    "carbonyl": ("aldehyde", "ketone", "carboxylic acid", "carbonyl", "aldol", "cannizzaro", "tollens", "fehling", "iodoform", "esterification", "rosenmund", "etard"),
    "atom": ("cathode ray", "rutherford", "thomson model", "bohr", "orbital", "photoelectric", "quantum number", "electronic configuration", "black body", "millikan"),
    "excretory": ("nephron", "glomerul", "bowman", "henle", "malpighian body", "renal corpuscle", "counter current", "counter-current", "vasa recta"),
    "physics": ("circuit", "current", "resist", "ohm", "kirchhoff", "wheatstone", "galvanometer", "battery", "cell", "emf", "drift"),
    "heart": ("heart", "atrium", "ventricle", "aorta", "cardiac"),
    "lungs": ("lung", "respirat", "bronch", "trachea", "alveol"),
    "digestive": ("digest", "stomach", "intestin", "alimentary", "oesophag", "liver"),
    "kidneys": ("kidney", "nephron", "excret", "renal", "urin"),
    "brain": ("brain", "cerebr", "neuron", "nervous"),
    "eye": ("eye", "retina", "cornea", "pupil"),
    "skeleton": ("skeleton", "bone", "skull", "vertebra", "joint"),
    "molecules": ("molecule", "compound", "benzene", "hydrocarbon", "structural formula", "ester", "functional group"),
}
SCENE_WORDS = {
    "wheatstone": ("wheatstone", "galvanometer", "bridge"), "kirchhoff": ("kirchhoff", "junction", "loop"),
    "cube": ("cube", "cubical"), "drift": ("drift", "relaxation", "mobility", "free electron"),
    "slab": ("resistivity", "ρl/a", "cross-section", "temperature coefficient"), "ohm": ("ohm's law", "diode", "v-i", "gaas"),
    "cells": ("series", "parallel"), "cell": ("emf", "internal resistance", "terminal"), "transmission": ("transmission", "power loss"),
}


# ------------------------------------------------------------------ image fingerprint
def fingerprint(data: bytes) -> dict:
    """Difference hash of the page, after trimming plain margins, so re-taken screenshots still match."""
    out = {"sha": hashlib.sha256(data).hexdigest()}
    try:
        from PIL import Image, ImageOps  # pyrefly: ignore
        im = ImageOps.grayscale(Image.open(io.BytesIO(data)))
        im = _trim(im)
        small = im.resize((33, 32), Image.LANCZOS)
        px = list(small.getdata())
        bits = "".join("1" if px[r * 33 + c] > px[r * 33 + c + 1] else "0" for r in range(32) for c in range(32))
        out["dhash"] = f"{int(bits, 2):0256x}"
        out["aspect"] = round(im.size[0] / im.size[1], 3)
    except Exception as e:  # Pillow missing or unreadable image: exact match only
        log.info("fingerprint without Pillow: %s", e)
    return out


def _trim(im):
    """Cut plain margins. Robust to faint watermarks/noise: a row or column counts as content
    only if at least 1% of its pixels clearly differ from the background colour."""
    from PIL import ImageFilter  # pyrefly: ignore
    w0, h0 = im.size
    sc = 300 / max(w0, h0)
    sm = im.resize((max(1, int(w0 * sc)), max(1, int(h0 * sc)))).filter(ImageFilter.BoxBlur(1))
    W, H = sm.size
    px = list(sm.getdata())
    frame = sorted(px[:W] + px[-W:] + px[::W] + px[W - 1::W])
    bg = frame[len(frame) // 2]            # median of the outer frame = background colour
    on = [abs(v - bg) > 40 for v in px]
    rows = [sum(on[r * W:(r + 1) * W]) > 0.01 * W for r in range(H)]
    cols = [sum(on[r * W + c] for r in range(H)) > 0.01 * H for c in range(W)]
    if not any(rows) or not any(cols):
        return im
    r0, r1 = rows.index(True), H - rows[::-1].index(True)
    c0, c1 = cols.index(True), W - cols[::-1].index(True)
    return im.crop((int(c0 / sc), int(r0 / sc), int(c1 / sc), int(r1 / sc)))


def _distance(a: str, b: str) -> float:
    return bin(int(a, 16) ^ int(b, 16)).count("1") / 1024


_KP: dict = {}


def known_pages() -> list[dict]:
    if not KNOWN.exists():
        return []
    n = sum(1 for _ in KNOWN.glob("*.json"))
    if _KP.get("n") == n:                      # already loaded: don't re-read 479 files per request
        return _KP["pages"]
    pages = []
    for f in sorted(KNOWN.glob("*.json")):
        try:
            pages.append(json.loads(f.read_text(encoding="utf-8")))
        except Exception as e:
            log.warning("bad known page %s: %s", f.name, e)
    _KP.update(n=n, pages=pages)
    return pages


def match_known(fp: dict) -> tuple[dict | None, float]:
    best, best_d = None, 1.0
    for p in known_pages():
        kfp = p.get("fingerprint", {})
        if kfp.get("sha") == fp.get("sha"):
            return p, 0.0
        if fp.get("dhash") and kfp.get("dhash"):
            d = _distance(fp["dhash"], kfp["dhash"])
            if abs(kfp.get("aspect", 1) - fp.get("aspect", 1)) > 0.12:
                d += 0.1
            if d < best_d:
                best, best_d = p, d
    return (best, best_d) if best_d <= 0.16 else (None, best_d)


# ------------------------------------------------------------------ visual search (crop-tolerant)
_VIS: dict = {}
_VW, _FW = 96, 288   # coarse and fine comparison widths (pixels)


def _gray_arr(im, width):
    import numpy as np  # pyrefly: ignore
    from PIL import Image  # pyrefly: ignore
    h = max(8, round(im.size[1] * width / im.size[0]))
    return np.asarray(im.resize((width, h), Image.BILINEAR), dtype=np.float32) / 255.0


def _fine_arr(im, width):
    import numpy as np  # pyrefly: ignore
    from PIL import Image, ImageFilter  # pyrefly: ignore
    h = max(8, round(im.size[1] * width / im.size[0]))
    return np.asarray(im.resize((width, h), Image.BILINEAR).filter(ImageFilter.GaussianBlur(1.6)), dtype=np.float32) / 255.0


def _vis_cache():
    """Grayscale, trimmed thumbnails of every prepared page and figure crop (built once, ~5 s)."""
    from PIL import Image, ImageOps  # pyrefly: ignore
    files = sorted(KNOWN.glob("*.json"))
    key = len(files)
    if _VIS.get("key") == key:
        return _VIS["items"]
    pre = _load_prebuilt(key)                  # ships with the code: loads in <1 s instead of building (~1 min on Render free)
    if pre is not None:
        _VIS.update(key=key, items=pre)
        return pre
    items = []
    for f in files:
        try:
            rec = json.loads(f.read_text(encoding="utf-8"))
            img = KNOWN / rec.get("image", "")
            if not img.is_file():
                continue
            im = _trim(ImageOps.grayscale(Image.open(img)))
            a0, f0 = _gray_arr(im, _VW), _fine_arr(im, _FW)
            items.append({"id": rec["id"], "fig": "-fig" in rec["id"], "aspect": im.size[0] / im.size[1], "arr0": a0,
                          "fine8": (f0 * 255 + 0.5).astype("uint8"),   # 8-bit to keep memory low (Render free = 512 MB)
                          "arr": _pad(a0, 0.08)})
        except Exception as e:
            log.info("visual cache skip %s: %s", f.name, e)
    _VIS.update(key=key, items=items)
    return items


VIS_FILE = pathlib.Path(__file__).parent / "vis_cache.npz"


def _load_prebuilt(n_files: int):
    try:
        import numpy as np  # pyrefly: ignore
        if not VIS_FILE.is_file():
            return None
        z = np.load(VIS_FILE, allow_pickle=False)
        meta = json.loads(str(z["meta"]))
        if meta.get("n_files") != n_files:
            return None
        items = []
        for i, m in enumerate(meta["items"]):
            a0 = z[f"a{i}"].astype(np.float32) / 255.0
            items.append({"id": m["id"], "fig": m["fig"], "aspect": m["aspect"], "arr0": a0, "fine8": z[f"f{i}"], "arr": _pad(a0, 0.08)})
        return items
    except Exception as e:
        log.info("prebuilt visual cache not used: %s", e)
        return None


def _vis_cache_build():
    global VIS_FILE
    keep, VIS_FILE = VIS_FILE, pathlib.Path("/nonexistent")
    try:
        return _vis_cache()
    finally:
        VIS_FILE = keep


def save_prebuilt():
    """Build the visual index once and save it next to the code (run: python -c "import understand; understand.save_prebuilt()")."""
    import numpy as np  # pyrefly: ignore
    _VIS.clear()
    items = _vis_cache_build()
    d = {}
    for i, it in enumerate(items):
        d[f"a{i}"] = (it["arr0"] * 255 + 0.5).astype("uint8"); d[f"f{i}"] = it["fine8"]
    meta = {"n_files": len(list(KNOWN.glob("*.json"))), "items": [{"id": it["id"], "fig": it["fig"], "aspect": it["aspect"]} for it in items]}
    np.savez_compressed(VIS_FILE, meta=np.array(json.dumps(meta)), **d)
    return len(items)


def warm_visual_cache():
    try:
        _vis_cache()
    except Exception as e:
        log.info("visual cache not built: %s", e)


def _pad(a, frac):
    """Surround a page with its own background colour so screenshots with extra margin still fit inside it."""
    import numpy as np  # pyrefly: ignore
    p = int(round(frac * a.shape[1]))
    return np.pad(a, p, mode="constant", constant_values=float(np.median(a)))


def _ncc_whole(a, b):
    import numpy as np  # pyrefly: ignore
    a = a - a.mean(); b = b - b.mean()
    d = float(np.sqrt((a * a).sum() * (b * b).sum()))
    return float((a * b).sum() / d) if d > 1e-6 else 0.0


def _ncc_search(page, q):
    """Best normalised cross-correlation of q anywhere inside page: (score, y, x)."""
    import numpy as np  # pyrefly: ignore
    H, W = page.shape; h, w = q.shape
    if h > H or w > W or h < 6 or w < 6:
        return 0.0, 0, 0
    qz = q - q.mean(); qn = float(np.sqrt((qz * qz).sum()))
    if qn < 1e-6:
        return 0.0, 0, 0
    num = np.fft.irfft2(np.fft.rfft2(page) * np.conj(np.fft.rfft2(qz, s=page.shape)), s=page.shape)[: H - h + 1, : W - w + 1]
    ii = np.pad(page, ((1, 0), (1, 0))).cumsum(0).cumsum(1); ii2 = np.pad(page * page, ((1, 0), (1, 0))).cumsum(0).cumsum(1)
    win = lambda S: S[h:, w:] - S[:-h, w:] - S[h:, :-w] + S[:-h, :-w]
    s1, s2 = win(ii)[: H - h + 1, : W - w + 1], win(ii2)[: H - h + 1, : W - w + 1]
    var = np.maximum(s2 - s1 * s1 / (h * w), 0.0025 * h * w)   # ignore near-blank windows (std < 0.05)
    m = np.clip(num / (np.sqrt(var) * qn), -1, 1)
    k = int(m.argmax()); y, x = divmod(k, m.shape[1])
    return float(m[y, x]), y, x


def match_visual(data: bytes) -> tuple[dict | None, float]:
    """Find a prepared page from a screenshot that may be cropped, scaled or re-framed.
    Coarse search at 96 px wide, then the best candidates are verified at 288 px, where text detail must agree."""
    try:
        import numpy as np  # pyrefly: ignore
        from PIL import Image, ImageFilter, ImageOps  # pyrefly: ignore
    except Exception:
        return None, 0.0
    try:
        im = _trim(ImageOps.grayscale(Image.open(io.BytesIO(data))))
    except Exception:
        return None, 0.0
    asp = im.size[0] / im.size[1]
    cands = []                                   # (coarse score, item, fine region or None)
    items = _vis_cache()
    for it in items:                             # 1) the screenshot IS a prepared figure or page
        if abs(it["aspect"] - asp) / asp < 0.18:
            qa = np.asarray(im.resize((it["arr0"].shape[1], it["arr0"].shape[0])), dtype=np.float32) / 255.0
            cands.append((_ncc_whole(qa, it["arr0"]), it, None))
    for it in items:                             # 2) the screenshot is part of a prepared full page
        if it["fig"]:
            continue
        best = (0.0, None)
        for f in (1.08, 1.0, 0.92, 0.85, 0.78, 0.7, 0.62, 0.55, 0.48, 0.4):
            q = _gray_arr(im, max(8, round(_VW * f)))
            sc, y, x = _ncc_search(it["arr"], q)
            if sc > best[0]:
                best = (sc, (y, x, q.shape[0], q.shape[1]))
        if best[1]:
            cands.append((best[0], it, best[1]))
    cands.sort(key=lambda c: -c[0])
    final_id, final = None, 0.0
    scored: list = []
    for sc, it, reg in cands[:10]:
        if sc < 0.35:
            break
        f0 = it["fine8"].astype(np.float32) / 255.0              # expand only the few candidates we compare
        it = {**it, "fine0": f0, "fine": _pad(f0, 0.08)}
        r = _FW / _VW
        if reg is None:
            H, W = it["fine0"].shape
            qf = np.asarray(im.resize((W, H), Image.BILINEAR).filter(ImageFilter.GaussianBlur(1.6)), dtype=np.float32) / 255.0
            m = max(4, int(0.03 * W))
            fs = _ncc_search(it["fine0"], qf[m:-m, m:-m])[0]
        else:
            y, x, h, w = reg
            H, W = it["fine"].shape
            pad = int(0.07 * max(h, w) * r) + 9
            y0, x0 = max(0, int(y * r) - pad), max(0, int(x * r) - pad)
            win = it["fine"][y0: min(H, int((y + h) * r) + pad), x0: min(W, int((x + w) * r) + pad)]
            fs = 0.0
            for k in (0.94, 0.97, 1.0, 1.03, 1.06):      # refine the scale the coarse search only bracketed
                qf = _fine_arr(im, max(8, round(w * r * k)))
                if qf.shape[0] <= win.shape[0] and qf.shape[1] <= win.shape[1]:
                    fs = max(fs, _ncc_search(win, qf)[0])
        scored.append((fs, it["id"], round(sc, 3)))
        if fs > final:
            final_id, final = it["id"], fs
    scored.sort(reverse=True)
    _VIS["last"] = scored
    if not scored:
        return None, 0.0
    fs, fid, csc = scored[0]
    runner = next((x[0] for x in scored[1:] if x[1].split("-fig")[0] != fid.split("-fig")[0]), 0.0)
    ok = fs >= 0.95 or (fs >= 0.72 and fs - csc >= 0.15) or (fs >= 0.85 and fs - runner >= 0.04)
    if not ok:
        return None, fs
    final_id, final = fid, fs
    return json.loads((KNOWN / f"{final_id}.json").read_text(encoding="utf-8")), final


# ------------------------------------------------------------------ cleaning
def _guess_model(text: str) -> str | None:
    t = text.lower()
    for k, words in MODEL_WORDS.items():
        if any(w in t for w in words):
            return k
    return None


def _guess_scene(text: str) -> str | None:
    t = text.lower()
    best, n = None, 0
    for k, words in SCENE_WORDS.items():
        hits = sum(w in t for w in words)
        if hits > n:
            best, n = k, hits
    return best


def clean(r: dict) -> dict:
    """Make the result safe for the UI whatever the model returned."""
    r = dict(r)
    r.setdefault("title", "Textbook page")
    r.setdefault("summary", "")
    r["key_points"] = [str(k) for k in (r.get("key_points") or []) if str(k).strip()][:10]
    fc = r.get("flowchart") or {}
    nodes = [n for n in (fc.get("nodes") or []) if n.get("id") and n.get("label")]
    ids = {n["id"] for n in nodes}
    edges = [e for e in (fc.get("edges") or []) if e.get("from") in ids and e.get("to") in ids]
    r["flowchart"] = {"title": fc.get("title", ""), "nodes": nodes, "edges": edges}
    diags = []
    for d in r.get("diagrams") or []:
        text = " ".join([d.get("caption", ""), d.get("description", "")] + [l.get("name", "") for l in d.get("labels") or []])
        model = d.get("model") if d.get("model") in MODELS else _guess_model(text)
        allowed = SCENES.get(model or "", [])
        scene = d.get("scene") if d.get("scene") in allowed else (_guess_scene(text) if model == "physics" else (allowed[1] if allowed else None))
        box = d.get("box_2d")
        diags.append({**d, "model": model, "scene": scene if allowed else None,
                      "box_2d": box if isinstance(box, list) and len(box) == 4 else None,
                      "labels": [l for l in d.get("labels") or [] if l.get("name")]})
    r["diagrams"] = diags
    ct = r.get("content_type")
    if ct not in ("text", "diagram", "both"):
        ct = "both" if diags and r["key_points"] else "diagram" if diags else "text"
    if ct == "text" and diags:
        ct = "both"
    r["content_type"] = ct
    return r


# ------------------------------------------------------------------ main entry
def analyse(data: bytes, mime: str) -> dict:
    fp = fingerprint(data)
    page, d = match_known(fp)
    score = 1 - d
    if not page:                      # screenshot cropped or framed differently: search inside the prepared pages
        page, score = match_visual(data)
    if page:
        res = clean(page["result"])
        res.update(source="known", known_id=page["id"], known_name=page.get("name", page["id"]), match=round(score, 3))
        return res
    if not llm.enabled():
        raise RuntimeError("This page is not one of the prepared pages, and no Gemini API key is set. "
                           "Add GEMINI_API_KEY to backend/.env to analyse new pages.")
    raw = llm.generate_json(PROMPT, [llm.file_part(data, mime)])
    res = clean(raw)
    # a partial screenshot of a prepared page: use the checked result for that page
    page, sim = match_by_content(res)
    if page:
        out = clean(page["result"])
        out.update(source="known", known_id=page["id"], known_name=page.get("name", page["id"]), match=round(sim, 3))
        return out
    res.update(source="gemini", model_used=llm.MODEL)
    return res


def _words(r: dict) -> set[str]:
    text = " ".join([r.get("title", "")] + r.get("key_points", []) + [d.get("caption", "") for d in r.get("diagrams", [])])
    return {w for w in re.findall(r"[a-z0-9]+", text.lower()) if len(w) > 3}


def match_by_content(res: dict) -> tuple[dict | None, float]:
    mine, best, best_s = _words(res), None, 0.0
    for p in known_pages():
        theirs = _words(p["result"])
        if mine and theirs:
            s = len(mine & theirs) / len(mine | theirs)
            if s > best_s:
                best, best_s = p, s
    return (best, best_s) if best_s >= 0.3 else (None, best_s)


def save_known(page_id: str, name: str, data: bytes, result: dict, image_ext: str = ".png") -> dict:
    """Store a prepared page (used by tools/add_known_page.py)."""
    KNOWN.mkdir(exist_ok=True)
    rec = {"id": page_id, "name": name, "fingerprint": fingerprint(data), "image": page_id + image_ext, "result": clean(result)}
    (KNOWN / (page_id + image_ext)).write_bytes(data)
    (KNOWN / (page_id + ".json")).write_text(json.dumps(rec, ensure_ascii=False, indent=1), encoding="utf-8")
    return rec


def slug(s: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")[:40] or "page"


# ------------------------------------------------------------------ whole chapters (PDF)
CHAPTERS = pathlib.Path(__file__).parent / "known_chapters"

CHAPTER_PROMPT = """You are helping a school student with a textbook chapter (PDF). For EVERY page, in order,
analyse it exactly as described below, then give a chapter-level summary, key points and flowchart.
""" + PROMPT.split("Return JSON only:")[0] + """
Return JSON only:
{"title": str, "subject": str, "summary": str, "key_points": [str],
 "flowchart": {"title": str, "nodes": [...], "edges": [...]},
 "pages": [ {same fields as for one page: title, content_type, summary, key_points, flowchart, diagrams} ]}"""


def _pdf_text_sig(data: bytes) -> str:
    try:
        from pypdf import PdfReader  # pyrefly: ignore
        r = PdfReader(io.BytesIO(data))
        t = " ".join((p.extract_text() or "") for p in r.pages[:3])
    except Exception:
        return ""
    return " ".join(re.findall(r"[a-z]{4,}", t.lower())[:400])


def pdf_fingerprint(data: bytes) -> dict:
    return {"sha": hashlib.sha256(data).hexdigest(), "text": _pdf_text_sig(data)}


def known_chapters() -> list[dict]:
    if not CHAPTERS.exists():
        return []
    out = []
    for f in sorted(CHAPTERS.glob("*/chapter.json")):
        try:
            out.append(json.loads(f.read_text(encoding="utf-8")))
        except Exception as e:
            log.warning("bad chapter %s: %s", f, e)
    return out


def match_chapter(fp: dict) -> dict | None:
    best, best_s = None, 0.0
    mine = set(fp.get("text", "").split())
    for ch in known_chapters():
        kfp = ch.get("fingerprint", {})
        if kfp.get("sha") == fp["sha"]:
            return ch
        theirs = set(kfp.get("text", "").split())
        if mine and theirs:
            s = len(mine & theirs) / len(mine | theirs)
            if s > best_s:
                best, best_s = ch, s
    return best if best_s >= 0.6 else None


def _clean_chapter(ch: dict) -> dict:
    ch = dict(ch)
    ch["pages"] = [clean(p) for p in ch.get("pages", [])]
    fc = clean({"flowchart": ch.get("flowchart")})["flowchart"]
    ch["flowchart"] = fc
    ch["key_points"] = [str(k) for k in ch.get("key_points") or []]
    return ch


def _known_chapter_out(ch: dict) -> dict:
    out = _clean_chapter(ch)
    out.pop("fingerprint", None)
    out["source"] = "known"
    for i, p in enumerate(out["pages"]):
        p["image"] = f"/api/chapters/{out['id']}/pages/{i + 1}/image"
    return out


def chapter_from_pages(pages: list[str]) -> dict | None:
    """An earlier upload (we keep its page text, not the file): find its prepared chapter by text."""
    sig = " ".join(re.findall(r"[a-z]{4,}", " ".join(pages[:3]).lower())[:400])
    ch = match_chapter({"sha": "", "text": sig})
    return _known_chapter_out(ch) if ch else None


def analyse_pdf(data: bytes) -> dict:
    fp = pdf_fingerprint(data)
    ch = match_chapter(fp)
    if ch:
        return _known_chapter_out(ch)
    if not llm.enabled():
        raise RuntimeError("This PDF is not one of the prepared chapters, and no Gemini API key is set. "
                           "Add GEMINI_API_KEY to backend/.env to analyse new PDFs.")
    raw = llm.generate_json(CHAPTER_PROMPT, [llm.file_part(data, "application/pdf")])
    out = _clean_chapter(raw)
    out.update(source="gemini", id="", name=out.get("title", "Chapter"))
    return out


def save_chapter(chapter: dict, pdf: bytes, page_images: list[bytes]) -> pathlib.Path:
    """Store a prepared chapter: chapter.json + page images (used by tools/add_known_chapter.py)."""
    d = CHAPTERS / chapter["id"]
    d.mkdir(parents=True, exist_ok=True)
    chapter = {**_clean_chapter(chapter), "fingerprint": pdf_fingerprint(pdf)}
    for i, img in enumerate(page_images):
        try:  # store pages as JPEG to keep the project small
            from PIL import Image  # pyrefly: ignore
            Image.open(io.BytesIO(img)).convert("RGB").save(d / f"page-{i + 1:02d}.jpg", quality=80)
        except Exception:
            (d / f"page-{i + 1:02d}.png").write_bytes(img)
    (d / "chapter.json").write_text(json.dumps(chapter, ensure_ascii=False, indent=1), encoding="utf-8")
    return d
