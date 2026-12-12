import { useEffect, useState } from 'react'
import { api, ImageResult } from '../api'
import type { Nav } from '../App'
import PageLayoutView from '../components/PageLayoutView'
import { cropBoxes } from '../components/notes'

export default function Scan({ nav }: { nav: Nav }) {
  const [img, setImg] = useState<string>('')
  const [res, setRes] = useState<ImageResult | null>(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [hover, setHover] = useState<number | null>(null)
  const [mode, setMode] = useState<'diagram' | 'page'>('diagram')
  const [crops, setCrops] = useState<(string | null)[]>([])
  // recognised page: show the clean page image (boxes line up) and cut every figure out of it
  const shown = res?.image || img
  useEffect(() => {
    setCrops([])
    if (res?.diagrams?.length && shown) cropBoxes(shown, res.diagrams.map(d => d.box_2d)).then(setCrops)
  }, [res])

  async function analyze(f?: File) {
    if (!f) return
    setImg(URL.createObjectURL(f)); setRes(null); setErr(''); setBusy(true)
    try { setRes(await api.analyze(f, nav.doc?.id ?? '')) } catch (e: any) { setErr(e.message) } finally { setBusy(false) }
  }

  return (
    <div className="page">
      <header><h1>Image-to-Intelligence</h1><p>{mode === 'diagram'
        ? 'Scan a diagram or a photo of a page. PusthakSaathi looks only at the pictures: it finds every figure, cuts it out, explains how to read it and opens it in 3D. (For the page’s text — key points and flowchart — use Textbook.)'
        : 'Upload a whole textbook page. PusthakSaathi finds its structure using the DocLayNet layout classes.'}</p></header>
      <div className="topics">
        <button className={mode === 'diagram' ? 'on' : ''} onClick={() => setMode('diagram')}>🔍 Describe an image</button>
        <button className={mode === 'page' ? 'on' : ''} onClick={() => setMode('page')}>📄 Page structure</button>
      </div>
      {mode === 'page' ? <PageLayoutView /> : <>
      <div className="grid2">
        <section className="card">
          <label className="drop">
            <input type="file" accept="image/*" hidden onChange={e => analyze(e.target.files?.[0])} />
            🔍 <b>Scan a diagram or photo</b><small>A figure, a labelled diagram or a photo of a textbook page</small>
          </label>
          {img && <div className="imgwrap">
            <img src={shown} alt="uploaded" />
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
          {!res ? <p className="muted">{busy ? 'Finding the figures, reading their labels…' : 'Scan results appear here: every diagram on its own, ready to open in 3D.'}</p> : <>
            <div className="row gap wrap"><span className="pill on">🔍 Diagram scan</span>{res.diagrams && <span className="pill ok">✓ Recognised: {res.page_title}</span>}{res.mock && <span className="pill warn">Offline demo result</span>}</div>
            <h2>{res.title}</h2>
            {res.chapter && <p className="muted">{res.chapter.split(' · ')[0]}</p>}
            <p>{res.summary}</p>
            {res.diagrams ? res.diagrams.length > 0 && <>
              <h4>🖼️ Diagrams found ({res.diagrams.length})</h4>
              <div className="scangrid">
                {res.diagrams.map((d, i) => <div key={i} className={`scancard ${hover === i ? 'hot' : ''}`} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
                  {crops[i] && <img src={crops[i]!} alt={d.caption} />}
                  <b>{d.caption}</b>
                  {d.description && <p>{d.description}</p>}
                  {d.extra && <><small className="sect">📌 Key points about this diagram</small><ul>{d.extra.about.map((k, j) => <li key={j}>{k}</li>)}</ul></>}
                  {d.look_for.length > 0 && <><small className="sect">📘 From your textbook</small><ul>{d.look_for.map((k, j) => <li key={j}>{k}</li>)}</ul></>}
                  {d.extra && <div className="beyond">
                    <span className="pill">✨ Beyond the textbook</span>
                    <small className="sect">🌍 In the real world</small><ul>{d.extra.world.map((k, j) => <li key={j}>{k}</li>)}</ul>
                    <p className="fact">💡 <b>Did you know?</b> {d.extra.fact}</p>
                    <p className="mistake">⚠️ <b>Common mistake:</b> {d.extra.mistake}</p>
                    <p className="tip">🎯 <b>Exam tip:</b> {d.extra.tip}</p>
                  </div>}
                  {d.labels.length > 0 && <div className="chips">{d.labels.map((l, j) => <span key={j} className="chip" title={l.description}>{l.name}</span>)}</div>}
                  {d.model && <button className="primary" onClick={() => nav.go('explore', { topic: d.caption, model: d.model!, part: d.scene ?? undefined })}>🧊 Open this diagram in 3D</button>}
                </div>)}
              </div>
              <p className="muted small">Want the page’s key points and flowchart? <a href="#" onClick={e => { e.preventDefault(); nav.go('library') }}>Open it in Textbook →</a></p>
            </> : <>
              <h4>Detected parts</h4>
              <ul className="labels">
                {res.labels.map((l, i) => (
                  <li key={i} className={hover === i ? 'hot' : ''} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
                    <b>{l.name}</b>{l.description ? <> — {l.description}</> : null}
                  </li>
                ))}
              </ul>
            </>}
            {!!res.common_misconceptions?.length && <div className="note">⚠️ <b>Common mistake:</b> {res.common_misconceptions[0]}</div>}
            <h4>In your textbook</h4>
            {res.textbook_links.length ? <div className="chips">
              {res.textbook_links.map(c => <button key={c.page} className="chip" title={c.snippet} onClick={() => nav.go('library', { page: c.page })}>📄 Page {c.page}</button>)}
            </div> : <p className="muted">{nav.doc ? 'No matching page found.' : 'Upload a textbook to link this diagram to its pages.'}</p>}
            <div className="row gap" style={{ marginTop: 16 }}>
              {res.model_key && !res.diagrams?.length && <button className="primary" onClick={() => nav.go('explore', { topic: res.topic, model: res.model_key!, part: res.scene ?? undefined })}>🧬 Explore in 3D</button>}
              <button onClick={() => nav.go('quiz', { topic: res.chapter ? `${res.page_title} — ${res.chapter.split(' · ')[0]}` : res.topic })}>✍️ Quiz me on these diagrams</button>
            </div>
          </>}
        </section>
      </div>
      {err && <div className="error">{err}</div>}
      </>}
    </div>
  )
}
