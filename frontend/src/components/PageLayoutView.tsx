import { useState } from 'react'
import { api, LayoutResult } from '../api'

// one colour per PusthakSaathi category (DocLayNet classes are mapped on the server)
export const KIND_COLOR: Record<string, string> = {
  chapter_heading: '#f5b301', subheading: '#fb923c', paragraph: '#60a5fa', table: '#a78bfa', equation: '#f472b6',
  figure: '#34d399', caption: '#2dd4bf', page_number: '#f87171', page_furniture: '#94a3b8', footnote: '#cbd5e1',
}
const ORDER = ['chapter_heading', 'subheading', 'paragraph', 'figure', 'caption', 'table', 'equation', 'page_number', 'page_furniture', 'footnote']

export default function PageLayoutView() {
  const [img, setImg] = useState('')
  const [res, setRes] = useState<LayoutResult | null>(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [hidden, setHidden] = useState<Record<string, boolean>>({})
  const [sel, setSel] = useState<number | null>(null)

  async function analyse(f?: File) {
    if (!f) return
    setImg(URL.createObjectURL(f)); setRes(null); setErr(''); setSel(null); setBusy(true)
    try { setRes(await api.layout(f)) } catch (e: any) { setErr(e.message) } finally { setBusy(false) }
  }
  const region = res && sel !== null ? res.regions.find(r => r.id === sel) : null
  const label = (k: string) => res?.kind_labels[k] ?? k

  return (
    <div className="grid2">
      <section className="card">
        <label className="drop">
          <input type="file" accept="image/*" hidden onChange={e => analyse(e.target.files?.[0])} />
          📄 <b>Upload a photo or screenshot of a textbook page</b><small>Finds headings, paragraphs, figures, captions, tables, equations and the page number</small>
        </label>
        {img && <div className="imgwrap">
          <img src={img} alt="page" />
          {res?.regions.filter(r => !hidden[r.kind]).map(r => (
            <div key={r.id} className={`lbox ${sel === r.id ? 'hot' : ''}`} onClick={() => setSel(r.id)} title={label(r.kind)}
              style={{
                top: r.box_2d[0] / 10 + '%', left: r.box_2d[1] / 10 + '%', height: (r.box_2d[2] - r.box_2d[0]) / 10 + '%', width: (r.box_2d[3] - r.box_2d[1]) / 10 + '%',
                borderColor: KIND_COLOR[r.kind], background: KIND_COLOR[r.kind] + (sel === r.id ? '40' : '18'),
              }}>
              <span style={{ background: KIND_COLOR[r.kind] }}>{r.id + 1}</span>
            </div>
          ))}
          {busy && <div className="scanning">Reading page structure…</div>}
        </div>}
      </section>

      <section className="card">
        {!res ? <p className="muted">{busy ? 'Detecting layout elements…' : err || 'Results appear here. Uses the 11 DocLayNet layout classes, grouped into what students need.'}</p> : <>
          <div className="row between"><h2 style={{ margin: 0 }}>Page structure</h2><span className="pill">engine: {res.engine}</span></div>
          {res.page_number && <p>📄 <b>Page number:</b> {res.page_number}</p>}

          <div className="legend">
            {ORDER.filter(k => res.counts[k]).map(k => (
              <button key={k} className={`chip ${hidden[k] ? 'off' : ''}`} onClick={() => setHidden(h => ({ ...h, [k]: !h[k] }))}>
                <span className="dot" style={{ background: KIND_COLOR[k] }} />{label(k)} · {res.counts[k]}
              </button>
            ))}
          </div>

          {res.outline.length > 0 && <>
            <h4>Outline</h4>
            <ul className="outline">
              {res.outline.map(o => <li key={o.id} className={`lv${o.level}`} onClick={() => setSel(o.id)}>{o.text}</li>)}
            </ul>
          </>}

          {res.figures.length > 0 && <>
            <h4>Figures and tables</h4>
            <ul className="labels">
              {res.figures.map(f => (
                <li key={f.id} className={sel === f.id ? 'hot' : ''} onClick={() => setSel(f.id)}>
                  <b>{f.kind === 'table' ? '📊 Table' : '🖼️ Figure'}{f.number ? ` ${f.number}` : ''}</b> — {f.caption ? f.caption.replace(/^\s*(fig(ure)?|table)\.?\s*[0-9.]+\s*[:.-]?\s*/i, '') : <span className="muted">no caption found</span>}
                </li>
              ))}
            </ul>
          </>}

          {region ? <div className="note" style={{ borderColor: KIND_COLOR[region.kind] }}>
            <b>#{region.id + 1} · {label(region.kind)}</b> <small className="muted">(DocLayNet: {region.label}{region.conf != null ? `, ${Math.round(region.conf * 100)}%` : ''})</small>
            <p style={{ whiteSpace: 'pre-wrap', margin: '6px 0 0' }}>{region.text || <span className="muted">(no text)</span>}</p>
          </div> : <p className="muted">Click a box or an outline item to see its text.</p>}
          {res.notes.map((n, i) => <p key={i} className="muted">{n}</p>)}
        </>}
        {err && res && <div className="error">{err}</div>}
      </section>
    </div>
  )
}
