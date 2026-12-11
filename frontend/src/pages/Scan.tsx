import { useState } from 'react'
import { api, ImageResult } from '../api'
import type { Nav } from '../App'
import PageLayoutView from '../components/PageLayoutView'

export default function Scan({ nav }: { nav: Nav }) {
  const [img, setImg] = useState<string>('')
  const [res, setRes] = useState<ImageResult | null>(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [hover, setHover] = useState<number | null>(null)
  const [mode, setMode] = useState<'diagram' | 'page'>('diagram')

  async function analyze(f?: File) {
    if (!f) return
    setImg(URL.createObjectURL(f)); setRes(null); setErr(''); setBusy(true)
    try { setRes(await api.analyze(f, nav.doc?.id ?? '')) } catch (e: any) { setErr(e.message) } finally { setBusy(false) }
  }

  return (
    <div className="page">
      <header><h1>Image-to-Intelligence</h1><p>{mode === 'diagram'
        ? 'Upload a diagram or photo. Pustak Sathi reads the labels, finds each part and links it to your textbook.'
        : 'Upload a whole textbook page. Pustak Sathi finds its structure using the DocLayNet layout classes.'}</p></header>
      <div className="topics">
        <button className={mode === 'diagram' ? 'on' : ''} onClick={() => setMode('diagram')}>🔍 Describe an image</button>
        <button className={mode === 'page' ? 'on' : ''} onClick={() => setMode('page')}>📄 Page structure</button>
      </div>
      {mode === 'page' ? <PageLayoutView /> : <>
      <div className="grid2">
        <section className="card">
          <label className="drop">
            <input type="file" accept="image/*" hidden onChange={e => analyze(e.target.files?.[0])} />
            📷 <b>Upload a diagram or photo</b><small>A labelled diagram, figure or photo</small>
          </label>
          {img && <div className="imgwrap">
            <img src={img} alt="uploaded" />
            {res?.labels.map((l, i) => l.box_2d && l.box_2d.length === 4 && (
              <div key={i} className={`box ${hover === i ? 'hot' : ''}`} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}
                style={{ top: l.box_2d[0] / 10 + '%', left: l.box_2d[1] / 10 + '%', height: (l.box_2d[2] - l.box_2d[0]) / 10 + '%', width: (l.box_2d[3] - l.box_2d[1]) / 10 + '%' }}>
                <span>{l.name}</span>
              </div>
            ))}
            {busy && <div className="scanning">Analysing…</div>}
          </div>}
        </section>

        <section className="card">
          {!res ? <p className="muted">{busy ? 'Reading labels, detecting regions, matching textbook pages…' : 'Results appear here.'}</p> : <>
            <h2>{res.title}</h2>
            {res.mock && <div className="pill warn">Offline demo result</div>}
            <p>{res.summary}</p>
            {!!res.key_concepts?.length && <><h4>Key points</h4><ul className="keypoints">{res.key_concepts.map((k, i) => <li key={i}>{k}</li>)}</ul></>}
            <h4>Detected parts</h4>
            <ul className="labels">
              {res.labels.map((l, i) => (
                <li key={i} className={hover === i ? 'hot' : ''} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
                  <b>{l.name}</b>{l.description ? <> — {l.description}</> : null}
                </li>
              ))}
            </ul>
            {!!res.common_misconceptions?.length && <div className="note">⚠️ <b>Common mistake:</b> {res.common_misconceptions[0]}</div>}
            <h4>In your textbook</h4>
            {res.textbook_links.length ? <div className="chips">
              {res.textbook_links.map(c => <button key={c.page} className="chip" title={c.snippet} onClick={() => nav.go('library', { page: c.page })}>📄 Page {c.page}</button>)}
            </div> : <p className="muted">{nav.doc ? 'No matching page found.' : 'Upload a textbook to link this diagram to its pages.'}</p>}
            <div className="row gap" style={{ marginTop: 16 }}>
              {res.model_key && <button className="primary" onClick={() => nav.go('explore', { topic: res.topic, model: res.model_key!, part: res.scene ?? undefined })}>🧬 Explore in 3D</button>}
              <button onClick={() => nav.go('quiz', { topic: res.topic })}>✍️ Quiz me on this</button>
            </div>
          </>}
        </section>
      </div>
      {err && <div className="error">{err}</div>}
      </>}
    </div>
  )
}
