"""Prepare a whole chapter PDF for the demo.

    python tools/add_known_chapter.py chapter.pdf chapter.json page_images_folder

- chapter.json: the checked chapter result (summary, key points, flowchart and one entry per page)
- page_images_folder: one PNG per page in order (page-01.png, page-02.png, ...)

It stores the chapter in backend/known_chapters/<id>/ so uploading the same PDF shows the chapter
instantly (offline too). It also registers every page image as a known page (screenshots work),
and every figure as its own diagram-only page (Scan an image works on cropped figures).
"""
import io
import json
import pathlib
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent.parent / "backend"))
import understand  # pyrefly: ignore  # noqa: E402


def main(pdf: str, chapter_json: str, images: str):
    ch = json.loads(pathlib.Path(chapter_json).read_text(encoding="utf-8"))
    imgs = sorted(p for p in pathlib.Path(images).iterdir() if p.suffix.lower() in (".png", ".jpg", ".jpeg"))
    if len(imgs) != len(ch["pages"]):
        sys.exit(f"{len(imgs)} images but {len(ch['pages'])} pages in the JSON")
    data = [p.read_bytes() for p in imgs]
    d = understand.save_chapter(ch, pathlib.Path(pdf).read_bytes(), data)
    print("chapter saved:", d)
    from PIL import Image  # pyrefly: ignore
    for i, (page, img) in enumerate(zip(ch["pages"], data)):
        pid = f"{ch['id']}-p{i + 1:02d}"
        understand.save_known(pid, f"{ch['title']} p.{page.get('page_no', i + 1)}", img, page)
        for k, dg in enumerate(page.get("diagrams", [])):
            b = dg.get("box_2d")
            if not b:
                continue
            im = Image.open(io.BytesIO(img)).convert("RGB")
            W, H = im.size
            crop = im.crop((int(b[1] / 1000 * W), int(b[0] / 1000 * H), int(b[3] / 1000 * W), int(b[2] / 1000 * H)))
            buf = io.BytesIO(); crop.save(buf, "PNG")
            fig = {"title": dg["caption"], "subject": page.get("subject", ""), "chapter": page.get("chapter", ""), "content_type": "diagram",
                   "summary": dg.get("description", ""), "key_points": [f"{l['name']}: {l['description']}" for l in dg.get("labels", []) if l.get("description")][:6],
                   "flowchart": {"title": "", "nodes": [], "edges": []},
                   "diagrams": [{**dg, "box_2d": [0, 0, 1000, 1000]}]}
            understand.save_known(f"{pid}-fig{k + 1}", dg["caption"], buf.getvalue(), fig)
            print("  figure:", dg["caption"])
    print("pages registered:", len(data))


if __name__ == "__main__":
    if len(sys.argv) != 4:
        sys.exit(__doc__)
    main(*sys.argv[1:])
