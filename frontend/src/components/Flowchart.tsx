// Draws the flowchart returned for a page (top-to-bottom layout with dagre).
import { useMemo, useState } from 'react'
import dagre from '@dagrejs/dagre'
import type { Flowchart as FC } from '../api'

const W = 190, LINE = 17

function wrap(text: string, max = 22) {
  const out: string[] = []; let line = ''
  for (const w of text.split(/\s+/)) {
    if ((line + ' ' + w).trim().length > max && line) { out.push(line); line = w } else line = (line + ' ' + w).trim()
  }
  if (line) out.push(line)
  return out.slice(0, 4)
}

export default function Flowchart({ fc }: { fc: FC }) {
  const [hot, setHot] = useState<string | null>(null)
  const g = useMemo(() => { try {
    const g = new dagre.graphlib.Graph({ multigraph: true })
    g.setGraph({ rankdir: 'TB', nodesep: 26, ranksep: 38, marginx: 12, marginy: 12 })
    g.setDefaultEdgeLabel(() => ({}))
    for (const n of fc.nodes) {
      const lines = wrap(n.label)
      const h = n.kind === 'decision' ? 40 + lines.length * LINE : 22 + lines.length * LINE
      g.setNode(n.id, { width: n.kind === 'decision' ? W + 40 : W, height: h, lines, kind: n.kind ?? 'step' })
    }
    fc.edges.forEach((e, i) => g.setEdge(e.from, e.to, { label: e.label ?? '', width: e.label ? e.label.length * 6.5 : 0, height: e.label ? 14 : 0 }, String(i)))
    dagre.layout(g)
    return g
  } catch (e) { console.warn('flowchart layout failed', e); return null } }, [fc])
  if (!fc.nodes.length) return null
  // fallback: a plain numbered list if the layout fails
  if (!g) return <ol className="keypoints">{fc.nodes.map(n => <li key={n.id}>{n.label}</li>)}</ol>
  const gw = (g.graph().width ?? 300), gh = (g.graph().height ?? 200)

  return <svg viewBox={`0 0 ${gw} ${gh}`} className="flowchart" style={{ maxHeight: Math.max(260, gh) }}>
    <defs>
      <marker id="fc-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
        <path d="M0,0 L10,5 L0,10 z" fill="#94a3b8" />
      </marker>
    </defs>
    {g.edges().map(ed => {
      const e = g.edge(ed) as { points: { x: number; y: number }[]; label: string; x?: number; y?: number }
      const d = e.points.map((p, i) => `${i ? 'L' : 'M'}${p.x},${p.y}`).join(' ')
      const on = hot === ed.v || hot === ed.w
      return <g key={ed.name ?? ed.v + ed.w}>
        <path d={d} fill="none" stroke={on ? '#f5b301' : '#64748b'} strokeWidth={on ? 2.2 : 1.6} markerEnd="url(#fc-arrow)" />
        {e.label && e.x != null && <text x={e.x} y={(e.y ?? 0) + 4} textAnchor="middle" className="fc-elabel">{e.label}</text>}
      </g>
    })}
    {g.nodes().map(id => {
      const n = g.node(id) as unknown as { x: number; y: number; width: number; height: number; lines: string[]; kind: string }
      const x = n.x - n.width / 2, y = n.y - n.height / 2
      const on = hot === id
      const fill = n.kind === 'start' ? '#14532d' : n.kind === 'end' ? '#3b1d5c' : n.kind === 'decision' ? '#3a2a07' : '#16233f'
      const stroke = on ? '#f5b301' : n.kind === 'start' ? '#22c55e' : n.kind === 'end' ? '#a855f7' : n.kind === 'decision' ? '#f5b301' : '#3b82f6'
      return <g key={id} onMouseEnter={() => setHot(id)} onMouseLeave={() => setHot(null)} style={{ cursor: 'default' }}>
        {n.kind === 'decision'
          ? <polygon points={`${n.x},${y} ${x + n.width},${n.y} ${n.x},${y + n.height} ${x},${n.y}`} fill={fill} stroke={stroke} strokeWidth={1.6} />
          : <rect x={x} y={y} width={n.width} height={n.height} rx={n.kind === 'start' || n.kind === 'end' ? n.height / 2 : 9} fill={fill} stroke={stroke} strokeWidth={1.6} />}
        {n.lines.map((l, i) => <text key={i} x={n.x} y={n.y - ((n.lines.length - 1) * LINE) / 2 + i * LINE + 5} textAnchor="middle" className="fc-label">{l}</text>)}
      </g>
    })}
  </svg>
}
