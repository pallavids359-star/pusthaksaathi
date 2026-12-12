"""PusthakSaathi API — run with:  uvicorn main:app --reload --port 8000"""
import io
import logging

from fastapi import FastAPI, File, Form, HTTPException, UploadFile  # pyrefly: ignore
from fastapi.middleware.cors import CORSMiddleware  # pyrefly: ignore
from pydantic import BaseModel  # pyrefly: ignore

import layout
import understand
import scan_extra
import llm
import mock
import store

logging.basicConfig(level=logging.INFO)
log = logging.getLogger("pusthaksaathi")
app = FastAPI(title="PusthakSaathi API")


@app.on_event("startup")
def _warm():
    import threading
    threading.Thread(target=understand.warm_visual_cache, daemon=True).start()
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])

# keywords -> 3D model in the explorer
MODEL_WORDS = {
    "physics": ("current electricity", "electric current", "ohm's law", "ohm’s law", "resistivity", "kirchhoff", "wheatstone",
                "drift velocity", "drift speed", "electromotive", "internal resistance", "potential difference", "galvanometer"),
    "heart": ("heart", "atrium", "atria", "ventricle", "aorta", "cardiac", "circulat", "vena cava"),
    "lungs": ("lung", "respirat", "bronch", "trachea", "alveol", "breath"),
    "digestive": ("digest", "stomach", "intestin", "oesophag", "esophag", "liver", "alimentary", "nutrition"),
    "kidneys": ("kidney", "nephron", "excret", "urin", "renal", "bladder"),
    "brain": ("brain", "cerebr", "cerebell", "neuron", "nervous", "medulla"),
    "eye": ("eye", "retina", "cornea", "lens", "pupil", "iris", "vision"),
    "skeleton": ("skeleton", "bone", "skull", "vertebra", "femur", "joint", "locomotion"),
    "molecules": ("molecule", "compound", "benzene", "hydrocarbon", "ester", "functional group", "structural formula", "carbon compound"),
}


def model_for(text: str):
    t = text.lower()
    for key, words in MODEL_WORDS.items():
        if any(w in t for w in words):
            return key
    return None


@app.get("/api/health")
def health():
    return {"ok": True, "gemini": llm.enabled(), "model": llm.MODEL, "fallbacks": llm.FALLBACK_MODELS}


# ---------------------------------------------------------------- 1. UPLOAD
def _pdf_pages(data: bytes) -> list[str]:
    from pypdf import PdfReader  # pyrefly: ignore
    return [(p.extract_text() or "").strip() for p in PdfReader(io.BytesIO(data)).pages]


PAGE_MARK = "=====PAGE BREAK====="


def _ocr(data: bytes, mime: str) -> list[str]:
    """Scanned PDF or photo of a page -> text per page, via Gemini (plain text: robust for long pages)."""
    text = llm.generate_text(
        "You are an OCR engine for school textbooks. Transcribe ALL text exactly as printed, in reading order: "
        "headings, paragraphs, and every figure label and figure caption. Do not summarise or add anything. "
        f"If there are several pages, put a line containing only {PAGE_MARK} between pages.",
        [llm.file_part(data, mime)],
        temperature=0,
    )
    pages = [p.strip() for p in text.split(PAGE_MARK)]
    return [p for p in pages if p]


@app.post("/api/documents")
async def upload_document(file: UploadFile = File(...)):
    data = await file.read()
    mime = file.content_type or ""
    name = file.filename or "upload"
    ocr_used = False
    is_img = mime.startswith("image/") or name.lower().endswith((".png", ".jpg", ".jpeg", ".webp"))
    if is_img and not mime.startswith("image/"):
        mime = "image/png" if name.lower().endswith(".png") else "image/jpeg"
    try:
        if mime == "application/pdf" or name.lower().endswith(".pdf"):
            pages = _pdf_pages(data)
            # little or no text layer => scanned PDF => OCR
            if sum(len(p) for p in pages) < 50 * max(1, len(pages)) and llm.enabled():
                pages, ocr_used = _ocr(data, "application/pdf"), True
        elif is_img:
            if not llm.enabled():
                raise HTTPException(400, "Photo OCR needs GEMINI_API_KEY. Upload a text PDF instead.")
            pages, ocr_used = _ocr(data, mime), True
        else:
            raise HTTPException(400, "Upload a PDF or an image.")
    except HTTPException:
        raise
    except Exception as e:  # show the real reason in the app instead of "Internal Server Error"
        log.exception("upload failed")
        raise HTTPException(502, f"Could not read this file with AI: {type(e).__name__}: {str(e)[:300]}")
    if not any(pages):
        raise HTTPException(422, "No text found in this file.")
    doc = store.save_doc(name, pages, ocr_used)
    return {"id": doc["id"], "name": name, "num_pages": len(pages), "ocr_used": ocr_used}


@app.get("/api/documents")
def documents():
    return store.list_docs()


# ---------------------------------------------------------------- uploads grouped by subject (Textbook list + Practise)
SUBJECTS = ["Physics", "Chemistry", "Mathematics", "Biology"]
_SUBJ_WORDS = {
    "Physics": ("current", "voltage", "resistance", "magnet", "torque", "velocity", "force", "momentum", "electric", "newton", "joule", "rotation"),
    "Chemistry": ("atom", "molecule", "reaction", "acid", "electron", "orbital", "compound", "aldehyde", "ketone", "bond", "mole"),
    "Mathematics": ("function", "relation", "trigonometric", "equation", "theorem", "integral", "matrix", "sin", "cos", "set"),
    "Biology": ("cell", "kidney", "nephron", "plant", "organ", "tissue", "blood", "excretory", "species", "gene"),
}


def _subject(*texts: str) -> str:
    t = " ".join(x or "" for x in texts).lower()
    for s in SUBJECTS:
        if s.lower()[:4] in t[:120]:          # an explicit subject name first ("Physics", "Mathematics" …)
            return s
    scores = {s: sum(t.count(w) for w in ws) for s, ws in _SUBJ_WORDS.items()}
    best = max(scores, key=scores.get)
    return best if scores[best] > 0 else "Other"


def _remember_image(name, known_id, title, subject, chapter):
    try:
        if title:
            store.add_image({"kind": "image", "name": name or "page image", "known_id": known_id, "title": title,
                             "subject": _subject(subject, chapter, title), "chapter": chapter})
    except Exception as e:
        log.info("history not saved: %s", e)


@app.get("/api/library")
def library():
    """Every upload, split by subject: PDFs (recognised by their chapter) and page images."""
    out = {s: [] for s in SUBJECTS + ["Other"]}
    seen = set()
    for d in store.list_docs():
        if (d["name"], d["num_pages"]) in seen:
            continue
        seen.add((d["name"], d["num_pages"]))
        doc = store.get_doc(d["id"]) or {"pages": []}
        ch = understand.chapter_from_pages(doc["pages"]) if doc["pages"] else None
        subj = _subject(ch.get("subject", ""), ch.get("name", "")) if ch else _subject(d["name"], " ".join(doc["pages"][:3]))
        out[subj].append({"kind": "pdf", "id": d["id"], "doc_id": d["id"], "name": d["name"], "pages": d["num_pages"],
                          "title": ch["title"] if ch else d["name"], "chapter": ch["name"] if ch else "",
                          "topic": ch["name"] if ch else d["name"], "prepared": bool(ch)})
    for e in store.list_images():
        chap = (e.get("chapter") or "").split(" · ")[0]
        out[e.get("subject") if e.get("subject") in out else "Other"].append({
            "kind": "image", "id": e.get("known_id") or e["title"], "known_id": e.get("known_id"), "name": e.get("name", "page image"),
            "title": e["title"], "chapter": chap, "topic": f"{e['title']} — {chap}" if chap else e["title"], "prepared": bool(e.get("known_id"))})
    return out


@app.get("/api/documents/{doc_id}/chapter")
def document_chapter(doc_id: str):
    """Reopen an earlier upload: its whole prepared chapter (key points, flowcharts, 3D diagrams)."""
    doc = store.get_doc(doc_id)
    if not doc:
        raise HTTPException(404, "This upload is no longer stored. Upload the file again.")
    ch = understand.chapter_from_pages(doc["pages"])
    if not ch:
        raise HTTPException(404, f"{doc['name']} is not one of the prepared chapters. You can still ask questions about it below.")
    return ch


@app.get("/api/documents/{doc_id}/pages/{page}")
def page(doc_id: str, page: int):
    doc = store.get_doc(doc_id)
    if not doc or not (1 <= page <= len(doc["pages"])):
        raise HTTPException(404, "Not found")
    return {"page": page, "num_pages": len(doc["pages"]), "text": doc["pages"][page - 1]}


# ---------------------------------------------------------------- 2. TEXTBOOK Q&A (grounded, page-cited)
class AskIn(BaseModel):
    doc_id: str
    question: str


@app.post("/api/ask")
def ask(body: AskIn):
    doc = store.get_doc(body.doc_id)
    if not doc:
        raise HTTPException(404, "Document not found")
    hits = store.search_pages(doc, body.question, k=3)
    citations = [{"page": h["page"], "snippet": h["snippet"]} for h in hits]
    if not llm.enabled():
        return {**mock.ask(body.question, hits), "citations": citations, "mock": True}
    context = "\n\n".join(f"[PAGE {h['page']}]\n{doc['pages'][h['page'] - 1][:4000]}" for h in hits) or "(no matching pages)"
    try:
        out = llm.generate_json(
            "You are PusthakSaathi, a friendly tutor for school students. Answer ONLY using the textbook pages below. "
            "If the pages don't contain the answer, say so honestly and give a short general hint. "
            "Explain simply, in 3-6 sentences, and mention page numbers like (p. 82).\n\n"
            f"TEXTBOOK PAGES:\n{context}\n\nSTUDENT QUESTION: {body.question}\n\n"
            'Return JSON: {"answer": string, "pages": [int], "key_concept": string}'
        )
    except Exception as e:  # never break the demo
        log.exception(e)
        return {**mock.ask(body.question, hits), "citations": citations, "mock": True}
    return {**out, "citations": citations}


def _scan_result(page: dict) -> dict:
    """Scan view of a prepared page: only its figures — each one cut out, explained and linked to 3D.
    (The Textbook view gives the page's text: summary, key points, flowchart.)"""
    import re as _re
    r = understand.clean(page["result"])
    diags = r["diagrams"]
    kps = r["key_points"]

    def look_for(d: dict) -> list[str]:
        """Key points of the page that talk about this very figure (Fig 5.6(a) → points mentioning 5.6 / (a))."""
        cap = d.get("caption", "")
        m = _re.search(r"(\d+\.\d+)\s*(\([a-z]+\))?", cap)
        if m:
            num, sub = m.group(1), m.group(2)
            hits = [k for k in kps if num in k]
            exact = [k for k in hits if sub and sub in k]
            if exact or hits:
                return (exact or hits)[:4]
        words = {w for w in _re.findall(r"[a-z]{5,}", cap.lower())} - {"figure", "diagram", "example", "table"}
        return [k for k in kps if sum(w in k.lower() for w in words) >= 2][:3]

    figs = []
    for d in diags:
        figs.append({"caption": d.get("caption", ""), "description": d.get("description", ""), "box_2d": d.get("box_2d"),
                     "labels": d.get("labels", []), "model": d.get("model"), "scene": d.get("scene"), "look_for": look_for(d),
                     "extra": scan_extra.extra_for(d.get("model"), d.get("scene"))})
    if not figs:   # a text-only page: nothing to scan
        return {"title": r["title"], "topic": r["title"], "summary": "No diagram was found in this image — it is a text page. "
                "Use Textbook to get its key points and flowchart.", "labels": [], "diagrams": [], "key_concepts": [],
                "common_misconceptions": [], "model_key": None, "scene": None, "image": f"/api/known-pages/{page['id']}/image", "page_title": r["title"]}
    n = len(figs)
    title = figs[0]["caption"] if n == 1 else f"{n} diagrams found"
    summary = (figs[0]["description"] if n == 1 else
               "This image contains " + "; ".join(f["caption"] for f in figs) + ".")
    labels = [{"name": f["caption"], "description": f["description"], "box_2d": f["box_2d"]} for f in figs]
    if n == 1 and figs[0]["box_2d"] == [0, 0, 1000, 1000]:
        labels = [{k: v for k, v in l.items() if k != "box_2d"} for l in labels]
    first = next((f for f in figs if f.get("model")), None)
    return {"title": title, "topic": r["title"], "summary": summary, "labels": labels, "diagrams": figs,
            "key_concepts": [], "common_misconceptions": [], "model_key": first["model"] if first else None,
            "scene": first.get("scene") if first else None, "image": f"/api/known-pages/{page['id']}/image",
            "page_title": r["title"], "chapter": r.get("chapter", "")}


# ---------------------------------------------------------------- 3. IMAGE-TO-INTELLIGENCE
@app.post("/api/analyze-image")
async def analyze_image(file: UploadFile = File(...), doc_id: str = Form("")):
    data = await file.read()
    mime = file.content_type or "image/png"
    result = None
    # a prepared page: describe it from its checked result (instant, works offline)
    page, _ = understand.match_known(understand.fingerprint(data))
    if not page:
        page, _ = understand.match_visual(data)
    if page:
        result = _scan_result(page)
        _remember_image(file.filename, page["id"], page["result"].get("title", ""), page["result"].get("subject", ""), page["result"].get("chapter", ""))
    elif llm.enabled():
        try:
            result = llm.generate_json(
                "You are analysing a school textbook diagram or photo for a student. Focus ONLY on the picture: "
                "what it shows, its labelled parts and how to read it — not on any surrounding text.\n"
                "1. Read every visible label (OCR).\n"
                "2. Detect each labelled part and give its bounding box as box_2d = [ymin, xmin, ymax, xmax] normalised 0-1000.\n"
                "3. Explain each part in one simple sentence.\n"
                "Return JSON: {\"title\": str, \"topic\": str, \"summary\": str (3-4 sentences), "
                "\"labels\": [{\"name\": str, \"description\": str, \"box_2d\": [int,int,int,int]}], "
                "\"key_concepts\": [str], \"common_misconceptions\": [str]}",
                [llm.file_part(data, mime)],
            )
        except Exception as e:
            log.exception(e)
    if result is None:
        if not llm.enabled():
            raise HTTPException(503, "This image is not one of the prepared pages and no Gemini API key is set. "
                                     "Add GEMINI_API_KEY to backend/.env to describe new images.")
        raise HTTPException(502, "Gemini could not describe this image. Please try again.")

    if "model_key" not in result:
        result["model_key"] = model_for(result.get("topic", "") + " " + result.get("title", ""))

    # link to textbook pages
    result["textbook_links"] = []
    doc = store.get_doc(doc_id) if doc_id else None
    if doc:
        query = " ".join([result.get("topic", "")] + [l["name"] for l in result.get("labels", [])])
        result["textbook_links"] = store.search_pages(doc, query, k=3)
    return result


# ---------------------------------------------------------------- 3a. UNDERSTAND A SCREENSHOT
@app.post("/api/understand")
async def understand_page(file: UploadFile = File(...), doc_id: str = Form("")):
    """Text -> key points + flowchart; diagram -> 3D model; both -> all of it."""
    data = await file.read()
    mime = file.content_type or "image/png"
    if not mime.startswith("image/"):
        raise HTTPException(400, "Upload a screenshot or photo (PNG/JPG).")
    try:
        res = understand.analyse(data, mime)
    except RuntimeError as e:
        raise HTTPException(503, str(e))
    except Exception as e:
        log.exception("understand failed")
        raise HTTPException(502, f"Could not analyse the image: {e}")
    _remember_image(file.filename, res.get("known_id"), res.get("title", ""), res.get("subject", ""), res.get("chapter", ""))
    res["textbook_links"] = []
    doc = store.get_doc(doc_id) if doc_id else None
    if doc:
        query = " ".join([res.get("title", "")] + res.get("key_points", [])[:3])
        res["textbook_links"] = store.search_pages(doc, query, k=3)
    return res


@app.post("/api/understand-pdf")
async def understand_pdf(file: UploadFile = File(...)):
    """A whole chapter PDF -> chapter summary + key points + flowchart, and the same for every page."""
    data = await file.read()
    try:
        return understand.analyse_pdf(data)
    except RuntimeError as e:
        raise HTTPException(503, str(e))
    except Exception as e:
        log.exception("pdf understand failed")
        raise HTTPException(502, f"Could not analyse the PDF: {e}")


@app.get("/api/chapters/{chapter_id}/pages/{n}/image")
def chapter_page_image(chapter_id: str, n: int):
    from fastapi.responses import FileResponse  # pyrefly: ignore
    d = understand.CHAPTERS / understand.slug(chapter_id)
    f = next((d / f"page-{n:02d}{ext}" for ext in (".jpg", ".png") if (d / f"page-{n:02d}{ext}").exists()), d / "missing")
    if not f.exists():
        raise HTTPException(404, "No such page")
    return FileResponse(f)


@app.get("/api/known-pages")
def known_pages():
    return [{"id": p["id"], "name": p.get("name", p["id"]), "title": p["result"].get("title", ""),
             "content_type": p["result"].get("content_type", "")} for p in understand.known_pages()]


@app.get("/api/known-pages/{page_id}/image")
def known_page_image(page_id: str):
    from fastapi.responses import FileResponse  # pyrefly: ignore
    p = next((p for p in understand.known_pages() if p["id"] == page_id), None)
    if not p or not (understand.KNOWN / p["image"]).exists():
        raise HTTPException(404, "No such page")
    return FileResponse(understand.KNOWN / p["image"])


# ---------------------------------------------------------------- 3b. PAGE STRUCTURE (DocLayNet labels)
@app.post("/api/layout")
async def page_layout(file: UploadFile = File(...)):
    data = await file.read()
    mime = file.content_type or "image/png"
    if not mime.startswith("image/"):
        raise HTTPException(400, "Upload a photo or screenshot of a textbook page (PNG/JPG).")
    try:
        return layout.analyse(data, mime)
    except RuntimeError as e:
        raise HTTPException(503, str(e))
    except Exception as e:
        log.exception("layout failed")
        raise HTTPException(502, f"Could not analyse this page: {type(e).__name__}: {str(e)[:300]}")


# ---------------------------------------------------------------- 4. ADAPTIVE ASSESSMENT
class QuizIn(BaseModel):
    topic: str
    doc_id: str = ""
    count: int = 5
    focus: str = ""  # e.g. a weak concept from progress


@app.post("/api/quiz")
def quiz(body: QuizIn):
    doc = store.get_doc(body.doc_id) if body.doc_id else None
    hits = store.search_pages(doc, body.topic + " " + body.focus, k=2) if doc else []
    if not llm.enabled():
        return {"questions": mock.quiz(body.topic, body.count, body.focus), "mock": True}
    context = "\n\n".join(f"[PAGE {h['page']}]\n{doc['pages'][h['page'] - 1][:4000]}" for h in hits)
    try:
        out = llm.generate_json(
            f"Create {body.count} questions for a school student on the topic: {body.topic}.\n"
            + (f"Focus more on the weak concept: {body.focus}.\n" if body.focus else "")
            + ("Base them on these textbook pages:\n" + context + "\n" if context else "")
            + "Mix types: mostly 'mcq' (4 options), at least one 'short' and one 'why' (reasoning) question.\n"
            'Return JSON: {"questions": [{"id": "q1", "type": "mcq"|"short"|"why", "question": str, '
            '"options": [str] (mcq only), "answer": str, "concept": str (short concept name), '
            '"explanation": str, "page": int|null}]}',
            temperature=0.7,
        )
        return out
    except Exception as e:
        log.exception(e)
        return {"questions": mock.quiz(body.topic, body.count, body.focus), "mock": True}


class EvalIn(BaseModel):
    topic: str
    question: dict
    answer: str
    reasoning: str = ""


@app.post("/api/evaluate")
def evaluate(body: EvalIn):
    q = body.question
    res = None
    if q.get("type") == "mcq":
        ok = body.answer.strip().lower() == str(q.get("answer", "")).strip().lower()
        if ok or not llm.enabled():
            res = mock.evaluate(q, body.answer)
    if res is None and llm.enabled():
        try:
            res = llm.generate_json(
                "You are grading a school student's answer. Be kind, specific and short.\n"
                f"QUESTION: {q.get('question')}\nANSWER KEY: {q.get('answer')}\nCONCEPT: {q.get('concept')}\n"
                f"STUDENT ANSWER: {body.answer}\nSTUDENT REASONING: {body.reasoning or '(none)'}\n\n"
                "Say what they got right, then the exact mistake, then what to revisit. "
                "If the topic is the human heart, you may suggest replaying the 3D blood-flow animation.\n"
                'Return JSON: {"correct": bool, "score": number 0-1, "feedback": str (2-3 sentences), '
                '"gap": str|null (the specific misconception), '
                '"next_step": {"action": "retry"|"revisit_page"|"replay_model", "label": str}}'
            )
        except Exception as e:
            log.exception(e)
    if res is None:
        res = mock.evaluate(q, body.answer)
    if q.get("page"):
        res.setdefault("next_step", {})["page"] = q["page"]
    store.record_attempt(body.topic, q.get("concept", body.topic), bool(res["correct"]), float(res["score"]), res.get("gap"))
    return res


# ---------------------------------------------------------------- 5. PERSONAL LEARNING INTELLIGENCE
@app.get("/api/progress")
def progress():
    return store.progress_summary()
