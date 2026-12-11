// DC circuit solver (Modified Nodal Analysis) used by the Current Electricity scenes.
// Every number shown in the 3D circuits comes from here, so the answers match the textbook.

export type V3 = [number, number, number]
export type Kind = 'R' | 'cell' | 'wire' | 'galv' | 'device'

export interface CNode { id: string; p: V3; label?: string }
export interface CElem {
  id: string
  kind: Kind
  a: string            // for a cell: the NEGATIVE terminal
  b: string            // for a cell: the POSITIVE terminal
  R?: number           // resistance (for a cell: its internal resistance r)
  emf?: number
  via?: V3[]           // bend points between a and b
  body?: number        // which segment of the path holds the component (default: middle)
  name?: string        // e.g. "R₂" or "30 Ω"
  param?: string       // scene parameter this element's value comes from (click → slider)
  internal?: boolean   // internal resistance drawn inside a cell box
  arrow?: string       // the book's current name, e.g. "I₁" (positive = a → b)
  hidden?: boolean     // value hidden (Wheatstone "unknown")
}
export interface Loop { name: string; start: string; elems: string[] }
export interface Box { from: V3; to: V3; label: string }
export interface Circuit {
  nodes: CNode[]
  elems: CElem[]
  ground: string
  loops?: Loop[]
  boxes?: Box[]
  camera?: V3
  flat?: boolean
  compact?: boolean      // many parts: show values only for the selected part
}
export interface Solution { V: Record<string, number>; I: Record<string, number>; ok: boolean }

/** Book coordinates (x right, y up on the page) → 3D table top (x right, z towards the viewer). */
export const P = (x: number, y: number): V3 => [x, 0, -y]

const isSource = (e: CElem) => e.kind === 'cell' || e.kind === 'wire'

export function solve(c: Circuit): Solution {
  const ids = c.nodes.map(n => n.id).filter(id => id !== c.ground)
  const idx = new Map(ids.map((id, i) => [id, i]))
  const srcs = c.elems.filter(isSource)
  const n = ids.length, size = n + srcs.length
  const A = Array.from({ length: size }, () => new Array(size).fill(0))
  const z = new Array(size).fill(0)
  const ix = (id: string) => idx.get(id) ?? -1

  for (const e of c.elems) {
    if (isSource(e)) continue
    const g = 1 / Math.max(e.R ?? 1, 1e-6)
    const a = ix(e.a), b = ix(e.b)
    if (a >= 0) A[a][a] += g
    if (b >= 0) A[b][b] += g
    if (a >= 0 && b >= 0) { A[a][b] -= g; A[b][a] -= g }
  }
  srcs.forEach((e, k) => {
    const row = n + k, a = ix(e.a), b = ix(e.b)
    // current I flows a → b inside the source: it leaves node a and enters node b
    if (a >= 0) { A[a][row] += 1; A[row][a] -= 1 }
    if (b >= 0) { A[b][row] -= 1; A[row][b] += 1 }
    A[row][row] = e.kind === 'cell' ? (e.R ?? 0) : 0      // Vb − Va + r·I = ε
    z[row] = e.kind === 'cell' ? (e.emf ?? 0) : 0
  })

  const x = gauss(A, z)
  const V: Record<string, number> = { [c.ground]: 0 }
  const I: Record<string, number> = {}
  if (!x) return { V, I, ok: false }
  ids.forEach((id, i) => (V[id] = x[i]))
  srcs.forEach((e, k) => (I[e.id] = x[n + k]))
  for (const e of c.elems) if (!isSource(e)) I[e.id] = (V[e.a] - V[e.b]) / Math.max(e.R ?? 1, 1e-6)
  return { V, I, ok: true }
}

function gauss(A: number[][], b: number[]): number[] | null {
  const n = b.length, M = A.map((r, i) => [...r, b[i]])
  for (let c = 0; c < n; c++) {
    let p = c
    for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r
    if (Math.abs(M[p][c]) < 1e-12) return null
    ;[M[c], M[p]] = [M[p], M[c]]
    for (let r = 0; r < n; r++) {
      if (r === c) continue
      const f = M[r][c] / M[c][c]
      if (f) for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k]
    }
  }
  return M.map((r, i) => r[n] / r[i])
}

// ------------------------------------------------------------------ formatting
const FRACS = [2, 3, 4, 5, 6, 8, 12, 16, 17]
/** 0.625 → "5/8", 1.875 → "1⅞"-style "1 7/8"; null if not a simple fraction. */
export function fraction(x: number): string | null {
  if (Math.abs(x - Math.round(x)) < 1e-9) return null
  for (const d of FRACS) {
    const n = x * d
    if (Math.abs(n - Math.round(n)) < 1e-7) {
      const N = Math.round(Math.abs(n)), w = Math.floor(N / d), r = N % d
      const s = x < 0 ? '−' : ''
      return w ? `${s}${w} ${r}/${d}` : `${s}${r}/${d}`
    }
  }
  return null
}

export function fmt(x: number, unit: string, digits = 3): string {
  if (!isFinite(x)) return '∞ ' + unit
  const a = Math.abs(x)
  if (a < 1e-9) return '0 ' + unit
  const pre: [number, string][] = [[1e6, 'M'], [1e3, 'k'], [1, ''], [1e-3, 'm'], [1e-6, 'µ']]
  const [f, p] = pre.find(([f]) => a >= f * 0.9995) ?? [1e-6, 'µ']
  let s = Number((x / f).toPrecision(digits)).toString()
  if (s.startsWith('-')) s = '−' + s.slice(1)
  return `${s} ${p}${unit}`
}

// ------------------------------------------------------------------ teaching helpers
export const elemValue = (e: CElem) =>
  e.hidden ? '?' : e.kind === 'cell' ? `${fmt(e.emf ?? 0, 'V')}${e.R ? `, r = ${fmt(e.R, 'Ω')}` : ''}`
    : e.kind === 'wire' ? 'wire' : fmt(e.R ?? 0, 'Ω')

/** Currents at a node: positive = flowing INTO the node. Kirchhoff's junction rule says they sum to 0. */
export function junction(c: Circuit, s: Solution, node: string) {
  return c.elems.filter(e => e.a === node || e.b === node).map(e => {
    const i = s.I[e.id] ?? 0
    return { e, into: e.b === node ? i : -i }
  })
}

export interface LoopStep { e: CElem; from: string; to: string; dV: number; text: string }
/** Walk a closed loop and list the change in potential across each element (loop rule). */
export function walkLoop(c: Circuit, s: Solution, loop: Loop): LoopStep[] {
  const out: LoopStep[] = []
  let at = loop.start
  for (const id of loop.elems) {
    const e = c.elems.find(x => x.id === id)!
    const to = e.a === at ? e.b : e.a
    const forward = e.a === at
    const dV = s.V[to] - s.V[at]
    const iw = (s.I[e.id] ?? 0) * (forward ? 1 : -1)   // current in the walking direction
    const nm = e.name ?? e.id
    let text = ''
    if (e.kind === 'cell') {
      text = `${forward ? '− → +' : '+ → −'} through ${nm}: ${forward ? '+' : '−'}${fmt(e.emf ?? 0, 'V')}` +
        (e.R ? ` ${iw >= 0 ? '−' : '+'} I·r` : '')
    } else if (e.kind === 'wire') text = 'wire: no change'
    else text = `${nm} ${Math.abs(iw) < 1e-9 ? '(no current)' : iw > 0 ? 'with the current: −IR' : 'against the current: +IR'}`
    out.push({ e, from: at, to, dV, text })
    at = to
  }
  return out
}

/** Points of an element's path with each point's potential (for the potential landscape). */
export function pathOf(c: Circuit, e: CElem, s: Solution | null) {
  const nodes = new Map(c.nodes.map(n => [n.id, n]))
  const pts = [nodes.get(e.a)!.p, ...(e.via ?? []), nodes.get(e.b)!.p]
  const body = e.body ?? Math.floor((pts.length - 2) / 2)
  const va = s?.V[e.a] ?? 0, vb = s?.V[e.b] ?? 0
  return { pts, body, pot: pts.map((_, i) => (i <= body ? va : vb)) }
}
