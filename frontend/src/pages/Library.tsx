import { useEffect, useState } from 'react'
import { api, Citation, Doc } from '../api'
import type { Nav } from '../App'
import PageUnderstand from '../components/PageUnderstand'

export default function Library({ nav, initialPage }: { nav: Nav; initialPage?: number }) {
  const [docs, setDocs] = useState<Doc[]>([])
  const [busy, setBusy] = useState(false)
  const [reading, setReading] = useState(false)
  const [err, setErr] = useState('')
  const [q, setQ] = useState('')
  const [ans, setAns] = useState<{ answer: string; citations: Citation[] } | null>(null)
  const [page, setPage] = useState<{ page: number; num_pages: number; text: string } | null>(null)

  const refresh = () => api.docs().then(setDocs).catch(() => {})
  useEffect(() => { refresh() }, [])
  useEffect(() => { if (nav.doc && initialPage) openPage(initialPage) }, [nav.doc, initialPage])

  /** Add a file to the textbook so questions can be asked about it. */
  async function addToTextbook(f: File | Blob, quiet: boolean) {
    const file = f instanceof File ? f : new File([f], 'textbook-page.png', { type: f.type || 'image/png' })
    setReading(true); if (!quiet) setErr('')
    try { const d = await api.upload(file); nav.setDoc(d); setAns(null); setPage(null); await refresh() }
    catch (e: any) { if (!quiet) setErr(e.message) }   // an image still gets key points even if it can't be added for Q&A
    finally { setReading(false) }
  }
  async function ask() {
    if (!nav.doc || !q.trim()) return
    setBusy(true); setErr(''); setAns(null)
    try { setAns(await api.ask(nav.doc.id, q)) } catch (e: any) { setErr(e.message) } finally { setBusy(false) }
  }
  async function openPage(n: number) {
    if (!nav.doc) return
    try { setPage(await api.page(nav.doc.id, n)) } catch (e: any) { setErr(e.message) }
  }

  const docList = docs.length > 0 && <ul className="doclist">
    {docs.map(d => (
      <li key={d.id} className={nav.doc?.id === d.id ? 'sel' : ''} onClick={() => { nav.setDoc(d); setAns(null); setPage(null) }}>
        <b>{d.name}</b><small>{d.num_pages} pages{d.ocr_used ? ' · OCR' : ''}</small>
      </li>
    ))}
  </ul>

  const askBox = <div className="askbox">
    <h3>💬 Ask your textbook</h3>
    {!nav.doc ? <p className="muted">{reading ? 'Adding this page to your textbook…' : 'Upload a page or PDF above, then ask anything about it.'}</p> : <>
      <p className="muted small">Asking: <b>{nav.doc.name}</b></p>
      <div className="row">
        <input value={q} onChange={e => setQ(e.target.value)} onKeyDown={e => e.key === 'Enter' && ask()}
          placeholder="e.g. What is the balance condition of a Wheatstone bridge?" />
        <button className="primary" onClick={ask} disabled={busy}>{busy ? '…' : 'Ask'}</button>
      </div>
      {ans && <div className="answer">
        <p style={{ whiteSpace: 'pre-wrap' }}>{ans.answer}</p>
        {ans.citations.length > 0 && <div className="chips">
          {ans.citations.map(c => <button key={c.page} className="chip" onClick={() => openPage(c.page)}>📄 Page {c.page}</button>)}
        </div>}
        <div className="row gap">
          <button onClick={() => nav.go('quiz')}>✍️ Quiz me</button>
        </div>
      </div>}
      {page && <div className="pageview">
        <div className="row between">
          <b>Page {page.page} of {page.num_pages}</b>
          <div className="row gap">
            <button disabled={page.page <= 1} onClick={() => openPage(page.page - 1)}>‹ Prev</button>
            <button disabled={page.page >= page.num_pages} onClick={() => openPage(page.page + 1)}>Next ›</button>
          </div>
        </div>
        <pre>{page.text}</pre>
      </div>}
    </>}
  </div>

  return (
    <div className="page">
      <header><h1>Your textbook</h1><p>Upload a photo or screenshot of a page: you get key points, a flowchart and its diagrams in 3D. Upload a PDF to ask questions about the whole book.</p></header>
      <PageUnderstand nav={nav}
        accept="application/pdf,image/*"
        dropTitle="Upload a textbook page (photo / screenshot) or a PDF"
        dropHint={reading ? 'Reading your textbook…' : 'or press Ctrl+V to paste a screenshot'}
        onImage={f => addToTextbook(f, true)}
        onOtherFile={f => addToTextbook(f, false)}
        extraLeft={docList}
        below={askBox}
        idle={<div>
          <h3>What you get</h3>
          <ul className="keypoints">
            <li><b>Text page</b> → key points and a flowchart</li>
            <li><b>Diagram</b> → opens in 3D</li>
            <li><b>Text and diagram</b> → key points, flowchart and <b>🧊 View diagram in 3D</b></li>
          </ul>
          {nav.doc && <p className="muted">PDF textbooks: ask questions in the box under the upload area.</p>}
        </div>}
      />
      {err && <div className="error">{err}</div>}
    </div>
  )
}
