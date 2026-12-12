// In dev, Vite proxies /api to FastAPI. In production set VITE_API_URL to your backend URL.
// Live site (Vercel) talks to the Render backend; localhost uses the Vite proxy.
const LIVE_API = 'https://pusthaksaathi.onrender.com'
const ENV_API = String((import.meta as any).env?.VITE_API_URL ?? '').trim()
const onLocal = typeof location !== 'undefined' && /^(localhost|127\.0\.0\.1|\d+\.\d+\.\d+\.\d+)$/.test(location.hostname)
const BASE = (ENV_API || (onLocal ? '' : LIVE_API)).replace(/\/+$/, '')

/** Full URL for a backend path (works locally through the Vite proxy and on Vercel → Render). */
export const apiUrl = (p: string) => (p.startsWith('/api/') ? BASE + p : p)

/** Backend responses contain image links like "/api/chapters/…"; point them at the backend server. */
function withBase<T>(v: T): T {
  if (!BASE) return v
  if (typeof v === 'string') return apiUrl(v) as T
  if (Array.isArray(v)) return v.map(withBase) as T
  if (v && typeof v === 'object') { const o: any = {}; for (const [k, x] of Object.entries(v)) o[k] = withBase(x); return o }
  return v
}

async function req<T>(path: string, init?: RequestInit): Promise<T> {
  const r = await fetch(BASE + path, init)
  if (!r.ok) {
    let msg = r.statusText
    try { msg = (await r.json()).detail ?? msg } catch { /* ignore */ }
    throw new Error(msg)
  }
  return withBase(await r.json())
}
const json = (body: unknown): RequestInit => ({
  method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
})

export type Doc = { id: string; name: string; num_pages: number; ocr_used: boolean }
export type Citation = { page: number; snippet: string }
export type Label = { name: string; description: string; box_2d?: number[] }
export type ImageResult = {
  title: string; topic: string; summary: string; labels: Label[]
  key_concepts?: string[]; common_misconceptions?: string[]
  model_key: string | null; scene?: string | null; textbook_links: Citation[]; mock?: boolean
  /** Scan view of a recognised page: each figure on its own */
  diagrams?: { caption: string; description: string; box_2d: number[] | null; labels: Label[]; model: string | null; scene: string | null; look_for: string[]
    extra?: { about: string[]; world: string[]; fact: string; mistake: string; tip: string } | null }[]
  image?: string; page_title?: string; chapter?: string
}
export type FlowNode = { id: string; label: string; kind?: 'start' | 'step' | 'decision' | 'end' }
export type Flowchart = { title: string; nodes: FlowNode[]; edges: { from: string; to: string; label?: string }[] }
export type PageDiagram = { caption: string; description: string; box_2d: number[] | null; labels: Label[]; model: string | null; scene: string | null }
export type Understanding = {
  title: string; subject?: string; chapter?: string; content_type: 'text' | 'diagram' | 'both'; summary: string
  key_points: string[]; flowchart: Flowchart; diagrams: PageDiagram[]; textbook_links: Citation[]
  source: 'known' | 'gemini'; known_id?: string; known_name?: string; match?: number
}
export type Chapter = {
  id: string; name: string; title: string; subject?: string; summary: string; key_points: string[]; flowchart: Flowchart
  pages: (Understanding & { image?: string; page_no?: number })[]; source: 'known' | 'gemini'
}
export type LibItem = { kind: 'pdf' | 'image'; id: string; doc_id?: string; known_id?: string | null; name: string; title: string; chapter: string; topic: string; pages?: number; prepared: boolean }
export type LibraryBySubject = Record<'Physics' | 'Chemistry' | 'Mathematics' | 'Biology' | 'Other', LibItem[]>
export type KnownPage = { id: string; name: string; title: string; content_type: string }
export type Question = {
  id: string; type: 'mcq' | 'short' | 'why'; question: string; options?: string[]
  answer: string; concept: string; explanation?: string; page?: number | null
}
export type Evaluation = {
  correct: boolean; score: number; feedback: string; gap: string | null
  next_step: { action: 'retry' | 'revisit_page' | 'replay_model'; label: string; page?: number }
}
export type LayoutRegion = { id: number; label: string; kind: string; box_2d: number[]; text: string; conf: number | null }
export type LayoutResult = {
  engine: string; regions: LayoutRegion[]; outline: { id: number; level: number; text: string }[]
  figures: { id: number; kind: string; caption: string; caption_id: number | null; number: string | null }[]
  page_number: string | null; counts: Record<string, number>; kind_labels: Record<string, string>; notes: string[]
}
export type Progress = {
  total_attempts: number; recommendation: string | null
  concepts: { concept: string; topic: string; attempts: number; correct: number; mastery: number; last_gap: string | null }[]
}

export const api = {
  understand: (f: File | Blob, docId: string) => { const fd = new FormData(); fd.append('file', f); fd.append('doc_id', docId); return req<Understanding>('/api/understand', { method: 'POST', body: fd }) },
  docChapter: (id: string) => req<Chapter>(`/api/documents/${id}/chapter`),
  understandPdf: (f: File) => { const fd = new FormData(); fd.append('file', f); return req<Chapter>('/api/understand-pdf', { method: 'POST', body: fd }) },
  knownPages: () => req<KnownPage[]>('/api/known-pages'),
  health: () => req<{ gemini: boolean; model: string }>('/api/health'),
  docs: () => req<Doc[]>('/api/documents'),
  library: () => req<LibraryBySubject>('/api/library'),
  upload: (f: File) => { const fd = new FormData(); fd.append('file', f); return req<Doc>('/api/documents', { method: 'POST', body: fd }) },
  page: (id: string, n: number) => req<{ page: number; num_pages: number; text: string }>(`/api/documents/${id}/pages/${n}`),
  ask: (doc_id: string, question: string) => req<{ answer: string; pages: number[]; citations: Citation[]; mock?: boolean }>('/api/ask', json({ doc_id, question })),
  analyze: (f: File, doc_id: string) => { const fd = new FormData(); fd.append('file', f); fd.append('doc_id', doc_id); return req<ImageResult>('/api/analyze-image', { method: 'POST', body: fd }) },
  quiz: (topic: string, doc_id: string, focus = '') => req<{ questions: Question[]; mock?: boolean }>('/api/quiz', json({ topic, doc_id, focus, count: 5 })),
  evaluate: (topic: string, question: Question, answer: string, reasoning: string) => req<Evaluation>('/api/evaluate', json({ topic, question, answer, reasoning })),
  progress: () => req<Progress>('/api/progress'),
  layout: (f: File) => { const fd = new FormData(); fd.append('file', f); return req<LayoutResult>('/api/layout', { method: 'POST', body: fd }) },
}
