"""Tiny JSON-file storage. Good enough for a hackathon demo."""
import json
import re
import time
import uuid
from math import log
from pathlib import Path

DATA = Path(__file__).parent / "data"
DOCS = DATA / "docs"
DOCS.mkdir(parents=True, exist_ok=True)
PROGRESS = DATA / "progress.json"


# ---------- documents ----------
def save_doc(name: str, pages: list[str], ocr_used: bool) -> dict:
    doc = {
        "id": uuid.uuid4().hex[:8],
        "name": name,
        "pages": pages,
        "ocr_used": ocr_used,
        "created": time.time(),
    }
    DOCS.mkdir(parents=True, exist_ok=True)
    (DOCS / f"{doc['id']}.json").write_text(json.dumps(doc))
    return doc


def get_doc(doc_id: str) -> dict | None:
    p = DOCS / f"{doc_id}.json"
    return json.loads(p.read_text()) if p.exists() else None


def list_docs() -> list[dict]:
    out = []
    for p in sorted(DOCS.glob("*.json"), key=lambda p: p.stat().st_mtime, reverse=True):
        d = json.loads(p.read_text())
        out.append({"id": d["id"], "name": d["name"], "num_pages": len(d["pages"]), "ocr_used": d["ocr_used"]})
    return out


# ---------- uploaded page images (so they can be listed by subject and practised later)
HISTORY = DATA / "history.json"


def add_image(entry: dict) -> None:
    """Remember an uploaded page image (newest first; the same page is kept once)."""
    try:
        items = json.loads(HISTORY.read_text()) if HISTORY.exists() else []
    except Exception:
        items = []
    key = entry.get("known_id") or entry.get("title")
    items = [e for e in items if (e.get("known_id") or e.get("title")) != key]
    items.insert(0, {**entry, "time": time.time()})
    HISTORY.write_text(json.dumps(items[:300]))


def list_images() -> list[dict]:
    try:
        return json.loads(HISTORY.read_text()) if HISTORY.exists() else []
    except Exception:
        return []


# ---------- retrieval (BM25 over pages, no embeddings needed) ----------
_STOP = set("the a an of to and or in on for is are was were be by with as at from that this it its which what how why".split())


def _tok(s: str) -> list[str]:
    return [w for w in re.findall(r"[a-z0-9]+", s.lower()) if w not in _STOP and len(w) > 1]


def search_pages(doc: dict, query: str, k: int = 3) -> list[dict]:
    pages = [_tok(t) for t in doc["pages"]]
    q = _tok(query)
    if not q or not pages:
        return []
    n = len(pages)
    avg = sum(len(p) for p in pages) / n or 1
    df = {w: sum(1 for p in pages if w in p) for w in set(q)}
    scores = []
    for i, p in enumerate(pages):
        s = 0.0
        for w in q:
            tf = p.count(w)
            if not tf:
                continue
            idf = log(1 + (n - df[w] + 0.5) / (df[w] + 0.5))
            s += idf * tf * 2.2 / (tf + 1.2 * (0.25 + 0.75 * len(p) / avg))
        scores.append((s, i))
    scores.sort(reverse=True)
    hits = []
    for s, i in scores[:k]:
        if s <= 0:
            continue
        hits.append({"page": i + 1, "score": round(s, 2), "snippet": _snippet(doc["pages"][i], q)})
    return hits


def _snippet(text: str, q: list[str], width: int = 220) -> str:
    low = text.lower()
    pos = min((low.find(w) for w in q if low.find(w) >= 0), default=0)
    start = max(0, pos - 60)
    return (("…" if start else "") + text[start:start + width].replace("\n", " ").strip() + "…")


# ---------- progress ----------
def _load_progress() -> dict:
    return json.loads(PROGRESS.read_text()) if PROGRESS.exists() else {"attempts": []}


def record_attempt(topic: str, concept: str, correct: bool, score: float, gap: str | None):
    data = _load_progress()
    data["attempts"].append({
        "t": time.time(), "topic": topic, "concept": concept,
        "correct": correct, "score": score, "gap": gap,
    })
    PROGRESS.write_text(json.dumps(data))


def progress_summary() -> dict:
    attempts = _load_progress()["attempts"]
    by: dict[str, dict] = {}
    for a in attempts:
        c = by.setdefault(a["concept"], {"concept": a["concept"], "topic": a["topic"], "attempts": 0, "correct": 0, "score_sum": 0.0, "last_gap": None})
        c["attempts"] += 1
        c["correct"] += int(a["correct"])
        c["score_sum"] += a["score"]
        if not a["correct"] and a.get("gap"):
            c["last_gap"] = a["gap"]
    concepts = []
    for c in by.values():
        c["mastery"] = round(100 * c.pop("score_sum") / c["attempts"])
        concepts.append(c)
    concepts.sort(key=lambda c: c["mastery"])
    rec = None
    weak = [c for c in concepts if c["mastery"] < 70]
    if weak:
        w = weak[0]
        rec = f"Revise “{w['concept']}” next (mastery {w['mastery']}%)." + (f" Gap noticed: {w['last_gap']}" if w["last_gap"] else "")
    elif concepts:
        rec = "Strong on everything practised so far. Try a new section or harder ‘why’ questions."
    return {"total_attempts": len(attempts), "concepts": concepts, "recommendation": rec}
