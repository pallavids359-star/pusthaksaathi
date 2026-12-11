"""Prepare ("train") the pages used in the demo.

    python tools/add_known_page.py pages/                 # every image in a folder, analysed by Gemini
    python tools/add_known_page.py page7.png              # one page, analysed by Gemini
    python tools/add_known_page.py page7.png page7.json   # one page with a hand-checked result

Each page is saved to backend/known_pages/ (image + JSON). Open the JSON, fix any key point, flowchart
node or 3D model choice by hand, then run the command again with that JSON to re-save it.
A screenshot of a saved page is then recognised instantly, even with no internet or API key.
"""
import json
import pathlib
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent.parent / "backend"))
from dotenv import load_dotenv  # pyrefly: ignore  # noqa: E402

load_dotenv(pathlib.Path(__file__).resolve().parent.parent / "backend" / ".env")
import llm  # pyrefly: ignore  # noqa: E402
import understand  # pyrefly: ignore  # noqa: E402

IMG = {".png", ".jpg", ".jpeg", ".webp"}


def add(img: pathlib.Path, result_file: pathlib.Path | None = None):
    data = img.read_bytes()
    if result_file:
        result = json.loads(result_file.read_text(encoding="utf-8"))
        result = result.get("result", result)
    else:
        if not llm.enabled():
            sys.exit("Set GEMINI_API_KEY in backend/.env, or pass a result JSON.")
        mime = "image/png" if img.suffix.lower() == ".png" else "image/jpeg"
        result = llm.generate_json(understand.PROMPT, [llm.file_part(data, mime)])
    pid = understand.slug(img.stem)
    rec = understand.save_known(pid, img.stem, data, result, img.suffix.lower())
    r = rec["result"]
    print(f"✓ {pid}: {r['content_type']:8} {r['title'][:50]!r}  key points {len(r['key_points'])}, "
          f"flowchart nodes {len(r['flowchart']['nodes'])}, diagrams {[d.get('model') for d in r['diagrams']]}")


if __name__ == "__main__":
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    src = pathlib.Path(sys.argv[1])
    if src.is_dir():
        for f in sorted(src.iterdir()):
            if f.suffix.lower() in IMG:
                add(f)
    else:
        add(src, pathlib.Path(sys.argv[2]) if len(sys.argv) > 2 else None)
