// NCERT Mathematics XI · Chapter 2 Relations and Functions + Chapter 3 Trigonometric Functions — 3D lab.
// Scene ids: cart-* · arrow-* · fn-* · angle-* · radian-* · unit-* · trig-* · sum · identity
import { useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { Html, Line, OrbitControls } from '@react-three/drei'
import * as THREE from 'three'
import type { Nav } from '../App'
import Practice, { PracticeQ, rnd, pick, f2 } from '../components/Practice'

type V3 = [number, number, number]
const PI = Math.PI, deg = PI / 180
const UP = new THREE.Vector3(0, 1, 0)
const BLUE = '#38bdf8', GOLD = '#facc15', PINK = '#f472b6', GREEN = '#4ade80', RED = '#f87171', GREY = '#64748b'

// ------------------------------------------------------------------ helpers
function Arrow({ from, vec, color = GOLD, label, r = 0.03 }: { from: V3; vec: V3; color?: string; label?: string; r?: number }) {
  const v = new THREE.Vector3(...vec), L = v.length()
  if (L < 0.02) return null
  const q = new THREE.Quaternion().setFromUnitVectors(UP, v.clone().normalize()), head = Math.min(0.25, L * 0.4)
  return <group position={from} quaternion={q}>
    <mesh position={[0, (L - head) / 2, 0]} scale={[r, Math.max(L - head, 0.001), r]}><cylinderGeometry args={[1, 1, 1, 10]} /><meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.3} /></mesh>
    <mesh position={[0, L - head / 2, 0]}><coneGeometry args={[r * 3, head, 12]} /><meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.3} /></mesh>
    {label && <Html position={[0, L + 0.18, 0]} center zIndexRange={[5, 0]}><span className="rx-cond small" style={{ color }}>{label}</span></Html>}
  </group>
}
const Lbl = ({ p, children, cls = 'rx-name', color }: { p: V3; children: React.ReactNode; cls?: string; color?: string }) =>
  <Html position={p} center zIndexRange={[5, 0]}><span className={cls} style={color ? { color } : undefined}>{children}</span></Html>
const Dot = ({ p, r = 0.08, color = GOLD, open = false }: { p: V3; r?: number; color?: string; open?: boolean }) =>
  <mesh position={p}><sphereGeometry args={[r, 20, 14]} /><meshStandardMaterial color={open ? '#05070d' : color} emissive={color} emissiveIntensity={open ? 0.1 : 0.5} /></mesh>
function useClock(playing: boolean, key?: unknown) {
  const t = useRef(0); const [, f] = useState(0)
  useEffect(() => { t.current = 0 }, [key])
  useFrame((_, dt) => { if (playing) { t.current += Math.min(dt, 0.05); f(x => (x + 1) % 1e6) } })
  return t.current
}
function Slider({ label, value, min, max, step, onChange, show }: { label: string; value: number; min: number; max: number; step: number; onChange: (v: number) => void; show: string }) {
  return <label className="param"><span>{label}</span><input type="range" min={min} max={max} step={step} value={value} onChange={e => onChange(+e.target.value)} /><b>{show}</b></label>
}
function Facts({ rows }: { rows: [string, React.ReactNode][] }) {
  return <table className="facts"><tbody>{rows.map(([k, v]) => <tr key={k}><td>{k}</td><td><b>{v}</b></td></tr>)}</tbody></table>
}
const fmt = (v: number, d = 3) => !isFinite(v) || Math.abs(v) > 1e6 ? 'not defined' : Math.abs(v - Math.round(v)) < 1e-9 ? String(Math.round(v)) : v.toFixed(d)

/** Axes in the x–y plane with ticks. sx, sy = world units per maths unit. */
function Axes({ xr, yr, sx, sy, xt = 1, yt = 1, xlab, piTicks = false }: { xr: [number, number]; yr: [number, number]; sx: number; sy: number; xt?: number; yt?: number; xlab?: boolean; piTicks?: boolean }) {
  const ticks: React.ReactNode[] = []
  if (piTicks) {
    for (let k = Math.ceil(xr[0] / (PI / 2)); k <= Math.floor(xr[1] / (PI / 2)); k++) {
      if (k === 0) continue
      const x = k * PI / 2 * sx, lab = k % 2 === 0 ? `${k / 2 === 1 ? '' : k / 2 === -1 ? '−' : String(k / 2).replace('-', '−')}π` : `${k < 0 ? '−' : ''}${Math.abs(k) === 1 ? '' : Math.abs(k)}π/2`
      ticks.push(<group key={'x' + k}><Line points={[[x, -0.07, 0], [x, 0.07, 0]]} color="#94a3b8" /><Lbl p={[x, -0.3, 0]} cls="rx-cond small">{lab}</Lbl></group>)
    }
  } else if (xlab !== false) {
    for (let v = Math.ceil(xr[0] / xt) * xt; v <= xr[1]; v += xt) if (Math.abs(v) > 1e-9)
      ticks.push(<group key={'x' + v}><Line points={[[v * sx, -0.07, 0], [v * sx, 0.07, 0]]} color="#94a3b8" /><Lbl p={[v * sx, -0.28, 0]} cls="rx-cond small">{String(+v.toFixed(2)).replace('-', '−')}</Lbl></group>)
  }
  for (let v = Math.ceil(yr[0] / yt) * yt; v <= yr[1]; v += yt) if (Math.abs(v) > 1e-9)
    ticks.push(<group key={'y' + v}><Line points={[[-0.07, v * sy, 0], [0.07, v * sy, 0]]} color="#94a3b8" /><Lbl p={[-0.32, v * sy, 0]} cls="rx-cond small">{String(+v.toFixed(2)).replace('-', '−')}</Lbl></group>)
  return <group>
    <gridHelper args={[40, 40, '#1e293b', '#111827']} rotation={[PI / 2, 0, 0]} position={[0, 0, -0.05]} />
    <Arrow from={[xr[0] * sx - 0.3, 0, 0]} vec={[(xr[1] - xr[0]) * sx + 0.6, 0, 0]} color="#cbd5e1" r={0.012} />
    <Arrow from={[0, yr[0] * sy - 0.3, 0]} vec={[0, (yr[1] - yr[0]) * sy + 0.6, 0]} color="#cbd5e1" r={0.012} />
    <Lbl p={[xr[1] * sx + 0.55, 0, 0]} cls="rx-cond small">x</Lbl><Lbl p={[0, yr[1] * sy + 0.55, 0]} cls="rx-cond small">y</Lbl><Lbl p={[-0.2, -0.22, 0]} cls="rx-cond small">O</Lbl>
    {ticks}
  </group>
}
/** Plot y = f(x), breaking at jumps and where f is undefined. */
function Curve({ f, xr, sx, sy, ymax, color = BLUE, width = 3, n = 800, dashed = false }: { f: (x: number) => number; xr: [number, number]; sx: number; sy: number; ymax: number; color?: string; width?: number; n?: number; dashed?: boolean }) {
  const segs = useMemo(() => {
    const out: V3[][] = []; let cur: V3[] = []; let prev = NaN
    for (let i = 0; i <= n; i++) {
      const x = xr[0] + (xr[1] - xr[0]) * i / n, y = f(x)
      const bad = !isFinite(y) || Math.abs(y) > ymax * 1.6
      if (bad || (isFinite(prev) && Math.abs(y - prev) > ymax * 0.8)) { if (cur.length > 1) out.push(cur); cur = [] }
      if (!bad) cur.push([x * sx, THREE.MathUtils.clamp(y, -ymax * 1.6, ymax * 1.6) * sy, 0.02])
      prev = bad ? NaN : y
    }
    if (cur.length > 1) out.push(cur)
    return out
  }, [f, xr[0], xr[1], sx, sy, ymax, n])
  return <group>{segs.map((s, i) => <Line key={i} points={s} color={color} lineWidth={width} dashed={dashed} dashSize={0.15} gapSize={0.1} />)}</group>
}

// ------------------------------------------------------------------ Ch 2: cartesian products (Fig 2.1–2.3, Example 4, 5)
const CART: Record<string, { A: string[]; B: string[]; fig: string; aName: string; bName: string }> = {
  colours: { A: ['red', 'blue'], B: ['b', 'c', 's'], fig: 'Fig 2.1', aName: 'colours', bName: 'bag, coat, shirt' },
  plates: { A: ['DL', 'MP', 'KA'], B: ['01', '02', '03'], fig: 'Fig 2.2', aName: 'states', bName: 'codes' },
  points: { A: ['a₁', 'a₂'], B: ['b₁', 'b₂', 'b₃', 'b₄'], fig: 'Fig 2.3', aName: 'A', bName: 'B' },
}
function CartScene({ mode, playing }: { mode: string; playing: boolean }) {
  const t = useClock(playing, mode)
  if (mode === 'cube') {
    const pts: V3[] = []; for (const a of [1, 2]) for (const b of [1, 2]) for (const c of [1, 2]) pts.push([a, b, c])
    const shown = Math.min(8, Math.floor(t * 2) + 1)
    return <group position={[-1.2, -1.2, -1.2]}>
      <Arrow from={[0, 0, 0]} vec={[3, 0, 0]} color="#cbd5e1" r={0.012} label="x" /><Arrow from={[0, 0, 0]} vec={[0, 3, 0]} color="#cbd5e1" r={0.012} label="y" /><Arrow from={[0, 0, 0]} vec={[0, 0, 3]} color="#cbd5e1" r={0.012} label="z" />
      {[1, 2].map(v => <group key={v}><Lbl p={[v, -0.25, 0]} cls="rx-cond small">{v}</Lbl><Lbl p={[-0.25, v, 0]} cls="rx-cond small">{v}</Lbl><Lbl p={[0, -0.25, v]} cls="rx-cond small">{v}</Lbl></group>)}
      {[[1, 1, 1, 2, 1, 1], [1, 2, 1, 2, 2, 1], [1, 1, 2, 2, 1, 2], [1, 2, 2, 2, 2, 2], [1, 1, 1, 1, 2, 1], [2, 1, 1, 2, 2, 1], [1, 1, 2, 1, 2, 2], [2, 1, 2, 2, 2, 2], [1, 1, 1, 1, 1, 2], [2, 1, 1, 2, 1, 2], [1, 2, 1, 1, 2, 2], [2, 2, 1, 2, 2, 2]].map((e, i) =>
        <Line key={i} points={[[e[0], e[1], e[2]], [e[3], e[4], e[5]]]} color="#334155" />)}
      {pts.slice(0, shown).map((p, i) => <group key={i}><Dot p={p} r={0.1} color={i === shown - 1 ? PINK : GOLD} /><Lbl p={[p[0], p[1] + 0.25, p[2]]} cls="rx-cond small">({p.join(', ')})</Lbl></group>)}
    </group>
  }
  const C = CART[mode] ?? CART.colours, n = C.A.length * C.B.length, shown = Math.min(n, Math.floor(t * 1.5) + 1)
  const gx = 1.6, gy = 1.1, ox = -(C.A.length - 1) * gx / 2, oy = -(C.B.length - 1) * gy / 2
  return <group>
    {C.A.map((a, i) => <group key={a}><Line points={[[ox + i * gx, oy - 0.6, 0], [ox + i * gx, oy + (C.B.length - 1) * gy + 0.4, 0]]} color="#475569" lineWidth={2} />
      <Lbl p={[ox + i * gx, oy - 0.9, 0]} color={mode === 'colours' ? (a === 'red' ? RED : BLUE) : undefined}>{a}</Lbl></group>)}
    {C.B.map((b, j) => <group key={b}><Line points={[[ox - 0.6, oy + j * gy, 0], [ox + (C.A.length - 1) * gx + 0.4, oy + j * gy, 0]]} color="#475569" lineWidth={2} />
      <Lbl p={[ox - 0.95, oy + j * gy, 0]}>{b}</Lbl></group>)}
    {C.A.flatMap((a, i) => C.B.map((b, j) => ({ a, b, i, j }))).slice(0, shown).map(({ a, b, i, j }, k) =>
      <group key={a + b}><Dot p={[ox + i * gx, oy + j * gy, 0]} r={0.11} color={k === shown - 1 ? PINK : mode === 'colours' ? (a === 'red' ? RED : BLUE) : GOLD} />
        <Lbl p={[ox + i * gx + 0.45, oy + j * gy + 0.25, 0]} cls="rx-cond small">({a}, {b})</Lbl></group>)}
  </group>
}

// ------------------------------------------------------------------ Ch 2: arrow diagrams (Fig 2.4–2.7, Example 11, Exercise 2.3)
type Rel = { A: string[]; B: string[]; pairs: [string, string][]; fig: string; rule: string }
const RELS: Record<string, Rel> = {
  names: { A: ['a', 'b', 'c'], B: ['Ali', 'Bhanu', 'Binoy', 'Chandra', 'Divya'], pairs: [['a', 'Ali'], ['b', 'Bhanu'], ['b', 'Binoy'], ['c', 'Chandra']], fig: 'Fig 2.4', rule: 'x is the first letter of the name y' },
  plus1: { A: ['1', '2', '3', '4', '5', '6'], B: ['1', '2', '3', '4', '5', '6'], pairs: [['1', '2'], ['2', '3'], ['3', '4'], ['4', '5'], ['5', '6']], fig: 'Fig 2.5 · Example 7', rule: 'y = x + 1' },
  square: { A: ['9', '4', '25'], B: ['5', '3', '2', '1', '−2', '−3', '−5'], pairs: [['9', '3'], ['9', '−3'], ['4', '2'], ['4', '−2'], ['25', '5'], ['25', '−5']], fig: 'Fig 2.6 · Example 8', rule: 'x is the square of y' },
  minus2: { A: ['5', '6', '7'], B: ['3', '4', '5'], pairs: [['5', '3'], ['6', '4'], ['7', '5']], fig: 'Fig 2.7 · Exercise 2.2 Q4', rule: 'y = x − 2' },
  ex11a: { A: ['2', '3', '4'], B: ['1', '2'], pairs: [['2', '1'], ['3', '1'], ['4', '2']], fig: 'Example 11 (i)', rule: '{(2,1),(3,1),(4,2)}' },
  ex11b: { A: ['2', '3', '4'], B: ['2', '3', '4'], pairs: [['2', '2'], ['2', '4'], ['3', '3'], ['4', '4']], fig: 'Example 11 (ii)', rule: '{(2,2),(2,4),(3,3),(4,4)}' },
  ex23c: { A: ['1', '2'], B: ['3', '5'], pairs: [['1', '3'], ['1', '5'], ['2', '5']], fig: 'Exercise 2.3 Q1 (iii)', rule: '{(1,3),(1,5),(2,5)}' },
}
function ArrowScene({ rel, playing }: { rel: Rel; playing: boolean }) {
  const t = useClock(playing, rel)
  const pos = (set: string[], i: number, x: number): V3 => [x, ((set.length - 1) / 2 - i) * Math.min(0.75, 4.2 / set.length), 0.05]
  const imgs = (a: string) => rel.pairs.filter(p => p[0] === a).length
  return <group>
    {[[-2.6, rel.A], [2.6, rel.B]].map(([x, set], k) => <group key={k}>
      <mesh position={[x as number, 0, -0.05]} scale={[1.05, Math.max(1.6, (set as string[]).length * 0.42 + 0.3), 1]}><circleGeometry args={[1, 48]} /><meshStandardMaterial color="#bae6fd" transparent opacity={0.18} /></mesh>
      <Lbl p={[x as number, Math.max(1.6, (set as string[]).length * 0.42 + 0.3) + 0.3, 0]}>{k === 0 ? 'A (first set)' : 'B (second set)'}</Lbl>
      {(set as string[]).map((e, i) => { const bad = k === 0 && imgs(e) !== 1
        return <group key={e + i}><Dot p={pos(set as string[], i, x as number)} r={0.07} color={k === 0 ? (bad ? RED : GREEN) : GOLD} />
          <Lbl p={[(x as number) + (k === 0 ? -0.45 : 0.6), pos(set as string[], i, x as number)[1], 0]} cls="rx-cond">{e}</Lbl></group> })}
    </group>)}
    {rel.pairs.map(([a, b], i) => {
      const s = Math.min(1, Math.max(0, t * 1.4 - i * 0.6)); if (s <= 0) return null
      const A = pos(rel.A, rel.A.indexOf(a), -2.6), B = pos(rel.B, rel.B.indexOf(b), 2.6)
      const mid: V3 = [0, (A[1] + B[1]) / 2 + 0.25, 0.05]
      const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(A[0] + 0.12, A[1], 0.05), new THREE.Vector3(...mid), new THREE.Vector3(B[0] - 0.12, B[1], 0.05))
      const pts = curve.getPoints(30).slice(0, Math.max(2, Math.round(31 * s))).map(v => [v.x, v.y, v.z] as V3)
      const end = pts[pts.length - 1], prev = pts[pts.length - 2], d = new THREE.Vector3(end[0] - prev[0], end[1] - prev[1], 0).normalize()
      return <group key={i}><Line points={pts} color={imgs(a) > 1 ? PINK : BLUE} lineWidth={2.2} />
        <mesh position={end} quaternion={new THREE.Quaternion().setFromUnitVectors(UP, d)}><coneGeometry args={[0.06, 0.18, 10]} /><meshBasicMaterial color={imgs(a) > 1 ? PINK : BLUE} /></mesh></group>
    })}
  </group>
}

// ------------------------------------------------------------------ Ch 2: function graphs (Fig 2.8–2.17, Examples 13–22)
type Fn = { name: string; fig: string; f: (x: number) => number; xr: [number, number]; yr: [number, number]; dom: string; ran: string; note: string; special?: 'signum' | 'floor' | 'piece' | 'relation' }
const FNS: Record<string, Fn> = {
  identity: { name: 'Identity f(x) = x', fig: 'Fig 2.8', f: x => x, xr: [-8, 8], yr: [-8, 8], dom: 'R', ran: 'R', note: 'A straight line through the origin.' },
  constant: { name: 'Constant f(x) = 3', fig: 'Fig 2.9', f: () => 3, xr: [-8, 8], yr: [-8, 8], dom: 'R', ran: '{3}', note: 'A line parallel to the x-axis.' },
  square: { name: 'f(x) = x²', fig: 'Fig 2.10 · Example 13', f: x => x * x, xr: [-4, 4], yr: [-2, 16], dom: 'R', ran: '[0, ∞) — non-negative reals', note: 'Table: −4→16, −3→9, −2→4, −1→1, 0→0, 1→1, 2→4, 3→9, 4→16.' },
  cube: { name: 'f(x) = x³', fig: 'Fig 2.11 · Example 14', f: x => x ** 3, xr: [-3, 3], yr: [-27, 27], dom: 'R', ran: 'R', note: 'f(2) = 8, f(−2) = −8, f(3) = 27.' },
  reciprocal: { name: 'f(x) = 1/x', fig: 'Fig 2.12 · Example 15', f: x => Math.abs(x) < 1e-9 ? NaN : 1 / x, xr: [-8, 8], yr: [-8, 8], dom: 'R − {0}', ran: 'R − {0}', note: 'Table: −2→−0.5, −1.5→−0.67, −1→−1, −0.5→−2, 0.25→4, 0.5→2, 1→1, 1.5→0.67, 2→0.5.' },
  modulus: { name: 'Modulus f(x) = |x|', fig: 'Fig 2.13', f: x => Math.abs(x), xr: [-8, 8], yr: [-2, 8], dom: 'R', ran: '[0, ∞)', note: 'f(x) = x for x ≥ 0, −x for x < 0.' },
  signum: { name: 'Signum f(x) = |x|/x', fig: 'Fig 2.14', f: x => Math.sign(x), xr: [-4, 4], yr: [-2, 2], dom: 'R', ran: '{−1, 0, 1}', note: '1 for x > 0, 0 at x = 0, −1 for x < 0.', special: 'signum' },
  floor: { name: 'Greatest integer f(x) = [x]', fig: 'Fig 2.15', f: x => Math.floor(x), xr: [-3, 4], yr: [-3, 3], dom: 'R', ran: 'Z (integers)', note: '[x] = −1 for −1 ≤ x < 0, 0 for 0 ≤ x < 1, 1 for 1 ≤ x < 2 …', special: 'floor' },
  linear: { name: 'Linear f(x) = x + 10', fig: 'Fig 2.16 · Example 18', f: x => x + 10, xr: [-12, 4], yr: [-2, 14], dom: 'R', ran: 'R', note: 'f(0) = 10, f(−10) = 0: cuts the axes at (0, 10) and (−10, 0).' },
  piecewise: { name: 'f(x) = 1 − x (x < 0), 1 (x = 0), x + 1 (x > 0)', fig: 'Fig 2.17 · Example 22', f: x => x < 0 ? 1 - x : x + 1, xr: [-4, 4], yr: [-1, 5], dom: 'R', ran: '[1, ∞)', note: 'f(−4) = 5, f(−1) = 2, f(0) = 1, f(1) = 2, f(4) = 5.', special: 'piece' },
  relation: { name: 'y² = x — a relation, not a function', fig: 'Definition 5 · vertical line test', f: x => x < 0 ? NaN : Math.sqrt(x), xr: [-1, 9], yr: [-3.5, 3.5], dom: '[0, ∞)', ran: 'R', note: 'For x > 0 there are two values of y (±√x): not a function.', special: 'relation' },
}
function FnScene({ fn, a }: { fn: Fn; a: number }) {
  const span = Math.max(fn.xr[1] - fn.xr[0], (fn.yr[1] - fn.yr[0]) * 1.2), s = 8 / span
  const sx = s, sy = Math.min(s, 6.5 / (fn.yr[1] - fn.yr[0]))
  const xt = fn.xr[1] - fn.xr[0] > 12 ? 2 : 1, yt = fn.yr[1] - fn.yr[0] > 30 ? 9 : fn.yr[1] - fn.yr[0] > 12 ? 2 : 1
  const cx = -(fn.xr[0] + fn.xr[1]) / 2 * sx, cy = -(fn.yr[0] + fn.yr[1]) / 2 * sy
  const ya = fn.special === 'signum' && Math.abs(a) < 1e-6 ? 0 : fn.special === 'piece' && Math.abs(a) < 1e-6 ? 1 : fn.f(a)
  return <group position={[cx, cy, 0]}>
    <Axes xr={fn.xr} yr={fn.yr} sx={sx} sy={sy} xt={xt} yt={yt} />
    {fn.special === 'floor' ? Array.from({ length: fn.xr[1] - fn.xr[0] }, (_, i) => { const k = fn.xr[0] + i
      return <group key={k}><Line points={[[k * sx, k * sy, 0.02], [(k + 1) * sx, k * sy, 0.02]]} color={BLUE} lineWidth={3} /><Dot p={[k * sx, k * sy, 0.03]} r={0.06} color={BLUE} /><Dot p={[(k + 1) * sx, k * sy, 0.03]} r={0.06} color={BLUE} open /></group> })
      : fn.special === 'signum' ? <group><Line points={[[0, sy, 0.02], [fn.xr[1] * sx, sy, 0.02]]} color={BLUE} lineWidth={3} /><Line points={[[fn.xr[0] * sx, -sy, 0.02], [0, -sy, 0.02]]} color={BLUE} lineWidth={3} />
          <Dot p={[0, sy, 0.03]} r={0.06} color={BLUE} open /><Dot p={[0, -sy, 0.03]} r={0.06} color={BLUE} open /><Dot p={[0, 0, 0.03]} r={0.07} color={BLUE} /></group>
      : fn.special === 'relation' ? <><Curve f={fn.f} xr={fn.xr} sx={sx} sy={sy} ymax={10} /><Curve f={x => -fn.f(x)} xr={fn.xr} sx={sx} sy={sy} ymax={10} /></>
      : <Curve f={fn.f} xr={fn.xr} sx={sx} sy={sy} ymax={Math.max(Math.abs(fn.yr[0]), Math.abs(fn.yr[1]))} />}
    {/* vertical line test */}
    <Line points={[[a * sx, (fn.yr[0] - 0.5) * sy, 0.04], [a * sx, (fn.yr[1] + 0.5) * sy, 0.04]]} color={PINK} dashed dashSize={0.12} gapSize={0.08} />
    {isFinite(ya) && <><Dot p={[a * sx, ya * sy, 0.06]} r={0.09} color={GOLD} /><Lbl p={[a * sx + 0.7, ya * sy + 0.3, 0]} cls="rx-cond">({+a.toFixed(2)}, {fmt(ya, 2)})</Lbl></>}
    {fn.special === 'relation' && a > 0 && <><Dot p={[a * sx, -ya * sy, 0.06]} r={0.09} color={RED} /><Lbl p={[a * sx + 0.7, -ya * sy - 0.3, 0]} cls="rx-cond" color={RED}>({+a.toFixed(2)}, {fmt(-ya, 2)})</Lbl></>}
  </group>
}
const ALG: Record<string, [string, (x: number) => number]> = {
  'f + g': ['x² + 2x + 1', x => x * x + 2 * x + 1], 'f − g': ['x² − 2x − 1', x => x * x - 2 * x - 1], 'f · g': ['2x³ + x²', x => 2 * x ** 3 + x * x], 'f / g': ['x² / (2x + 1), x ≠ −1/2', x => Math.abs(2 * x + 1) < 1e-6 ? NaN : x * x / (2 * x + 1)],
}
function AlgebraScene({ op }: { op: string }) {
  const sx = 0.9, sy = 0.45
  return <group position={[0, -0.6, 0]}>
    <Axes xr={[-4, 4]} yr={[-6, 9]} sx={sx} sy={sy} yt={3} />
    <Curve f={x => x * x} xr={[-4, 4]} sx={sx} sy={sy} ymax={9} color={GREY} width={2} />
    <Curve f={x => 2 * x + 1} xr={[-4, 4]} sx={sx} sy={sy} ymax={9} color={GREY} width={2} dashed />
    <Curve f={ALG[op][1]} xr={[-4, 4]} sx={sx} sy={sy} ymax={9} color={GOLD} width={3.5} />
    <Lbl p={[3.2 * sx, 8.5 * sy, 0]} cls="rx-cond small">f(x) = x²</Lbl><Lbl p={[3.9 * sx, 6 * sy, 0]} cls="rx-cond small">g(x) = 2x + 1</Lbl>
  </group>
}

// ------------------------------------------------------------------ Ch 3: angles (Fig 3.1–3.3)
function AngleScene({ th }: { th: number }) {
  const R = 2.6, sgn = th >= 0 ? 1 : -1, turns = Math.abs(th) / 360
  const spiral = useMemo<V3[]>(() => { const n = Math.max(2, Math.ceil(Math.abs(th) / 3)) + 1
    return Array.from({ length: n }, (_, i) => { const a = th * deg * i / (n - 1), r = 0.55 + 0.12 * Math.abs(a) / (2 * PI); return [r * Math.cos(a), r * Math.sin(a), 0] as V3 }) }, [th])
  const end = spiral[spiral.length - 1], prev = spiral[spiral.length - 2]
  const d = new THREE.Vector3(end[0] - prev[0], end[1] - prev[1], 0).normalize()
  return <group>
    <gridHelper args={[12, 12, '#1e293b', '#111827']} rotation={[PI / 2, 0, 0]} position={[0, 0, -0.05]} />
    <Arrow from={[0, 0, 0]} vec={[R, 0, 0]} color="#cbd5e1" label="A — initial side" r={0.025} />
    <Arrow from={[0, 0, 0.01]} vec={[R * Math.cos(th * deg), R * Math.sin(th * deg), 0]} color={sgn > 0 ? GREEN : RED} label="B — terminal side" r={0.035} />
    <Line points={spiral} color={sgn > 0 ? GREEN : RED} lineWidth={2.5} />
    {spiral.length > 2 && <mesh position={end} quaternion={new THREE.Quaternion().setFromUnitVectors(UP, d)}><coneGeometry args={[0.07, 0.2, 10]} /><meshBasicMaterial color={sgn > 0 ? GREEN : RED} /></mesh>}
    <Dot p={[0, 0, 0.02]} r={0.08} color="#e2e8f0" /><Lbl p={[-0.35, -0.3, 0]}>O (vertex)</Lbl>
    <Lbl p={[0, -3.2, 0]} cls="rx-cond">{th}° · {sgn > 0 ? 'anticlockwise → positive' : 'clockwise → negative'}{turns >= 1 ? ` · ${turns.toFixed(2)} revolutions` : ''}</Lbl>
  </group>
}

// ------------------------------------------------------------------ Ch 3: radian measure (Fig 3.4, 3.5)
function RadianScene({ mode, th, r, wrap }: { mode: string; th: number; r: number; wrap: number }) {
  const R = 2 * r / 1.5, circle = useMemo(() => Array.from({ length: 129 }, (_, i) => [Math.cos(i * 2 * PI / 128), Math.sin(i * 2 * PI / 128), 0] as V3), [])
  const sector = useMemo(() => { const sh = new THREE.Shape(); sh.moveTo(0, 0); for (let i = 0; i <= 60; i++) { const a = th * i / 60; sh.lineTo(R * Math.cos(a), R * Math.sin(a)) } sh.lineTo(0, 0); return new THREE.ShapeGeometry(sh) }, [th, R])
  if (mode === 'wrap') {   // Fig 3.5: the real line, tangent at A, wrapped onto the unit circle
    const S = 1.6, w = wrap
    const pts = (from: number, to: number) => Array.from({ length: 121 }, (_, i) => {
      const t = from + (to - from) * i / 120
      if (Math.abs(t) <= w) return [S * Math.cos(t), S * Math.sin(t), 0.03] as V3          // wrapped onto the circle
      const base = Math.sign(t) * w, rest = t - base                                       // still straight, tangent at the last wrapped point
      return [S * Math.cos(base) - Math.sin(base) * S * rest, S * Math.sin(base) + Math.cos(base) * S * rest, 0.03] as V3 })
    return <group position={[-0.8, 0, 0]}>
      <Line points={circle.map(([x, y]) => [x * S, y * S, 0] as V3)} color="#475569" lineWidth={2} />
      <Line points={pts(0, 3.2)} color={GREEN} lineWidth={3.5} /><Line points={pts(-3.2, 0)} color={RED} lineWidth={3.5} />
      {[-3, -2, -1, 1, 2, 3].map(k => { const p = pts(k, k)[0]; return <group key={k}><Dot p={p} r={0.06} color={k > 0 ? GREEN : RED} /><Lbl p={[p[0] + 0.25, p[1], 0]} cls="rx-cond small">{String(k).replace('-', '−')}</Lbl></group> })}
      <Dot p={[S, 0, 0.03]} r={0.08} color={GOLD} /><Lbl p={[S + 0.4, -0.2, 0]}>A (0)</Lbl><Dot p={[0, 0, 0]} r={0.06} color="#e2e8f0" /><Lbl p={[-0.25, -0.25, 0]}>O</Lbl>
      <Line points={[[0, 0, 0], [S, 0, 0]]} color="#94a3b8" />
    </group>
  }
  const arc = Array.from({ length: 81 }, (_, i) => { const a = th * i / 80; return [R * Math.cos(a), R * Math.sin(a), 0.02] as V3 })
  return <group>
    <Line points={circle.map(([x, y]) => [x * R, y * R, 0] as V3)} color="#475569" lineWidth={2} />
    <mesh geometry={sector}><meshStandardMaterial color="#7dd3fc" transparent opacity={0.35} side={THREE.DoubleSide} /></mesh>
    <Line points={arc} color={GOLD} lineWidth={4} />
    <Line points={[[0, 0, 0.02], [R, 0, 0.02]]} color="#e2e8f0" lineWidth={2} /><Line points={[[0, 0, 0.02], [R * Math.cos(th), R * Math.sin(th), 0.02]]} color="#e2e8f0" lineWidth={2} />
    <Lbl p={[R + 0.3, -0.2, 0]}>A</Lbl><Lbl p={[(R + 0.3) * Math.cos(th), (R + 0.3) * Math.sin(th), 0]}>B</Lbl><Lbl p={[-0.25, -0.25, 0]}>O</Lbl>
    <Lbl p={[R / 2, -0.3, 0]} cls="rx-cond small">r = {r}</Lbl>
    <Lbl p={[(R + 0.75) * Math.cos(th / 2), (R + 0.75) * Math.sin(th / 2), 0]} cls="rx-cond" color={GOLD}>l = rθ = {fmt(r * th, 2)}</Lbl>
  </group>
}

// ------------------------------------------------------------------ Ch 3: unit circle (Fig 3.6, 3.7, sign table)
function UnitScene({ x, neg }: { x: number; neg: boolean }) {
  const R = 2.6, a = Math.cos(x), b = Math.sin(x)
  const circle = useMemo(() => Array.from({ length: 129 }, (_, i) => [R * Math.cos(i * 2 * PI / 128), R * Math.sin(i * 2 * PI / 128), 0] as V3), [])
  const arc = Array.from({ length: 61 }, (_, i) => { const t = x * i / 60; return [R * 1.08 * Math.cos(t), R * 1.08 * Math.sin(t), 0] as V3 })
  const q = ((x % (2 * PI)) + 2 * PI) % (2 * PI), quad = q < PI / 2 ? 0 : q < PI ? 1 : q < 1.5 * PI ? 2 : 3
  return <group>
    <Axes xr={[-1.2, 1.2]} yr={[-1.2, 1.2]} sx={R} sy={R} xlab={false} yt={2} />
    <Line points={circle} color="#475569" lineWidth={2} />
    {[[1, 1, 'I'], [-1, 1, 'II'], [-1, -1, 'III'], [1, -1, 'IV']].map(([sx, sy, l], i) =>
      <Lbl key={i} p={[(sx as number) * R * 0.78, (sy as number) * R * 0.78, 0]} cls="rx-cond" color={i === quad ? GOLD : '#64748b'}>{l as string}</Lbl>)}
    <Line points={arc} color={PINK} lineWidth={2} />
    <Line points={[[0, 0, 0.02], [R * a, R * b, 0.02]]} color="#e2e8f0" lineWidth={2.5} />
    <Line points={[[0, 0, 0.03], [R * a, 0, 0.03]]} color={RED} lineWidth={4} /><Line points={[[R * a, 0, 0.03], [R * a, R * b, 0.03]]} color={BLUE} lineWidth={4} />
    <Dot p={[R * a, R * b, 0.04]} r={0.1} color={GOLD} /><Lbl p={[R * a * 1.18, R * b * 1.18, 0]}>P(cos x, sin x)</Lbl>
    <Lbl p={[R * a / 2, -0.28 * Math.sign(b || 1), 0]} cls="rx-cond small" color={RED}>a = cos x = {fmt(a, 3)}</Lbl>
    <Lbl p={[R * a + 0.95 * Math.sign(a || 1), R * b / 2, 0]} cls="rx-cond small" color={BLUE}>b = sin x = {fmt(b, 3)}</Lbl>
    <Lbl p={[R + 0.35, -0.25, 0]} cls="rx-cond small">A(1, 0)</Lbl><Lbl p={[0.4, R + 0.25, 0]} cls="rx-cond small">B(0, 1)</Lbl><Lbl p={[-R - 0.5, 0.25, 0]} cls="rx-cond small">C(−1, 0)</Lbl><Lbl p={[0.45, -R - 0.25, 0]} cls="rx-cond small">D(0, −1)</Lbl>
    {neg && <><Line points={[[0, 0, 0.02], [R * a, -R * b, 0.02]]} color={GREEN} lineWidth={2.5} /><Line points={[[R * a, 0, 0.03], [R * a, -R * b, 0.03]]} color={GREEN} lineWidth={3} />
      <Dot p={[R * a, -R * b, 0.04]} r={0.1} color={GREEN} /><Lbl p={[R * a * 1.2, -R * b * 1.2, 0]} color={GREEN}>Q(a, −b): angle −x</Lbl></>}
  </group>
}

// ------------------------------------------------------------------ Ch 3: graphs of the six functions traced from the circle (Fig 3.8–3.13)
const TRIG: Record<string, { f: (x: number) => number; fig: string; period: string; dom: string; ran: string; color: string }> = {
  sin: { f: Math.sin, fig: 'Fig 3.8', period: '2π', dom: 'R', ran: '[−1, 1]', color: BLUE },
  cos: { f: Math.cos, fig: 'Fig 3.9', period: '2π', dom: 'R', ran: '[−1, 1]', color: BLUE },
  tan: { f: x => Math.abs(Math.cos(x)) < 1e-9 ? NaN : Math.tan(x), fig: 'Fig 3.10', period: 'π', dom: 'x ≠ (2n + 1)π/2', ran: 'R', color: BLUE },
  cot: { f: x => Math.abs(Math.sin(x)) < 1e-9 ? NaN : 1 / Math.tan(x), fig: 'Fig 3.11', period: 'π', dom: 'x ≠ nπ', ran: 'R', color: BLUE },
  sec: { f: x => Math.abs(Math.cos(x)) < 1e-9 ? NaN : 1 / Math.cos(x), fig: 'Fig 3.12', period: '2π', dom: 'x ≠ (2n + 1)π/2', ran: 'y ≤ −1 or y ≥ 1', color: BLUE },
  cosec: { f: x => Math.abs(Math.sin(x)) < 1e-9 ? NaN : 1 / Math.sin(x), fig: 'Fig 3.13', period: '2π', dom: 'x ≠ nπ', ran: 'y ≤ −1 or y ≥ 1', color: BLUE },
}
function TrigScene({ name, x, helix }: { name: string; x: number; helix: boolean }) {
  const T = TRIG[name], sx = 0.33, sy = 0.55, xr: [number, number] = [-2 * PI, 2 * PI], ox = 1.5, cR = sy
  const y = T.f(x), cX = -3.35, c = Math.cos(x), s = Math.sin(x)
  const circle = useMemo(() => Array.from({ length: 97 }, (_, i) => [cX + cR * Math.cos(i * 2 * PI / 96), cR * Math.sin(i * 2 * PI / 96), 0] as V3), [])
  const asym: number[] = []
  if (name === 'tan' || name === 'sec') for (let k = -4; k <= 3; k++) asym.push((2 * k + 1) * PI / 2)
  if (name === 'cot' || name === 'cosec') for (let k = -2; k <= 2; k++) asym.push(k * PI)
  const helixPts = useMemo(() => Array.from({ length: 400 }, (_, i) => { const t = xr[0] + (xr[1] - xr[0]) * i / 399; return [ox + t * sx, Math.sin(t) * sy, Math.cos(t) * sy] as V3 }), [])
  const gy = THREE.MathUtils.clamp(y, -4.5, 4.5)
  return <group>
    <group position={[ox, 0, 0]}>
      <Axes xr={xr} yr={[-4, 4]} sx={sx} sy={sy} piTicks />
      {asym.map(a => <Line key={a} points={[[a * sx, -4.3 * sy, 0], [a * sx, 4.3 * sy, 0]]} color={GREY} dashed dashSize={0.1} gapSize={0.08} />)}
      <Curve f={T.f} xr={xr} sx={sx} sy={sy} ymax={4.5} color={T.color} />
      {isFinite(y) && <><Dot p={[x * sx, gy * sy, 0.05]} r={0.08} color={GOLD} /><Lbl p={[x * sx + 0.2, gy * sy + 0.35, 0]} cls="rx-cond small">{name} x = {fmt(y, 3)}</Lbl></>}
    </group>
    {/* the unit circle that generates the graph */}
    <Line points={circle} color="#475569" lineWidth={2} />
    <Line points={[[cX - cR - 0.2, 0, 0], [cX + cR + 0.2, 0, 0]]} color="#475569" /><Line points={[[cX, -cR - 0.2, 0], [cX, cR + 0.2, 0]]} color="#475569" />
    <Line points={[[cX, 0, 0.02], [cX + cR * c, cR * s, 0.02]]} color="#e2e8f0" lineWidth={2} />
    <Dot p={[cX + cR * c, cR * s, 0.03]} r={0.07} color={GOLD} />
    {name === 'sin' && <><Line points={[[cX + cR * c, 0, 0.03], [cX + cR * c, cR * s, 0.03]]} color={BLUE} lineWidth={3.5} /><Line points={[[cX + cR * c, cR * s, 0.02], [ox + x * sx, cR * s, 0.02]]} color={GOLD} dashed dashSize={0.08} gapSize={0.06} /></>}
    {name === 'cos' && <Line points={[[cX, 0, 0.03], [cX + cR * c, 0, 0.03]]} color={RED} lineWidth={3.5} />}
    {(name === 'tan' || name === 'sec') && Math.abs(c) > 0.05 && <><Line points={[[cX + cR, 0, 0.03], [cX + cR, cR * THREE.MathUtils.clamp(s / c, -4, 4), 0.03]]} color={BLUE} lineWidth={3} />
      <Line points={[[cX, 0, 0.02], [cX + cR, cR * THREE.MathUtils.clamp(s / c, -4, 4), 0.02]]} color={name === 'sec' ? PINK : '#94a3b8'} lineWidth={name === 'sec' ? 3 : 1.5} /></>}
    {(name === 'cot' || name === 'cosec') && Math.abs(s) > 0.05 && <><Line points={[[cX, cR, 0.03], [cX + cR * THREE.MathUtils.clamp(c / s, -4, 4), cR, 0.03]]} color={BLUE} lineWidth={3} />
      <Line points={[[cX, 0, 0.02], [cX + cR * THREE.MathUtils.clamp(c / s, -4, 4), cR, 0.02]]} color={name === 'cosec' ? PINK : '#94a3b8'} lineWidth={name === 'cosec' ? 3 : 1.5} /></>}
    <Lbl p={[cX, -cR - 0.45, 0]} cls="rx-cond small">unit circle · x = {(x / PI).toFixed(2)}π</Lbl>
    {helix && <><Line points={helixPts} color={PINK} lineWidth={3} /><Dot p={[ox + x * sx, Math.sin(x) * sy, Math.cos(x) * sy]} r={0.08} color={PINK} />
      <Lbl p={[ox + 2 * PI * sx + 0.3, sy, sy]} cls="rx-cond small" color={PINK}>(x, sin x, cos x)</Lbl></>}
  </group>
}

// ------------------------------------------------------------------ Ch 3: Fig 3.14 proof of cos(x + y)
function SumScene({ x, y }: { x: number; y: number }) {
  const R = 2.6, P = (a: number): V3 => [R * Math.cos(a), R * Math.sin(a), 0.03]
  const P1 = P(x), P2 = P(x + y), P3 = P(-y), P4 = P(0)
  const circle = useMemo(() => Array.from({ length: 129 }, (_, i) => [R * Math.cos(i * 2 * PI / 128), R * Math.sin(i * 2 * PI / 128), 0] as V3), [])
  const tri = (a: V3, b: V3, col: string) => { const g = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0), new THREE.Vector3(...a), new THREE.Vector3(...b)]); return <mesh geometry={g}><meshBasicMaterial color={col} transparent opacity={0.22} side={THREE.DoubleSide} /></mesh> }
  return <group>
    <Axes xr={[-1.2, 1.2]} yr={[-1.2, 1.2]} sx={R} sy={R} xlab={false} yt={2} />
    <Line points={circle} color="#475569" lineWidth={2} />
    {tri(P1, P3, GREEN)}{tri(P2, P4, PINK)}
    {[P1, P2, P3, P4].map((p, i) => <group key={i}><Line points={[[0, 0, 0.02], p]} color="#94a3b8" /><Dot p={p} r={0.09} color={[GOLD, PINK, GREEN, '#e2e8f0'][i]} /></group>)}
    <Line points={[P1, P3]} color={GREEN} lineWidth={4} /><Line points={[P2, P4]} color={PINK} lineWidth={4} />
    <Lbl p={[P1[0] * 1.22, P1[1] * 1.22, 0]}>P₁(cos x, sin x)</Lbl><Lbl p={[P2[0] * 1.25, P2[1] * 1.25, 0]}>P₂(cos(x+y), sin(x+y))</Lbl>
    <Lbl p={[P3[0] * 1.22, P3[1] * 1.22, 0]}>P₃(cos(−y), sin(−y))</Lbl><Lbl p={[P4[0] + 0.55, -0.25, 0]}>P₄(1, 0)</Lbl>
  </group>
}

// ------------------------------------------------------------------ Ch 3: identities checked by plotting both sides
const IDS: { id: string; label: string; L: (x: number) => number; R: (x: number) => number; src: string }[] = [
  { id: 'sin2x', label: 'sin 2x = 2 sin x cos x', L: x => Math.sin(2 * x), R: x => 2 * Math.sin(x) * Math.cos(x), src: 'Identity 15' },
  { id: 'cos2x', label: 'cos 2x = 1 − 2 sin²x', L: x => Math.cos(2 * x), R: x => 1 - 2 * Math.sin(x) ** 2, src: 'Identity 14' },
  { id: 'sin3x', label: 'sin 3x = 3 sin x − 4 sin³x', L: x => Math.sin(3 * x), R: x => 3 * Math.sin(x) - 4 * Math.sin(x) ** 3, src: 'Identity 17' },
  { id: 'cos3x', label: 'cos 3x = 4 cos³x − 3 cos x', L: x => Math.cos(3 * x), R: x => 4 * Math.cos(x) ** 3 - 3 * Math.cos(x), src: 'Identity 18' },
  { id: 'ex15', label: 'cos(π/4 + x) + cos(π/4 − x) = √2 cos x', L: x => Math.cos(PI / 4 + x) + Math.cos(PI / 4 - x), R: x => Math.SQRT2 * Math.cos(x), src: 'Example 15' },
  { id: 'ex16', label: '(cos 7x + cos 5x)/(sin 7x − sin 5x) = cot x', L: x => (Math.cos(7 * x) + Math.cos(5 * x)) / (Math.sin(7 * x) - Math.sin(5 * x)), R: x => 1 / Math.tan(x), src: 'Example 16' },
  { id: 'ex22', label: 'cos²x + cos²(x + π/3) + cos²(x − π/3) = 3/2', L: x => Math.cos(x) ** 2 + Math.cos(x + PI / 3) ** 2 + Math.cos(x - PI / 3) ** 2, R: () => 1.5, src: 'Example 22' },
  { id: 'q12', label: 'sin²6x − sin²4x = sin 2x sin 10x', L: x => Math.sin(6 * x) ** 2 - Math.sin(4 * x) ** 2, R: x => Math.sin(2 * x) * Math.sin(10 * x), src: 'Exercise 3.3 Q12' },
  { id: 'q17', label: '(sin 5x + sin 3x)/(cos 5x + cos 3x) = tan 4x', L: x => (Math.sin(5 * x) + Math.sin(3 * x)) / (Math.cos(5 * x) + Math.cos(3 * x)), R: x => Math.tan(4 * x), src: 'Exercise 3.3 Q17' },
  { id: 'q24', label: 'cos 4x = 1 − 8 sin²x cos²x', L: x => Math.cos(4 * x), R: x => 1 - 8 * Math.sin(x) ** 2 * Math.cos(x) ** 2, src: 'Exercise 3.3 Q24' },
  { id: 'q25', label: 'cos 6x = 32cos⁶x − 48cos⁴x + 18cos²x − 1', L: x => Math.cos(6 * x), R: x => { const c = Math.cos(x) ** 2; return 32 * c ** 3 - 48 * c * c + 18 * c - 1 }, src: 'Exercise 3.3 Q25' },
  { id: 'm5', label: 'sin x + sin 3x + sin 5x + sin 7x = 4 cos x cos 2x sin 4x', L: x => Math.sin(x) + Math.sin(3 * x) + Math.sin(5 * x) + Math.sin(7 * x), R: x => 4 * Math.cos(x) * Math.cos(2 * x) * Math.sin(4 * x), src: 'Miscellaneous Q5' },
]
function IdentityScene({ k, x }: { k: number; x: number }) {
  const I = IDS[k], sx = 0.6, sy = 0.55
  return <group>
    <Axes xr={[-2 * PI, 2 * PI]} yr={[-4, 4]} sx={sx} sy={sy} piTicks />
    <Curve f={I.L} xr={[-2 * PI, 2 * PI]} sx={sx} sy={sy} ymax={4.2} color={BLUE} width={6} n={1600} />
    <Curve f={I.R} xr={[-2 * PI, 2 * PI]} sx={sx} sy={sy} ymax={4.2} color={GOLD} width={2} n={1600} dashed />
    <Line points={[[x * sx, -4.3 * sy, 0.04], [x * sx, 4.3 * sy, 0.04]]} color={PINK} dashed dashSize={0.1} gapSize={0.08} />
    {isFinite(I.L(x)) && Math.abs(I.L(x)) < 4.2 && <Dot p={[x * sx, I.L(x) * sy, 0.06]} r={0.08} color={PINK} />}
    <Lbl p={[0, 4.9 * sy, 0]} cls="rx-cond"><span style={{ color: BLUE }}>━ LHS</span> &nbsp; <span style={{ color: GOLD }}>╍ RHS</span> — the curves coincide</Lbl>
  </group>
}

function Driver({ on, onTick }: { on: boolean; onTick: (d: number) => void }) {
  useFrame((_, dt) => { if (on) onTick(Math.min(dt, 0.05) * 0.6) })
  return null
}

// ------------------------------------------------------------------ scene list and info
export const MATH_SCENES = ['cart-colours', 'cart-plates', 'cart-points', 'cart-cube', 'arrow-names', 'arrow-plus1', 'arrow-square', 'arrow-minus2', 'arrow-ex11a', 'arrow-ex11b', 'arrow-ex23c',
  'fn-identity', 'fn-constant', 'fn-square', 'fn-cube', 'fn-reciprocal', 'fn-modulus', 'fn-signum', 'fn-floor', 'fn-linear', 'fn-piecewise', 'fn-relation', 'fn-algebra',
  'angle-positive', 'angle-negative', 'angle-units', 'radian-arc', 'radian-wrap', 'radian-table', 'unit-circle', 'unit-negative', 'unit-signs',
  'trig-sin', 'trig-cos', 'trig-tan', 'trig-cot', 'trig-sec', 'trig-cosec', 'sum', 'identity']

const INFO: Record<string, [string, string, string]> = {
  cart: ['Cartesian product A × B', 'Fig 2.1–2.3 · §2.2', 'A × B is the set of all ordered pairs (a, b) with a ∈ A, b ∈ B. If n(A) = p and n(B) = q then n(A × B) = pq. Order matters: (a, b) ≠ (b, a).'],
  arrow: ['Relations and arrow diagrams', 'Fig 2.4–2.7 · §2.3–2.4', 'A relation from A to B is a subset of A × B. It is a FUNCTION only if every element of A has exactly one image. Green dots pass the test; red dots fail it.'],
  fn: ['Functions and their graphs', 'Fig 2.8–2.17 · §2.4.1', 'Drag the pink vertical line: a graph is a function when every vertical line meets it at most once.'],
  angle: ['Angles: rotation of a ray', 'Fig 3.1–3.3 · §3.2', 'An angle measures the rotation from the initial side to the terminal side about the vertex. Anticlockwise is positive, clockwise negative. 1° = 60′, 1′ = 60″.'],
  radian: ['Radian measure', 'Fig 3.4, 3.5 · §3.2.2–3.2.4', 'An arc of length r subtends 1 radian. l = rθ. π radian = 180°, 1 radian ≈ 57°16′, 1° ≈ 0.01746 radian.'],
  unit: ['Trigonometric functions on the unit circle', 'Fig 3.6, 3.7 · §3.3', 'For P(a, b) on the unit circle with arc AP = x: cos x = a, sin x = b, so cos²x + sin²x = 1. cos(−x) = cos x, sin(−x) = −sin x.'],
  trig: ['Graphs of trigonometric functions', 'Fig 3.8–3.13 · §3.3.2', 'Each graph is generated by the point on the unit circle. sin, cos, sec, cosec repeat every 2π; tan and cot every π. Dashed lines are asymptotes.'],
  sum: ['Proof of cos(x + y)', 'Fig 3.14 · §3.4', 'Triangles P₁OP₃ and P₂OP₄ are congruent, so P₁P₃ = P₂P₄. Expanding both with the distance formula gives cos(x + y) = cos x cos y − sin x sin y.'],
  identity: ['Checking identities', '§3.4 · Examples · Exercise 3.3', 'An identity holds for every x: the LHS curve (blue) and RHS curve (gold, dashed) lie exactly on top of each other.'],
}
const ANGLE_PRESETS = [360, 180, 270, 420, -30, -420]

export default function MathLab({ nav, initialScene }: { nav: Nav; initialScene?: string }) {
  const parse = (id?: string): [string, string] => { const s = id && MATH_SCENES.includes(id) ? id : (id && MATH_SCENES.find(x => x.startsWith(id))) || 'unit-circle'; const [k, ...r] = s.split('-'); return [k, r.join('-')] }
  const [[kind, sub], setScene] = useState<[string, string]>(() => parse(initialScene))
  useEffect(() => setScene(parse(initialScene)), [initialScene])
  const go = (id: string) => setScene(parse(id))
  const [playing, setPlaying] = useState(true)
  const [a, setA] = useState(2); const [op, setOp] = useState('f + g')
  const [th, setTh] = useState(60); const [rad, setRad] = useState(1); const [rr, setRr] = useState(1.5); const [wrap, setWrap] = useState(1.5)
  const [ux, setUx] = useState(PI / 6); const [autoU, setAutoU] = useState(true)
  const [tx, setTx] = useState(0); const [helix, setHelix] = useState(false)
  const [sxv, setSxv] = useState(0.9); const [syv, setSyv] = useState(0.7)
  const [idk, setIdk] = useState(0); const [ix, setIx] = useState(0.6)
  useEffect(() => {
    setPlaying(true); setAutoU(kind === 'unit' || kind === 'trig')
    if (kind === 'angle') setTh(sub === 'negative' ? -60 : sub === 'units' ? 420 : 60)
    if (kind === 'radian') setRad(1)
    if (kind === 'fn') setA(sub === 'relation' ? 4 : sub === 'linear' ? -10 : 2)
    if (kind === 'trig') setHelix(false)
  }, [kind, sub])
  const tick = (d: number) => { if (kind === 'unit') setUx(v => (v + d) % (2 * PI)); if (kind === 'trig') setTx(v => (v + d > 2 * PI ? -2 * PI : v + d)) }

  const [title, fig, intro] = INFO[kind] ?? INFO.unit
  const practice = useMemo((): (() => PracticeQ) | null => {
    const ANG: [number, string][] = [[30, 'π/6'], [45, 'π/4'], [60, 'π/3'], [120, '2π/3'], [135, '3π/4'], [150, '5π/6'], [210, '7π/6'], [225, '5π/4'], [240, '4π/3'], [300, '5π/3'], [315, '7π/4'], [330, '11π/6']]
    if (kind === 'unit' || kind === 'trig') return () => {
      const [d, lab] = pick(ANG), fn = pick(kind === 'trig' && TRIG[sub] && sub !== 'cot' ? [sub] : ['sin', 'cos', 'tan']), x = d * deg
      const v = fn === 'sin' ? Math.sin(x) : fn === 'cos' ? Math.cos(x) : fn === 'tan' ? Math.tan(x) : fn === 'sec' ? 1 / Math.cos(x) : 1 / Math.sin(x)
      const q = d < 90 ? 'I' : d < 180 ? 'II' : d < 270 ? 'III' : 'IV'
      return { text: `Find ${fn}(${lab}) as a decimal.`, answer: v, tol: 0.01,
        apply: () => { setAutoU(false); kind === 'unit' ? setUx(x) : setTx(x) },
        steps: [`${lab} = ${d}°, in quadrant ${q}`, `Reference angle ${d % 180 > 90 ? 180 - (d % 180) : d % 180}°`, `Sign in quadrant ${q}: ${({ I: 'all +', II: 'sin, cosec +', III: 'tan, cot +', IV: 'cos, sec +' } as Record<string, string>)[q]}`, `${fn}(${lab}) = ${f2(v, 4)}`] }
    }
    if (kind === 'radian' || kind === 'angle') return () => {
      if (kind === 'angle' || Math.random() < 0.5) {
        const d = pick([25, 40, 75, 135, 210, 240, 300, 520, -30, -135]), r = d * Math.PI / 180
        return { text: `Convert ${d}° to radians (as a decimal).`, answer: r, tol: 0.01, apply: () => kind === 'angle' ? setTh(d) : setRad(+r.toFixed(2)),
          steps: [`radians = degrees × π/180`, `= ${d} × π/180 = ${f2(d / 180, 4)}π`, `= ${f2(r, 4)}`] }
      }
      const r = pick([0.5, 1, 1.5, 2, 2.5, 3]), dg = r * 180 / Math.PI
      return { text: `Convert ${r} radian to degrees.`, answer: dg, unit: '°', apply: () => setRad(r), steps: [`degrees = radians × 180/π`, `= ${r} × 57.296 = ${f2(dg, 2)}°`] }
    }
    if (kind === 'fn' && FNS[sub]) return () => {
      const F = FNS[sub], lo = Math.ceil(F.xr[0] + 0.5), hi = Math.floor(F.xr[1] - 0.5)
      let a = rnd(lo, hi, sub === 'floor' || sub === 'signum' ? 0.5 : 1); if (sub === 'reciprocal' && a === 0) a = 2; if (sub === 'relation' && a <= 0) a = 4
      const v = F.special === 'piece' && a === 0 ? 1 : F.f(a)
      return { text: `For ${F.name.split(' —')[0]}, find ${F.special === 'relation' ? 'the positive y' : 'f'}(${a}).`, answer: v, tol: 0.01, apply: () => setA(a),
        steps: [`Substitute x = ${a}`, `${F.special === 'relation' ? 'y' : 'f'}(${a}) = ${f2(v, 4)}`, F.note] }
    }
    if (kind === 'cart' || kind === 'arrow') return () => {
      const p = rnd(1, 4), q = rnd(1, 4), askRel = kind === 'arrow' || Math.random() < 0.4
      return { text: askRel ? `n(A) = ${p}, n(B) = ${q}. How many relations are there from A to B?` : `n(A) = ${p}, n(B) = ${q}. Find n(A × B).`,
        answer: askRel ? 2 ** (p * q) : p * q, tol: 0,
        steps: [`n(A × B) = ${p} × ${q} = ${p * q}`, ...(askRel ? [`Each subset of A × B is a relation: 2^${p * q} = ${2 ** (p * q)}`] : [])] }
    }
    return null
  }, [kind, sub])
  const subChips = (ids: [string, string][]) => <div className="chips">{ids.map(([id, l]) => <button key={id} className={`chip ${kind + (sub ? '-' + sub : '') === id ? 'sel' : ''}`} onClick={() => go(id)}>{l}</button>)}</div>
  const play = <button onClick={() => setPlaying(p => !p)}>{playing ? '⏸ Pause' : '▶ Replay'}</button>

  let scene: React.ReactNode = null, panel: React.ReactNode = null
  switch (kind) {
    case 'cart': {
      const C = CART[sub]
      scene = <CartScene mode={sub} playing={playing} />
      panel = <>{subChips([['cart-colours', 'Colours × objects (Fig 2.1)'], ['cart-plates', 'Licence codes (Fig 2.2)'], ['cart-points', 'Points (Fig 2.3)'], ['cart-cube', 'P × P × P (Example 4)']])}
        {C ? <Facts rows={[['A', `{${C.A.join(', ')}}`], ['B', `{${C.B.join(', ')}}`], ['n(A × B)', `${C.A.length} × ${C.B.length} = ${C.A.length * C.B.length}`], ['A × B', `{${C.A.flatMap(x => C.B.map(y => `(${x}, ${y})`)).join(', ')}}`], ['Note', 'B × A has the same number of pairs, but different pairs']]} />
          : <Facts rows={[['P', '{1, 2}'], ['P × P × P', '8 ordered triplets (1,1,1) … (2,2,2)'], ['Example 5', 'R × R = the plane; R × R × R = three-dimensional space'], ['Exercise 2.1 Q5', 'A = {−1, 1}: A × A × A has 2³ = 8 triplets']]} />}
        <div className="row gap">{play}<button onClick={() => { setPlaying(false); setTimeout(() => setPlaying(true), 30) }}>↺ Restart</button></div></>
      break
    }
    case 'arrow': {
      const R = RELS[sub] ?? RELS.names, dom = [...new Set(R.pairs.map(p => p[0]))], ran = [...new Set(R.pairs.map(p => p[1]))]
      const bad = R.A.filter(e => R.pairs.filter(p => p[0] === e).length !== 1)
      scene = <ArrowScene rel={R} playing={playing} />
      panel = <>{subChips([['arrow-names', 'Names (Fig 2.4)'], ['arrow-plus1', 'y = x + 1 (Fig 2.5)'], ['arrow-square', 'Squares (Fig 2.6)'], ['arrow-minus2', 'Fig 2.7'], ['arrow-ex11a', 'Example 11 (i)'], ['arrow-ex11b', 'Example 11 (ii)'], ['arrow-ex23c', 'Exercise 2.3 Q1 (iii)']])}
        <Facts rows={[['Source', R.fig], ['Rule', R.rule], ['Roster form', `{${R.pairs.map(p => `(${p[0]}, ${p[1]})`).join(', ')}}`], ['Domain', `{${dom.join(', ')}}`], ['Range', `{${ran.join(', ')}}`], ['Codomain', `{${R.B.join(', ')}}`],
          ['Function?', bad.length ? <span key="n" style={{ color: RED }}>✗ No — {bad.map(e => `${e} has ${R.pairs.filter(p => p[0] === e).length} image${R.pairs.filter(p => p[0] === e).length === 1 ? '' : 's'}`).join('; ')}</span> : <span key="y" style={{ color: GREEN }}>✓ Yes — every element has exactly one image</span>]]} />
        <div className="row gap">{play}</div></>
      break
    }
    case 'fn': {
      if (sub === 'algebra') {
        scene = <AlgebraScene op={op} />
        panel = <>{subChips([['fn-square', 'x²'], ['fn-algebra', 'Algebra of functions']])}
          <div className="seg inline">{Object.keys(ALG).map(k => <button key={k} className={op === k ? 'on' : ''} onClick={() => setOp(k)}>{k}</button>)}</div>
          <Facts rows={[['f(x), g(x)', 'x², 2x + 1 (Example 16)'], [`(${op})(x)`, ALG[op][0]], ['Example 17', 'f = g = √x: f + g = 2√x, f − g = 0, fg = x, f/g = 1 (x ≠ 0)'], ['Misc Q7', 'f = x + 1, g = 2x − 3: f + g = 3x − 2, f − g = −x + 4, f/g = (x + 1)/(2x − 3), x ≠ 3/2']]} /></>
        break
      }
      const F = FNS[sub] ?? FNS.identity
      const ya = F.special === 'signum' && Math.abs(a) < 1e-6 ? 0 : F.special === 'piece' && Math.abs(a) < 1e-6 ? 1 : F.f(a)
      scene = <FnScene fn={F} a={a} />
      panel = <>{subChips([['fn-identity', 'x'], ['fn-constant', '3'], ['fn-square', 'x²'], ['fn-cube', 'x³'], ['fn-reciprocal', '1/x'], ['fn-modulus', '|x|'], ['fn-signum', 'signum'], ['fn-floor', '[x]'], ['fn-linear', 'x + 10'], ['fn-piecewise', 'Fig 2.17'], ['fn-relation', 'y² = x (not a function)'], ['fn-algebra', 'f + g, fg …']])}
        <Slider label="x" value={a} min={F.xr[0]} max={F.xr[1]} step={0.05} onChange={setA} show={a.toFixed(2)} />
        <Facts rows={[['Function', F.name], ['Source', F.fig], [F.special === 'relation' ? 'y at this x' : 'f(x)', F.special === 'relation' ? (a > 0 ? `±${fmt(ya, 3)} — two values!` : a === 0 ? '0' : 'none') : fmt(ya, 3)], ['Domain', F.dom], ['Range', F.ran], ['Note', F.note],
          ['Vertical line test', F.special === 'relation' ? <span key="r" style={{ color: RED }}>fails: meets twice for x &gt; 0</span> : <span key="g" style={{ color: GREEN }}>passes: at most one point</span>]]} /></>
      break
    }
    case 'angle': {
      scene = <AngleScene th={th} />
      panel = <>{subChips([['angle-positive', 'Positive (Fig 3.1 i)'], ['angle-negative', 'Negative (Fig 3.1 ii)'], ['angle-units', 'Fig 3.2, 3.3']])}
        <div className="chips">{ANGLE_PRESETS.map(v => <button key={v} className={`chip ${th === v ? 'sel' : ''}`} onClick={() => setTh(v)}>{v}°</button>)}</div>
        <Slider label="angle" value={th} min={-720} max={720} step={5} onChange={setTh} show={`${th}°`} />
        <Facts rows={[['Degrees', `${th}°`], ['Radians = π/180 × degrees', `${fmt(th / 180, 4)}π = ${fmt(th * deg, 4)}`], ['Revolutions', fmt(th / 360, 3)], ['Direction', th >= 0 ? 'anticlockwise (positive)' : 'clockwise (negative)'], ['Units', '1 revolution = 360°, 1° = 60′, 1′ = 60″']]} /></>
      break
    }
    case 'radian': {
      scene = <RadianScene mode={sub} th={rad} r={rr} wrap={wrap} />
      panel = <>{subChips([['radian-arc', 'Arc and angle (Fig 3.4)'], ['radian-wrap', 'Real line on the circle (Fig 3.5)'], ['radian-table', 'Degree ↔ radian table']])}
        {sub === 'wrap' ? <><Slider label="wrap the line" value={wrap} min={0} max={3.15} step={0.01} onChange={setWrap} show={`${wrap.toFixed(2)} each way`} />
          <p className="muted">The tangent line at A is a number line (A = 0). Roll its positive part anticlockwise and its negative part clockwise onto the circle: each real number lands at the point whose arc length — the radian measure — is that number.</p></>
          : <><div className="chips">{[[1, '1 rad'], [-1, '−1 rad'], [1.5, '1½ rad'], [-1.5, '−1½ rad'], [PI / 2, 'π/2'], [PI, 'π'], [2 * PI, '2π']].map(([v, l]) => <button key={l as string} className={`chip ${Math.abs(rad - (v as number)) < 1e-6 ? 'sel' : ''}`} onClick={() => setRad(v as number)}>{l as string}</button>)}</div>
            <Slider label="θ" value={rad} min={-6.28} max={6.28} step={0.01} onChange={setRad} show={`${rad.toFixed(2)} rad`} />
            <Slider label="radius r" value={rr} min={0.5} max={2} step={0.1} onChange={setRr} show={rr.toFixed(1)} />
            <Facts rows={[['θ in degrees = 180/π × θ', `${fmt(rad / deg, 2)}°`], ['Arc l = rθ', fmt(rr * rad, 3)], ['1 radian', '180°/π ≈ 57°16′'], ['Example 1', '40°20′ = 121π/540 rad'], ['Example 2', '6 rad ≈ 343°38′11″'], ['Example 3', 'r = 37.4 × 3/π = 35.7 cm'], ['Example 4', 'l = 1.5 × 4π/3 = 2π = 6.28 cm'], ['Example 5', 'r₁ : r₂ = 22 : 13']]} /></>}
        {sub === 'table' && <Facts rows={[['30°, 45°, 60°', 'π/6, π/4, π/3'], ['90°, 180°', 'π/2, π'], ['270°, 360°', '3π/2, 2π']]} />}</>
      break
    }
    case 'unit': {
      const c = Math.cos(ux), s = Math.sin(ux), q = ((ux % (2 * PI)) + 2 * PI) % (2 * PI), quad = q < PI / 2 ? 'I' : q < PI ? 'II' : q < 1.5 * PI ? 'III' : 'IV'
      const sg = (v: number) => Math.abs(v) < 1e-9 ? '0' : v > 0 ? '+' : '−'
      scene = <><Driver on={autoU} onTick={tick} /><UnitScene x={ux} neg={sub === 'negative'} /></>
      panel = <>{subChips([['unit-circle', 'P(cos x, sin x) (Fig 3.6)'], ['unit-negative', 'Angle −x (Fig 3.7)'], ['unit-signs', 'Signs in quadrants']])}
        <div className="chips">{[[0, '0'], [PI / 6, 'π/6'], [PI / 4, 'π/4'], [PI / 3, 'π/3'], [PI / 2, 'π/2'], [PI, 'π'], [1.5 * PI, '3π/2']].map(([v, l]) => <button key={l as string} className="chip" onClick={() => { setAutoU(false); setUx(v as number) }}>{l as string}</button>)}</div>
        <Slider label="x" value={ux} min={0} max={6.28} step={0.01} onChange={v => { setAutoU(false); setUx(v) }} show={`${(ux / PI).toFixed(2)}π (${(ux / deg).toFixed(0)}°)`} />
        <Facts rows={[['Quadrant', quad], ['sin x, cos x', `${fmt(s)}, ${fmt(c)}`], ['tan x', fmt(s / c)], ['cosec, sec, cot', `${fmt(1 / s)}, ${fmt(1 / c)}, ${fmt(c / s)}`], ['Signs: sin cos tan', `${sg(s)} ${sg(c)} ${sg(s / c)}`],
          ['cos²x + sin²x', fmt(c * c + s * s, 6)], ...(sub === 'negative' ? [['cos(−x), sin(−x)', `${fmt(Math.cos(-ux))}, ${fmt(Math.sin(-ux))}`] as [string, string]] : []),
          ['Sign table', 'I: all +; II: sin, cosec +; III: tan, cot +; IV: cos, sec +']]} />
        <div className="row gap"><button onClick={() => setAutoU(v => !v)}>{autoU ? '⏸ Stop' : '▶ Rotate P'}</button></div></>
      break
    }
    case 'trig': {
      const T = TRIG[sub] ?? TRIG.sin
      scene = <><Driver on={autoU} onTick={tick} /><TrigScene name={TRIG[sub] ? sub : 'sin'} x={tx} helix={helix} /></>
      panel = <>{subChips(Object.keys(TRIG).map(k => [`trig-${k}`, `${k} x (${TRIG[k].fig})`]))}
        <Slider label="x" value={tx} min={-6.28} max={6.28} step={0.01} onChange={v => { setAutoU(false); setTx(v) }} show={`${(tx / PI).toFixed(2)}π`} />
        <Facts rows={[['Value', fmt(T.f(tx))], ['Period', T.period], ['Domain', T.dom], ['Range', T.ran],
          ['On the circle', sub === 'sin' ? 'height of P (blue)' : sub === 'cos' ? 'horizontal distance of P (red)' : sub === 'tan' ? 'length on the tangent at A (blue)' : sub === 'sec' ? 'length OT to the tangent at A (pink)' : sub === 'cot' ? 'length on the tangent at B (blue)' : 'length OT to the tangent at B (pink)']]} />
        {(sub === 'sin' || sub === 'cos') && <label className="pick"><input type="checkbox" checked={helix} onChange={e => setHelix(e.target.checked)} /> Show the 3D helix (x, sin x, cos x) — rotate the view: side = sin, top = cos</label>}
        <div className="row gap"><button onClick={() => setAutoU(v => !v)}>{autoU ? '⏸ Stop' : '▶ Trace'}</button></div></>
      break
    }
    case 'sum': {
      const d13 = Math.hypot(Math.cos(sxv) - Math.cos(-syv), Math.sin(sxv) - Math.sin(-syv)), d24 = Math.hypot(1 - Math.cos(sxv + syv), Math.sin(sxv + syv))
      scene = <SumScene x={sxv} y={syv} />
      panel = <><Slider label="x" value={sxv} min={0} max={3} step={0.01} onChange={setSxv} show={`${(sxv / deg).toFixed(0)}°`} /><Slider label="y" value={syv} min={0} max={3} step={0.01} onChange={setSyv} show={`${(syv / deg).toFixed(0)}°`} />
        <Facts rows={[['P₁P₃ (green)', d13.toFixed(4)], ['P₂P₄ (pink)', d24.toFixed(4)], ['P₁P₃² = 2 − 2(cos x cos y − sin x sin y)', (2 - 2 * (Math.cos(sxv) * Math.cos(syv) - Math.sin(sxv) * Math.sin(syv))).toFixed(4)], ['P₂P₄² = 2 − 2cos(x + y)', (2 - 2 * Math.cos(sxv + syv)).toFixed(4)],
          ['cos(x + y)', Math.cos(sxv + syv).toFixed(4)], ['cos x cos y − sin x sin y', (Math.cos(sxv) * Math.cos(syv) - Math.sin(sxv) * Math.sin(syv)).toFixed(4)]]} /></>
      break
    }
    default: {
      const I = IDS[idk]
      scene = <IdentityScene k={idk} x={ix} />
      panel = <><div className="chips">{IDS.map((d, i) => <button key={d.id} className={`chip ${i === idk ? 'sel' : ''}`} onClick={() => setIdk(i)}>{d.src}</button>)}</div>
        <Slider label="x" value={ix} min={-6.28} max={6.28} step={0.01} onChange={setIx} show={`${(ix / deg).toFixed(0)}°`} />
        <Facts rows={[['Identity', I.label], ['Source', I.src], ['LHS at x', fmt(I.L(ix), 6)], ['RHS at x', fmt(I.R(ix), 6)], ['Difference', isFinite(I.L(ix) - I.R(ix)) ? Math.abs(I.L(ix) - I.R(ix)).toExponential(1) : '—']]} /></>
    }
  }
  const cam: V3 = kind === 'cart' && sub === 'cube' ? [4, 3, 5] : kind === 'trig' ? [0, 0.3, 10.8] : kind === 'identity' ? [0, 0, 9] : kind === 'fn' || kind === 'arrow' ? [0, 0, 10] : [0, 0, 8.5]
  return <div className="explore-grid phys">
    <div className="canvas-wrap">
      <Canvas key={kind + sub} camera={{ position: cam, fov: 45 }} dpr={[1, 2]}>
        <color attach="background" args={['#05070d']} />
        <ambientLight intensity={0.7} /><directionalLight position={[5, 8, 6]} intensity={1.4} />
        <OrbitControls makeDefault minDistance={2} maxDistance={40} />
        {scene}
      </Canvas>
    </div>
    <aside className="card info physics">
      <small className="muted">NCERT Mathematics XI · {['cart', 'arrow', 'fn'].includes(kind) ? 'Ch. 2 Relations and Functions' : 'Ch. 3 Trigonometric Functions'} · {fig}</small>
      <h3>📐 {title}</h3>
      <p>{intro}</p>
      {panel}
      {practice && <Practice key={kind + sub} make={practice} />}
      <div className="row gap wrap" style={{ marginTop: 10 }}><button className="primary" onClick={() => nav.go('quiz', { topic: ['cart', 'arrow', 'fn'].includes(kind) ? 'Relations and functions' : 'Trigonometric functions', focus: title })}>✍️ Quiz me on this</button></div>
    </aside>
  </div>
}
