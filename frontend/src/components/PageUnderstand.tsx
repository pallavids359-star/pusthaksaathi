// Screenshot of a page → key points + flowchart (text), 3D view (diagram), or both.
import { ReactNode, useEffect, useRef, useState } from 'react'
import { api, Chapter, KnownPage, Understanding, PageDiagram, apiUrl } from '../api'
import Flowchart from './Flowchart'
import { printNotes } from './notes'
import type { Nav } from '../App'

const MODEL_NAME: Record<string, string> = {
  heart: '🫀 Heart', lungs: '🫁 Lungs', digestive: '🍽️ Digestive system', kidneys: '💧 Urinary system', brain: '🧠 Brain', excretory: '🫘 Kidney & nephron', atom: '⚛️ Structure of atom', carbonyl: '🧪 Aldehydes, ketones & acids', rotation: '🌀 Rotational motion', magnetism: '🧲 Magnetism and matter', maths: '📐 Mathematics',
  eye: '👁️ Eye', skeleton: '🦴 Skeleton', molecules: '⚗️ Molecules', physics: '⚡ Current Electricity',
}
const TYPE: Record<string, [string, string]> = {
  text: ['📝 Text only', 'Key points and a flowchart of the text.'],
  diagram: ['🖼️ Diagram only', 'Opening the diagram in 3D.'],
  both: ['📝 + 🖼️ Text and diagram', 'Key points and a flowchart of the text, plus the diagram in 3D.'],
}

type Props = {
  nav: Nav
  /** reopen an earlier upload's chapter; n changes on every click */
  openDoc?: { id: string; n: number }
  /** reopen an earlier page photo (a prepared page) */
  openKnown?: { id: string; n: number }
  accept?: string
  dropTitle?: ReactNode
  dropHint?: ReactNode
  onImage?: (f: File | Blob) => void      // also called for every analysed image (e.g. add it to the textbook)
  onOtherFile?: (f: File) => void         // non-image files (PDF) go here instead
  extraLeft?: ReactNode                   // shown under the upload box (e.g. textbook list)
  below?: ReactNode                       // shown at the very bottom of the left column (e.g. Ask your textbook)
  idle?: ReactNode                        // right column before any image is analysed
  showKnown?: boolean
}

export default function PageUnderstand({ nav, accept = 'image/*', dropTitle, dropHint, onImage, onOtherFile, extraLeft, below, idle, showKnown = false, openDoc, openKnown }: Props) {
  const [img, setImg] = useState('')
  const [res, setRes] = useState<Understanding | null>(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [known, setKnown] = useState<KnownPage[]>([])
  const [hot, setHot] = useState<number | null>(null)
  const [auto, setAuto] = useState<number | null>(null)
  const timer = useRef<number>()
  const root = useRef<HTMLDivElement>(null)
  const [chapter, setChapter] = useState<Chapter | null>(null)
  const [pi, setPi] = useState(0)
  const [pdfUrl, setPdfUrl] = useState('')

  useEffect(() => { api.knownPages().then(setKnown).catch(() => setKnown([])) }, [])
  // paste a screenshot straight in (Ctrl+V)
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      if (!root.current || root.current.offsetParent === null) return   // this tab is hidden
      const f = [...(e.clipboardData?.files ?? [])].find(f => f.type.startsWith('image/'))
      if (f) run(f)
    }
    window.addEventListener('paste', onPaste)
    return () => window.removeEventListener('paste', onPaste)
  }, [])
  useEffect(() => () => clearInterval(timer.current), [])
  // an earlier upload was picked from the list: reopen its whole chapter
  useEffect(() => {
    if (!openDoc) return
    clearInterval(timer.current); setAuto(null)
    setChapter(null); setRes(null); setImg(''); setErr(''); setPdfUrl(''); setBusy(true)
    api.docChapter(openDoc.id).then(ch => { setChapter(ch); setPi(0) }).catch((e: any) => setErr(e.message)).finally(() => setBusy(false))
  }, [openDoc?.n])
  useEffect(() => {
    if (!openKnown) return
    fetch(apiUrl(`/api/known-pages/${openKnown.id}/image`)).then(r => r.blob()).then(b => run(new File([b], 'page.jpg', { type: b.type || 'image/jpeg' }))).catch(() => {})
  }, [openKnown?.n])

  const open3D = (d: PageDiagram, r: Understanding) =>
    nav.go('explore', { model: d.model!, topic: d.caption || r.title, part: d.scene ?? undefined })

  async function run(f: File | Blob) {
    if (f instanceof File && !f.type.startsWith('image/')) {
      onOtherFile?.(f)
      if (f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf')) {
        setChapter(null); setRes(null); setImg(''); setErr(''); setBusy(true); setPdfUrl(URL.createObjectURL(f))
        try { const ch = await api.understandPdf(f); setChapter(ch); setPi(0) }
        catch (e: any) { setErr(e.message) } finally { setBusy(false) }
      }
      return
    }
    setChapter(null)
    onImage?.(f)
    clearInterval(timer.current); setAuto(null)
    setImg(URL.createObjectURL(f)); setRes(null); setErr(''); setBusy(true)
    try {
      const r = await api.understand(f, nav.doc?.id ?? '')
      setRes(r)
      if (r.source === 'known' && r.known_id) setImg(apiUrl(`/api/known-pages/${r.known_id}/image`))   // boxes line up exactly
      // diagram-only page: go straight to the 3D view (with a moment to cancel)
      const d = r.diagrams.find(d => d.model)
      if (r.content_type === 'diagram' && d) {
        let n = 3; setAuto(n)
        timer.current = window.setInterval(() => {
          n--; setAuto(n)
          if (n <= 0) { clearInterval(timer.current); open3D(d, r) }
        }, 1000)
      }
    } catch (e: any) { setErr(e.message) } finally { setBusy(false) }
  }
  async function runKnown(p: KnownPage) {
    const b = await fetch(apiUrl(`/api/known-pages/${p.id}/image`)).then(r => r.blob())
    run(b)
  }

  const resultPanel = (res: Understanding) => <>
          <div className="row gap wrap">
      <span className="pill on">{TYPE[res.content_type][0]}</span>
      {res.source === 'known' ? <span className="pill ok">✓ Found in your library</span> : <span className="pill">Analysed by Gemini</span>}
    </div>
    <h2>{res.title}</h2>
    {(res.subject || res.chapter) && <p className="muted">{[res.subject, res.chapter].filter(Boolean).join(' · ')}</p>}
    {res.summary && <p>{res.summary}</p>}

    {auto !== null && auto > 0 && <div className="note">🧊 Opening the 3D view in {auto}…
      <button onClick={() => { clearInterval(timer.current); setAuto(null) }}>Stay here</button></div>}

    {res.content_type !== 'diagram' && res.key_points.length > 0 && <>
      <h4>🔑 Key points</h4>
      <ol className="keypoints">{res.key_points.map((k, i) => <li key={i}>{k}</li>)}</ol>
    </>}
    {res.content_type === 'diagram' && res.key_points.length > 0 && <>
      <h4>About this diagram</h4>
      <ul className="keypoints">{res.key_points.map((k, i) => <li key={i}>{k}</li>)}</ul>
    </>}

    {res.diagrams.length > 0 && <>
      <h4>🖼️ {res.diagrams.length === 1 ? 'Diagram' : `Diagrams (${res.diagrams.length})`}</h4>
      {res.diagrams.map((d, i) => <div key={i} className={`diagcard ${hot === i ? 'hot' : ''}`} onMouseEnter={() => setHot(i)} onMouseLeave={() => setHot(null)}>
        <b>{d.caption || `Diagram ${i + 1}`}</b>
        {d.description && <p>{d.description}</p>}
        {d.labels.length > 0 && <div className="chips">{d.labels.map((l, j) => <span key={j} className="chip" title={l.description}>{l.name}</span>)}</div>}
        {d.model
          ? <button className="primary" onClick={() => { clearInterval(timer.current); open3D(d, res) }}>🧊 View diagram in 3D · {MODEL_NAME[d.model] ?? d.model}</button>
          : <p className="muted">No 3D model for this diagram yet (available: body organs, molecules, electric circuits).</p>}
      </div>)}
    </>}

    {res.content_type !== 'diagram' && res.flowchart.nodes.length > 0 && <>
      <h4>🔀 Flowchart{res.flowchart.title ? `: ${res.flowchart.title}` : ''}</h4>
      <Flowchart fc={res.flowchart} />
    </>}

    <div className="row gap wrap" style={{ marginTop: 14 }}>
      <button className="primary" onClick={() => printNotes({ title: res.title, subtitle: [res.subject, res.chapter?.split(' · ')[0]].filter(Boolean).join(' · '), pages: [{ ...res, image: (res as any).image ?? img }] })}>📄 Download notes (PDF)</button>
      <button onClick={() => nav.go('quiz', { topic: res.chapter ? `${res.title} — ${res.chapter.split(' · ')[0]}` : res.title })}>✍️ Quiz me on this page</button>
      {(res.textbook_links ?? []).map(c => <button key={c.page} className="chip" title={c.snippet} onClick={() => nav.go('library', { page: c.page })}>📄 Textbook p. {c.page}</button>)}
    </div>
  </>

  const boxes = res?.diagrams.flatMap((d, i) => d.box_2d ? [{ i, b: d.box_2d, name: d.caption || `Diagram ${i + 1}` }] : []) ?? []

  const drop = <label className={`drop ${chapter ? 'compact' : ''}`}>
    <input type="file" accept={accept} hidden onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) run(f) }} />
    📸 <b>{chapter ? 'Upload another page or PDF' : dropTitle ?? 'Upload a screenshot of a page'}</b>{!chapter && <small>{dropHint ?? 'or press Ctrl+V to paste one'}</small>}
  </label>

  if (chapter) {
    const pg = { ...chapter.pages[pi], source: chapter.source, textbook_links: [] } as Understanding & { image?: string; page_no?: number }
    const nDiag = chapter.pages.reduce((a, p) => a + p.diagrams.length, 0)
    const pboxes = pg.diagrams.flatMap((d, i) => d.box_2d ? [{ i, b: d.box_2d, name: d.caption || `Diagram ${i + 1}` }] : [])
    const icon = (t: string) => t === 'text' ? '📝' : t === 'diagram' ? '🖼️' : '📝🖼️'
    return <>
      <section className="card chapterhead">
        <div className="row between wrap">
          <div className="row gap wrap">
            <span className="pill on">📚 Whole chapter · {chapter.pages.length} pages · {nDiag} diagrams</span>
            {chapter.source === 'known' ? <span className="pill ok">✓ Found in your library</span> : <span className="pill">Analysed by Gemini</span>}
          </div>
          <div className="row gap">
            <button className="primary" onClick={() => printNotes({ title: chapter.title, subtitle: [chapter.subject, chapter.name].filter(Boolean).join(' · '), summary: chapter.summary, keyPoints: chapter.key_points, flowchart: chapter.flowchart, pages: chapter.pages })}>📄 Download chapter notes (PDF)</button>
            <button onClick={() => { setChapter(null); setPdfUrl('') }}>✕ Close chapter</button>
          </div>
        </div>
        <h2>{chapter.title}</h2>
        {chapter.summary && <p>{chapter.summary}</p>}
        <div className="grid2 chaptergrid">
          <div><h4>🔑 Chapter key points</h4><ol className="keypoints">{chapter.key_points.map((k, i) => <li key={i}>{k}</li>)}</ol></div>
          {chapter.flowchart.nodes.length > 0 && <div><h4>🔀 {chapter.flowchart.title || 'Chapter flowchart'}</h4><Flowchart fc={chapter.flowchart} /></div>}
        </div>
      </section>
      <div className="pagetabs">
        <span className="muted">Pages:</span>
        {chapter.pages.map((p, i) => <button key={i} className={pi === i ? 'on' : ''} onClick={() => { setPi(i); setHot(null) }} title={p.title}>
          {p.page_no ? `p. ${p.page_no}` : `Page ${i + 1}`} <small>{icon(p.content_type)}</small></button>)}
      </div>
      <div className="grid2 understand" ref={root}>
        <section className="card">
          <div className="row between"><b>{pg.page_no ? `Page ${pg.page_no}` : `Page ${pi + 1}`} of the chapter</b>
            <div className="row gap"><button disabled={pi === 0} onClick={() => setPi(pi - 1)}>‹ Prev</button><button disabled={pi >= chapter.pages.length - 1} onClick={() => setPi(pi + 1)}>Next ›</button></div></div>
          {pg.image ? <div className="imgwrap">
            <img src={pg.image} alt={`page ${pi + 1}`} />
            {pboxes.map(({ i, b, name }) => <div key={i} className={`box diag ${hot === i ? 'hot' : ''}`} onMouseEnter={() => setHot(i)} onMouseLeave={() => setHot(null)}
              style={{ top: b[0] / 10 + '%', left: b[1] / 10 + '%', height: (b[2] - b[0]) / 10 + '%', width: (b[3] - b[1]) / 10 + '%' }}><span>{name}</span></div>)}
          </div> : pdfUrl ? <iframe className="pdfpage" src={`${pdfUrl}#page=${pi + 1}`} title="page" /> : null}
          {drop}
          {extraLeft}
          {below && <div className="below">{below}</div>}
        </section>
        <section className="card">{resultPanel(pg)}</section>
      </div>
      {err && <div className="error">{err}</div>}
    </>
  }

  return <>
    {showKnown && known.length > 0 && <div className="known">
      <span className="muted">Prepared pages ({known.length}):</span>
      {known.map(p => <button key={p.id} onClick={() => runKnown(p)} title={p.title}>
        <img src={apiUrl(`/api/known-pages/${p.id}/image`)} alt="" /><span>{p.name}</span>
      </button>)}
    </div>}
    <div className="grid2 understand" ref={root}>
      <section className="card">
        {drop}
        {extraLeft}
        {img && <div className="imgwrap">
          <img src={img} alt="page" />
          {boxes.map(({ i, b, name }) => <div key={i} className={`box diag ${hot === i ? 'hot' : ''}`} onMouseEnter={() => setHot(i)} onMouseLeave={() => setHot(null)}
            style={{ top: b[0] / 10 + '%', left: b[1] / 10 + '%', height: (b[2] - b[0]) / 10 + '%', width: (b[3] - b[1]) / 10 + '%' }}><span>{name}</span></div>)}
          {busy && <div className="scanning">Reading the page…</div>}
        </div>}
        {busy && !img && <div className="scanning static">Reading the chapter…</div>}
        {below && <div className="below">{below}</div>}
      </section>

      <section className="card">
        {!res ? (busy ? <p className="muted">Finding text and diagrams, writing key points, drawing the flowchart…</p>
          : idle ?? <p className="muted">Results appear here: text → key points and flowchart; diagram → 3D view.</p>) : <>
          {resultPanel(res)}
        </>}
      </section>
    </div>
    {err && <div className="error">{err}</div>}
  </>
}
