// NCERT Physics XI · Chapter 6 Systems of Particles and Rotational Motion — 3D lab.
// Scene ids: motion-* · axis-* · top-* · com-* · explosion · decay · binary · cross[-ex64] · torque[-ex65] · angmom · couple-* · lever-* ·
//            inertia-* · kinematics · flywheel · skater
import { useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { Html, Line, OrbitControls } from '@react-three/drei'
import * as THREE from 'three'
import type { Nav } from '../App'
import Practice, { PracticeQ, rnd, pick, f2 } from '../components/Practice'

const G = 9.8
const deg = Math.PI / 180
const UP = new THREE.Vector3(0, 1, 0)
type V3 = [number, number, number]

// ------------------------------------------------------------------ helpers
function useSimTime(playing: boolean, resetKey: unknown, limit = Infinity, loop = true) {
  const [t, setT] = useState(0)
  const tr = useRef(0)
  useEffect(() => { tr.current = 0; setT(0) }, [resetKey])
  useFrame((_, dt) => {
    if (!playing) return
    tr.current += Math.min(dt, 0.05)
    if (tr.current > limit) tr.current = loop ? 0 : limit
    setT(tr.current)
  })
  return t
}

function Arrow({ from, vec, color = '#fbbf24', label, r = 0.035, scale = 1 }: { from: V3; vec: V3; color?: string; label?: string; r?: number; scale?: number }) {
  const v = new THREE.Vector3(...vec).multiplyScalar(scale)
  const L = v.length()
  if (L < 0.02) return label ? <Html position={from} center><span className="rx-cond small">{label}</span></Html> : null
  const q = new THREE.Quaternion().setFromUnitVectors(UP, v.clone().normalize())
  const head = Math.min(0.28, L * 0.4)
  return <group position={from} quaternion={q}>
    <mesh position={[0, (L - head) / 2, 0]} scale={[r, Math.max(L - head, 0.001), r]}><cylinderGeometry args={[1, 1, 1, 10]} /><meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.25} /></mesh>
    <mesh position={[0, L - head / 2, 0]}><coneGeometry args={[r * 2.8, head, 14]} /><meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.25} /></mesh>
    {label && <Html position={[0, L + 0.18, 0]} center zIndexRange={[5, 0]}><span className="rx-cond small" style={{ color }}>{label}</span></Html>}
  </group>
}
const Lbl = ({ p, children, cls = 'rx-name' }: { p: V3; children: React.ReactNode; cls?: string }) =>
  <Html position={p} center zIndexRange={[5, 0]}><span className={cls}>{children}</span></Html>
const Ball = ({ p, r = 0.12, color = '#38bdf8' }: { p: V3; r?: number; color?: string }) =>
  <mesh position={p}><sphereGeometry args={[r, 24, 16]} /><meshStandardMaterial color={color} roughness={0.4} /></mesh>
const CMMark = ({ p, label = 'CM' }: { p: V3; label?: string }) => <group position={p}>
  <mesh rotation={[0, 0, Math.PI / 4]}><octahedronGeometry args={[0.14]} /><meshStandardMaterial color="#facc15" emissive="#facc15" emissiveIntensity={0.6} /></mesh>
  <Html position={[0, 0.3, 0]} center><span className="rx-cond small">{label}</span></Html></group>
function Ground({ y = 0, size = 20 }: { y?: number; size?: number }) {
  return <group position={[0, y, 0]}><gridHelper args={[size, size, '#334155', '#1e293b']} /></group>
}
function Rod({ a, b, r = 0.05, color = '#94a3b8' }: { a: V3; b: V3; r?: number; color?: string }) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), L = d.length()
  const q = new THREE.Quaternion().setFromUnitVectors(UP, d.clone().normalize())
  return <mesh position={A.clone().addScaledVector(d, 0.5)} quaternion={q} scale={[r, L, r]}><cylinderGeometry args={[1, 1, 1, 12]} /><meshStandardMaterial color={color} /></mesh>
}

// ------------------------------------------------------------------ Fig 6.1, 6.2, 6.6 translation and rolling
function MotionScene({ mode, playing }: { mode: string; playing: boolean }) {
  const t = useSimTime(playing, mode, mode === 'compare' ? 3 : 3.2)
  if (mode === 'compare') {
    const path = (s: number): V3 => [-3.9 + 2.7 * s, 2.2 * s - 0.7 * s * s - 0.5, 0]
    const row = (dy: number, rot: boolean) => {
      const O = path(t), ang = rot ? 1.3 * t : 0
      const P: V3 = [O[0] + 0.7 * Math.cos(ang + 0.6), O[1] + dy + 0.7 * Math.sin(ang + 0.6), 0]
      const trailO = Array.from({ length: 40 }, (_, i) => { const p = path(3 * i / 39); return [p[0], p[1] + dy, 0] as V3 })
      const trailP = Array.from({ length: 40 }, (_, i) => { const s = t * i / 39, o = path(s), a = rot ? 1.3 * s : 0; return [o[0] + 0.7 * Math.cos(a + 0.6), o[1] + dy + 0.7 * Math.sin(a + 0.6), 0] as V3 })
      return <group>
        <Line points={trailO} color="#64748b" dashed dashSize={0.15} gapSize={0.1} />
        {t > 0.02 && <Line points={trailP} color="#f472b6" />}
        <group position={[O[0], O[1] + dy, 0]} rotation={[0, 0, ang]}>
          <mesh><boxGeometry args={[1.6, 0.9, 0.4]} /><meshStandardMaterial color={rot ? '#a78bfa' : '#38bdf8'} transparent opacity={0.85} /></mesh>
        </group>
        <Ball p={[O[0], O[1] + dy, 0.25]} r={0.09} color="#facc15" /><Ball p={[P[0], P[1], 0.25]} r={0.09} color="#f472b6" />
        <Lbl p={[O[0] - 0.25, O[1] + dy - 0.2, 0.3]}>O</Lbl><Lbl p={[P[0] + 0.2, P[1] + 0.1, 0.3]}>P</Lbl>
        <Lbl p={[-5.2, 1.2 + dy, 0]} cls="rx-cond">{rot ? '(b) translation + rotation' : '(a) pure translation'}</Lbl>
      </group>
    }
    return <>{row(1.6, false)}{row(-2.4, true)}</>
  }
  const beta = 20 * deg, roll = mode === 'roll', R = 0.5
  const a = roll ? (2 / 3) * G * Math.sin(beta) : G * Math.sin(beta)
  const ts = t * 0.75, s = 0.5 * a * ts * ts, v = a * ts
  const x0 = -3.6 + s
  const pts: [string, number, number][] = roll ? [['P₁', 0, R], ['P₂', R, 0], ['P₃', 0, -R], ['P₄', -R, 0]] : [['P₁', 0.35, 0.3], ['P₂', -0.35, -0.2]]
  return <group rotation={[0, 0, -beta]} position={[0, 0.5, 0]}>
    <mesh position={[0, -0.06, 0]}><boxGeometry args={[9, 0.12, 2.4]} /><meshStandardMaterial color="#475569" /></mesh>
    {roll ? <group position={[x0, R, 0]}>
      <group rotation={[0, 0, -s / R]}>
        <mesh rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[R, R, 1.2, 40]} /><meshStandardMaterial color="#b45309" /></mesh>
        <mesh position={[0, R * 0.55, 0.61]}><boxGeometry args={[0.08, R * 0.9, 0.02]} /><meshStandardMaterial color="#fef3c7" /></mesh>
      </group>
      {pts.map(([n, rx, ry]) => <group key={n}><Ball p={[rx, ry, 0.62]} r={0.06} color="#facc15" />
        <Arrow from={[rx, ry, 0.62]} vec={[v + (v / R) * ry, -(v / R) * rx, 0]} scale={0.22} color="#22d3ee" />
        <Lbl p={[rx * 1.5, ry * 1.5, 0.7]}>{n}</Lbl></group>)}
    </group> : <group position={[x0, 0.45, 0]}>
      <mesh><boxGeometry args={[1.1, 0.9, 1]} /><meshStandardMaterial color="#2563eb" /></mesh>
      {pts.map(([n, rx, ry]) => <group key={n}><Ball p={[rx, ry, 0.52]} r={0.06} color="#facc15" />
        <Arrow from={[rx, ry, 0.52]} vec={[v, 0, 0]} scale={0.22} color="#22d3ee" /><Lbl p={[rx, ry + 0.2, 0.6]}>{n}</Lbl></group>)}
    </group>}
  </group>
}

// ------------------------------------------------------------------ Fig 6.3, 6.4, 6.16, 6.17 rotation about a fixed axis
function AxisScene({ mode, playing, omega }: { mode: string; playing: boolean; omega: number }) {
  const t = useSimTime(playing, mode)
  const th = omega * t
  const P1: V3 = [1.5, 1.0, 0], P2: V3 = [0.8, -0.7, 0.4]
  const rot = (p: V3): V3 => [p[0] * Math.cos(th) + p[2] * Math.sin(th), p[1], -p[0] * Math.sin(th) + p[2] * Math.cos(th)]
  const vel = (p: V3): V3 => { const q = rot(p); return [omega * q[2], 0, -omega * q[0]] }
  const circle = (p: V3) => { const r = Math.hypot(p[0], p[2]); return Array.from({ length: 65 }, (_, i) => [r * Math.cos(i / 64 * 2 * Math.PI), p[1], r * Math.sin(i / 64 * 2 * Math.PI)] as V3) }
  if (mode === 'fan') return <group position={[0, 1, 0]}>
    <Rod a={[0, 2.5, 0]} b={[0, 0.3, 0]} r={0.05} />
    <group rotation={[0, th, 0]}>
      <mesh><cylinderGeometry args={[0.35, 0.3, 0.3, 32]} /><meshStandardMaterial color="#e5e7eb" /></mesh>
      {[0, 1, 2].map(i => <mesh key={i} rotation={[0, i * 2 * Math.PI / 3, 0]} position={[0, 0, 0]}><group /><mesh position={[1.4, 0, 0]} rotation={[0.25, 0, 0]}><boxGeometry args={[2.4, 0.04, 0.45]} /><meshStandardMaterial color="#cbd5e1" /></mesh></mesh>)}
    </group>
    <Rod a={[0, -2.8, 0]} b={[0, 0, 0]} r={0.015} color="#f87171" /><Lbl p={[0.2, -2.9, 0]} cls="rx-cond">Axis of rotation</Lbl>
    <Arrow from={[0, 2.6, 0]} vec={[0, omega * 0.5, 0]} color="#f472b6" label="ω" />
  </group>
  if (mode === 'wheel') return <group position={[0, -1, 0]}>
    <mesh position={[0, -0.6, 0]}><cylinderGeometry args={[0.6, 0.9, 1.2, 32]} /><meshStandardMaterial color="#57534e" /></mesh>
    <group rotation={[0, th, 0]}>
      <mesh><cylinderGeometry args={[1.6, 1.6, 0.15, 48]} /><meshStandardMaterial color="#a8a29e" /></mesh>
      <mesh position={[0, 0.7, 0]}><latheGeometry args={[[[0.0, -0.6], [0.55, -0.6], [0.75, -0.2], [0.55, 0.3], [0.35, 0.55], [0.42, 0.7]].map(([x, y]) => new THREE.Vector2(x, y)), 40]} /><meshStandardMaterial color="#c2410c" side={THREE.DoubleSide} /></mesh>
      <mesh position={[1.3, 0.1, 0]}><boxGeometry args={[0.2, 0.05, 0.08]} /><meshStandardMaterial color="#facc15" /></mesh>
    </group>
    <Rod a={[0, -0.5, 0]} b={[0, 2.5, 0]} r={0.015} color="#f87171" />
    <Arrow from={[0, 2.5, 0]} vec={[0, omega * 0.5, 0]} color="#f472b6" label="ω" />
  </group>
  return <group>
    <Rod a={[0, -2.2, 0]} b={[0, 2.4, 0]} r={0.03} color="#f87171" /><Lbl p={[0.25, 2.55, 0]} cls="rx-cond">z (fixed axis)</Lbl>
    <Arrow from={[0, 2.4, 0]} vec={[0, omega * 0.45, 0]} color="#f472b6" label="ω" />
    <group rotation={[0, th, 0]}>
      <mesh position={[0.6, 0.2, 0.15]}><boxGeometry args={[2.0, 2.4, 0.5]} /><meshStandardMaterial color="#64748b" transparent opacity={0.35} /></mesh>
      <mesh position={[0.9, 0.8, 0.1]}><sphereGeometry args={[0.55, 24, 16]} /><meshStandardMaterial color="#64748b" transparent opacity={0.3} /></mesh>
    </group>
    {[P1, P2].map((p, i) => <group key={i}>
      <Line points={circle(p)} color={i ? '#a3e635' : '#22d3ee'} />
      <Ball p={rot(p)} r={0.1} color={i ? '#a3e635' : '#22d3ee'} /><Lbl p={[rot(p)[0], rot(p)[1] + 0.28, rot(p)[2]]}>{`P${i + 1}`}</Lbl>
      <Ball p={[0, p[1], 0]} r={0.06} color="#f8fafc" /><Lbl p={[-0.3, p[1], 0]}>{`C${i + 1}`}</Lbl>
      <Arrow from={rot(p)} vec={vel(p)} scale={0.4} color="#fbbf24" label={mode === 'vector' && i === 0 ? 'v = ω × r' : 'v'} />
      {mode === 'vector' && i === 0 && <><Line points={[[0, p[1], 0], rot(p)]} color="#f472b6" /><Lbl p={[rot(p)[0] / 2, p[1] - 0.2, rot(p)[2] / 2]}>r⊥ (CP)</Lbl>
        <Line points={[[0, -1.6, 0], rot(p)]} color="#e2e8f0" dashed dashSize={0.1} gapSize={0.08} /><Lbl p={[0.25, -1.75, 0]}>O</Lbl><Lbl p={[rot(p)[0] / 2 + 0.2, -0.3, rot(p)[2] / 2]}>r (OP)</Lbl></>}
    </group>)}
    <Ball p={[0, 0.2, 0]} r={0.1} color="#f87171" /><Lbl p={[0.35, 0.2, 0]}>P₃ (on axis, v = 0)</Lbl>
  </group>
}

// ------------------------------------------------------------------ Fig 6.5 top, pedestal fan, bicycle rim precession
function TopScene({ mode, playing }: { mode: string; playing: boolean }) {
  const t = useSimTime(playing, mode)
  if (mode === 'fan') {
    const yaw = 0.7 * Math.sin(0.8 * t)
    return <group position={[0, -2, 0]}>
      <mesh position={[0, 0.05, 0]}><cylinderGeometry args={[0.9, 1, 0.1, 32]} /><meshStandardMaterial color="#334155" /></mesh>
      <Rod a={[0, 0, 0]} b={[0, 2.6, 0]} r={0.06} color="#cbd5e1" />
      <Ball p={[0, 2.6, 0]} r={0.12} color="#f87171" /><Lbl p={[0.35, 2.5, 0]}>O (pivot)</Lbl>
      <group position={[0, 2.6, 0]} rotation={[0, yaw, 0]}>
        <mesh position={[0, 0.25, 0.3]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.25, 0.3, 0.7, 24]} /><meshStandardMaterial color="#e5e7eb" /></mesh>
        <group position={[0, 0.25, 0.75]} rotation={[0, 0, 12 * t]}>
          {[0, 1, 2].map(i => <mesh key={i} rotation={[0, 0, i * 2 * Math.PI / 3]}><mesh position={[0.6, 0, 0]}><boxGeometry args={[1.1, 0.35, 0.03]} /><meshStandardMaterial color="#60a5fa" /></mesh></mesh>)}
        </group>
        <Line points={[[0, 0.25, -0.5], [0, 0.25, 2.2]]} color="#f472b6" /><Lbl p={[0, 0.5, 2.2]} cls="rx-cond small">Axis of rotation of blades</Lbl>
      </group>
      <Line points={Array.from({ length: 41 }, (_, i) => { const a = -0.7 + 1.4 * i / 40; return [2 * Math.sin(a), 2.85, 2 * Math.cos(a)] as V3 })} color="#facc15" dashed dashSize={0.1} gapSize={0.08} />
      <Lbl p={[0, 3.3, 2]} cls="rx-cond small">Axis of oscillation (sideways)</Lbl>
    </group>
  }
  if (mode === 'rim') {
    const prec = 0.5 * t, spin = 10 * t
    return <group position={[0, -0.5, 0]}>
      <Rod a={[0, 0, 0]} b={[0, 3, 0]} r={0.012} color="#e2e8f0" /><Lbl p={[0.25, 2.6, 0]}>String A (held)</Lbl>
      <group rotation={[0, prec, 0]}>
        <Rod a={[0, 0, 0]} b={[2.2, 0, 0]} r={0.035} color="#cbd5e1" /><Lbl p={[-0.2, -0.25, 0]}>A</Lbl>
        <group position={[1.4, 0, 0]} rotation={[spin, 0, 0]}>
          <mesh rotation={[0, Math.PI / 2, 0]}><torusGeometry args={[1.0, 0.05, 12, 60]} /><meshStandardMaterial color="#94a3b8" metalness={0.6} roughness={0.3} /></mesh>
          {[0, 1, 2, 3, 4, 5].map(i => <mesh key={i} rotation={[i * Math.PI / 6, 0, 0]}><boxGeometry args={[0.02, 2, 0.02]} /><meshStandardMaterial color="#cbd5e1" /></mesh>)}
        </group>
        <Arrow from={[2.2, 0, 0]} vec={[1.0, 0, 0]} color="#f472b6" label="L" />
        <Lbl p={[2.3, -0.35, 0]}>B (released)</Lbl>
      </group>
      <Line points={Array.from({ length: 65 }, (_, i) => [3.2 * Math.cos(i / 64 * 2 * Math.PI), 0, 3.2 * Math.sin(i / 64 * 2 * Math.PI)] as V3)} color="#facc15" dashed dashSize={0.15} gapSize={0.1} />
    </group>
  }
  const tilt = 25 * deg, Lh = 1.6
  return <group position={[0, -1.4, 0]}>
    <Ground y={0} size={10} />
    <Line points={[[0, 0, 0], [0, 3, 0]]} color="#64748b" dashed dashSize={0.1} gapSize={0.08} />
    <Line points={Array.from({ length: 65 }, (_, i) => [Lh * Math.sin(tilt) * Math.cos(i / 64 * 2 * Math.PI), Lh * Math.cos(tilt), Lh * Math.sin(tilt) * Math.sin(i / 64 * 2 * Math.PI)] as V3)} color="#facc15" />
    <group rotation={[0, 0.8 * t, 0]}><group rotation={[0, 0, tilt]}>
      <group rotation={[0, 18 * t, 0]}>
        <mesh position={[0, 0.45, 0]}><coneGeometry args={[0.45, 0.9, 32]} /><meshStandardMaterial color="#dc2626" /></mesh>
        <mesh position={[0, 0.45, 0]} rotation={[Math.PI, 0, 0]}><coneGeometry args={[0.45, 0.9, 32]} /><meshStandardMaterial color="#2563eb" /></mesh>
        <mesh position={[0, 0.9, 0]}><cylinderGeometry args={[0.65, 0.65, 0.08, 40]} /><meshStandardMaterial color="#facc15" /></mesh>
        <mesh position={[0.4, 0.95, 0]}><boxGeometry args={[0.2, 0.04, 0.1]} /><meshStandardMaterial color="#111827" /></mesh>
        <Rod a={[0, 0.9, 0]} b={[0, Lh, 0]} r={0.04} color="#e5e7eb" />
      </group>
      <Line points={[[0, 0, 0], [0, Lh + 0.4, 0]]} color="#f472b6" />
    </group></group>
    <Lbl p={[0.3, -0.2, 0]}>O (tip fixed)</Lbl><Lbl p={[0, Lh * Math.cos(tilt) + 0.4, 0]} cls="rx-cond small">Axis sweeps a cone: precession</Lbl>
  </group>
}

// ------------------------------------------------------------------ centre of mass scenes (Fig 6.7–6.11, 6.24, 6.25)
const CARD: [number, number][] = [[-1.6, -0.6], [-0.9, -1.4], [0.4, -1.2], [1.6, -0.3], [1.3, 0.9], [0.2, 1.5], [-1.1, 1.1], [-1.8, 0.3]]
function polyCentroid(P: [number, number][]) {
  let A = 0, cx = 0, cy = 0
  for (let i = 0; i < P.length; i++) { const [x0, y0] = P[i], [x1, y1] = P[(i + 1) % P.length]; const c = x0 * y1 - x1 * y0; A += c; cx += (x0 + x1) * c; cy += (y0 + y1) * c }
  return [cx / (3 * A), cy / (3 * A)] as [number, number]
}
const PIVOTS: Record<string, [number, number]> = { A: [0.2, 1.5], B: [1.6, -0.3], C: [-1.8, 0.3] }

function CardboardScene({ pivot, pencil, playing }: { pivot: string; pencil: boolean; playing: boolean }) {
  const cg = useMemo(() => polyCentroid(CARD), [])
  const shape = useMemo(() => { const s = new THREE.Shape(); CARD.forEach(([x, y], i) => i ? s.lineTo(x, y) : s.moveTo(x, y)); s.closePath(); return s }, [])
  const st = useRef({ phi: 0, w: 0, key: '' })
  const [, force] = useState(0)
  const [lines, setLines] = useState<string[]>([])
  const pv = PIVOTS[pivot]
  const rest = Math.atan2(-(cg[0] - pv[0]), -(cg[1] - pv[1])) // rotate so the CG hangs below the pivot
  const phi0 = Math.atan2(cg[0] - pv[0], -(cg[1] - pv[1]))
  useEffect(() => { st.current = { phi: phi0 + 0.7, w: 0, key: pivot }; setLines(l => l.includes(pivot) ? l : [...l, pivot]) }, [pivot])
  void rest
  useFrame((_, dt) => {
    if (!playing || pencil) return
    const s = st.current; const h = Math.min(dt, 0.03)
    s.w += (-9 * Math.sin(s.phi - phi0) - 1.2 * s.w) * h; s.phi += s.w * h; force(x => x + 1)
  })
  if (pencil) return <group rotation={[-Math.PI / 2 + 0.25, 0, 0]} position={[0, 0.5, 0]}>
    <group position={[-cg[0], -cg[1], 0]}>
      <mesh><extrudeGeometry args={[shape, { depth: 0.05, bevelEnabled: false }]} /><meshStandardMaterial color="#d6b37a" side={THREE.DoubleSide} /></mesh>
      <Ball p={[cg[0], cg[1], -0.02]} r={0.07} color="#facc15" />
    </group>
    <mesh position={[0, 0, -1.3]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.07, 0.07, 2.4, 12]} /><meshStandardMaterial color="#f59e0b" /></mesh>
    <mesh position={[0, 0, -0.06]} rotation={[-Math.PI / 2, 0, 0]}><coneGeometry args={[0.07, 0.15, 12]} /><meshStandardMaterial color="#1f2937" /></mesh>
    <Lbl p={[0.3, 0.3, 0.2]} cls="rx-cond">G: balanced on the pencil tip</Lbl>
    <Arrow from={[0, 0, -0.1]} vec={[0, 0, 1.1]} color="#22d3ee" label="Reaction = Mg" />
  </group>
  const phi = st.current.phi
  return <group position={[0, 2.2, 0]}>
    <Ball p={[0, 0, 0.1]} r={0.08} color="#f87171" />
    <Line points={[[0, 0.4, 0.06], [0, -4.6, 0.06]]} color="#e2e8f0" />
    <Lbl p={[0.2, -4.6, 0.1]} cls="rx-cond small">plumb line</Lbl>
    <group rotation={[0, 0, phi]}>
      <group position={[-pv[0], -pv[1], 0]}>
        <mesh position={[0, 0, -0.05]}><extrudeGeometry args={[shape, { depth: 0.05, bevelEnabled: false }]} /><meshStandardMaterial color="#d6b37a" side={THREE.DoubleSide} /></mesh>
        {lines.map(k => { const p = PIVOTS[k], d = [cg[0] - p[0], cg[1] - p[1]], n = Math.hypot(d[0], d[1]); return <Line key={k} points={[[p[0], p[1], 0.02], [p[0] + d[0] / n * 3.2, p[1] + d[1] / n * 3.2, 0.02]]} color="#2563eb" lineWidth={2} /> })}
        {Object.entries(PIVOTS).map(([k, p]) => <group key={k}><Ball p={[p[0], p[1], 0.04]} r={0.06} color="#0f172a" /><Lbl p={[p[0] * 1.12, p[1] * 1.12, 0.05]}>{k}</Lbl></group>)}
        {lines.length > 1 && <><Ball p={[cg[0], cg[1], 0.05]} r={0.08} color="#facc15" /><Lbl p={[cg[0] + 0.25, cg[1] - 0.2, 0.05]} cls="rx-cond">G</Lbl></>}
      </group>
    </group>
  </group>
}

function ComScene({ mode, m, xs, playing, pivot }: { mode: string; m: number[]; xs: number[]; playing: boolean; pivot: string }) {
  const t = useSimTime(playing, mode, 4)
  if (mode === 'cardboard' || mode === 'pencil') return <CardboardScene pivot={pivot} pencil={mode === 'pencil'} playing={playing} />
  const S = 6
  if (mode === 'two') {
    const X = (m[0] * xs[0] + m[1] * xs[1]) / (m[0] + m[1])
    return <group position={[-3, 0, 0]}>
      <Line points={[[-0.5, 0, 0], [7, 0, 0]]} color="#64748b" /><Lbl p={[0, -0.35, 0]}>O</Lbl><Lbl p={[7.1, -0.2, 0]}>x</Lbl>
      {[0, 1].map(i => <group key={i}><Ball p={[xs[i] * 1.5, 0, 0]} r={0.15 + 0.12 * Math.cbrt(m[i])} color={i ? '#a3e635' : '#38bdf8'} />
        <Lbl p={[xs[i] * 1.5, 0.7, 0]}>{`m${i + 1} = ${m[i]} kg`}</Lbl><Lbl p={[xs[i] * 1.5, -0.6, 0]}>{`x${i + 1} = ${xs[i]} m`}</Lbl></group>)}
      <CMMark p={[X * 1.5, 0, 0.3]} label={`C: X = ${X.toFixed(2)} m`} />
    </group>
  }
  if (mode === 'triangle') {
    const P: [number, number][] = [[0, 0], [0.5, 0], [0.25, 0.25 * Math.sqrt(3)]], names = ['O', 'A', 'B']
    const M = m.reduce((a, b) => a + b, 0), X = P.reduce((s, p, i) => s + m[i] * p[0], 0) / M, Y = P.reduce((s, p, i) => s + m[i] * p[1], 0) / M
    return <group position={[-1.5, -1.2, 0]}>
      <Line points={[...P, P[0]].map(p => [p[0] * S, p[1] * S, 0] as V3)} color="#64748b" />
      {P.map((p, i) => <group key={i}><Ball p={[p[0] * S, p[1] * S, 0]} r={0.12 + 0.06 * Math.cbrt(m[i] / 50)} color={['#38bdf8', '#a3e635', '#f472b6'][i]} />
        <Lbl p={[p[0] * S + (i === 1 ? 0.4 : i ? 0 : -0.4), p[1] * S + (i === 2 ? 0.45 : -0.35), 0]}>{`${names[i]}: ${m[i]} g`}</Lbl></group>)}
      <CMMark p={[X * S, Y * S, 0.2]} label={`C (${X.toFixed(3)}, ${Y.toFixed(3)}) m`} />
      <Ball p={[0.25 * S, 0.25 / Math.sqrt(3) * S, 0]} r={0.06} color="#94a3b8" /><Lbl p={[0.25 * S, 0.25 / Math.sqrt(3) * S - 0.3, 0]}>centroid</Lbl>
    </group>
  }
  if (mode === 'lshape') {
    const C: [number, number][] = [[0.5, 0.5], [1.5, 0.5], [0.5, 1.5]], M = m.reduce((a, b) => a + b, 0)
    const X = C.reduce((s, c, i) => s + m[i] * c[0], 0) / M, Y = C.reduce((s, c, i) => s + m[i] * c[1], 0) / M, k = 2
    return <group position={[-2, -2, 0]}>
      {C.map((c, i) => <group key={i}><mesh position={[c[0] * k, c[1] * k, 0]}><boxGeometry args={[k * 0.98, k * 0.98, 0.06 + 0.06 * m[i]]} /><meshStandardMaterial color={['#38bdf8', '#a3e635', '#f472b6'][i]} transparent opacity={0.6} /></mesh>
        <Ball p={[c[0] * k, c[1] * k, 0.2]} r={0.07} color="#f8fafc" /><Lbl p={[c[0] * k, c[1] * k - 0.3, 0.2]}>{`C${i + 1}: ${m[i]} kg`}</Lbl></group>)}
      <Line points={[[0, 0, 0.1], [2 * k, 2 * k, 0.1]]} color="#facc15" dashed dashSize={0.12} gapSize={0.08} />
      <Lbl p={[-0.3, -0.3, 0]}>O</Lbl><Lbl p={[k + 0.25, k + 0.25, 0]}>D</Lbl>
      <CMMark p={[X * k, Y * k, 0.3]} label={`(${X.toFixed(3)}, ${Y.toFixed(3)}) m`} />
    </group>
  }
  if (mode === 'lamina') {
    const L: V3 = [0, 3, 0], Mv: V3 = [-2.4, -1.5, 0], N: V3 = [2.6, -1.5, 0], Gp: V3 = [(L[0] + Mv[0] + N[0]) / 3, (L[1] + Mv[1] + N[1]) / 3, 0]
    const mid = (a: V3, b: V3): V3 => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0]
    const nStrips = Math.min(14, Math.floor(t * 4) + 1)
    return <group>
      <mesh><shapeGeometry args={[new THREE.Shape([L, Mv, N].map(p => new THREE.Vector2(p[0], p[1])))]} /><meshStandardMaterial color="#38bdf8" transparent opacity={0.25} side={THREE.DoubleSide} /></mesh>
      {Array.from({ length: nStrips }, (_, i) => { const f = (i + 0.5) / 14, a: V3 = [L[0] + (Mv[0] - L[0]) * f, L[1] + (Mv[1] - L[1]) * f, 0.01], b: V3 = [L[0] + (N[0] - L[0]) * f, L[1] + (N[1] - L[1]) * f, 0.01]
        return <group key={i}><Line points={[a, b]} color="#64748b" /><Ball p={mid(a, b)} r={0.045} color="#f472b6" /></group> })}
      <Line points={[L, mid(Mv, N)]} color="#f472b6" lineWidth={2} />
      {t > 2 && <><Line points={[Mv, mid(L, N)]} color="#a3e635" lineWidth={2} /><Line points={[N, mid(L, Mv)]} color="#a3e635" lineWidth={2} /></>}
      <Lbl p={[0, 3.3, 0]}>L</Lbl><Lbl p={[-2.7, -1.7, 0]}>M</Lbl><Lbl p={[2.9, -1.7, 0]}>N</Lbl><Lbl p={[mid(Mv, N)[0], -1.8, 0]}>P</Lbl>
      <CMMark p={Gp} label="G (centroid)" />
    </group>
  }
  // rod (Fig 6.8): symmetric pairs dm at ±x
  const x = 3.2 * ((t / 4) % 1)
  return <group>
    <mesh rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.12, 0.12, 7, 24]} /><meshStandardMaterial color="#94a3b8" /></mesh>
    {[x, -x].map((p, i) => <group key={i}><mesh position={[p, 0, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.15, 0.15, 0.2, 24]} /><meshStandardMaterial color="#f472b6" /></mesh>
      <Lbl p={[p, 0.45, 0]}>{`dm at ${i ? '−' : '+'}x`}</Lbl></group>)}
    <CMMark p={[0, 0, 0.25]} label="CM = geometric centre" />
    <Line points={[[-3.5, -0.6, 0], [3.5, -0.6, 0]]} color="#64748b" /><Lbl p={[3.7, -0.6, 0]}>x</Lbl>
  </group>
}

// ------------------------------------------------------------------ Fig 6.12 explosion, 6.13 decay, 6.14 binary
const FRAG = [{ m: 0.4, u: [2.2, 2.6, 0.4] }, { m: 0.3, u: [-3.1, 1.4, -0.6] }, { m: 0.2, u: [1.2, -3.6, 1.2] }, { m: 0.1, u: [-0.3, -0.5, -0.6] }]
;(() => { const s = [0, 1, 2].map(k => FRAG.reduce((a, f) => a + f.m * f.u[k], 0)); FRAG.forEach(f => { for (let k = 0; k < 3; k++) f.u[k] -= s[k] }) })()
function ExplosionScene({ playing }: { playing: boolean }) {
  const v0 = 9, th = 55 * deg, vx = v0 * Math.cos(th), vy = v0 * Math.sin(th), te = vy / G, tl = 2 * te
  const t = useSimTime(playing, 'ex', tl + 0.6)
  const tt = Math.min(t, tl), X0 = -3.9
  const cm = (s: number): V3 => [X0 + vx * s, vy * s - 0.5 * G * s * s, 0]
  const frag = (f: typeof FRAG[number], s: number): V3 => { const d = s - te, e = cm(te); return [e[0] + (vx + f.u[0]) * d, e[1] + f.u[1] * d - 0.5 * G * d * d, f.u[2] * d] }
  const path = Array.from({ length: 50 }, (_, i) => cm(tl * i / 49))
  return <group position={[0, -1.2, 0]}>
    <Ground size={16} />
    <Line points={path} color="#64748b" dashed dashSize={0.15} gapSize={0.1} />
    {tt < te ? <Ball p={cm(tt)} r={0.18} color="#f97316" /> : FRAG.map((f, i) => {
      const pts = Array.from({ length: 30 }, (_, k) => frag(f, te + (tt - te) * k / 29)), p = frag(f, tt)
      return <group key={i}><Line points={pts} color="#fb923c" /><Ball p={p} r={0.08 + 0.2 * f.m} color="#f97316" /></group>
    })}
    {tt >= te && <><mesh position={cm(te)}><sphereGeometry args={[0.15 + Math.max(0, 0.6 - (tt - te)) * 0.8, 16, 12]} /><meshBasicMaterial color="#fde047" transparent opacity={Math.max(0, 0.6 - (tt - te))} /></mesh>
      <Lbl p={[cm(te)[0], cm(te)[1] + 0.6, 0]} cls="rx-cond">explosion (internal forces)</Lbl></>}
    <CMMark p={cm(tt)} label="CM keeps the parabola" />
  </group>
}
function DecayScene({ frame, playing }: { frame: string; playing: boolean }) {
  const t = useSimTime(playing, frame, 6)
  const V = frame === 'lab' ? 1 : 0, ts = 2, u = 2.6, ang = 40 * deg
  const cmx = -3 + V * t
  const after = t > ts, d = t - ts
  const alpha: V3 = [cmx + u * Math.cos(ang) * d * (222 / 226), u * Math.sin(ang) * d * (222 / 226), 0]
  const rn: V3 = [cmx - u * Math.cos(ang) * d * (4 / 226), -u * Math.sin(ang) * d * (4 / 226), 0]
  return <group>
    <Line points={[[-4, 0, 0], [4, 0, 0]]} color="#334155" dashed dashSize={0.15} gapSize={0.1} />
    {!after ? <><Ball p={[cmx, 0, 0]} r={0.45} color="#a855f7" /><Lbl p={[cmx, 0.75, 0]}>Ra (226)</Lbl></> : <>
      <Ball p={rn} r={0.44} color="#6366f1" /><Lbl p={[rn[0], rn[1] - 0.75, 0]}>Rn (222)</Lbl>
      <Ball p={alpha} r={0.16} color="#f43f5e" /><Lbl p={[alpha[0], alpha[1] + 0.4, 0]}>α (4)</Lbl>
      <Line points={[rn, alpha]} color="#475569" dashed dashSize={0.1} gapSize={0.08} /></>}
    <CMMark p={[cmx, 0, 0.5]} label={V ? 'CM: uniform motion' : 'CM at rest'} />
  </group>
}
function BinaryScene({ frame, playing }: { frame: string; playing: boolean }) {
  const t = useSimTime(playing, frame, 10)
  const V = frame === 'lab' ? 0.8 : 0, a = 1.4, w = 1.6
  const C = (s: number): V3 => [-4 + V * s, 0, 0]
  const star = (s: number, k: number): V3 => { const c = C(s), ph = w * s + k * Math.PI; return [c[0] + a * Math.cos(ph), a * Math.sin(ph), 0] }
  const trail = (k: number) => Array.from({ length: 160 }, (_, i) => star(t * i / 159, k))
  return <group position={[V ? 0 : 4, 0, 0]}>
    {t > 0.05 && <><Line points={trail(0)} color="#38bdf8" dashed dashSize={0.1} gapSize={0.06} /><Line points={trail(1)} color="#f59e0b" /></>}
    <Ball p={star(t, 0)} r={0.28} color="#38bdf8" /><Lbl p={[star(t, 0)[0], star(t, 0)[1] + 0.5, 0]}>S₁</Lbl>
    <Ball p={star(t, 1)} r={0.28} color="#f59e0b" /><Lbl p={[star(t, 1)[0], star(t, 1)[1] + 0.5, 0]}>S₂</Lbl>
    <CMMark p={C(t)} label="C" />
  </group>
}

// ------------------------------------------------------------------ vector product, torque, angular momentum (book frame: z up)
function BookFrame({ children }: { children: React.ReactNode }) {
  return <group rotation={[-Math.PI / 2, 0, 0]}>
    <Line points={[[0, 0, 0], [3.2, 0, 0]]} color="#475569" /><Line points={[[0, 0, 0], [0, 3.2, 0]]} color="#475569" /><Line points={[[0, 0, 0], [0, 0, 3.2]]} color="#475569" />
    <Lbl p={[3.4, 0, 0]}>x</Lbl><Lbl p={[0, 3.4, 0]}>y</Lbl><Lbl p={[0, 0, 3.4]}>z</Lbl>
    {children}
  </group>
}
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
function CrossScene({ a, b, theta, flip, ex }: { a: number; b: number; theta: number; flip: boolean; ex: boolean }) {
  if (ex) {
    const A: V3 = [3, -4, 5], B: V3 = [-2, 1, -3], C = cross(A, B), k = 0.32
    return <BookFrame>
      <Arrow from={[0, 0, 0]} vec={A} scale={k} color="#38bdf8" label="a = 3i − 4j + 5k" />
      <Arrow from={[0, 0, 0]} vec={B} scale={k} color="#a3e635" label="b = −2i + j − 3k" />
      <Arrow from={[0, 0, 0]} vec={C} scale={k} color="#f472b6" label={`a × b = ${C[0]}i ${C[1] < 0 ? '−' : '+'} ${Math.abs(C[1])}j ${C[2] < 0 ? '−' : '+'} ${Math.abs(C[2])}k`} />
    </BookFrame>
  }
  const A: V3 = [a, 0, 0], B: V3 = [b * Math.cos(theta), b * Math.sin(theta), 0], C = cross(flip ? B : A, flip ? A : B)
  const par = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(A[0], A[1]), new THREE.Vector2(A[0] + B[0], A[1] + B[1]), new THREE.Vector2(B[0], B[1])])
  const arc = Array.from({ length: 25 }, (_, i) => { const p = (flip ? theta * (1 - i / 24) : theta * i / 24); return [0.7 * Math.cos(p), 0.7 * Math.sin(p), 0] as V3 })
  return <BookFrame>
    <mesh><shapeGeometry args={[par]} /><meshStandardMaterial color="#38bdf8" transparent opacity={0.15} side={THREE.DoubleSide} /></mesh>
    <Arrow from={[0, 0, 0]} vec={A} color="#38bdf8" label="a" />
    <Arrow from={[0, 0, 0]} vec={B} color="#a3e635" label="b" />
    <Arrow from={[0, 0, 0]} vec={C} scale={0.6} color="#f472b6" label={flip ? 'b × a' : 'c = a × b'} />
    <Line points={arc} color="#facc15" lineWidth={2} /><Lbl p={[0.9 * Math.cos(theta / 2), 0.9 * Math.sin(theta / 2), 0]} cls="rx-cond small">θ</Lbl>
    <Lbl p={[(A[0] + B[0]) / 2, (A[1] + B[1]) / 2, 0.1]} cls="rx-cond small">area = |a × b|</Lbl>
  </BookFrame>
}
function TorqueScene({ r, F, theta, ex }: { r: number; F: number; theta: number; ex: boolean }) {
  if (ex) {
    const R: V3 = [1, -1, 1], Fv: V3 = [7, 3, -5], T = cross(R, Fv)
    return <BookFrame>
      <Arrow from={[0, 0, 0]} vec={R} color="#38bdf8" label="r = i − j + k" />
      <Arrow from={R} vec={Fv} scale={0.25} color="#a3e635" label="F = 7i + 3j − 5k" />
      <Arrow from={[0, 0, 0]} vec={T} scale={0.18} color="#f472b6" label={`τ = r × F = ${T[0]}i + ${T[1]}j + ${T[2]}k`} />
    </BookFrame>
  }
  const P: V3 = [r, 0, 0], Fv: V3 = [F * Math.cos(theta), F * Math.sin(theta), 0], T = cross(P, Fv)
  const fh = new THREE.Vector3(...Fv).normalize(), Pv = new THREE.Vector3(...P), Mv = Pv.clone().addScaledVector(fh, -Pv.dot(fh))
  return <BookFrame>
    <Ball p={[0, 0, 0]} r={0.08} color="#f8fafc" /><Lbl p={[-0.2, -0.25, 0]}>O</Lbl>
    <Arrow from={[0, 0, 0]} vec={P} color="#38bdf8" label="r" />
    <Ball p={P} r={0.1} color="#38bdf8" /><Lbl p={[r + 0.1, -0.3, 0]}>P</Lbl>
    <Arrow from={P} vec={Fv} scale={0.5} color="#a3e635" label="F" />
    <Line points={[[P[0] - fh.x * 4, P[1] - fh.y * 4, 0], [P[0] + fh.x * 4, P[1] + fh.y * 4, 0]]} color="#475569" dashed dashSize={0.1} gapSize={0.08} />
    <Line points={[[0, 0, 0], [Mv.x, Mv.y, 0]]} color="#facc15" /><Lbl p={[Mv.x / 2 - 0.2, Mv.y / 2 + 0.15, 0]} cls="rx-cond small">r⊥ = r sin θ</Lbl>
    <Arrow from={[0, 0, 0]} vec={T} scale={0.35} color="#f472b6" label="τ = r × F" />
  </BookFrame>
}
function AngMomScene({ playing }: { playing: boolean }) {
  const t = useSimTime(playing, 'am', 7)
  const d = 1.6, x = -3 + 1.0 * t, P: V3 = [x, d, 0], l: V3 = [0, 0, -d * 1.0]
  return <BookFrame>
    <Line points={[[-4, d, 0], [4, d, 0]]} color="#475569" dashed dashSize={0.12} gapSize={0.08} />
    <Ball p={[0, 0, 0]} r={0.08} color="#f8fafc" /><Lbl p={[-0.25, -0.25, 0]}>O</Lbl>
    <Arrow from={[0, 0, 0]} vec={P} color="#38bdf8" label="r" />
    <Ball p={P} r={0.14} color="#38bdf8" /><Arrow from={P} vec={[1.2, 0, 0]} color="#a3e635" label="v" />
    <Line points={[[0, 0, 0], [0, d, 0]]} color="#facc15" /><Lbl p={[0.35, d / 2, 0]} cls="rx-cond small">OM = r sin θ (constant)</Lbl>
    <Arrow from={[0, 0, 0]} vec={l} color="#f472b6" label="l = r × mv (into page, constant)" />
  </BookFrame>
}

// ------------------------------------------------------------------ Fig 6.20–6.22 couples
function CoupleScene({ mode, playing }: { mode: string; playing: boolean }) {
  const t = useSimTime(playing, mode, mode === 'compass' ? 12 : 3.5)
  if (mode === 'lid') return <group position={[0, -1.2, 0]}>
    <mesh><cylinderGeometry args={[0.8, 0.9, 2.4, 40]} /><meshStandardMaterial color="#38bdf8" transparent opacity={0.4} /></mesh>
    <group position={[0, 1.35, 0]} rotation={[0, 1.2 * t, 0]}>
      <mesh><cylinderGeometry args={[0.82, 0.82, 0.3, 40]} /><meshStandardMaterial color="#dc2626" /></mesh>
      <Arrow from={[0.85, 0.05, 0]} vec={[0, 0, -1]} color="#a3e635" label="F" /><Arrow from={[-0.85, 0.05, 0]} vec={[0, 0, 1]} color="#a3e635" label="−F" />
    </group>
    <Lbl p={[0, 2.2, 0]} cls="rx-cond">Fingers apply a couple: the lid turns without moving sideways</Lbl>
  </group>
  if (mode === 'compass') {
    const phi = 1.3 * Math.exp(-0.25 * t) * Math.cos(2.2 * t)
    return <group rotation={[-0.9, 0, 0]}>
      {[-2, -1, 0, 1, 2].map(x => <Arrow key={x} from={[x * 1.1, -2.6, -0.2]} vec={[0, 5.2, 0]} color="#334155" r={0.015} />)}
      <Lbl p={[0, 2.9, 0]} cls="rx-cond">N (Earth's field)</Lbl>
      <group rotation={[0, 0, phi]}>
        <mesh position={[0, 0.9, 0]}><coneGeometry args={[0.18, 1.8, 4]} /><meshStandardMaterial color="#dc2626" /></mesh>
        <mesh position={[0, -0.9, 0]} rotation={[0, 0, Math.PI]}><coneGeometry args={[0.18, 1.8, 4]} /><meshStandardMaterial color="#e5e7eb" /></mesh>
      </group>
      <Arrow from={[-1.8 * Math.sin(phi), 1.8 * Math.cos(phi), 0.1]} vec={[0, 1.1, 0]} color="#a3e635" label="F on N pole" />
      <Arrow from={[1.8 * Math.sin(phi), -1.8 * Math.cos(phi), 0.1]} vec={[0, -1.1, 0]} color="#a3e635" label="F on S pole" />
    </group>
  }
  const L = 4, F = 1, I = L * L / 12
  const same = mode === 'a'
  const y = same ? 0.5 * (2 * F) * t * t * 0.25 : 0, ang = same ? 0 : 0.5 * (2 * F * L / 2 / I) * t * t * 0.15
  return <group position={[0, -1 + 0, 0]}>
    <group position={[0, y, 0]} rotation={[0, 0, ang]}>
      <mesh rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.07, 0.07, L, 16]} /><meshStandardMaterial color="#e2e8f0" /></mesh>
      <Arrow from={[-L / 2, 0, 0]} vec={[0, 1.2, 0]} color="#a3e635" label="F" />
      <Arrow from={[L / 2, 0, 0]} vec={[0, same ? 1.2 : -1.2, 0]} color="#a3e635" label={same ? 'F' : '−F'} />
      <Ball p={[0, 0, 0]} r={0.08} color="#facc15" />
      <Lbl p={[-L / 2, -0.35, 0]}>A</Lbl><Lbl p={[L / 2, -0.35, 0]}>B</Lbl><Lbl p={[0, -0.35, 0]}>C</Lbl>
    </group>
    <Lbl p={[0, -1.6, 0]} cls="rx-cond">{same ? 'ΣF = 2F ≠ 0, Στ = 0: translation only' : 'ΣF = 0, Στ = 2aF: rotation only (a couple)'}</Lbl>
  </group>
}

// ------------------------------------------------------------------ Fig 6.23, 6.26, 6.27, 6.33 levers and equilibrium
function LeverScene({ mode, d1, d2, F1, F2, p, ax }: { mode: string; d1: number; d2: number; F1: number; F2: number; p: number; ax: number }) {
  const tilt = useRef(0); const [, force] = useState(0)
  const target = mode === 'seesaw' ? -Math.max(-0.22, Math.min(0.22, (d2 * F2 - d1 * F1) / (d1 * F1 + d2 * F2 + 1e-6) * 0.8)) : 0
  useFrame((_, dt) => { const nt = tilt.current + (target - tilt.current) * Math.min(1, dt * 3); if (Math.abs(nt - tilt.current) > 1e-5) { tilt.current = nt; force(x => x + 1) } })
  if (mode === 'seesaw') return <group position={[0, -0.5, 0]}>
    <mesh position={[0, -0.6, 0]}><coneGeometry args={[0.5, 1.1, 3]} /><meshStandardMaterial color="#64748b" /></mesh>
    <Arrow from={[0, -1.6, 0.3]} vec={[0, (F1 + F2) * 0.025, 0]} color="#22d3ee" label={`R = ${(F1 + F2).toFixed(0)} N`} />
    <group rotation={[0, 0, tilt.current]}>
      <mesh><boxGeometry args={[8, 0.14, 0.6]} /><meshStandardMaterial color="#b45309" /></mesh>
      <mesh position={[-d1, 0.07 + 0.15 * Math.cbrt(F1 / 10), 0]}><boxGeometry args={[0.3 * Math.cbrt(F1 / 10) + 0.2, 0.3 * Math.cbrt(F1 / 10), 0.4]} /><meshStandardMaterial color="#dc2626" /></mesh>
      <Arrow from={[-d1, 0.9, 0]} vec={[0, -F1 * 0.05, 0]} color="#f87171" label={`load F₁ = ${F1} N`} />
      <Arrow from={[d2, 0.9, 0]} vec={[0, -F2 * 0.05, 0]} color="#a3e635" label={`effort F₂ = ${F2} N`} />
      <Line points={[[0, -0.25, 0.35], [-d1, -0.25, 0.35]]} color="#f87171" /><Lbl p={[-d1 / 2, -0.5, 0.35]} cls="rx-cond small">{`d₁ = ${d1} m`}</Lbl>
      <Line points={[[0, -0.25, 0.35], [d2, -0.25, 0.35]]} color="#a3e635" /><Lbl p={[d2 / 2, -0.5, 0.35]} cls="rx-cond small">{`d₂ = ${d2} m`}</Lbl>
    </group>
  </group>
  if (mode === 'knife') {
    const k = 9, W = 4 * G, W1 = 6 * G, R2 = (W * 0.25 + W1 * (p - 0.10)) / 0.5, R1 = W + W1 - R2, x = (s: number) => (s - 0.35) * k
    return <group>
      <mesh><boxGeometry args={[0.70 * k, 0.12, 0.4]} /><meshStandardMaterial color="#94a3b8" /></mesh>
      {[0.10, 0.60].map((s, i) => <mesh key={i} position={[x(s), -0.35, 0]}><coneGeometry args={[0.25, 0.5, 3]} /><meshStandardMaterial color="#475569" /></mesh>)}
      <Arrow from={[x(0.10), -0.06, 0.3]} vec={[0, R1 * 0.025, 0]} color="#22d3ee" label={`R₁ = ${R1.toFixed(2)} N`} />
      <Arrow from={[x(0.60), -0.06, 0.3]} vec={[0, R2 * 0.025, 0]} color="#22d3ee" label={`R₂ = ${R2.toFixed(2)} N`} />
      <Arrow from={[x(0.35), 0.06, -0.3]} vec={[0, -W * 0.025, 0]} color="#f472b6" label="W = 4.00g N (at G)" />
      <Line points={[[x(p), 0, 0], [x(p), -1.2, 0]]} color="#e2e8f0" />
      <mesh position={[x(p), -1.45, 0]}><boxGeometry args={[0.5, 0.5, 0.5]} /><meshStandardMaterial color="#dc2626" /></mesh>
      <Arrow from={[x(p), -1.7, 0]} vec={[0, -W1 * 0.025, 0]} color="#f87171" label={`W₁ = 6.00g N at ${(p * 100).toFixed(0)} cm`} />
      <Lbl p={[x(0), 0.35, 0]}>A</Lbl><Lbl p={[x(0.7), 0.35, 0]}>B</Lbl><Lbl p={[x(0.10), -0.75, 0]}>K₁</Lbl><Lbl p={[x(0.60), -0.75, 0]}>K₂</Lbl><Lbl p={[x(0.35), 0.35, 0]}>G</Lbl>
      {(R1 < 0 || R2 < 0) && <Lbl p={[0, 2.2, 0]} cls="rx-cond">A reaction would be negative: the bar would tip over!</Lbl>}
    </group>
  }
  if (mode === 'ladder') {
    const L = 3, h = Math.sqrt(L * L - ax * ax), W = 20 * G, F1 = W * ax / (2 * h), k = 1.4
    const A: V3 = [ax * k - 2, -2, 0], B: V3 = [-2, h * k - 2, 0], D: V3 = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2, 0]
    return <group>
      <mesh position={[-2.15, 0.2, 0]}><boxGeometry args={[0.3, 5, 2]} /><meshStandardMaterial color="#475569" /></mesh>
      <mesh position={[0.5, -2.1, 0]}><boxGeometry args={[6, 0.2, 2]} /><meshStandardMaterial color="#334155" /></mesh>
      <Rod a={A} b={B} r={0.07} color="#d97706" />
      <Arrow from={B} vec={[F1 * 0.03, 0, 0]} color="#22d3ee" label={`F₁ = ${F1.toFixed(1)} N`} />
      <Arrow from={A} vec={[0, W * 0.008, 0]} color="#22d3ee" label={`N = ${W.toFixed(0)} N`} />
      <Arrow from={A} vec={[-F1 * 0.03, 0, 0]} color="#a3e635" label={`f = ${F1.toFixed(1)} N`} />
      <Arrow from={D} vec={[0, -W * 0.008, 0]} color="#f472b6" label="W = 196 N" />
      <Lbl p={[A[0] + 0.2, A[1] - 0.3, 0]}>A</Lbl><Lbl p={[B[0] + 0.3, B[1] + 0.1, 0]}>B</Lbl><Lbl p={[-2, -2.4, 0]}>C</Lbl>
    </group>
  }
  // Exercise 6.8 (Fig 6.33): non-uniform bar hung by two strings
  const k = 2.2, Lb = 2, T1 = 0.8, T2 = 0.6, d = 0.72
  return <group position={[0, -0.8, 0]}>
    <mesh><boxGeometry args={[Lb * k, 0.16, 0.3]} /><meshStandardMaterial color="#94a3b8" /></mesh>
    <Line points={[[-k, 0, 0], [-k - 2.5 * Math.sin(36.9 * deg), 2.5 * Math.cos(36.9 * deg), 0]]} color="#e2e8f0" />
    <Line points={[[k, 0, 0], [k + 2.5 * Math.sin(53.1 * deg), 2.5 * Math.cos(53.1 * deg), 0]]} color="#e2e8f0" />
    <Arrow from={[-k, 0, 0.2]} vec={[-T1 * Math.sin(36.9 * deg) * 2, T1 * Math.cos(36.9 * deg) * 2, 0]} color="#22d3ee" label="T₁ = 0.8 W" />
    <Arrow from={[k, 0, 0.2]} vec={[T2 * Math.sin(53.1 * deg) * 2, T2 * Math.cos(53.1 * deg) * 2, 0]} color="#22d3ee" label="T₂ = 0.6 W" />
    <Arrow from={[-k + d * k, 0, 0.2]} vec={[0, -1.6, 0]} color="#f472b6" label="W" />
    <CMMark p={[-k + d * k, 0, 0.3]} label={`CG at d = ${d} m`} />
    <Lbl p={[-k - 0.7, 1.4, 0]} cls="rx-cond small">36.9°</Lbl><Lbl p={[k + 0.9, 1.4, 0]} cls="rx-cond small">53.1°</Lbl>
  </group>
}

// ------------------------------------------------------------------ moment of inertia (Table 6.1, Fig 6.28), race (Ex 6.10)
export const BODIES: Record<string, { name: string; I: number; formula: string }> = {
  'ring-axis': { name: 'Thin ring, axis ⊥ plane', I: 1, formula: 'MR²' }, 'ring-diam': { name: 'Thin ring, diameter', I: 0.5, formula: 'MR²/2' },
  rod: { name: 'Thin rod (L = 2R), ⊥ at midpoint', I: 4 / 12, formula: 'ML²/12' }, 'disc-axis': { name: 'Disc, axis ⊥ plane', I: 0.5, formula: 'MR²/2' },
  'disc-diam': { name: 'Disc, diameter', I: 0.25, formula: 'MR²/4' }, 'hollow-cyl': { name: 'Hollow cylinder, its axis', I: 1, formula: 'MR²' },
  'solid-cyl': { name: 'Solid cylinder, its axis', I: 0.5, formula: 'MR²/2' }, sphere: { name: 'Solid sphere, diameter', I: 0.4, formula: '2MR²/5' },
}
function Body({ id }: { id: string }) {
  const mat = <meshStandardMaterial color="#60a5fa" metalness={0.2} roughness={0.4} />
  switch (id) {
    case 'ring-axis': return <mesh rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[1, 0.06, 16, 80]} />{mat}</mesh>
    case 'ring-diam': return <mesh><torusGeometry args={[1, 0.06, 16, 80]} />{mat}</mesh>
    case 'rod': return <mesh rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.06, 0.06, 2, 16]} />{mat}</mesh>
    case 'disc-axis': return <mesh><cylinderGeometry args={[1, 1, 0.08, 48]} />{mat}</mesh>
    case 'disc-diam': return <mesh rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[1, 1, 0.08, 48]} />{mat}</mesh>
    case 'hollow-cyl': return <mesh><cylinderGeometry args={[1, 1, 1.4, 48, 1, true]} /><meshStandardMaterial color="#60a5fa" side={THREE.DoubleSide} /></mesh>
    case 'solid-cyl': return <mesh><cylinderGeometry args={[1, 1, 1.4, 48]} />{mat}</mesh>
    default: return <mesh><sphereGeometry args={[1, 40, 24]} />{mat}</mesh>
  }
}
function SpinBody({ id, angle, x = 0, showK = true }: { id: string; angle: number; x?: number; showK?: boolean }) {
  const k = Math.sqrt(BODIES[id].I)
  return <group position={[x, 0, 0]}>
    <Rod a={[0, -1.8, 0]} b={[0, 1.8, 0]} r={0.015} color="#f87171" />
    <group rotation={[0, angle, 0]}><Body id={id} /><mesh position={[0.95, id === 'disc-axis' ? 0.06 : 0, 0.15]}><boxGeometry args={[0.12, 0.12, 0.12]} /><meshStandardMaterial color="#facc15" /></mesh></group>
    {showK && <mesh position={[0, -1.3, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[k, 0.02, 8, 64]} /><meshBasicMaterial color="#facc15" /></mesh>}
    {showK && <Lbl p={[k + 0.2, -1.3, 0]} cls="rx-cond small">{`k = ${k.toFixed(2)} R`}</Lbl>}
  </group>
}
function InertiaScene({ mode, body, b2, l, playing }: { mode: string; body: string; b2: string; l: number; playing: boolean }) {
  const t = useSimTime(playing, mode + body + b2, mode === 'race' ? 6 : Infinity)
  if (mode === 'dumbbell') return <group>
    <Rod a={[0, -1.8, 0]} b={[0, 1.8, 0]} r={0.015} color="#f87171" />
    <group rotation={[0, 1.2 * t, 0]}>
      <Rod a={[-l / 2, 0, 0]} b={[l / 2, 0, 0]} r={0.03} color="#cbd5e1" />
      <Ball p={[-l / 2, 0, 0]} r={0.25} color="#60a5fa" /><Ball p={[l / 2, 0, 0]} r={0.25} color="#60a5fa" />
      <Lbl p={[-l / 2, 0.45, 0]}>M/2</Lbl><Lbl p={[l / 2, 0.45, 0]}>M/2</Lbl>
    </group>
    <Lbl p={[0, 2.1, 0]} cls="rx-cond">{`I = M l² / 4 (l = ${l} m)`}</Lbl>
  </group>
  if (mode === 'race') {
    const tau = 1
    return <>{[body, b2].map((id, i) => <group key={i}>
      <SpinBody id={id} angle={0.5 * (tau / BODIES[id].I) * t * t * 0.3} x={i ? 1.8 : -1.8} showK={false} />
      <Lbl p={[i ? 1.8 : -1.8, 1.9, 0]} cls="rx-cond">{`${BODIES[id].formula}: ω = ${(tau / BODIES[id].I * t).toFixed(1)} rad/s`}</Lbl>
    </group>)}</>
  }
  return <SpinBody id={body} angle={1.0 * t} />
}

// ------------------------------------------------------------------ Ex 6.11 kinematics, Ex 6.12 flywheel, Fig 6.32 swivel chair
function Wheel({ angle, R = 1.6 }: { angle: number; R?: number }) {
  return <group rotation={[0, 0, -angle]}>
    <mesh><torusGeometry args={[R, 0.1, 16, 80]} /><meshStandardMaterial color="#94a3b8" metalness={0.6} roughness={0.3} /></mesh>
    {Array.from({ length: 8 }, (_, i) => <mesh key={i} rotation={[0, 0, i * Math.PI / 8]}><boxGeometry args={[2 * R, 0.05, 0.05]} /><meshStandardMaterial color="#cbd5e1" /></mesh>)}
    <mesh rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.25, 0.25, 0.3, 24]} /><meshStandardMaterial color="#475569" /></mesh>
    <mesh position={[0, R, 0]}><boxGeometry args={[0.2, 0.25, 0.25]} /><meshStandardMaterial color="#facc15" /></mesh>
  </group>
}
function KinematicsScene({ t }: { t: number }) {
  const w0 = 40 * Math.PI, a = 4 * Math.PI, th = w0 * t + 0.5 * a * t * t
  return <group><Wheel angle={th / 60} /><Lbl p={[0, -2.2, 0]} cls="rx-cond">Shown 60× slower than the real wheel</Lbl></group>
}
function FlywheelScene({ t }: { t: number }) {
  const R = 1.4, alpha = 12.5, th = Math.min(10, 0.5 * alpha * t * t), drop = th * 0.08
  return <group position={[0, 0.8, 0]}>
    <Rod a={[0, 0, -1]} b={[0, 0, 1]} r={0.06} color="#475569" />
    <Wheel angle={th} R={R} />
    <Line points={[[R, 0, 0.12], [R, -1.6 - drop, 0.12]]} color="#f8fafc" lineWidth={2} />
    <Arrow from={[R, -1.6 - drop, 0.12]} vec={[0, -1.1, 0]} color="#a3e635" label="F = 25 N" />
    <Lbl p={[-0.9, -1.8, 0]} cls="rx-cond small">M = 20 kg, R = 0.20 m</Lbl>
  </group>
}
function Person({ arms }: { arms: number }) {
  const r = 0.25 + 0.75 * arms
  return <group>
    <mesh position={[0, 0.9, 0]}><cylinderGeometry args={[0.28, 0.32, 1.1, 20]} /><meshStandardMaterial color="#2563eb" /></mesh>
    <mesh position={[0, 1.7, 0]}><sphereGeometry args={[0.22, 20, 14]} /><meshStandardMaterial color="#f5c99b" /></mesh>
    {[-1, 1].map(s => <group key={s}><Rod a={[s * 0.3, 1.3, 0]} b={[s * (0.3 + r), 1.3 - 0.35 * (1 - arms), arms < 0.3 ? 0.25 : 0]} r={0.07} color="#f5c99b" />
      <Ball p={[s * (0.3 + r), 1.3 - 0.35 * (1 - arms), arms < 0.3 ? 0.25 : 0]} r={0.13} color="#1f2937" /></group>)}
    <mesh position={[0, 0.25, 0.35]}><boxGeometry args={[0.55, 0.15, 0.7]} /><meshStandardMaterial color="#1e3a8a" /></mesh>
  </group>
}
function SkaterScene({ arms, angle }: { arms: number; angle: number }) {
  return <group position={[0, -1.5, 0]}>
    <mesh position={[0, -0.25, 0]}><cylinderGeometry args={[0.8, 0.8, 0.1, 32]} /><meshStandardMaterial color="#334155" /></mesh>
    <Rod a={[0, -0.25, 0]} b={[0, 0.2, 0]} r={0.06} color="#64748b" />
    <group rotation={[0, angle, 0]}>
      <mesh position={[0, 0.25, 0]}><cylinderGeometry args={[0.55, 0.55, 0.12, 32]} /><meshStandardMaterial color="#7c2d12" /></mesh>
      <group position={[0, 0.3, 0]}><Person arms={arms} /></group>
    </group>
    <Rod a={[0, -0.3, 0]} b={[0, 3, 0]} r={0.012} color="#f87171" />
  </group>
}

// ------------------------------------------------------------------ page
function Slider({ label, value, min, max, step, onChange, show }: { label: string; value: number; min: number; max: number; step: number; onChange: (v: number) => void; show: string }) {
  return <label className="param"><span>{label}</span><input type="range" min={min} max={max} step={step} value={value} onChange={e => onChange(+e.target.value)} /><b>{show}</b></label>
}
function Facts({ rows }: { rows: [string, React.ReactNode][] }) {
  return <table className="facts"><tbody>{rows.map(([k, v]) => <tr key={k}><td>{k}</td><td><b>{v}</b></td></tr>)}</tbody></table>
}
function SimClock({ playing, onT, limit, resetKey }: { playing: boolean; onT: (t: number) => void; limit: number; resetKey: unknown }) {
  const tr = useRef(0)
  useEffect(() => { tr.current = 0; onT(0) }, [resetKey])
  useFrame((_, dt) => { if (!playing) return; tr.current = Math.min(limit, tr.current + Math.min(dt, 0.05)); onT(tr.current) })
  return null
}
function SkaterSim({ arms, L, onState }: { arms: number; L: number; onState: (w: number) => void }) {
  const ang = useRef(0); const [, f] = useState(0)
  const I = 1.5 + 2 * 2 * (0.3 + 0.25 + 0.75 * arms) ** 2 * 0.5
  useFrame((_, dt) => { const w = L / I; ang.current += w * Math.min(dt, 0.05); onState(w); f(x => x + 1) })
  return <SkaterScene arms={arms} angle={ang.current} />
}

export const ROT_SCENES = ['motion-translate', 'motion-roll', 'motion-compare', 'axis-body', 'axis-fan', 'axis-wheel', 'axis-vector', 'top-top', 'top-fan', 'top-rim',
  'com-two', 'com-triangle', 'com-lamina', 'com-lshape', 'com-rod', 'com-cardboard', 'com-pencil', 'explosion', 'decay', 'binary', 'cross', 'cross-ex64', 'torque', 'torque-ex65',
  'angmom', 'couple-a', 'couple-b', 'couple-lid', 'couple-compass', 'lever-seesaw', 'lever-knife', 'lever-ladder', 'lever-strings', 'inertia-table', 'inertia-dumbbell',
  'inertia-race', 'kinematics', 'flywheel', 'skater']

const INFO: Record<string, [string, string, string]> = {
  motion: ['Translation and rolling', 'Fig. 6.1, 6.2, 6.6 · §6.1', 'In pure translation every particle has the same velocity. A rolling cylinder also rotates: the top point moves at 2v, the contact point P₃ is momentarily at rest.'],
  axis: ['Rotation about a fixed axis', 'Fig. 6.3, 6.4, 6.16, 6.17 · §6.1, 6.6', 'Every particle moves in a circle in a plane perpendicular to the axis, centred on the axis. All share the same ω; v = ω r⊥ (v = ω × r). Points on the axis stay still.'],
  top: ['Rotation with one point fixed', 'Fig. 6.5 · §6.1, 6.7', 'A spinning top keeps its tip fixed while its axis sweeps a cone (precession). In a pedestal fan the blades spin while the axis oscillates about the pivot.'],
  com: ['Centre of mass', 'Fig. 6.7–6.11 · §6.2', 'R = Σmᵢrᵢ / M. Two equal masses: midway. Three equal masses: centroid. For homogeneous symmetric bodies the CM is at the geometric centre.'],
  explosion: ['Motion of the centre of mass', 'Fig. 6.12 · §6.3', 'MA = F_ext. The explosion forces are internal, so the CM of the fragments carries on along the same parabola.'],
  decay: ['Radioactive decay and linear momentum', 'Fig. 6.13 · §6.4', 'Ra → Rn + α. Only internal forces act, so total momentum (and the CM velocity) stays constant. In the CM frame the products fly back to back.'],
  binary: ['Binary stars', 'Fig. 6.14 · §6.4', 'The CM of a double star moves like a free particle. In the CM frame the two equal stars move in a circle, always diametrically opposite.'],
  cross: ['Vector (cross) product', 'Fig. 6.15 · §6.5', 'c = a × b: |c| = ab sin θ, perpendicular to a and b, direction by the right-hand rule. a × b = −b × a.'],
  torque: ['Torque τ = r × F', 'Fig. 6.18 · §6.7.1', 'τ = r F sin θ = r⊥F. Zero if the line of action passes through the origin. Unit N m; dimensions ML²T⁻².'],
  angmom: ['Angular momentum of a free particle', 'Fig. 6.19 · Example 6.6', 'l = r × mv has magnitude m v r sin θ = m v (OM). OM is fixed for straight-line motion, so l is constant — no torque acts.'],
  couple: ['Couples and partial equilibrium', 'Fig. 6.20–6.22 · §6.8', 'Equal parallel forces in the same direction: translation, no rotation. Equal opposite forces with different lines of action (a couple): rotation without translation. The moment of a couple is the same about any point.'],
  lever: ['Equilibrium of a rigid body', 'Fig. 6.23, 6.26, 6.27 · §6.8', 'Mechanical equilibrium needs ΣF = 0 and Στ = 0. Lever: d₁F₁ = d₂F₂, M.A. = F₁/F₂ = d₂/d₁.'],
  inertia: ['Moment of inertia', 'Fig. 6.28 · Table 6.1 · §6.9', 'I = Σmᵢrᵢ², the rotational analogue of mass. K = ½Iω². I = Mk², k = radius of gyration. It depends on the mass distribution and the axis.'],
  kinematics: ['Kinematics of rotation: Example 6.11', 'Fig. 6.29 · §6.10', 'ω = ω₀ + αt, θ = ω₀t + ½αt², ω² = ω₀² + 2αθ. A motor wheel goes from 1200 to 3120 rpm in 16 s.'],
  flywheel: ['Torque, work and energy: Example 6.12', 'Fig. 6.30, 6.31 · §6.11', 'τ = Iα, W = ∫τ dθ, P = τω. A 25 N pull on a cord round a 20 kg, 0.20 m flywheel.'],
  skater: ['Conservation of angular momentum', 'Fig. 6.32 · §6.12.1', 'With no external torque, Iω = constant. Arms out: I up, ω down. Arms in: I down, ω up — as divers, acrobats and dancers know.'],
}

export default function RotationLab({ nav, initialScene }: { nav: Nav; initialScene?: string }) {
  const parse = (id?: string): [string, string] => { const s = id && ROT_SCENES.includes(id) ? id : (id && ROT_SCENES.find(x => x.startsWith(id))) || 'motion-roll'; const [k, ...r] = s.split('-'); return [k, r.join('-')] }
  const [[kind, sub], setScene] = useState<[string, string]>(() => parse(initialScene))
  useEffect(() => setScene(parse(initialScene)), [initialScene])
  const go = (id: string) => setScene(parse(id))
  const [playing, setPlaying] = useState(true)
  const [omega, setOmega] = useState(1)
  const [m, setM] = useState([2, 3, 1]); const [xs, setXs] = useState([1, 4])
  const [pivot, setPivot] = useState('A')
  const [frame, setFrame] = useState('lab')
  const [va, setVa] = useState(2.5); const [vb, setVb] = useState(2); const [th, setTh] = useState(60); const [flip, setFlip] = useState(false)
  const [rr, setRr] = useState(2.2); const [FF, setFF] = useState(2); const [fth, setFth] = useState(60)
  const [d1, setD1] = useState(1.5); const [d2, setD2] = useState(3); const [F1, setF1] = useState(40); const [F2, setF2] = useState(20)
  const [pp, setPp] = useState(0.30); const [ax, setAx] = useState(1)
  const [body, setBody] = useState('sphere'); const [b2, setB2] = useState('hollow-cyl'); const [dl, setDl] = useState(2)
  const [kt, setKt] = useState(0); const [ft, setFt] = useState(0)
  const [arms, setArms] = useState(1); const [Lz] = useState(6); const [wNow, setWNow] = useState(0)
  useEffect(() => {
    setPlaying(true)
    if (kind === 'com') { if (sub === 'triangle') setM([100, 150, 200]); else if (sub === 'lshape') setM([1, 1, 1]); else if (sub === 'two') { setM([2, 3, 1]); setXs([1, 4]) } }
    if (kind === 'inertia' && sub === 'race') { setBody('hollow-cyl'); setB2('sphere') }
    if (kind === 'decay' || kind === 'binary') setFrame('lab')
  }, [kind, sub])
  const [title, fig, intro] = INFO[kind] ?? INFO.motion
  const practice = useMemo((): (() => PracticeQ) | null => {
    if (kind === 'lever') return () => {
      const F1v = rnd(10, 100, 5), d1v = rnd(0.5, 3, 0.1), d2v = rnd(1, 3.8, 0.1), F2v = d1v * F1v / d2v
      return { text: `On a lever, a load of ${F1v} N is ${f2(d1v, 1)} m from the fulcrum. What effort is needed ${f2(d2v, 1)} m on the other side to balance it?`,
        answer: F2v, unit: 'N', apply: () => { setScene(['lever', 'seesaw']); setF1(F1v); setD1(+d1v.toFixed(1)); setD2(+d2v.toFixed(1)); setF2(Math.min(100, Math.max(5, Math.round(F2v / 5) * 5))) },
        steps: [`Principle of moments: d₁F₁ = d₂F₂`, `F₂ = d₁F₁/d₂ = ${f2(d1v, 1)} × ${F1v} / ${f2(d2v, 1)}`, `= ${f2(F2v, 2)} N (M.A. = d₂/d₁ = ${f2(d2v / d1v)})`] }
    }
    if (kind === 'com') return () => {
      const m1 = rnd(1, 10), m2 = rnd(1, 10), x1 = rnd(0, 4, 0.5), x2 = rnd(0, 4, 0.5), X = (m1 * x1 + m2 * x2) / (m1 + m2)
      return { text: `Two particles on the x-axis: ${m1} kg at x = ${x1} m and ${m2} kg at x = ${x2} m. Where is their centre of mass?`,
        answer: X, unit: 'm', apply: () => { setScene(['com', 'two']); setTimeout(() => { setM([m1, m2, 1]); setXs([x1, x2]) }, 50) },
        steps: [`X = (m₁x₁ + m₂x₂)/(m₁ + m₂)`, `= (${m1}×${x1} + ${m2}×${x2})/${m1 + m2}`, `= ${f2(X, 3)} m`] }
    }
    if (kind === 'kinematics') return () => {
      const w0 = rnd(600, 1800, 60), w = w0 + rnd(600, 2400, 60), t = rnd(4, 20), askA = Math.random() < 0.5
      const a = (w - w0) * 2 * Math.PI / 60 / t, th = ((w0 + w) / 2) * 2 * Math.PI / 60 * t
      return { text: `A wheel speeds up uniformly from ${w0} rpm to ${w} rpm in ${t} s. Find ${askA ? 'its angular acceleration (rad/s²)' : 'the number of revolutions made'}.`,
        answer: askA ? a : th / (2 * Math.PI), unit: askA ? 'rad/s²' : 'rev',
        steps: [`ω₀ = ${w0} × 2π/60 = ${f2(w0 * Math.PI / 30, 2)} rad/s, ω = ${f2(w * Math.PI / 30, 2)} rad/s`, askA ? `α = (ω − ω₀)/t = ${f2(a, 3)} rad/s²` : `θ = ½(ω₀ + ω)t = ${f2(th, 1)} rad → ${f2(th / (2 * Math.PI), 1)} revolutions`] }
    }
    if (kind === 'skater') return () => {
      const I1 = rnd(2, 6, 0.5), w1 = rnd(1, 4, 0.5), I2 = rnd(0.8, I1 - 0.5, 0.1), w2 = I1 * w1 / I2
      return { text: `A skater spins at ${w1} rad/s with I = ${I1} kg m². She pulls her arms in so I = ${f2(I2, 1)} kg m². Find her new angular speed.`,
        answer: w2, unit: 'rad/s', steps: [`No external torque: I₁ω₁ = I₂ω₂`, `ω₂ = ${I1} × ${w1} / ${f2(I2, 1)} = ${f2(w2, 3)} rad/s`] }
    }
    if (kind === 'inertia') return () => {
      const b = pick([['ring (about its axis)', 1], ['disc (about its axis)', 0.5], ['solid sphere', 0.4], ['solid cylinder', 0.5]] as [string, number][]), M = rnd(1, 10), R = rnd(0.1, 1, 0.1), I = b[1] * M * R * R
      return { text: `Find the moment of inertia of a ${b[0]} of mass ${M} kg and radius ${f2(R, 1)} m.`, answer: I, unit: 'kg m²',
        steps: [`I = ${b[1] === 1 ? 'MR²' : b[1] === 0.5 ? 'MR²/2' : '2MR²/5'}`, `= ${b[1]} × ${M} × ${f2(R, 1)}² = ${f2(I, 4)} kg m²`] }
    }
    return null
  }, [kind])
  const subChips = (ids: [string, string][]) => <div className="chips">{ids.map(([id, l]) => <button key={id} className={`chip ${kind + (sub ? '-' + sub : '') === id ? 'sel' : ''}`} onClick={() => go(id)}>{l}</button>)}</div>
  const play = <button onClick={() => setPlaying(p => !p)}>{playing ? '⏸ Pause' : '▶ Play'}</button>

  let scene: React.ReactNode = null, panel: React.ReactNode = null
  switch (kind) {
    case 'motion': scene = <MotionScene mode={sub} playing={playing} />
      panel = <>{subChips([['motion-translate', 'Block sliding (Fig. 6.1)'], ['motion-roll', 'Cylinder rolling (Fig. 6.2)'], ['motion-compare', 'Translation vs translation + rotation (Fig. 6.6)']])}
        <Facts rows={sub === 'roll' ? [['Top point P₁', 'v_top = 2v_cm'], ['Side points P₂, P₄', '√2 v_cm, at 45°'], ['Contact point P₃', '0 (rolling without slipping)'], ['Acceleration on 20° slope', `(2/3) g sin θ = ${(2 / 3 * G * Math.sin(20 * deg)).toFixed(2)} m/s²`]]
          : sub === 'translate' ? [['All points', 'same velocity'], ['Acceleration (smooth 20° slope)', `g sin θ = ${(G * Math.sin(20 * deg)).toFixed(2)} m/s²`]]
          : [['(a) pure translation', 'O and P same velocity, angle of OP fixed (α₁ = α₂ = α₃)'], ['(b) translation + rotation', 'velocities of O and P differ; α changes']]} />
        <div className="row gap">{play}</div></>; break
    case 'axis': scene = <AxisScene mode={sub} playing={playing} omega={omega} />
      panel = <>{subChips([['axis-body', 'Rigid body (Fig. 6.4)'], ['axis-vector', 'v = ω × r (Fig. 6.17)'], ['axis-fan', 'Ceiling fan (Fig. 6.3a)'], ['axis-wheel', "Potter's wheel (Fig. 6.3b)"]])}
        <Slider label="ω" value={omega} min={0.2} max={3} step={0.1} onChange={setOmega} show={`${omega.toFixed(1)} rad/s`} />
        <Facts rows={[['v at r⊥ = 1.5 m (P₁)', `${(omega * 1.5).toFixed(2)} m/s`], ['v at r⊥ = 0.89 m (P₂)', `${(omega * Math.hypot(0.8, 0.4)).toFixed(2)} m/s`], ['v on the axis (P₃)', '0'], ['Angular acceleration', 'α = dω/dt']]} />
        <div className="row gap">{play}</div></>; break
    case 'top': scene = <TopScene mode={sub} playing={playing} />
      panel = <>{subChips([['top-top', 'Spinning top (Fig. 6.5a)'], ['top-fan', 'Pedestal fan (Fig. 6.5b)'], ['top-rim', 'Bicycle rim experiment (p. 107)']])}
        <p className="muted">{sub === 'rim' ? 'Hold the rim by string A only: instead of tilting, the spinning rim precesses about the string. The torque of gravity turns L sideways, about an axis perpendicular to both L and τ.' : 'Only one point (not one line) is fixed; the axis always passes through it.'}</p>
        <div className="row gap">{play}</div></>; break
    case 'com': {
      scene = <ComScene mode={sub} m={m} xs={xs} playing={playing} pivot={pivot} />
      const M = m.reduce((a, b) => a + b, 0)
      panel = <>{subChips([['com-two', 'Two particles (Fig. 6.7)'], ['com-rod', 'Thin rod (Fig. 6.8)'], ['com-triangle', 'Example 6.1 (Fig. 6.9)'], ['com-lamina', 'Triangular lamina (Fig. 6.10)'], ['com-lshape', 'L-shaped lamina (Fig. 6.11)'], ['com-pencil', 'Balancing on a pencil (Fig. 6.24)'], ['com-cardboard', 'Suspension method (Fig. 6.25)']])}
        {sub === 'two' && <><Slider label="m₁" value={m[0]} min={1} max={10} step={1} onChange={v => setM([v, m[1], m[2]])} show={`${m[0]} kg`} />
          <Slider label="m₂" value={m[1]} min={1} max={10} step={1} onChange={v => setM([m[0], v, m[2]])} show={`${m[1]} kg`} />
          <Slider label="x₁" value={xs[0]} min={0} max={4} step={0.5} onChange={v => setXs([v, xs[1]])} show={`${xs[0]} m`} />
          <Slider label="x₂" value={xs[1]} min={0} max={4} step={0.5} onChange={v => setXs([xs[0], v])} show={`${xs[1]} m`} />
          <Facts rows={[['X = (m₁x₁ + m₂x₂)/(m₁ + m₂)', `${((m[0] * xs[0] + m[1] * xs[1]) / (m[0] + m[1])).toFixed(3)} m`]]} /></>}
        {(sub === 'triangle' || sub === 'lshape') && <>{[0, 1, 2].map(i => <Slider key={i} label={sub === 'triangle' ? ['m at O', 'm at A', 'm at B'][i] : `square ${i + 1}`} value={m[i]} min={sub === 'triangle' ? 50 : 0.5} max={sub === 'triangle' ? 400 : 3} step={sub === 'triangle' ? 50 : 0.5} onChange={v => setM(m.map((x, j) => j === i ? v : x))} show={`${m[i]} ${sub === 'triangle' ? 'g' : 'kg'}`} />)}
          <Facts rows={sub === 'triangle' ? [['Book (100, 150, 200 g)', 'X = 5/18 m = 0.278 m, Y = 1/(3√3) m = 0.192 m'], ['Here', `X = ${((m[1] * 0.5 + m[2] * 0.25) / M).toFixed(3)} m, Y = ${((m[2] * 0.25 * Math.sqrt(3)) / M).toFixed(3)} m`]]
            : [['Book (3 equal squares)', 'X = Y = 5/6 m, on the line OD'], ['Here', `X = ${((m[0] * 0.5 + m[1] * 1.5 + m[2] * 0.5) / M).toFixed(3)} m, Y = ${((m[0] * 0.5 + m[1] * 0.5 + m[2] * 1.5) / M).toFixed(3)} m`]]} /></>}
        {sub === 'cardboard' && <><div className="seg inline">{Object.keys(PIVOTS).map(k => <button key={k} className={pivot === k ? 'on' : ''} onClick={() => setPivot(k)}>Hang from {k}</button>)}</div>
          <p className="muted">Each time the card comes to rest, its CG is vertically below the pivot. The blue lines drawn from A, B and C meet at the CG, G.</p></>}
        {sub === 'lamina' && <p className="muted">Each strip parallel to MN balances at its midpoint, so the CM lies on the median LP — and likewise on MQ and NR: at the centroid G.</p>}
        {sub === 'rod' && <p className="muted">For every element dm at +x there is an equal dm at −x, so ∫x dm = 0 about the centre: the CM is the geometric centre.</p>}
        <div className="row gap">{play}</div></>
      break
    }
    case 'explosion': scene = <ExplosionScene playing={playing} />
      panel = <><Facts rows={[['Launch', '9 m/s at 55°'], ['Explosion', 'at the top (t = 0.75 s), 4 fragments'], ['Σ internal momenta', '0'], ['CM path', 'same parabola, range 7.6 m']]} /><div className="row gap">{play}</div></>; break
    case 'decay': case 'binary': scene = kind === 'decay' ? <DecayScene frame={frame} playing={playing} /> : <BinaryScene frame={frame} playing={playing} />
      panel = <><div className="seg inline"><button className={frame === 'lab' ? 'on' : ''} onClick={() => setFrame('lab')}>Lab frame (CM moving)</button><button className={frame === 'cm' ? 'on' : ''} onClick={() => setFrame('cm')}>CM frame (CM at rest)</button></div>
        {kind === 'decay' && <Facts rows={[['Momentum', 'p_Rn = −p_α (CM frame)'], ['Speed ratio', 'v_α / v_Rn = 222 / 4 ≈ 55']]} />}
        <div className="row gap">{play}</div></>; break
    case 'cross': scene = <CrossScene a={va} b={vb} theta={th * deg} flip={flip} ex={sub === 'ex64'} />
      panel = <>{subChips([['cross', 'Right-hand rule (Fig. 6.15)'], ['cross-ex64', 'Example 6.4']])}
        {sub !== 'ex64' ? <><Slider label="|a|" value={va} min={0.5} max={3} step={0.1} onChange={setVa} show={va.toFixed(1)} />
          <Slider label="|b|" value={vb} min={0.5} max={3} step={0.1} onChange={setVb} show={vb.toFixed(1)} />
          <Slider label="θ" value={th} min={0} max={180} step={5} onChange={setTh} show={`${th}°`} />
          <label className="pick"><input type="checkbox" checked={flip} onChange={e => setFlip(e.target.checked)} /> Show b × a</label>
          <Facts rows={[['|a × b| = ab sin θ', (va * vb * Math.sin(th * deg)).toFixed(2)], ['Direction', flip ? 'down (−z): b × a = −a × b' : 'up (+z): curl fingers a → b, thumb = c']]} /></>
          : <Facts rows={[['a · b', '−6 − 4 − 15 = −25'], ['a × b', '7i − j − 5k'], ['b × a', '−7i + j + 5k']]} />}</>; break
    case 'torque': scene = <TorqueScene r={rr} F={FF} theta={fth * deg} ex={sub === 'ex65'} />
      panel = <>{subChips([['torque', 'τ = r × F (Fig. 6.18)'], ['torque-ex65', 'Example 6.5'], ['angmom', 'Example 6.6 (Fig. 6.19)'], ['couple-b', 'Couples']])}
        {sub !== 'ex65' ? <><Slider label="r" value={rr} min={0.5} max={3} step={0.1} onChange={setRr} show={`${rr.toFixed(1)} m`} />
          <Slider label="F" value={FF} min={0} max={4} step={0.1} onChange={setFF} show={`${FF.toFixed(1)} N`} />
          <Slider label="θ" value={fth} min={0} max={180} step={5} onChange={setFth} show={`${fth}°`} />
          <Facts rows={[['τ = rF sin θ', `${(rr * FF * Math.sin(fth * deg)).toFixed(2)} N m`], ['r⊥ = r sin θ', `${(rr * Math.sin(fth * deg)).toFixed(2)} m`], ['τ = 0 when', 'F = 0, r = 0 or θ = 0°/180°']]} /></>
          : <Facts rows={[['r', 'i − j + k'], ['F', '7i + 3j − 5k'], ['τ = r × F', '2i + 12j + 10k']]} />}</>; break
    case 'angmom': scene = <AngMomScene playing={playing} />
      panel = <>{subChips([['torque', 'Torque'], ['angmom', 'Example 6.6']])}<Facts rows={[['|l| = mvr sin θ', 'm v (OM): constant'], ['Direction', 'into the page: constant'], ['External torque', 'none — so l is conserved']]} /><div className="row gap">{play}</div></>; break
    case 'couple': scene = <CoupleScene mode={sub} playing={playing} />
      panel = <>{subChips([['couple-a', 'Same direction (Fig. 6.20a)'], ['couple-b', 'Couple (Fig. 6.20b)'], ['couple-lid', 'Opening a lid (Fig. 6.21a)'], ['couple-compass', 'Compass needle (Fig. 6.21b)']])}
        <Facts rows={[['Moment of a couple', '(r₂ − r₁) × F = AB × F'], ['About any point?', 'Yes — independent of the origin (Example 6.7)']]} /><div className="row gap">{play}</div></>; break
    case 'lever': {
      scene = <LeverScene mode={sub} d1={d1} d2={d2} F1={F1} F2={F2} p={pp} ax={ax} />
      const R2 = (4 * G * 0.25 + 6 * G * (pp - 0.1)) / 0.5, R1 = 10 * G - R2, h = Math.sqrt(9 - ax * ax), Fw = 20 * G * ax / (2 * h)
      panel = <>{subChips([['lever-seesaw', 'Lever (Fig. 6.23)'], ['lever-knife', 'Example 6.8 (Fig. 6.26)'], ['lever-ladder', 'Example 6.9 (Fig. 6.27)'], ['lever-strings', 'Exercise 6.8 (Fig. 6.33)']])}
        {sub === 'seesaw' && <><Slider label="load F₁" value={F1} min={10} max={100} step={5} onChange={setF1} show={`${F1} N`} /><Slider label="load arm d₁" value={d1} min={0.5} max={3.8} step={0.1} onChange={setD1} show={`${d1.toFixed(1)} m`} />
          <Slider label="effort F₂" value={F2} min={5} max={100} step={5} onChange={setF2} show={`${F2} N`} /><Slider label="effort arm d₂" value={d2} min={0.5} max={3.8} step={0.1} onChange={setD2} show={`${d2.toFixed(1)} m`} />
          <Facts rows={[['d₁F₁', `${(d1 * F1).toFixed(1)} N m`], ['d₂F₂', `${(d2 * F2).toFixed(1)} N m`], ['Balanced?', Math.abs(d1 * F1 - d2 * F2) < 0.5 ? '✓ yes' : 'no'], ['Effort needed', `${(d1 * F1 / d2).toFixed(1)} N`], ['M.A. = d₂/d₁', (d2 / d1).toFixed(2)]]} /></>}
        {sub === 'knife' && <><Slider label="load position" value={pp} min={0} max={0.7} step={0.01} onChange={setPp} show={`${(pp * 100).toFixed(0)} cm`} />
          <Facts rows={[['R₁ + R₂', '10.00g = 98.00 N'], ['R₁ (at K₁)', `${R1.toFixed(2)} N`], ['R₂ (at K₂)', `${R2.toFixed(2)} N`], ['Book (load at 30 cm)', 'R₁ = 54.88 N, R₂ = 43.12 N']]} /></>}
        {sub === 'ladder' && <><Slider label="foot from wall" value={ax} min={0.4} max={2.4} step={0.1} onChange={setAx} show={`${ax.toFixed(1)} m`} />
          <Facts rows={[['Wall reaction F₁ = W·AC/(2·BC)', `${Fw.toFixed(1)} N`], ['Normal reaction N', '196.0 N'], ['Friction F', `${Fw.toFixed(1)} N`], ['F₂ = √(N² + F²)', `${Math.hypot(196, Fw).toFixed(1)} N at ${(Math.atan(196 / Fw) / deg).toFixed(0)}°`], ['Book (1 m)', 'F₁ = 34.6 N, F₂ = 199 N, α ≈ 80°']]} /></>}
        {sub === 'strings' && <Facts rows={[['Horizontal', 'T₁ sin 36.9° = T₂ sin 53.1° → T₁ = 4T₂/3'], ['Vertical', 'T₁ cos 36.9° + T₂ cos 53.1° = W → T₂ = 0.6W, T₁ = 0.8W'], ['Moments about left end', '(T₂ cos 53.1°)(2 m) = W d'], ['d', '0.72 m']]} />}
      </>
      break
    }
    case 'inertia': scene = <InertiaScene mode={sub} body={body} b2={b2} l={dl} playing={playing} />
      panel = <>{subChips([['inertia-table', 'Table 6.1 bodies'], ['inertia-dumbbell', 'Two masses on a rod (Fig. 6.28)'], ['inertia-race', 'Same torque race (Exercise 6.10)']])}
        {sub === 'table' && <><div className="chips">{Object.entries(BODIES).map(([k, b]) => <button key={k} className={`chip ${k === body ? 'sel' : ''}`} onClick={() => setBody(k)}>{b.name}</button>)}</div>
          <Facts rows={[['I', BODIES[body].formula], ['For M = 1 kg, R = 1 m', `${BODIES[body].I.toFixed(3)} kg m²`], ['Radius of gyration k = √(I/M)', `${Math.sqrt(BODIES[body].I).toFixed(3)} R`]]} /></>}
        {sub === 'dumbbell' && <><Slider label="l" value={dl} min={0.5} max={4} step={0.1} onChange={setDl} show={`${dl.toFixed(1)} m`} /><Facts rows={[['I = 2(M/2)(l/2)² = Ml²/4', `${(dl * dl / 4).toFixed(3)} kg m² (M = 1 kg)`]]} /></>}
        {sub === 'race' && <><div className="row gap wrap"><label className="pick">Left <select value={body} onChange={e => setBody(e.target.value)}>{Object.entries(BODIES).map(([k, b]) => <option key={k} value={k}>{b.name}</option>)}</select></label>
          <label className="pick">Right <select value={b2} onChange={e => setB2(e.target.value)}>{Object.entries(BODIES).map(([k, b]) => <option key={k} value={k}>{b.name}</option>)}</select></label></div>
          <Facts rows={[['α = τ/I', 'smaller I → faster spin-up'], ['Exercise 6.10', 'Solid sphere (2MR²/5) beats hollow cylinder (MR²): 2.5× the angular speed']]} /></>}
        <div className="row gap">{play}</div></>; break
    case 'kinematics': {
      scene = <><SimClock playing={playing} onT={setKt} limit={16} resetKey={kind} /><KinematicsScene t={kt} /></>
      const w = 40 * Math.PI + 4 * Math.PI * kt, thv = 40 * Math.PI * kt + 2 * Math.PI * kt * kt
      panel = <><Facts rows={[['t', `${kt.toFixed(1)} s`], ['ω = ω₀ + αt', `${(w * 60 / (2 * Math.PI)).toFixed(0)} rpm (${(w / Math.PI).toFixed(0)}π rad/s)`], ['θ = ω₀t + ½αt²', `${(thv / Math.PI).toFixed(0)}π rad`], ['Revolutions', (thv / (2 * Math.PI)).toFixed(0)],
        ['Book', 'α = 4π rad/s², 576 revolutions in 16 s']]} /><div className="row gap">{play}<button onClick={() => { setKt(0); setPlaying(false); setTimeout(() => setPlaying(true), 50) }}>↺ Restart</button></div></>
      break
    }
    case 'flywheel': {
      scene = <><SimClock playing={playing} onT={setFt} limit={Math.sqrt(2 * 10 / 12.5)} resetKey={kind} /><FlywheelScene t={ft} /></>
      const thv = Math.min(10, 0.5 * 12.5 * ft * ft), w = 12.5 * ft
      panel = <><Facts rows={[['τ = FR', '25 × 0.20 = 5.0 N m'], ['I = MR²/2', '0.4 kg m²'], ['α = τ/I', '12.5 rad/s²'], ['θ (cord unwound / R)', `${thv.toFixed(2)} rad (${(thv * 0.2).toFixed(2)} m)`],
        ['Work done F·s', `${(25 * thv * 0.2).toFixed(1)} J`], ['KE = ½Iω²', `${(0.5 * 0.4 * w * w).toFixed(1)} J`], ['Book (2 m unwound)', 'W = 50 J = KE (ω² = 250)']]} />
        <div className="row gap">{play}<button onClick={() => { setFt(0); setPlaying(false); setTimeout(() => setPlaying(true), 50) }}>↺ Restart</button></div></>
      break
    }
    default: {
      const I = 1.5 + 2 * 2 * (0.3 + 0.25 + 0.75 * arms) ** 2 * 0.5
      scene = <SkaterSim arms={arms} L={Lz} onState={setWNow} />
      panel = <><Slider label="Arms" value={arms} min={0} max={1} step={0.05} onChange={setArms} show={arms > 0.7 ? 'stretched out' : arms < 0.3 ? 'folded in' : 'half'} />
        <Facts rows={[['L = Iω (constant)', `${Lz.toFixed(1)} kg m²/s`], ['I', `${I.toFixed(2)} kg m²`], ['ω', `${wNow.toFixed(2)} rad/s (${(wNow * 60 / (2 * Math.PI)).toFixed(0)} rpm)`], ['KE = L²/2I', `${(Lz * Lz / (2 * I)).toFixed(1)} J`],
          ['Exercise 6.12', 'I → (2/5)I: 40 → 100 rev/min; KE × 2.5 (from the child\'s muscles)']]} /></>
    }
  }

  return <div className="explore-grid phys">
    <div className="canvas-wrap">
      <Canvas key={kind + sub} camera={{ position: kind === 'cross' || kind === 'torque' || kind === 'angmom' ? [4.5, 4, 6] : kind === 'motion' ? [0.5, 1.5, 13.5] : kind === 'axis' ? [3, 2.5, 7.5] : kind === 'explosion' || kind === 'binary' ? [0, 1.5, 12] : kind === 'skater' ? [0, 1, 6.5] : [0, 1.2, 10], fov: 45 }} dpr={[1, 2]}>
        <color attach="background" args={['#05070d']} />
        <ambientLight intensity={0.6} /><directionalLight position={[5, 8, 6]} intensity={1.5} /><directionalLight position={[-6, -3, -4]} intensity={0.4} />
        <OrbitControls makeDefault minDistance={2} maxDistance={40} />
        {scene}
      </Canvas>
    </div>
    <aside className="card info physics">
      <small className="muted">NCERT Physics XI · Ch. 6 Systems of Particles and Rotational Motion · {fig}</small>
      <h3>🌀 {title}</h3>
      <p>{intro}</p>
      {panel}
      {practice && <Practice key={kind} make={practice} />}
      <div className="row gap wrap" style={{ marginTop: 10 }}><button className="primary" onClick={() => nav.go('quiz', { topic: 'Systems of particles and rotational motion', focus: title })}>✍️ Quiz me on this</button></div>
    </aside>
  </div>
}
