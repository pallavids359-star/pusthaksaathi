"""Measure Pustak Sathi's page-structure engine against DocLayNet ground truth.

DocLayNet: human-annotated layout dataset (CDLA-Permissive 1.0), 11 classes, test split = 4,999 pages.
This script STREAMS a few pages from Hugging Face (no 40 GB download), sends each page image to
the running backend (POST /api/layout) and compares the boxes with the human labels.

usage (backend must be running):
  pip install datasets pillow requests
  python tools/eval_doclaynet.py --pages 30
  python tools/eval_doclaynet.py --pages 30 --category scientific_articles   # closest to textbooks
  python tools/eval_doclaynet.py --coco path/to/COCO/test.json --png path/to/PNG --pages 30  # local copy

Output: per-class precision / recall / F1 at IoU >= 0.5, plus the same for Pustak Sathi's 8 categories.
Results are saved to eval_results.md and eval_results.json for your slides.
"""
import argparse, io, json, time, sys, collections

CLASSES = {1: "Caption", 2: "Footnote", 3: "Formula", 4: "List-item", 5: "Page-footer", 6: "Page-header",
           7: "Picture", 8: "Section-header", 9: "Table", 10: "Text", 11: "Title"}
# DocLayNet class -> Pustak Sathi category (what the app shows students)
PUSTAK = {"Title": "Chapter heading", "Section-header": "Subheading", "Text": "Paragraph", "List-item": "Paragraph",
          "Table": "Table", "Formula": "Equation", "Picture": "Figure", "Caption": "Caption",
          "Page-footer": "Page number / header / footer", "Page-header": "Page number / header / footer", "Footnote": "Footnote"}


def iou(a, b):
    """Boxes as [x1, y1, x2, y2]."""
    ix = max(0, min(a[2], b[2]) - max(a[0], b[0])); iy = max(0, min(a[3], b[3]) - max(a[1], b[1]))
    inter = ix * iy
    u = (a[2] - a[0]) * (a[3] - a[1]) + (b[2] - b[0]) * (b[3] - b[1]) - inter
    return inter / u if u > 0 else 0.0


def match(gt, pred, thr=0.5, key=lambda c: c):
    """Greedy one-to-one matching per class. gt/pred: lists of (class, box). Returns per-class tp, fp, fn and IoUs."""
    stats = collections.defaultdict(lambda: {"tp": 0, "fp": 0, "fn": 0, "ious": []})
    for cls in {key(c) for c, _ in gt} | {key(c) for c, _ in pred}:
        g = [b for c, b in gt if key(c) == cls]; p = [b for c, b in pred if key(c) == cls]
        pairs = sorted(((iou(pb, gb), i, j) for i, pb in enumerate(p) for j, gb in enumerate(g)), reverse=True)
        used_p, used_g = set(), set()
        for v, i, j in pairs:
            if v < thr: break
            if i in used_p or j in used_g: continue
            used_p.add(i); used_g.add(j); stats[cls]["ious"].append(v)
        stats[cls]["tp"] += len(used_p); stats[cls]["fp"] += len(p) - len(used_p); stats[cls]["fn"] += len(g) - len(used_g)
    return stats


def merge(total, s):
    for k, v in s.items():
        for f in ("tp", "fp", "fn"): total[k][f] += v[f]
        total[k]["ious"] += v["ious"]


def table(total, title):
    rows = [f"### {title}", "", "| Class | Precision | Recall | F1 | Mean IoU | GT boxes |", "|---|---|---|---|---|---|"]
    TP = FP = FN = 0
    for k in sorted(total):
        v = total[k]; tp, fp, fn = v["tp"], v["fp"], v["fn"]; TP += tp; FP += fp; FN += fn
        p = tp / (tp + fp) if tp + fp else 0; r = tp / (tp + fn) if tp + fn else 0; f = 2 * p * r / (p + r) if p + r else 0
        mi = sum(v["ious"]) / len(v["ious"]) if v["ious"] else 0
        rows.append(f"| {k} | {p:.2f} | {r:.2f} | {f:.2f} | {mi:.2f} | {tp + fn} |")
    p = TP / (TP + FP) if TP + FP else 0; r = TP / (TP + FN) if TP + FN else 0; f = 2 * p * r / (p + r) if p + r else 0
    rows.append(f"| **All** | **{p:.2f}** | **{r:.2f}** | **{f:.2f}** | | {TP + FN} |")
    return "\n".join(rows), {"precision": p, "recall": r, "f1": f}


def pages_hf(n, category):
    from datasets import load_dataset
    ds = load_dataset("docling-project/DocLayNet-v1.2", split="test", streaming=True)
    ds = ds.remove_columns([c for c in ("pdf", "pdf_cells", "segmentation") if c in (ds.column_names or [])])
    got = 0
    for ex in ds:
        meta = ex.get("metadata") or {}
        if category and meta.get("doc_category") != category: continue
        gt = [(CLASSES[c], [x, y, x + w, y + h]) for c, (x, y, w, h) in zip(ex["category_id"], ex["bboxes"])]
        yield ex["image"], gt, meta.get("doc_category", "?")
        got += 1
        if got >= n: return


def pages_coco(coco_path, png_dir, n, category):
    from PIL import Image  # pyrefly: ignore
    coco = json.load(open(coco_path))
    by_img = collections.defaultdict(list)
    for a in coco["annotations"]: by_img[a["image_id"]].append(a)
    got = 0
    for im in coco["images"]:
        if category and im.get("doc_category") != category: continue
        gt = [(CLASSES[a["category_id"]], [a["bbox"][0], a["bbox"][1], a["bbox"][0] + a["bbox"][2], a["bbox"][1] + a["bbox"][3]]) for a in by_img[im["id"]]]
        yield Image.open(f"{png_dir}/{im['file_name']}"), gt, im.get("doc_category", "?")
        got += 1
        if got >= n: return


def predict(img, url):
    import requests
    buf = io.BytesIO(); img.convert("RGB").save(buf, format="PNG")
    r = requests.post(f"{url}/api/layout", files={"file": ("page.png", buf.getvalue(), "image/png")}, timeout=180)
    r.raise_for_status()
    res = r.json(); W, H = img.size
    return [(reg["label"], [reg["box_2d"][1] * W / 1000, reg["box_2d"][0] * H / 1000, reg["box_2d"][3] * W / 1000, reg["box_2d"][2] * H / 1000])
            for reg in res["regions"]], res.get("engine", "?")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--pages", type=int, default=20)
    ap.add_argument("--category", default="", help="financial_reports, scientific_articles, laws_and_regulations, government_tenders, manuals, patents")
    ap.add_argument("--url", default="http://localhost:8000")
    ap.add_argument("--delay", type=float, default=4.0, help="seconds between pages (free Gemini tier limits)")
    ap.add_argument("--coco", default=""); ap.add_argument("--png", default="")
    a = ap.parse_args()
    src = pages_coco(a.coco, a.png, a.pages, a.category) if a.coco else pages_hf(a.pages, a.category)
    t11 = collections.defaultdict(lambda: {"tp": 0, "fp": 0, "fn": 0, "ious": []}); t8 = collections.defaultdict(lambda: {"tp": 0, "fp": 0, "fn": 0, "ious": []})
    engine, done, cats = "?", 0, collections.Counter()
    for img, gt, cat in src:
        try:
            pred, engine = predict(img, a.url)
        except Exception as e:
            print(f"  page {done + 1}: failed ({e}); skipped"); time.sleep(a.delay); continue
        merge(t11, match(gt, pred)); merge(t8, match(gt, pred, key=lambda c: PUSTAK.get(c, c)))
        done += 1; cats[cat] += 1
        print(f"  page {done}/{a.pages} [{cat}] gt={len(gt)} pred={len(pred)}")
        time.sleep(a.delay)
    if not done: sys.exit("No pages evaluated.")
    m11, s11 = table(t11, "DocLayNet 11 classes (IoU >= 0.5)")
    m8, s8 = table(t8, "Pustak Sathi categories (IoU >= 0.5)")
    head = f"# Page-structure evaluation on DocLayNet test split\n\nEngine: **{engine}** · pages: **{done}** · document types: {dict(cats)}\n\n"
    md = head + m8 + "\n\n" + m11 + "\n\nDataset: DocLayNet (IBM / DS4SD), CDLA-Permissive 1.0.\n"
    open("eval_results.md", "w", encoding="utf-8").write(md)
    json.dump({"engine": engine, "pages": done, "pustak": s8, "doclaynet": s11}, open("eval_results.json", "w"), indent=1)
    print("\n" + md + "\nSaved eval_results.md and eval_results.json")


if __name__ == "__main__":
    main()
