// The Current Electricity chapter (NCERT Physics XII, Ch. 3) as interactive scenes.
import { CElem, Circuit, P, Solution, V3, fmt, fraction, solve } from './circuit'

export type Param = { id: string; label: string; min: number; max: number; step: number; value: number; unit: string; log?: boolean; hidden?: boolean }
export type Check = { label: string; book: string; sim: string; ok?: boolean }
export type Row = [string, string]
export type SceneKind = 'circuit' | 'drift' | 'slab' | 'ohm'

export interface Scene {
  id: string
  title: string
  icon: string
  ref: string                 // where it is in the book
  kind: SceneKind
  intro: string
  formula?: string
  params?: Param[]
  variants?: { id: string; label: string; params?: Record<string, number> }[]
  build?: (p: Record<string, number>, variant: string) => Circuit
  rows?: (s: Solution, p: Record<string, number>, variant: string, c: Circuit) => Row[]
  checks?: (s: Solution, p: Record<string, number>, variant: string, c: Circuit) => Check[]
  secret?: { variant: string; param: string; min: number; max: number }  // value the student must find
  hideValues?: boolean        // exercise: currents hidden until the student asks
  keywords: string[]          // for jumping here from a scanned page
}

const A = (x: number) => fmt(x, 'A')
const Vf = (x: number) => fmt(x, 'V')
const W = (x: number) => fmt(x, 'W')
const near = (a: number, b: number, tol = 0.01) => Math.abs(a - b) <= tol * Math.max(1, Math.abs(b))
const withFrac = (x: number, u: string) => { const f = fraction(x); return f ? `${f} ${u}` : fmt(x, u) }

// ---------------------------------------------------------------------------------- circuits
function cellCircuit(p: Record<string, number>): Circuit {
  return {
    flat: true, ground: 'N',
    nodes: [{ id: 'N', p: P(-2.6, -1.4), label: 'N (−)' }, { id: 'X', p: P(0, -1.4) }, { id: 'P', p: P(2.6, -1.4), label: 'P (+)' }],
    elems: [
      { id: 'cell', kind: 'cell', a: 'N', b: 'X', emf: p.emf, name: 'ε', param: 'emf' },
      { id: 'r', kind: 'R', a: 'X', b: 'P', R: Math.max(p.r, 1e-4), name: 'r (internal)', param: 'r', internal: true },
      { id: 'R', kind: 'R', a: 'P', b: 'N', R: Math.max(p.R, 1e-3), name: 'R (external)', param: 'R', via: [P(2.6, 1.6), P(-2.6, 1.6)], body: 1 },
    ],
    boxes: [{ from: P(-2.9, -0.9), to: P(2.9, -1.9), label: 'Cell (electrolyte)' }],
  }
}

function cellsCircuit(p: Record<string, number>, v: string): Circuit {
  if (v === 'parallel') return {
    flat: true, ground: 'B2',
    nodes: [{ id: 'B1', p: P(-2.6, 0.4), label: 'B₁' }, { id: 'B2', p: P(2.6, 0.4), label: 'B₂' }],
    elems: [
      { id: 'c1', kind: 'cell', a: 'B2', b: 'B1', emf: p.e1, R: p.r1, name: 'ε₁', param: 'e1', via: [P(2.6, 1.9), P(-2.6, 1.9)], body: 1, arrow: 'I₁' },
      { id: 'c2', kind: 'cell', a: 'B2', b: 'B1', emf: p.e2, R: p.r2, name: 'ε₂', param: 'e2', arrow: 'I₂' },
      { id: 'R', kind: 'R', a: 'B1', b: 'B2', R: p.R, name: 'R', param: 'R', via: [P(-2.6, -1.6), P(2.6, -1.6)], body: 1, arrow: 'I' },
    ],
  }
  const opp = v === 'opposing'
  return {
    flat: true, ground: 'C',
    nodes: [{ id: 'A', p: P(-3, -1.2), label: 'A' }, { id: 'B', p: P(0, -1.2), label: 'B' }, { id: 'C', p: P(3, -1.2), label: 'C' }],
    elems: [
      { id: 'c1', kind: 'cell', a: 'B', b: 'A', emf: p.e1, R: p.r1, name: 'ε₁', param: 'e1' },
      opp ? { id: 'c2', kind: 'cell', a: 'B', b: 'C', emf: p.e2, R: p.r2, name: 'ε₂', param: 'e2' }
        : { id: 'c2', kind: 'cell', a: 'C', b: 'B', emf: p.e2, R: p.r2, name: 'ε₂', param: 'e2' },
      { id: 'R', kind: 'R', a: 'A', b: 'C', R: p.R, name: 'R', param: 'R', via: [P(-3, 1.6), P(3, 1.6)], body: 1, arrow: 'I' },
    ],
  }
}

function fig315(): Circuit {
  return {
    flat: true, ground: 'g',
    nodes: [
      { id: 'a', p: P(-3, 0), label: 'a' }, { id: 'h', p: P(0, 2), label: 'h' }, { id: 'd', p: P(3, 0), label: 'd' },
      { id: 'b', p: P(-0.6, 0), label: 'b' }, { id: 'c', p: P(1.4, 0), label: 'c' }, { id: 'e', p: P(3, -2), label: 'e' },
      { id: 'f', p: P(-0.2, -2), label: 'f' }, { id: 'g', p: P(-1.7, -2), label: 'g' },
    ],
    elems: [
      { id: 'R30', kind: 'R', a: 'a', b: 'h', R: 30, name: '30 Ω', via: [P(-3, 2)], body: 1, arrow: 'I₁' },
      { id: 'w_hd', kind: 'wire', a: 'h', b: 'd', via: [P(3, 2)] },
      { id: 'R40', kind: 'R', a: 'b', b: 'a', R: 40, name: '40 Ω', arrow: 'I₃' },
      { id: 'R1a', kind: 'R', a: 'c', b: 'b', R: 1, name: '1 Ω' },
      { id: 'E45', kind: 'cell', a: 'd', b: 'c', emf: 45, name: '45 V' },
      { id: 'R20', kind: 'R', a: 'e', b: 'd', R: 20, name: '20 Ω', arrow: 'I₂' },
      { id: 'R1b', kind: 'R', a: 'f', b: 'e', R: 1, name: '1 Ω' },
      { id: 'E80', kind: 'cell', a: 'g', b: 'f', emf: 80, name: '80 V' },
      { id: 'w_ga', kind: 'wire', a: 'g', b: 'a', via: [P(-3, -2)] },
    ],
    loops: [
      { name: 'ahdcba', start: 'a', elems: ['R30', 'w_hd', 'E45', 'R1a', 'R40'] },
      { name: 'ahdefga', start: 'a', elems: ['R30', 'w_hd', 'R20', 'R1b', 'E80', 'w_ga'] },
    ],
  }
}

function cube(p: Record<string, number>): Circuit {
  const s = 1.3, R = p.R
  const pos: Record<string, V3> = {
    A: [-s, -s, s], B: [s, -s, s], C: [s, -s, -s], D: [-s, -s, -s],
    "A'": [-s, s, s], "B'": [s, s, s], "C'": [s, s, -s], "D'": [-s, s, -s],
  }
  const edges = ['A-B', 'B-C', 'C-D', 'D-A', "A'-B'", "B'-C'", "C'-D'", "D'-A'", "A-A'", "B-B'", "C-C'", "D-D'"]
  // orient each edge the way the current flows in Fig. 3.16 (away from A)
  const order = ['A', "A'", 'B', 'D', "B'", 'C', "D'", "C'"]
  const rank = (x: string) => [0, 1, 1, 1, 2, 2, 2, 3][order.indexOf(x)]
  return {
    flat: false, compact: true, ground: "C'", camera: [6.4, 4.4, 8.2],
    nodes: Object.entries(pos).map(([id, p]) => ({ id, p, label: id })),
    elems: [
      ...edges.map(ed => {
        let [a, b] = ed.split('-'); if (rank(a) > rank(b)) [a, b] = [b, a]
        return { id: a + b, kind: 'R' as const, a, b, R, name: `${a}${b}`, param: 'R' }
      }),
      { id: 'bat', kind: 'cell', a: "C'", b: 'A', emf: p.emf, name: 'ε', param: 'emf', body: 3,
        via: [[s + 0.9, s, -s], [s + 0.9, -s - 0.9, -s], [s + 0.9, -s - 0.9, s + 0.7], [-s, -s - 0.9, s + 0.7]] },
    ],
    loops: [{ name: "ABCC'EA", start: 'A', elems: ['AB', 'BC', "CC'", 'bat'] }],
  }
}

function fig317(): Circuit {
  return {
    flat: true, ground: 'D',
    nodes: [{ id: 'A', p: P(-3, 0), label: 'A' }, { id: 'B', p: P(0, 2.2), label: 'B' }, { id: 'C', p: P(0, 0), label: 'C' },
      { id: 'D', p: P(0, -2.2), label: 'D' }, { id: 'X', p: P(-1.5, 0) }],
    elems: [
      { id: 'AB', kind: 'R', a: 'A', b: 'B', R: 4, name: '4 Ω', arrow: 'I₂' },
      { id: 'BC', kind: 'R', a: 'B', b: 'C', R: 2, name: '2 Ω', arrow: 'I₂+I₃' },
      { id: 'CD', kind: 'R', a: 'C', b: 'D', R: 2, name: '2 Ω', arrow: 'I₂+I₃−I₁' },
      { id: 'AD', kind: 'R', a: 'A', b: 'D', R: 4, name: '4 Ω', arrow: 'I₁−I₂' },
      { id: 'CX', kind: 'R', a: 'C', b: 'X', R: 1, name: '1 Ω', arrow: 'I₁' },
      { id: 'E10', kind: 'cell', a: 'X', b: 'A', emf: 10, name: '10 V' },
      { id: 'E5', kind: 'cell', a: 'D', b: 'B', emf: 5, name: '5 V (E)', via: [P(2.2, -0.7), P(2.2, 0.7)], body: 1, arrow: 'I₃' },
    ],
    loops: [
      { name: 'ADCA', start: 'A', elems: ['AD', 'CD', 'CX', 'E10'] },
      { name: 'ABCA', start: 'A', elems: ['AB', 'BC', 'CX', 'E10'] },
      { name: 'BCDEB', start: 'B', elems: ['BC', 'CD', 'E5'] },
    ],
  }
}

function bridge(p: Record<string, number>, v: string): Circuit {
  const book = v === 'example'
  return {
    flat: true, ground: 'C',
    nodes: [{ id: 'A', p: P(-2.8, 0), label: 'A' }, { id: 'B', p: P(0, 2.1), label: 'B' }, { id: 'C', p: P(2.8, 0), label: 'C' }, { id: 'D', p: P(0, -2.1), label: 'D' }],
    elems: [
      { id: 'R2', kind: 'R', a: 'A', b: 'B', R: p.R2, name: book ? 'AB' : 'R₂', param: 'R2', arrow: book ? 'I₁' : undefined },
      { id: 'R4', kind: 'R', a: 'B', b: 'C', R: p.R4, name: book ? 'BC' : 'R₄ (unknown)', param: 'R4', hidden: !book },
      { id: 'R1', kind: 'R', a: 'A', b: 'D', R: p.R1, name: book ? 'DA' : 'R₁', param: 'R1', arrow: book ? 'I₂' : undefined },
      { id: 'R3', kind: 'R', a: 'D', b: 'C', R: p.R3, name: book ? 'CD' : 'R₃ (standard)', param: 'R3' },
      { id: 'G', kind: 'galv', a: 'B', b: 'D', R: p.Rg, name: 'G', param: 'Rg', arrow: 'Ig' },
      { id: 'E', kind: 'cell', a: 'C', b: 'A', emf: p.emf, name: 'ε', param: 'emf', via: [P(2.8, -3.1), P(-2.8, -3.1)], body: 1 },
    ],
    loops: [
      { name: 'ADBA', start: 'A', elems: ['R1', 'G', 'R2'] },
      { name: 'CBDC', start: 'C', elems: ['R4', 'G', 'R3'] },
    ],
  }
}

function ex37(): Circuit {
  return {
    flat: true, ground: 'C',
    nodes: [{ id: 'A', p: P(-2.4, 0.5), label: 'A' }, { id: 'B', p: P(0, 2.5), label: 'B' }, { id: 'C', p: P(2.4, 0.5), label: 'C' },
      { id: 'D', p: P(0, -1.5), label: 'D' }, { id: 'X', p: P(0.4, -3) }],
    elems: [
      { id: 'AB', kind: 'R', a: 'A', b: 'B', R: 10, name: '10 Ω' },
      { id: 'BC', kind: 'R', a: 'B', b: 'C', R: 5, name: '5 Ω' },
      { id: 'BD', kind: 'R', a: 'B', b: 'D', R: 5, name: '5 Ω' },
      { id: 'AD', kind: 'R', a: 'A', b: 'D', R: 5, name: '5 Ω' },
      { id: 'DC', kind: 'R', a: 'D', b: 'C', R: 10, name: '10 Ω' },
      { id: 'E', kind: 'cell', a: 'C', b: 'X', emf: 10, name: '10 V', via: [P(2.4, -3)], body: 1 },
      { id: 'Rs', kind: 'R', a: 'X', b: 'A', R: 10, name: '10 Ω', via: [P(-2.4, -3)], body: 0 },
    ],
    loops: [{ name: 'ABDA', start: 'A', elems: ['AB', 'BD', 'AD'] }, { name: 'BCDB', start: 'B', elems: ['BC', 'DC', 'BD'] }],
  }
}

function transmission(p: Record<string, number>): Circuit {
  const P_ = p.P * 1000, V = p.V, I = P_ / V
  return {
    flat: true, ground: 'N', camera: [0, 7.2, 8.6],
    nodes: [{ id: 'N', p: P(-4.2, -2.3), label: 'Power station' }, { id: 'S', p: P(-4.2, 2.3) },
      { id: 'T1', p: P(4.2, 2.3), label: 'Town' }, { id: 'T2', p: P(4.2, -2.3) }],
    elems: [
      { id: 'gen', kind: 'cell', a: 'N', b: 'S', emf: V + I * p.Rc, name: 'Generator' },
      { id: 'c1', kind: 'R', a: 'S', b: 'T1', R: p.Rc / 2, name: 'cable (Rc/2)', param: 'Rc' },
      { id: 'load', kind: 'R', a: 'T1', b: 'T2', R: V * V / P_, name: 'homes & factories', param: 'P' },
      { id: 'c2', kind: 'R', a: 'T2', b: 'N', R: p.Rc / 2, name: 'cable (Rc/2)', param: 'Rc' },
    ],
  }
}

export function ohmCircuit(device: string): Circuit {
  return {
    flat: true, ground: 'N',
    nodes: [{ id: 'N', p: P(-2.4, -1.4) }, { id: 'P', p: P(2.4, -1.4) }, { id: 'M', p: P(0, 1.4) }],
    elems: [
      { id: 'bat', kind: 'cell', a: 'N', b: 'P', emf: 0, name: 'V', param: 'V' },
      { id: 'dev', kind: 'device', a: 'P', b: 'M', name: device, via: [P(2.4, 1.4)], body: 1 },
      { id: 'amm', kind: 'wire', a: 'M', b: 'N', via: [P(-2.4, 1.4)], name: 'ammeter' },
    ],
  }
}

// ---------------------------------------------------------------------------------- scenes
export const SCENES: Scene[] = [
  {
    id: 'drift', title: 'Electron drift', icon: '⚛️', kind: 'drift', ref: '§3.3–3.5 · Fig. 3.1, 3.3, 3.4 · Ex. 3.1, 3.2',
    intro: 'Free electrons zig-zag through the metal, bouncing off vibrating positive ions. Switch on the electric field: every electron is pushed the same way between collisions, so the whole swarm slowly drifts against E. That slow drift is the current.',
    formula: 'v_d = eEτ/m · I = n e A v_d · ρ = m/(n e² τ)',
    keywords: ['drift', 'relaxation time', 'mobility', 'free electron', 'collision', 'current density'],
  },
  {
    id: 'slab', title: 'Resistance R = ρl/A', icon: '🧱', kind: 'slab', ref: '§3.4, 3.7, 3.8 · Fig. 3.2, 3.8–3.10 · Ex. 3.3, 3.4',
    intro: 'Resistance depends on the material (resistivity ρ), on the length and on the cross-section. Join two slabs end to end and R doubles; cut one lengthwise and each half has 2R. Heat it and a metal’s resistivity rises.',
    formula: 'R = ρ l / A · ρ_T = ρ₀[1 + α(T − T₀)]',
    keywords: ['resistivity', 'resistance', 'cross-section', 'temperature coefficient', 'nichrome', 'conductivity'],
  },
  {
    id: 'ohm', title: "Ohm's law & its limits", icon: '📈', kind: 'ohm', ref: '§3.4, 3.6 · Fig. 3.5–3.7',
    intro: 'For a resistor, V ∝ I: the V–I graph is a straight line. A diode is not symmetric (reverse the battery and almost no current flows), and GaAs can have more than one voltage for the same current.',
    formula: 'V = R I',
    keywords: ["ohm's law", 'ohm’s law', 'limitations', 'diode', 'gaas', 'non-ohmic', 'v-i'],
  },
  {
    id: 'cell', title: 'Cell, emf & internal resistance', icon: '🔋', kind: 'circuit', ref: '§3.9, 3.10 · Fig. 3.11, 3.12 · Exercises 3.1, 3.2',
    intro: 'Inside the cell the current has to get through the electrolyte, which has a resistance r. So the voltage at the terminals is less than the emf whenever current flows. Turn on “Potential landscape” to see the drop.',
    formula: 'I = ε/(R + r) · V = ε − I r · P = I²R',
    params: [
      { id: 'emf', label: 'emf ε', min: 1, max: 24, step: 0.5, value: 10, unit: 'V' },
      { id: 'r', label: 'internal r', min: 0, max: 10, step: 0.1, value: 3, unit: 'Ω' },
      { id: 'R', label: 'external R', min: 0, max: 50, step: 0.5, value: 17, unit: 'Ω' },
    ],
    build: p => cellCircuit(p),
    rows: (s, p) => {
      const I = s.I.R, V = s.V.P - s.V.N
      return [['Current I', A(I)], ['Terminal voltage V', Vf(V)], ['Lost inside (I r)', Vf(I * p.r)],
        ['Power in R (I²R)', W(I * I * p.R)], ['Wasted in cell (I²r)', W(I * I * p.r)],
        ['Max current ε/r (R = 0)', p.r > 0 ? A(p.emf / p.r) : '∞ (ideal cell)']]
    },
    checks: (s, p) => {
      const out: Check[] = [{ label: 'I = ε/(R + r)', book: A(p.emf / (Math.max(p.R, 1e-3) + Math.max(p.r, 1e-4))), sim: A(s.I.R) }]
      if (p.emf === 10 && p.r === 3 && p.R === 17)
        out.push({ label: 'Exercise 3.2: R and terminal V', book: '17 Ω, 8.5 V', sim: `${fmt(p.R, 'Ω')}, ${Vf(s.V.P - s.V.N)}` })
      return out
    },
    keywords: ['emf', 'internal resistance', 'electromotive', 'terminal voltage', 'electrical energy', 'power'],
  },
  {
    id: 'cells', title: 'Cells in series & parallel', icon: '🔋', kind: 'circuit', ref: '§3.11 · Fig. 3.13, 3.14 · Eq. 3.45–3.59',
    intro: 'Cells in series add their emfs and their internal resistances (if one is reversed its emf subtracts). Cells in parallel behave like one cell whose emf is a resistance-weighted average.',
    formula: 'Series: ε = ε₁ + ε₂, r = r₁ + r₂ · Parallel: 1/r = 1/r₁ + 1/r₂, ε/r = ε₁/r₁ + ε₂/r₂',
    variants: [{ id: 'series', label: 'Series' }, { id: 'opposing', label: 'Series, one reversed' }, { id: 'parallel', label: 'Parallel' }],
    params: [
      { id: 'e1', label: 'ε₁', min: 0, max: 12, step: 0.5, value: 6, unit: 'V' },
      { id: 'r1', label: 'r₁', min: 0.1, max: 5, step: 0.1, value: 1, unit: 'Ω' },
      { id: 'e2', label: 'ε₂', min: 0, max: 12, step: 0.5, value: 3, unit: 'V' },
      { id: 'r2', label: 'r₂', min: 0.1, max: 5, step: 0.1, value: 2, unit: 'Ω' },
      { id: 'R', label: 'external R', min: 0.5, max: 30, step: 0.5, value: 6, unit: 'Ω' },
    ],
    build: (p, v) => cellsCircuit(p, v),
    rows: (s, p, v) => {
      const [eq, req] = v === 'parallel' ? [(p.e1 * p.r2 + p.e2 * p.r1) / (p.r1 + p.r2), p.r1 * p.r2 / (p.r1 + p.r2)]
        : v === 'opposing' ? [p.e1 - p.e2, p.r1 + p.r2] : [p.e1 + p.e2, p.r1 + p.r2]
      const rows: Row[] = [['Equivalent emf ε_eq', Vf(eq)], ['Equivalent r_eq', fmt(req, 'Ω')], ['Current in R', A(s.I.R)]]
      if (v === 'parallel') rows.push(['Current from cell 1', A(s.I.c1)], ['Current from cell 2', A(s.I.c2)])
      return rows
    },
    checks: (s, p, v) => {
      const [eq, req] = v === 'parallel' ? [(p.e1 * p.r2 + p.e2 * p.r1) / (p.r1 + p.r2), p.r1 * p.r2 / (p.r1 + p.r2)]
        : v === 'opposing' ? [p.e1 - p.e2, p.r1 + p.r2] : [p.e1 + p.e2, p.r1 + p.r2]
      return [{ label: 'One equivalent cell: I = ε_eq/(R + r_eq)', book: A(eq / (p.R + req)), sim: A(s.I.R) }]
    },
    keywords: ['series', 'parallel', 'combination of cells', 'cells in'],
  },
  {
    id: 'kirchhoff', title: "Kirchhoff's rules", icon: '🔀', kind: 'circuit', ref: '§3.12 · Fig. 3.15',
    intro: 'Junction rule: current in = current out at every junction (click a junction). Loop rule: walk round any closed loop and the rises and drops of potential add up to zero (press a loop button and watch the walker).',
    formula: 'ΣI(in) = ΣI(out) · ΣΔV (closed loop) = 0',
    build: () => fig315(),
    rows: s => [['I₁ (book arrow a → h)', A(s.I.R30)], ['I₂ (book arrow → e → d)', A(s.I.R20)], ['I₃ (book arrow b → a)', A(s.I.R40)]],
    checks: s => {
      const I1 = s.I.R30, I2 = s.I.R20, I3 = s.I.R40
      return [
        { label: 'Junction a: I₃ = I₁ + I₂', book: 'equal', sim: `${A(I3)} = ${A(I1 + I2)}`, ok: near(I3, I1 + I2) },
        { label: 'Loop ahdcba: −30I₁ − 41I₃ + 45', book: '0', sim: fmt(-30 * I1 - 41 * I3 + 45, 'V'), ok: near(-30 * I1 - 41 * I3 + 45, 0) },
        { label: 'Loop ahdefga: −30I₁ + 21I₂ − 80', book: '0', sim: fmt(-30 * I1 + 21 * I2 - 80, 'V'), ok: near(-30 * I1 + 21 * I2 - 80, 0) },
      ]
    },
    keywords: ['kirchhoff', 'junction rule', 'loop rule'],
  },
  {
    id: 'cube', title: 'Cube of resistors', icon: '🧊', kind: 'circuit', ref: 'Example 3.5 · Fig. 3.16',
    intro: 'Twelve equal resistors on the edges of a cube, with a battery across opposite corners. Symmetry splits the current 3I → I → I/2 → I. Turn on “Potential landscape”: the cube rearranges into four levels of potential.',
    formula: 'R_eq = ε / 3I = (5/6) R',
    params: [{ id: 'R', label: 'each edge R', min: 0.5, max: 10, step: 0.5, value: 1, unit: 'Ω' },
      { id: 'emf', label: 'battery ε', min: 1, max: 20, step: 1, value: 10, unit: 'V' }],
    build: p => cube(p),
    rows: (s, p) => [['Total current 3I', withFrac(s.I.bat, 'A')], ['Current in AB, AD, AA′', withFrac(s.I.AB, 'A')],
      ['Current in middle edges', withFrac(s.I.BC, 'A')], ['Equivalent resistance', withFrac(p.emf / s.I.bat, 'Ω')]],
    checks: (s, p) => {
      const out: Check[] = [{ label: 'R_eq = (5/6)R', book: withFrac(5 / 6 * p.R, 'Ω'), sim: withFrac(p.emf / s.I.bat, 'Ω'), ok: near(p.emf / s.I.bat, 5 / 6 * p.R) }]
      if (p.R === 1 && p.emf === 10) out.push({ label: 'Example 3.5: total current, I', book: '12 A, 4 A', sim: `${A(s.I.bat)}, ${A(s.I.AB)}`, ok: near(s.I.bat, 12) && near(s.I.AB, 4) })
      return out
    },
    keywords: ['cube', 'cubical network', 'symmetry'],
  },
  {
    id: 'network', title: 'Two-battery network', icon: '🕸️', kind: 'circuit', ref: 'Example 3.6 · Fig. 3.17',
    intro: 'This network cannot be reduced to series and parallel parts, so Kirchhoff’s rules are needed. The simulator solves all the loops at once; compare its answers with the book’s.',
    build: () => fig317(),
    checks: s => {
      const rows: [string, string, number][] = [['AB', '5/8', s.I.AB], ['CA', '2 1/2', s.I.CX], ['DEB', '1 7/8', s.I.E5],
        ['AD', '1 7/8', s.I.AD], ['CD', '0', s.I.CD], ['BC', '2 1/2', s.I.BC]]
      const val = (t: string) => t.split(' ').reduce((a, x) => a + (x.includes('/') ? +x.split('/')[0] / +x.split('/')[1] : +x), 0)
      return rows.map(([k, b, x]) => ({ label: `Current in ${k}`, book: `${b} A`, sim: withFrac(Math.abs(x) < 1e-9 ? 0 : x, 'A'), ok: near(x, val(b), 0.001) }))
    },
    keywords: ['network', 'branch'],
  },
  {
    id: 'wheatstone', title: 'Wheatstone bridge', icon: '⚖️', kind: 'circuit', ref: '§3.13 · Fig. 3.18 · Example 3.7 · Fig. 3.19',
    intro: 'Four resistors with a galvanometer G across the middle. When R₂/R₁ = R₄/R₃ the points B and D are at the same potential and no current flows through G (null deflection). Use it to find an unknown resistance.',
    formula: 'Balanced when R₂/R₁ = R₄/R₃ → R₄ = R₃ R₂ / R₁',
    variants: [
      { id: 'balance', label: 'Find the unknown R₄', params: { R1: 10, R2: 20, R3: 5, R4: 30, Rg: 15, emf: 6 } },
      { id: 'example', label: 'Example 3.7', params: { R1: 60, R2: 100, R3: 5, R4: 10, Rg: 15, emf: 10 } },
    ],
    params: [
      { id: 'R1', label: 'R₁ (AD)', min: 1, max: 100, step: 1, value: 10, unit: 'Ω' },
      { id: 'R2', label: 'R₂ (AB)', min: 1, max: 100, step: 1, value: 20, unit: 'Ω' },
      { id: 'R3', label: 'R₃ (DC, standard)', min: 1, max: 100, step: 0.5, value: 5, unit: 'Ω' },
      { id: 'R4', label: 'R₄ (BC)', min: 1, max: 100, step: 1, value: 30, unit: 'Ω' },
      { id: 'Rg', label: 'galvanometer', min: 1, max: 100, step: 1, value: 15, unit: 'Ω' },
      { id: 'emf', label: 'battery ε', min: 1, max: 20, step: 1, value: 6, unit: 'V' },
    ],
    secret: { variant: 'balance', param: 'R4', min: 5, max: 90 },
    build: (p, v) => bridge(p, v),
    rows: (s, p, v) => {
      const ig = s.I.G
      const rows: Row[] = [['Galvanometer current I_g', fmt(ig, 'A')], ['Potential at B', Vf(s.V.B)], ['Potential at D', Vf(s.V.D)]]
      if (v === 'balance') rows.push(Math.abs(ig) < 2e-5
        ? ['Balanced ✓ so R₄ = R₃R₂/R₁', fmt(p.R3 * p.R2 / p.R1, 'Ω')]
        : ['Not balanced yet', ig > 0 ? 'increase R₃ (current B → D)' : 'decrease R₃ (current D → B)'])
      return rows
    },
    checks: (s, p, v) => v === 'example'
      ? [{ label: 'Example 3.7: galvanometer current', book: '4.87 mA', sim: fmt(s.I.G, 'A'), ok: near(s.I.G, 0.00487, 0.01) }]
      : [{ label: 'Balance condition R₂/R₁ = R₄/R₃', book: `R₂/R₁ = ${(p.R2 / p.R1).toFixed(3)}`, sim: `R₄/R₃ = ${Math.abs(s.I.G) < 2e-5 ? (p.R2 / p.R1).toFixed(3) : '?'}`, ok: Math.abs(s.I.G) < 2e-5 ? true : undefined }],
    keywords: ['wheatstone', 'bridge', 'galvanometer', 'null', 'meter bridge', 'balance'],
  },
  {
    id: 'ex37', title: 'Exercise 3.7 (try it)', icon: '✏️', kind: 'circuit', ref: 'Exercise 3.7 · Fig. 3.20', hideValues: true,
    intro: 'Work out the current in each branch yourself first. The currents are hidden: press “Show currents” to check your answer, then walk the loops to see why.',
    build: () => ex37(),
    rows: s => ['AB', 'BC', 'AD', 'DC', 'BD'].map(k => [`Current ${k}`, withFrac(s.I[k], 'A')] as Row).concat([['Total from battery', withFrac(s.I.E, 'A')]]),
    keywords: [],
  },
  {
    id: 'transmission', title: 'Power transmission', icon: '🗼', kind: 'circuit', ref: '§3.9 · Eq. 3.34, 3.35',
    intro: 'A town needs power P. The long cables have resistance R_c and waste I²R_c. For the same power, a higher voltage means a smaller current, so the loss falls as 1/V². That is why transmission lines carry very high voltages.',
    formula: 'P = V I · P_c = I² R_c = P² R_c / V²',
    params: [
      { id: 'V', label: 'transmission voltage', min: 220, max: 33000, step: 1, value: 220, unit: 'V', log: true },
      { id: 'P', label: 'power needed', min: 1, max: 50, step: 1, value: 10, unit: 'kW' },
      { id: 'Rc', label: 'cable resistance', min: 0.5, max: 20, step: 0.5, value: 5, unit: 'Ω' },
    ],
    build: p => transmission(p),
    rows: (s, p) => {
      const I = s.I.load, loss = I * I * p.Rc
      return [['Current in the cables', A(I)], ['Power delivered', W(p.P * 1000)], ['Power wasted in cables', W(loss)],
        ['Wasted, as % of delivered', `${(100 * loss / (p.P * 1000)).toPrecision(3)} %`]]
    },
    checks: (s, p) => [{ label: 'P_c = P²R_c/V²', book: W((p.P * 1000) ** 2 * p.Rc / p.V ** 2), sim: W(s.I.load ** 2 * p.Rc), ok: true }],
    keywords: ['transmission', 'power loss', 'high voltage', 'transformer'],
  },
]

export const defaults = (sc: Scene, variant?: string) => {
  const p = Object.fromEntries((sc.params ?? []).map(x => [x.id, x.value]))
  const v = sc.variants?.find(x => x.id === variant)
  return { ...p, ...(v?.params ?? {}) }
}

/** Pick the scene that best matches text from a scanned page / topic. */
export function sceneFor(text: string): string | null {
  const t = text.toLowerCase()
  let best: string | null = null, n = 0
  for (const sc of SCENES) {
    const hits = sc.keywords.filter(k => t.includes(k)).length
    if (hits > n) { n = hits; best = sc.id }
  }
  return best
}

/** Reference current & power for a scene (dot speed and heat glow are scaled to these). */
export function refsOf(sc: Scene, variant: string) {
  if (!sc.build) return { I: 1, P: 1 }
  const c = sc.build(defaults(sc, variant), variant), s = solve(c)
  let I = 1e-9, P = 1e-9
  for (const e of c.elems) {
    const i = Math.abs(s.I[e.id] ?? 0); I = Math.max(I, i)
    if (e.kind === 'R') P = Math.max(P, i * i * (e.R ?? 0))
  }
  return { I, P }
}
export type { CElem }
