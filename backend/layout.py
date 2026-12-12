"""Page layout understanding with the DocLayNet label set.

DocLayNet (CDLA-Permissive 1.0) defines 11 classes. PusthakSaathi maps them to the
8 things a student cares about on a textbook page.

Engines (picked automatically):
  1. "yolo"   - a YOLO model already trained on DocLayNet (fast, offline). Used when the
                `ultralytics` package is installed and a weights file is found
                (LAYOUT_MODEL in .env, default backend/models/yolo-doclaynet.pt).
  2. "gemini" - Gemini returns DocLayNet-labelled boxes and the text inside each box.
When both are available, YOLO finds the boxes and Gemini (if enabled) reads the text.
"""
import io
import os
import re

import llm

DOCLAYNET = ["Caption", "Footnote", "Formula", "List-item", "Page-footer", "Page-header",
             "Picture", "Section-header", "Table", "Text", "Title"]

# DocLayNet label -> what PusthakSaathi shows
KIND = {
    "Title": "chapter_heading", "Section-header": "subheading", "Text": "paragraph", "List-item": "paragraph",
    "Table": "table", "Formula": "equation", "Picture": "figure", "Caption": "caption",
    "Page-footer": "page_furniture", "Page-header": "page_furniture", "Footnote": "footnote",
}
KIND_LABEL = {
    "chapter_heading": "Chapter heading", "subheading": "Subheading", "paragraph": "Paragraph", "table": "Table",
    "equation": "Equation", "figure": "Figure", "caption": "Caption", "page_number": "Page number",
    "page_furniture": "Header / footer", "footnote": "Footnote",
}

_ALIASES = {re.sub(r"[^a-z]", "", c.lower()): c for c in DOCLAYNET}
_ALIASES.update({"picture": "Picture", "figure": "Picture", "image": "Picture", "equation": "Formula",
                 "heading": "Section-header", "subheading": "Section-header", "paragraph": "Text",
                 "pagenumber": "Page-footer", "header": "Page-header", "footer": "Page-footer", "list": "List-item"})


def norm_label(s: str) -> str:
    return _ALIASES.get(re.sub(r"[^a-z]", "", (s or "").lower()), "Text")


# ------------------------------------------------------------------ YOLO (optional, offline)
_yolo = None
_yolo_err = None


def yolo_model():
    """Load a DocLayNet-trained YOLO model once, if available."""
    global _yolo, _yolo_err
    if _yolo is not None or _yolo_err is not None:
        return _yolo
    path = os.getenv("LAYOUT_MODEL", os.path.join(os.path.dirname(__file__), "models", "yolo-doclaynet.pt"))
    try:
        if not os.path.exists(path):
            raise FileNotFoundError(path)
        from ultralytics import YOLO  # pyrefly: ignore  # pip install ultralytics
        _yolo = YOLO(path)
    except Exception as e:  # not installed / no weights -> use Gemini
        _yolo_err = f"{type(e).__name__}: {e}"
    return _yolo


def yolo_detect(data: bytes, conf: float = 0.25) -> list[dict]:
    from PIL import Image  # pyrefly: ignore
    img = Image.open(io.BytesIO(data)).convert("RGB")
    W, H = img.size
    res = yolo_model()(img, conf=conf, verbose=False)[0]
    names = res.names
    out = []
    for b in res.boxes:
        x1, y1, x2, y2 = [float(v) for v in b.xyxy[0]]
        out.append({"label": norm_label(names[int(b.cls[0])]), "conf": round(float(b.conf[0]), 3),
                    "box_2d": [round(1000 * y1 / H), round(1000 * x1 / W), round(1000 * y2 / H), round(1000 * x2 / W)], "text": ""})
    return out


# ------------------------------------------------------------------ Gemini
PROMPT = (
    "You are a document layout analyser for school textbook pages. Find EVERY layout element on the page "
    "and label it with exactly one DocLayNet class:\n"
    "Title (chapter title), Section-header (any heading or subheading, e.g. '15.3.1 Human Circulatory System'), "
    "Text (paragraph), List-item, Table, Formula (equation), Picture (figure, diagram, photo; the WHOLE figure including its labels), "
    "Caption (e.g. 'Figure 15.2 Section of a human heart'), Footnote, Page-header, Page-footer (includes page numbers).\n"
    "Give each element a tight bounding box box_2d = [ymin, xmin, ymax, xmax] normalised to 0-1000, and its text "
    "(first 300 characters; for Picture give a 1-line description; for Formula write it in plain text). "
    "List elements in reading order. Ignore watermarks.\n"
    'Return JSON: {"elements": [{"label": str, "box_2d": [int,int,int,int], "text": str}]}'
)


def gemini_layout(data: bytes, mime: str) -> list[dict]:
    out = llm.generate_json(PROMPT, [llm.file_part(data, mime)], temperature=0)
    els = out.get("elements", out if isinstance(out, list) else [])
    regions = []
    for e in els:
        b = e.get("box_2d") or []
        if len(b) != 4:
            continue
        b = [max(0, min(1000, int(v))) for v in b]
        if b[2] <= b[0] or b[3] <= b[1]:
            continue
        regions.append({"label": norm_label(e.get("label", "")), "box_2d": b, "text": str(e.get("text", ""))[:600], "conf": None})
    return regions


def gemini_read_text(data: bytes, mime: str, regions: list[dict]) -> None:
    """Fill in text for YOLO boxes using one Gemini call."""
    if not regions:
        return
    listing = "\n".join(f"{i}: {r['label']} at box_2d {r['box_2d']}" for i, r in enumerate(regions))
    out = llm.generate_json(
        "For each numbered region of this page (box_2d = [ymin, xmin, ymax, xmax] on a 0-1000 scale), transcribe the text inside "
        "(first 300 characters; for a Picture give a 1-line description).\n" + listing +
        '\nReturn JSON: {"texts": {"0": str, "1": str, ...}}', [llm.file_part(data, mime)], temperature=0)
    texts = out.get("texts", {})
    for i, r in enumerate(regions):
        r["text"] = str(texts.get(str(i), ""))[:600]


# ------------------------------------------------------------------ offline engine (no model, no key)
def _known_figures(data: bytes) -> tuple[list[dict], dict | None]:
    """Figures of a prepared page (exact boxes, captions and descriptions), if this image is one."""
    try:
        import understand
        page, _ = understand.match_known(understand.fingerprint(data))
        if not page:                                   # a re-saved copy: use the visual match, but only for a whole page
            page, _ = understand.match_visual(data)
            if page and "-fig" in page["id"]:
                return [], None
            if page:
                from PIL import Image  # pyrefly: ignore
                a = Image.open(io.BytesIO(data)); b = Image.open(understand.KNOWN / page["image"])
                if abs(a.size[0] / a.size[1] - b.size[0] / b.size[1]) > 0.03:
                    return [], page["result"]
        if not page:
            return [], None
        r = page["result"]
        return [d for d in r.get("diagrams", []) if d.get("box_2d") and d["box_2d"] != [0, 0, 1000, 1000]], r
    except Exception:
        return [], None


def offline_layout(data: bytes) -> tuple[list[dict], dict | None]:
    """Recursive XY-cut on the page image: whitespace gaps split the page into columns and blocks, which are then
    labelled with DocLayNet classes from their position, size and line structure."""
    import numpy as np  # pyrefly: ignore
    from PIL import Image  # pyrefly: ignore
    im = Image.open(io.BytesIO(data)).convert("L")
    W0, H0 = im.size
    sc = 1000 / max(W0, H0)
    im = im.resize((max(1, int(W0 * sc)), max(1, int(H0 * sc))))
    a = np.asarray(im, dtype=np.uint8)
    H, W = a.shape
    ink = a < 150                                   # dark text/lines; light watermarks and tints are ignored
    figs, page = _known_figures(data)
    regions: list[dict] = []
    for d in figs:                                  # known figures: exact boxes, removed from the text search
        y0, x0, y1, x1 = d["box_2d"]
        is_table = (d.get("caption", "").lower().startswith("table"))
        regions.append({"label": "Table" if is_table else "Picture", "box_2d": [y0, x0, y1, x1], "text": d.get("description") or d.get("caption", ""),
                        "conf": None, "_cap": d.get("caption", ""), "known_caption": d.get("caption", "")})
        ink[int(y0 * H / 1000):int(y1 * H / 1000), int(x0 * W / 1000):int(x1 * W / 1000)] = False

    leaves: list[tuple[int, int, int, int]] = []

    def gaps(profile, min_gap):
        runs, start = [], None
        for i, v in enumerate(profile):
            if v and start is None:
                start = i
            if not v and start is not None:
                runs.append((start, i)); start = None
        if start is not None:
            runs.append((start, len(profile)))
        merged = []
        for r in runs:                               # join runs separated by less than min_gap
            if merged and r[0] - merged[-1][1] < min_gap:
                merged[-1] = (merged[-1][0], r[1])
            else:
                merged.append(r)
        return merged

    def cut(y0, y1, x0, x1, depth=0):
        sub = ink[y0:y1, x0:x1]
        rows, cols = sub.sum(1) > 0, sub.sum(0) > 0
        if not rows.any():
            return
        ys, xs = np.where(rows)[0], np.where(cols)[0]
        y0, y1, x0, x1 = y0 + ys[0], y0 + ys[-1] + 1, x0 + xs[0], x0 + xs[-1] + 1
        if depth > 6:
            leaves.append((y0, y1, x0, x1)); return
        sub = ink[y0:y1, x0:x1]
        hb = gaps(sub.sum(1) > 0, max(7, int(0.0085 * H)))    # paragraph-sized horizontal gaps
        if len(hb) > 1:
            for a0, a1 in hb:
                cut(y0 + a0, y0 + a1, x0, x1, depth + 1)
            return
        vb = gaps(sub.sum(0) > 1, max(16, int(0.022 * W)))     # column gutters
        vb = [b for b in vb if b[1] - b[0] > 6]
        if len(vb) > 1:
            for b0, b1 in vb:
                cut(y0, y1, x0 + b0, x0 + b1, depth + 1)
            return
        leaves.append((y0, y1, x0, x1))

    cut(0, H, 0, W)
    # drop crop marks in the corners
    leaves = [L for L in leaves if not ((L[1] - L[0]) < 30 and (L[3] - L[2]) < 30 and (L[0] < 40 or L[1] > H - 40) and (L[2] < 40 or L[3] > W - 40))]
    # merge fragments of one line (equations split at wide spaces) back together
    leaves.sort(key=lambda L: (L[0], L[2]))
    merged: list[list[int]] = []
    for L in leaves:
        m = next((M for M in merged if min(M[1], L[1]) - max(M[0], L[0]) > 0.6 * min(M[1] - M[0], L[1] - L[0])
                  and (L[1] - L[0]) < 40 and (M[1] - M[0]) < 40 and -10 < L[2] - M[3] < 0.2 * W), None)
        if m:
            m[0], m[1], m[2], m[3] = min(m[0], L[0]), max(m[1], L[1]), min(m[2], L[2]), max(m[3], L[3]); m.append(1)
        else:
            merged.append([*L])
    frag = {tuple(M[:4]) for M in merged if len(M) > 4}
    leaves = [tuple(M[:4]) for M in merged]
    # line height statistics
    def line_runs(y0, y1, x0, x1):
        sub = ink[y0:y1, x0:x1]
        keep = sub.mean(0) < 0.6                     # ignore solid vertical bars (shaded example boxes)
        sub = sub[:, keep] if keep.any() else sub
        rows = (sub.sum(1) > 0) & (sub.mean(1) < 0.6)   # and full-width rules
        return gaps(rows, 2)
    heights = [r1 - r0 for (y0, y1, x0, x1) in leaves for r0, r1 in line_runs(y0, y1, x0, x1) if r1 - r0 > 3]
    lh = float(np.median(heights)) if heights else 12.0
    dens = [ink[y0:y1, x0:x1].mean() for (y0, y1, x0, x1) in leaves if (y1 - y0) < 2.2 * lh and (x1 - x0) > 60]
    md = float(np.median(dens)) if dens else 0.1
    pics = [r["box_2d"] for r in regions if r["label"] in ("Picture", "Table")]
    text_lefts = sorted(L[2] for L in leaves if (L[1] - L[0]) > 3 * lh)
    col_left = text_lefts[len(text_lefts) // 4] if text_lefts else int(0.1 * W)
    for (y0, y1, x0, x1) in leaves:
        h, w = y1 - y0, x1 - x0
        if h < 4 or w < 6 or (h * w < 120):
            continue                                 # specks and stray marks
        box = [round(1000 * y0 / H), round(1000 * x0 / W), round(1000 * y1 / H), round(1000 * x1 / W)]
        runs = line_runs(y0, y1, x0, x1)
        nlines = len(runs)
        tall = max((r1 - r0 for r0, r1 in runs), default=h)
        density = ink[y0:y1, x0:x1].mean()
        label = "Text"
        near_pic = next((p for p in pics if min(p[3], box[3]) - max(p[1], box[1]) > 0.5 * (box[3] - box[1]) and (0 <= box[0] - p[2] < 25 or 0 <= p[0] - box[2] < 20)), None)
        if box[2] < 150 and nlines <= 3:
            label = "Page-header"
        elif box[0] > 905 and nlines <= 2:
            label = "Page-footer"
        elif tall > 3.2 * lh and h > 8 * lh and w > 0.12 * W and nlines <= max(3, h / (4 * lh)):
            label = "Picture"                        # big shapes with few text lines
        elif near_pic is not None and nlines <= 4 and not figs:   # known figure boxes already include their captions
            label = "Caption"
        elif nlines <= 2 and tall > 1.55 * lh:
            label = "Title" if box[0] < 350 else "Section-header"
        elif nlines <= 2 and ((y0, y1, x0, x1) in frag or x0 - col_left > 0.05 * W) and w < 0.7 * W and h < 3 * lh:
            label = "Formula"                        # an indented line broken by wide spaces: an equation
        elif nlines == 1 and density > 1.3 * md and w < 0.75 * W:
            label = "Section-header"                 # one bold line
        regions.append({"label": label, "box_2d": box, "text": "", "conf": None})
    # captions of known figures: use the known caption text for the caption block
    for r in regions:
        if r["label"] == "Caption":
            fig = next((f for f in regions if f.get("_cap") and min(f["box_2d"][3], r["box_2d"][3]) - max(f["box_2d"][1], r["box_2d"][1]) > 0
                        and abs(r["box_2d"][0] - f["box_2d"][2]) < 60), None)
            if fig:
                r["text"] = fig["_cap"]
    for r in regions:
        r.pop("_cap", None)
    if page and page.get("title"):
        h1 = next((r for r in sorted(regions, key=lambda r: r["box_2d"][0]) if r["label"] in ("Title", "Section-header") and not r["text"]), None)
        if h1:
            h1["text"] = page["title"]
    return regions, page


# ------------------------------------------------------------------ post-processing
def reading_order(regions: list[dict]) -> list[dict]:
    """Top-to-bottom. On two-column pages, full-width elements (titles, wide figures) split the page
    into bands, and inside each band the left column is read before the right column."""
    def full(r):
        return (r["box_2d"][3] - r["box_2d"][1]) > 600
    narrow = [r for r in regions if not full(r)]
    two_cols = any(r["box_2d"][3] < 520 for r in narrow) and any(r["box_2d"][1] > 480 for r in narrow)
    if not two_cols:
        return sorted(regions, key=lambda r: (r["box_2d"][0], r["box_2d"][1]))
    col = lambda r: 0 if (r["box_2d"][1] + r["box_2d"][3]) / 2 < 500 else 1
    out, band = [], []
    for r in sorted(regions, key=lambda r: r["box_2d"][0]):
        if full(r):
            out += sorted(band, key=lambda b: (col(b), b["box_2d"][0])); band = []
            out.append(r)
        else:
            band.append(r)
    return out + sorted(band, key=lambda b: (col(b), b["box_2d"][0]))


def _gap(a, b):
    """Vertical gap between two boxes (0 if they overlap vertically)."""
    return max(0, max(a[0], b[0]) - min(a[2], b[2]))


def link_captions(regions: list[dict]) -> list[dict]:
    """Attach each caption to the nearest figure/table above or below it that overlaps horizontally."""
    items = []
    targets = [r for r in regions if r["label"] in ("Picture", "Table")]
    for t in targets:
        t["caption_id"] = None
    for c in [r for r in regions if r["label"] == "Caption"]:
        best, bd = None, 1e9
        for t in targets:
            overlap = min(c["box_2d"][3], t["box_2d"][3]) - max(c["box_2d"][1], t["box_2d"][1])
            d = _gap(c["box_2d"], t["box_2d"])
            if overlap > 0 and d < bd and d < 120:
                best, bd = t, d
        if best is not None and best.get("caption_id") is None:
            best["caption_id"] = c["id"]
    for t in targets:
        cap = next((r for r in regions if r["id"] == t.get("caption_id")), None)
        cap_text = cap["text"] if cap else t.get("known_caption", "")
        m = re.search(r"(Fig(?:ure)?|Table)\.?\s*([0-9]+(?:\.[0-9]+)*)", cap_text, re.I)
        items.append({"id": t["id"], "kind": KIND[t["label"]], "caption": cap_text,
                      "caption_id": cap["id"] if cap else None, "number": m.group(2) if m else None, "box_2d": t["box_2d"]})
    return items


def analyse(data: bytes, mime: str) -> dict:
    engine = None
    regions: list[dict] = []
    notes = []
    if yolo_model() is not None:
        regions = yolo_detect(data); engine = "yolo-doclaynet"
        if llm.enabled():
            try:
                gemini_read_text(data, mime, regions); engine += " + gemini-text"
            except Exception as e:
                notes.append(f"text reading failed: {e}")
    elif llm.enabled():
        regions = gemini_layout(data, mime); engine = "gemini"
    else:
        regions, known = offline_layout(data); engine = "pusthaksaathi-offline (XY-cut)"
        notes.append("Offline layout: blocks found from the page image. " + ("Figure boxes and captions come from the prepared page. " if known else "")
                     + "Reading the text inside each block needs a Gemini key.")

    regions = reading_order(regions)
    for i, r in enumerate(regions):
        r["id"] = i
        r["kind"] = KIND.get(r["label"], "paragraph")
        # a header/footer that is just a number is the page number
        if r["label"] in ("Page-footer", "Page-header") and re.fullmatch(r"\s*\d{1,4}\s*", r["text"] or ""):
            r["kind"] = "page_number"
    figures = link_captions(regions)
    heads = [r for r in regions if r["kind"] in ("chapter_heading", "subheading")]
    outline = [{"id": r["id"], "level": 1 if r["kind"] == "chapter_heading" else 2,
                "text": r["text"] or f"{KIND_LABEL[r['kind']]} {k + 1} (text needs Gemini)"} for k, r in enumerate(heads)]
    page_no = next((r["text"].strip() for r in regions if r["kind"] == "page_number"), None)
    counts: dict[str, int] = {}
    for r in regions:
        counts[r["kind"]] = counts.get(r["kind"], 0) + 1
    return {"engine": engine, "regions": regions, "outline": outline, "figures": figures,
            "page_number": page_no, "counts": counts, "kind_labels": KIND_LABEL, "notes": notes,
            "yolo_status": None if _yolo is not None else _yolo_err}
