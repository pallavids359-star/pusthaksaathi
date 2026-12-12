"""Thin wrapper around Google Gemini. Every call returns parsed JSON."""
import json
import os

from dotenv import load_dotenv  # pyrefly: ignore

load_dotenv()

MODEL = os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite").strip()
# tried in order if a model is retired or not available to this key (404)
FALLBACK_MODELS = [m for m in dict.fromkeys([MODEL, "gemini-3.5-flash-lite", "gemini-flash-latest", "gemini-flash-lite-latest"]) if m]
_client = None


def client():
    global _client
    key = os.getenv("GEMINI_API_KEY", "").strip()
    if not key:
        return None
    if _client is None:
        from google import genai  # pyrefly: ignore
        _client = genai.Client(api_key=key)
    return _client


def enabled() -> bool:
    return client() is not None


def file_part(data: bytes, mime: str):
    from google.genai import types  # pyrefly: ignore
    return types.Part.from_bytes(data=data, mime_type=mime)


def _call(prompt: str, parts: list | None, temperature: float, as_json: bool, retries: int = 2):
    """One Gemini call with a short retry for busy/quota errors."""
    import time
    from google.genai import types  # pyrefly: ignore
    cfg = types.GenerateContentConfig(temperature=temperature, **({"response_mime_type": "application/json"} if as_json else {}))
    global MODEL
    last = None
    for attempt in range(retries + 1):
        try:
            try:
                resp = client().models.generate_content(model=MODEL, contents=[*(parts or []), prompt], config=cfg)
            except Exception as e:
                if "404" not in str(e) and "NOT_FOUND" not in str(e):
                    raise
                resp = None
                for alt in FALLBACK_MODELS:  # model retired -> switch to the next one and remember it
                    if alt == MODEL:
                        continue
                    try:
                        resp = client().models.generate_content(model=alt, contents=[*(parts or []), prompt], config=cfg)
                        print(f"[pusthaksaathi] model '{MODEL}' unavailable, switched to '{alt}'")
                        MODEL = alt
                        break
                    except Exception as e2:
                        if "404" not in str(e2) and "NOT_FOUND" not in str(e2):
                            raise
                if resp is None:
                    raise
            text = (resp.text or "").strip()
            if not text:
                raise RuntimeError("Gemini returned an empty reply (the image may be blocked or unreadable).")
            return text
        except Exception as e:  # 429 quota / 503 busy -> wait and retry
            last = e
            msg = str(e)
            if attempt < retries and any(k in msg for k in ("429", "503", "UNAVAILABLE", "RESOURCE_EXHAUSTED", "overloaded")):
                time.sleep(2 * (attempt + 1))
                continue
            raise
    raise last or RuntimeError("Gemini request failed")


def generate_text(prompt: str, parts: list | None = None, temperature: float = 0.2) -> str:
    return _call(prompt, parts, temperature, as_json=False)


def generate_json(prompt: str, parts: list | None = None, temperature: float = 0.3) -> dict:
    text = _call(prompt, parts, temperature, as_json=True)
    if text.startswith("```"):
        text = text.strip("`").removeprefix("json").strip()
    try:
        return json.loads(text)
    except json.JSONDecodeError:
        # salvage the first {...} block if the model added extra words
        start, end = text.find("{"), text.rfind("}")
        if start >= 0 and end > start:
            return json.loads(text[start:end + 1])
        raise
