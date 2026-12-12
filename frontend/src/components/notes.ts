// Printable study notes (save as PDF from the print dialog): title, summary, key points, flowchart and the
// diagrams themselves, cut out of the page image using their boxes.
import dagre from '@dagrejs/dagre'
import type { Flowchart, Understanding } from '../api'

export type NotesPage = Understanding & { image?: string; page_no?: number }
type Opts = { title: string; subtitle?: string; summary?: string; keyPoints?: string[]; flowchart?: Flowchart; pages: NotesPage[] }

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

function wrap(text: string, max = 24) {
  const out: string[] = []; let line = ''
  for (const w of text.split(/\s+/)) {
    if ((line + ' ' + w).trim().length > max && line) { out.push(line); line = w } else line = (line + ' ' + w).trim()
  }
  if (line) out.push(line)
  return out.slice(0, 4)
}

/** The flowchart as a print-friendly SVG string (same dagre layout as the app). */
function flowSvg(fc: Flowchart): string {
  if (!fc?.nodes?.length) return ''
  try {
    const W = 200, LINE = 16
    const g = new dagre.graphlib.Graph({ multigraph: true })
    g.setGraph({ rankdir: 'TB', nodesep: 24, ranksep: 34, marginx: 10, marginy: 10 })
    g.setDefaultEdgeLabel(() => ({}))
    for (const n of fc.nodes) {
      const lines = wrap(n.label)
      g.setNode(n.id, { width: n.kind === 'decision' ? W + 40 : W, height: (n.kind === 'decision' ? 38 : 20) + lines.length * LINE, lines, kind: n.kind ?? 'step' })
    }
    fc.edges.forEach((e, i) => g.setEdge(e.from, e.to, { label: e.label ?? '', width: e.label ? e.label.length * 6.5 : 0, height: e.label ? 14 : 0 }, String(i)))
    dagre.layout(g)
    const gw = g.graph().width ?? 300, gh = g.graph().height ?? 200
    let s = `<svg viewBox="0 0 ${gw} ${gh}" width="${Math.min(gw, 520)}" xmlns="http://www.w3.org/2000/svg" font-family="Segoe UI, Arial, sans-serif">
      <defs><marker id="a" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill="#475569"/></marker></defs>`
    for (const ed of g.edges()) {
      const e = g.edge(ed) as { points: { x: number; y: number }[]; label: string; x?: number; y?: number }
      s += `<path d="${e.points.map((p, i) => `${i ? 'L' : 'M'}${p.x},${p.y}`).join(' ')}" fill="none" stroke="#475569" stroke-width="1.5" marker-end="url(#a)"/>`
      if (e.label && e.x != null) s += `<text x="${e.x}" y="${(e.y ?? 0) + 4}" text-anchor="middle" font-size="11" fill="#b45309" font-weight="600">${esc(e.label)}</text>`
    }
    for (const id of g.nodes()) {
      const n = g.node(id) as unknown as { x: number; y: number; width: number; height: number; lines: string[]; kind: string }
      const x = n.x - n.width / 2, y = n.y - n.height / 2
      const fill = n.kind === 'start' ? '#dcfce7' : n.kind === 'end' ? '#ede9fe' : n.kind === 'decision' ? '#fef3c7' : '#e0f2fe'
      const stroke = n.kind === 'start' ? '#16a34a' : n.kind === 'end' ? '#7c3aed' : n.kind === 'decision' ? '#d97706' : '#0284c7'
      s += n.kind === 'decision'
        ? `<polygon points="${n.x},${y} ${x + n.width},${n.y} ${n.x},${y + n.height} ${x},${n.y}" fill="${fill}" stroke="${stroke}" stroke-width="1.4"/>`
        : `<rect x="${x}" y="${y}" width="${n.width}" height="${n.height}" rx="${n.kind === 'start' || n.kind === 'end' ? n.height / 2 : 8}" fill="${fill}" stroke="${stroke}" stroke-width="1.4"/>`
      n.lines.forEach((l, i) => { s += `<text x="${n.x}" y="${n.y - ((n.lines.length - 1) * LINE) / 2 + i * LINE + 4}" text-anchor="middle" font-size="12" fill="#0f172a">${esc(l)}</text>` })
    }
    return s + '</svg>'
  } catch {
    return `<ol>${fc.nodes.map(n => `<li>${esc(n.label)}</li>`).join('')}</ol>`
  }
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise(res => { const im = new Image(); im.crossOrigin = 'anonymous'; im.onload = () => res(im); im.onerror = () => res(null); im.src = src })
}

/** Cut boxes ([ymin, xmin, ymax, xmax], 0–1000) out of an image; returns JPEG data URLs. */
export async function cropBoxes(src: string, boxes: (number[] | null | undefined)[]): Promise<(string | null)[]> {
  const im = await loadImage(src)
  if (!im) return boxes.map(() => null)
  return boxes.map(b => {
    if (!b || b.length !== 4) return null
    const pad = 6, W = im.naturalWidth, H = im.naturalHeight
    const x = Math.max(0, b[1] / 1000 * W - pad), y = Math.max(0, b[0] / 1000 * H - pad)
    const w = Math.min(W - x, (b[3] - b[1]) / 1000 * W + 2 * pad), h = Math.min(H - y, (b[2] - b[0]) / 1000 * H + 2 * pad)
    if (w < 8 || h < 8) return null
    const scale = Math.min(2, 900 / w), c = document.createElement('canvas')
    c.width = Math.round(w * scale); c.height = Math.round(h * scale)
    const ctx = c.getContext('2d')!; ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height)
    ctx.imageSmoothingQuality = 'high'; ctx.drawImage(im, x, y, w, h, 0, 0, c.width, c.height)
    try { return c.toDataURL('image/jpeg', 0.9) } catch { return null }
  })
}

/** Cut each diagram out of the page image. */
async function cropDiagrams(page: NotesPage): Promise<(string | null)[]> {
  if (!page.image || !page.diagrams.length) return page.diagrams.map(() => null)
  return cropBoxes(page.image, page.diagrams.map(d => d.box_2d))
}

const CSS = `
  @page { size: A4; margin: 14mm 13mm; }
  * { box-sizing: border-box; }
  body { font-family: 'Segoe UI', Arial, sans-serif; color: #0f172a; margin: 0; padding: 24px; font-size: 13.5px; line-height: 1.5; }
  .bar { position: sticky; top: 0; background: #0f172a; color: #fff; padding: 10px 16px; margin: -24px -24px 20px; display: flex; gap: 12px; align-items: center; }
  .bar button { background: #f5b301; border: 0; padding: 8px 16px; border-radius: 8px; font-weight: 700; cursor: pointer; font-size: 14px; }
  .bar span { opacity: .8; font-size: 13px; }
  header.doc { border-bottom: 3px solid #f5b301; padding-bottom: 10px; margin-bottom: 16px; }
  header.doc h1 { margin: 0 0 4px; font-size: 24px; }
  header.doc .sub { color: #475569; font-size: 13px; }
  .brand { color: #b45309; font-weight: 700; font-size: 12px; letter-spacing: .04em; text-transform: uppercase; }
  h2 { font-size: 18px; margin: 0 0 4px; color: #0c4a6e; }
  h3 { font-size: 14px; margin: 14px 0 6px; color: #334155; text-transform: uppercase; letter-spacing: .04em; }
  .summary { background: #f1f5f9; border-left: 4px solid #0284c7; padding: 8px 12px; border-radius: 6px; }
  ol.kp { padding-left: 20px; margin: 6px 0; } ol.kp li { margin: 3px 0; }
  .page { page-break-before: always; }
  .page.first { page-break-before: auto; }
  .meta { color: #64748b; font-size: 12px; margin-bottom: 6px; }
  .diags { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
  .diag { border: 1px solid #cbd5e1; border-radius: 8px; padding: 8px; break-inside: avoid; }
  .diag.wide { grid-column: span 2; }
  .diag img { width: 100%; max-height: 300px; object-fit: contain; display: block; margin-bottom: 6px; background: #fff; }
  .diag b { display: block; font-size: 13px; }
  .diag p { margin: 3px 0 0; color: #334155; font-size: 12.5px; }
  .flow { text-align: center; break-inside: avoid; } .flow svg { max-width: 100%; height: auto; }
  footer { margin-top: 20px; color: #94a3b8; font-size: 11px; text-align: center; }
  @media print { .bar { display: none; } body { padding: 0; } }
`

/** Open the notes in a new tab and show the print dialog ("Save as PDF" or print). */
export async function printNotes(o: Opts) {
  const w = window.open('', '_blank')            // opened synchronously so pop-up blockers allow it
  if (!w) { alert('Allow pop-ups for this site to download the notes.'); return }
  w.document.write(`<html><head><title>Preparing notes…</title></head><body style="font-family:sans-serif;padding:40px">Preparing your notes with diagrams…</body></html>`)
  const crops = await Promise.all(o.pages.map(cropDiagrams))
  const date = new Date().toLocaleDateString()
  const pageHtml = o.pages.map((p, k) => {
    const diags = p.diagrams.map((d, i) => {
      const src = crops[k][i]
      return `<div class="diag ${p.diagrams.length === 1 ? 'wide' : ''}">${src ? `<img src="${src}" alt="">` : ''}<b>${esc(d.caption || `Diagram ${i + 1}`)}</b>${d.description ? `<p>${esc(d.description)}</p>` : ''}${d.model ? `<p style="color:#0284c7">🧊 Interactive 3D model available in PusthakSaathi</p>` : ''}</div>`
    }).join('')
    return `<section class="page ${k === 0 && !o.keyPoints?.length ? 'first' : ''}">
      <div class="meta">${esc([p.page_no ? `Page ${p.page_no}` : '', p.subject, p.chapter?.split(' · ')[0]].filter(Boolean).join(' · '))}</div>
      <h2>${esc(p.title)}</h2>
      ${p.summary ? `<p class="summary">${esc(p.summary)}</p>` : ''}
      ${p.key_points.length ? `<h3>Key points</h3><ol class="kp">${p.key_points.map(x => `<li>${esc(x)}</li>`).join('')}</ol>` : ''}
      ${p.diagrams.length ? `<h3>Diagrams</h3><div class="diags">${diags}</div>` : ''}
      ${p.flowchart?.nodes?.length ? `<h3>Flowchart${p.flowchart.title ? ': ' + esc(p.flowchart.title) : ''}</h3><div class="flow">${flowSvg(p.flowchart)}</div>` : ''}
    </section>`
  }).join('')
  const chapterHtml = o.keyPoints?.length ? `<section>
      ${o.summary ? `<p class="summary">${esc(o.summary)}</p>` : ''}
      <h3>Chapter key points</h3><ol class="kp">${o.keyPoints.map(x => `<li>${esc(x)}</li>`).join('')}</ol>
      ${o.flowchart?.nodes?.length ? `<h3>${esc(o.flowchart.title || 'Chapter at a glance')}</h3><div class="flow">${flowSvg(o.flowchart)}</div>` : ''}
    </section>` : ''
  w.document.open()
  w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>${esc(o.title)} — notes</title><style>${CSS}</style></head><body>
    <div class="bar"><button onclick="window.print()">🖨️ Print / Save as PDF</button><span>In the print dialog choose “Save as PDF” to download.</span></div>
    <header class="doc"><div class="brand">PusthakSaathi · Study notes</div><h1>${esc(o.title)}</h1><div class="sub">${esc([o.subtitle, `${o.pages.length} page${o.pages.length === 1 ? '' : 's'}`, date].filter(Boolean).join(' · '))}</div></header>
    ${chapterHtml}${pageHtml}
    <footer>Generated by PusthakSaathi — AI textbook learning companion</footer>
  </body></html>`)
  w.document.close()
  const imgs = [...w.document.images]
  await Promise.all(imgs.map(im => im.complete ? 0 : new Promise(r => { im.onload = im.onerror = () => r(0) })))
  setTimeout(() => { w.focus(); w.print() }, 300)
}
