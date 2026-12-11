// NCERT Physics XII · Chapter 5 Magnetism and Matter — 3D lab.
// Field lines are traced from real fields: a finite solenoid made of circular current loops (elliptic integrals),
// point charges, point dipoles, and a sphere of permeability μr in a uniform field (exact solution).
// Scene ids: filings · lines-magnet|solenoid|dipole · equiv · needle · cut-* · analogy · dipoles · gauss · wrong-a..g ·
//            magnetisation · materials · levitate · domains
import { useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { Html, Line, OrbitControls } from '@react-three/drei'
import * as THREE from 'three'
import type { Nav } from '../App'
import Practice, { PracticeQ, rnd, pick, f2 } from '../components/Practice'

type V3 = [number, number, number]
type P2 = [number, number]
const deg = Math.PI / 180
const UP = new THREE.Vector3(0, 1, 0)
const NRED = '#ef4444', SBLUE = '#3b82f6', LINE = '#38bdf8', ECOL = '#f59e0b'

// ------------------------------------------------------------------ physics: fields in a meridian plane (z along the axis, y = signed ρ)
function ellipKE(m: number): [number, number] {
  let a = 1, b = Math.sqrt(1 - m), c = Math.sqrt(m), sum = 0.5 * c * c, p = 0.5
  for (let i = 0; i < 12 && Math.abs(c) > 1e-12; i++) { c = (a - b) / 2; const a2 = (a + b) / 2; b = Math.sqrt(a * b); a = a2; p *= 2; sum += p * c * c }
  const K = Math.PI / (2 * a)
  return [K, K * (1 - sum)]
}
/** Field of a circular loop (radius a, at z0) in units of μ0I/2π. */
function loopB(a: number, z0: number, z: number, y: number): P2 {
  const rho = Math.abs(y), dz = z - z0
  if (rho < 1e-6) return [Math.PI * a * a / Math.pow(a * a + dz * dz, 1.5), 0]
  const s = (a + rho) ** 2 + dz * dz, d = (a - rho) ** 2 + dz * dz, m = 4 * a * rho / s
  const [K, E] = ellipKE(Math.min(m, 1 - 1e-12)), r = Math.sqrt(s)
  const Bz = (K + (a * a - rho * rho - dz * dz) / d * E) / r
  const Br = dz / (rho * r) * (-K + (a * a + rho * rho + dz * dz) / d * E)
  return [Bz, y < 0 ? -Br : Br]
}
const solenoidField = (a: number, half: number, N: number) => (z: number, y: number): P2 => {
  let bz = 0, by = 0
  for (let i = 0; i < N; i++) { const [p, q] = loopB(a, -half + (2 * half * (i + 0.5)) / N, z, y); bz += p; by += q }
  return [bz, by]
}
const chargeField = (qs: [number, number][]) => (z: number, y: number): P2 => {   // [position on axis, charge]
  let ez = 0, ey = 0
  for (const [z0, q] of qs) { const dz = z - z0, r3 = Math.pow(dz * dz + y * y, 1.5) + 1e-9; ez += q * dz / r3; ey += q * y / r3 }
  return [ez, ey]
}
/** Point dipoles along the axis (moment along +z if m > 0). */
const dipoleField = (ds: [number, number][]) => (z: number, y: number): P2 => {
  let bz = 0, by = 0
  for (const [z0, m] of ds) {
    const dz = z - z0, r2 = dz * dz + y * y + 1e-9, r = Math.sqrt(r2), r5 = r2 * r2 * r
    bz += m * (3 * dz * dz - r2) / r5; by += m * 3 * dz * y / r5
  }
  return [bz, by]
}
/** Sphere (radius R, relative permeability mu) in a uniform field B0 = 1 along z: exact solution. */
const sphereField = (R: number, mu: number) => {
  const inside = 3 * mu / (mu + 2), m = (mu - 1) / (mu + 2) * R ** 3, out = dipoleField([[0, m]])
  return (z: number, y: number): P2 => {
    if (z * z + y * y < R * R) return [inside, 0]
    const [a, b] = out(z, y); return [1 + a, b]
  }
}
/** RK2 tracing along the field direction. Stops when leaving the box, hitting a sink, or closing the loop. */
function trace(f: (z: number, y: number) => P2, start: P2, dir: 1 | -1, o: { h?: number; max?: number; Z?: number; Y?: number; stop?: (p: P2) => boolean } = {}) {
  const h = o.h ?? 0.035, max = o.max ?? 2600, Z = o.Z ?? 9, Y = o.Y ?? 7
  const pts: P2[] = [start]; let [z, y] = start, len = 0, closed = false
  for (let i = 0; i < max; i++) {
    const [a, b] = f(z, y), n = Math.hypot(a, b) || 1
    const zm = z + dir * h / 2 * a / n, ym = y + dir * h / 2 * b / n
    const [c, d] = f(zm, ym), n2 = Math.hypot(c, d) || 1
    z += dir * h * c / n2; y += dir * h * d / n2; len += h
    pts.push([z, y])
    if (Math.abs(z) > Z || Math.abs(y) > Y) break
    if (o.stop?.([z, y])) break
    if (len > 1 && Math.hypot(z - start[0], y - start[1]) < h * 1.2) { pts.push(start); closed = true; break }
  }
  return { pts, closed }
}
function fullLine(f: (z: number, y: number) => P2, s: P2, o?: Parameters<typeof trace>[3]): P2[] {
  const fw = trace(f, s, 1, o)
  if (fw.closed) return fw.pts
  const bw = trace(f, s, -1, o)
  return [...bw.pts.slice(1).reverse(), ...fw.pts]
}

// ------------------------------------------------------------------ drawing helpers
function Arrow({ from, vec, color = '#fbbf24', label, r = 0.035, scale = 1 }: { from: V3; vec: V3; color?: string; label?: string; r?: number; scale?: number }) {
  const v = new THREE.Vector3(...vec).multiplyScalar(scale), L = v.length()
  if (L < 0.02) return null
  const q = new THREE.Quaternion().setFromUnitVectors(UP, v.clone().normalize()), head = Math.min(0.28, L * 0.4)
  return <group position={from} quaternion={q}>
    <mesh position={[0, (L - head) / 2, 0]} scale={[r, Math.max(L - head, 0.001), r]}><cylinderGeometry args={[1, 1, 1, 10]} /><meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.25} /></mesh>
    <mesh position={[0, L - head / 2, 0]}><coneGeometry args={[r * 2.8, head, 14]} /><meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.25} /></mesh>
    {label && <Html position={[0, L + 0.2, 0]} center zIndexRange={[5, 0]}><span className="rx-cond small" style={{ color }}>{label}</span></Html>}
  </group>
}
const Lbl = ({ p, children, cls = 'rx-name' }: { p: V3; children: React.ReactNode; cls?: string }) =>
  <Html position={p} center zIndexRange={[5, 0]}><span className={cls}>{children}</span></Html>

/** Lines given in a meridian half-plane, revolved about the axis (x or y in world). */
function FieldLines({ lines, axis = 'x', copies = 6, color = LINE, opacity = 0.9, arrows = 3, flat = false, width = 1.6 }:
  { lines: P2[][]; axis?: 'x' | 'y'; copies?: number; color?: string; opacity?: number; arrows?: number; flat?: boolean; width?: number }) {
  const phis = flat ? [0, Math.PI] : Array.from({ length: copies }, (_, i) => (i * 2 * Math.PI) / copies)
  const map = (z: number, r: number, ph: number): V3 => axis === 'x' ? [z, r * Math.cos(ph), r * Math.sin(ph)] : [r * Math.cos(ph), z, r * Math.sin(ph)]
  const items = useMemo(() => {
    const out: { pts: V3[]; heads: { p: V3; q: THREE.Quaternion }[]; key: string }[] = []
    phis.forEach((ph, k) => lines.forEach((ln, j) => {
      if (ln.length < 2) return
      const pts = ln.map(([z, r]) => map(z, r, ph)), heads: { p: V3; q: THREE.Quaternion }[] = []
      for (let a = 1; a <= arrows; a++) {
        const i = Math.floor((ln.length - 2) * a / (arrows + 1)), A = new THREE.Vector3(...pts[i]), B = new THREE.Vector3(...pts[i + 1])
        const d = B.clone().sub(A); if (d.length() < 1e-6) continue
        heads.push({ p: pts[i], q: new THREE.Quaternion().setFromUnitVectors(UP, d.normalize()) })
      }
      out.push({ pts, heads, key: `${k}-${j}` })
    }))
    return out
  }, [lines, axis, copies, flat, arrows])
  return <group>{items.map(it => <group key={it.key}>
    <Line points={it.pts} color={color} lineWidth={width} transparent opacity={opacity} />
    {it.heads.map((h, i) => <mesh key={i} position={h.p} quaternion={h.q}><coneGeometry args={[0.06, 0.18, 10]} /><meshBasicMaterial color={color} transparent opacity={opacity} /></mesh>)}
  </group>)}</group>
}

function BarMagnet({ len = 3, w = 0.7, pos = [0, 0, 0] as V3, axis = 'x', flip = false, labels = true, opacity = 1 }: { len?: number; w?: number; pos?: V3; axis?: 'x' | 'y'; flip?: boolean; labels?: boolean; opacity?: number }) {
  const rot: V3 = axis === 'y' ? [0, 0, Math.PI / 2] : [0, 0, 0], s = flip ? -1 : 1
  return <group position={pos} rotation={rot}>
    <mesh position={[s * len / 4, 0, 0]}><boxGeometry args={[len / 2, w, w]} /><meshStandardMaterial color={NRED} roughness={0.4} transparent={opacity < 1} opacity={opacity} depthWrite={opacity === 1} /></mesh>
    <mesh position={[-s * len / 4, 0, 0]}><boxGeometry args={[len / 2, w, w]} /><meshStandardMaterial color={SBLUE} roughness={0.4} transparent={opacity < 1} opacity={opacity} depthWrite={opacity === 1} /></mesh>
    {labels && <><Lbl p={[s * (len / 2 - 0.3), 0, w / 2 + 0.05]}>N</Lbl><Lbl p={[-s * (len / 2 - 0.3), 0, w / 2 + 0.05]}>S</Lbl></>}
  </group>
}
function Coil({ a, half, turns = 22, color = '#d97706', axis = 'x' }: { a: number; half: number; turns?: number; color?: string; axis?: 'x' | 'y' }) {
  const pts = useMemo(() => Array.from({ length: turns * 40 + 1 }, (_, i) => {
    const t = i / 40, ph = t * 2 * Math.PI, z = -half + (2 * half * t) / turns
    return (axis === 'x' ? [z, a * Math.cos(ph), a * Math.sin(ph)] : [a * Math.cos(ph), z, a * Math.sin(ph)]) as V3
  }), [a, half, turns, axis])
  return <Line points={pts} color={color} lineWidth={2.2} />
}
function Needle({ pos = [0, 0, 0] as V3, angle = 0, len = 1, z = 0 }: { pos?: V3; angle?: number; len?: number; z?: number }) {
  return <group position={pos} rotation={[0, 0, angle]}>
    <mesh position={[len / 4, 0, z]} rotation={[0, 0, -Math.PI / 2]}><coneGeometry args={[len * 0.09, len / 2, 4]} /><meshStandardMaterial color={NRED} /></mesh>
    <mesh position={[-len / 4, 0, z]} rotation={[0, 0, Math.PI / 2]}><coneGeometry args={[len * 0.09, len / 2, 4]} /><meshStandardMaterial color="#e2e8f0" /></mesh>
    <mesh position={[0, 0, z]}><sphereGeometry args={[len * 0.05, 12, 8]} /><meshStandardMaterial color="#facc15" /></mesh>
  </group>
}
function useTime(playing: boolean, key?: unknown) {
  const t = useRef(0)
  const [, force] = useState(0)
  useEffect(() => { t.current = 0 }, [key])
  useFrame((_, dt) => { if (playing) { t.current += Math.min(dt, 0.05); force(x => (x + 1) % 1e6) } })
  return t.current
}

// geometry of the standard magnet / solenoid used throughout
const A = 0.55, HALF = 1.5, NT = 24
const magField = solenoidField(A, HALF, NT)
function magnetLines(nOut = [0.12, 0.3, 0.48, 0.66, 0.82]): P2[][] {
  return nOut.map(f => fullLine(magField, [0, A * f], { Z: 9.5, Y: 7 }))
}
function dipoleLines(): P2[][] {
  const f = chargeField([[HALF, 1], [-HALF, -1]]), out: P2[][] = []
  for (let k = 1; k <= 7; k++) {
    const th = (k * Math.PI) / 8
    out.push(trace(f, [HALF + 0.12 * Math.cos(th), 0.12 * Math.sin(th)], 1, { stop: ([z, y]) => Math.hypot(z + HALF, y) < 0.1, Z: 9.5, Y: 7 }).pts)
  }
  out.push([[HALF - 0.12, 0], [-HALF + 0.12, 0]])    // the axial line inside, from + to −
  return out
}

// ------------------------------------------------------------------ Fig 5.1 iron filings + compass
function FilingsScene({ tapped, playing }: { tapped: boolean; playing: boolean }) {
  const t = useTime(playing)
  const filings = useMemo(() => {
    const rnd = mulberry(7), out: { p: P2; a: number; r: number }[] = []
    while (out.length < 1400) {
      const z = (rnd() * 2 - 1) * 5.2, y = (rnd() * 2 - 1) * 3.4
      if (Math.abs(z) < HALF + 0.1 && Math.abs(y) < A + 0.1) continue
      const [bz, by] = magField(z, y)
      out.push({ p: [z, y], a: Math.atan2(by, bz), r: rnd() * Math.PI })
    }
    return out
  }, [])
  const k = useRef(0)
  useFrame((_, dt) => { k.current = THREE.MathUtils.clamp(k.current + (tapped ? 1 : -1) * dt * 1.6, 0, 1) })
  const ang = 1.1 * t, cp: P2 = [3.2 * Math.cos(ang), 2.2 * Math.sin(ang)], [cbz, cby] = magField(...cp)
  return <group rotation={[-Math.PI / 2.6, 0, 0]}>
    <mesh position={[0, 0, -0.42]}><boxGeometry args={[11, 7.3, 0.04]} /><meshStandardMaterial color="#cbd5e1" transparent opacity={0.12} /></mesh>
    <BarMagnet len={2 * HALF} w={2 * A} pos={[0, 0, -0.9]} />
    {filings.map((f, i) => { const a = THREE.MathUtils.lerp(f.r, f.a, k.current)
      return <mesh key={i} position={[f.p[0], f.p[1], -0.38]} rotation={[0, 0, a]}><boxGeometry args={[0.16, 0.022, 0.02]} /><meshStandardMaterial color="#cbd5e1" metalness={0.6} roughness={0.4} /></mesh> })}
    <Needle pos={[cp[0], cp[1], -0.2]} angle={Math.atan2(cby, cbz)} len={0.75} />
  </group>
}
function mulberry(a: number) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 } }

// ------------------------------------------------------------------ Fig 5.2 field lines + Gaussian surfaces (shared with Gauss)
function crossings(lines: P2[][], c: number, R: number) {
  let out = 0, inn = 0
  for (const ln of lines) for (let i = 1; i < ln.length; i++) {
    const a = Math.hypot(ln[i - 1][0] - c, ln[i - 1][1]) < R, b = Math.hypot(ln[i][0] - c, ln[i][1]) < R
    if (a && !b) out++; else if (!a && b) inn++
  }
  return [out, inn]
}
function LinesScene({ mode, gauss, gc, gR }: { mode: string; gauss: boolean; gc: number; gR: number }) {
  const lines = useMemo(() => mode === 'dipole' ? dipoleLines() : magnetLines(), [mode])
  return <group>
    {mode === 'magnet' && <BarMagnet len={2 * HALF} w={2 * A * 0.95} opacity={0.45} />}
    {mode === 'solenoid' && <><Coil a={A} half={HALF} /><mesh rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[A, A, 2 * HALF, 32, 1, true]} /><meshStandardMaterial color="#64748b" transparent opacity={0.15} side={THREE.DoubleSide} /></mesh></>}
    {mode === 'dipole' && <><mesh position={[HALF, 0, 0]}><sphereGeometry args={[0.2, 24, 16]} /><meshStandardMaterial color={NRED} emissive={NRED} emissiveIntensity={0.4} /></mesh>
      <mesh position={[-HALF, 0, 0]}><sphereGeometry args={[0.2, 24, 16]} /><meshStandardMaterial color={SBLUE} emissive={SBLUE} emissiveIntensity={0.4} /></mesh>
      <Lbl p={[HALF, 0.45, 0]}>+q</Lbl><Lbl p={[-HALF, 0.45, 0]}>−q</Lbl></>}
    <FieldLines lines={lines} color={mode === 'dipole' ? ECOL : LINE} copies={8} />
    {gauss && <mesh position={[gc, 0, 0]}><sphereGeometry args={[gR, 40, 24]} /><meshStandardMaterial color="#a3e635" transparent opacity={0.16} side={THREE.DoubleSide} depthWrite={false} /></mesh>}
    {gauss && <Lbl p={[gc, gR + 0.3, 0]} cls="rx-cond">closed surface</Lbl>}
  </group>
}

// ------------------------------------------------------------------ Fig 5.3(a) equivalent solenoid: axial field vs dipole formula
function EquivScene({ r }: { r: number }) {
  const lines = useMemo(() => magnetLines([0.2, 0.45, 0.7]), [])
  return <group>
    <Coil a={A} half={HALF} />
    <mesh rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[A, A, 2 * HALF, 32, 1, true]} /><meshStandardMaterial color="#38bdf8" transparent opacity={0.12} side={THREE.DoubleSide} /></mesh>
    <FieldLines lines={lines} copies={6} opacity={0.4} arrows={2} />
    <Line points={[[-9, 0, 0], [9, 0, 0]]} color="#475569" dashed dashSize={0.2} gapSize={0.12} />
    <mesh position={[r, 0, 0]}><sphereGeometry args={[0.12, 16, 12]} /><meshStandardMaterial color="#facc15" emissive="#facc15" emissiveIntensity={0.6} /></mesh>
    <Lbl p={[r, 0.4, 0]}>P</Lbl><Lbl p={[0, -0.95, 0]}>O</Lbl>
    <Line points={[[0, -0.75, 0], [r, -0.75, 0]]} color="#facc15" /><Lbl p={[r / 2, -1.05, 0]} cls="rx-cond small">r</Lbl>
    <Arrow from={[r, 0, 0]} vec={[1, 0, 0]} scale={Math.min(2.2, 0.4 + 6 / (r * r))} color="#facc15" label="B" />
  </group>
}

// ------------------------------------------------------------------ Fig 5.3(b) needle in a uniform field
function NeedleScene({ th0, B, m, playing, onState }: { th0: number; B: number; m: number; playing: boolean; onState: (th: number) => void }) {
  const st = useRef({ th: th0, w: 0 })
  useEffect(() => { st.current = { th: th0, w: 0 } }, [th0, B, m])
  useFrame((_, dt) => {
    if (!playing) return
    const I = 2e-2, steps = 8, h = Math.min(dt, 0.05) / steps
    for (let i = 0; i < steps; i++) { const a = (-m * B * Math.sin(st.current.th)) / I - 0.15 * st.current.w; st.current.w += a * h; st.current.th += st.current.w * h }
    onState(st.current.th)
  })
  return <group>
    {[-1.6, -0.8, 0, 0.8, 1.6].map(y => <group key={y}><Line points={[[-4, y, -0.3], [4, y, -0.3]]} color="#475569" dashed dashSize={0.2} gapSize={0.12} />
      <mesh position={[3.9, y, -0.3]} rotation={[0, 0, -Math.PI / 2]}><coneGeometry args={[0.07, 0.2, 8]} /><meshBasicMaterial color="#64748b" /></mesh></group>)}
    <Lbl p={[4.4, 0, -0.3]}>B</Lbl>
    <Needle angle={st.current.th} len={2.6} />
    <Arrow from={[0, 0, 0.35]} vec={[Math.cos(st.current.th), Math.sin(st.current.th), 0]} scale={1.6} color="#facc15" label="m" r={0.03} />
    <Arrow from={[0, 0, 0]} vec={[0, 0, -Math.sin(st.current.th)]} scale={1.4} color="#a78bfa" label="τ = m × B" r={0.03} />
  </group>
}

// ------------------------------------------------------------------ Example 5.1(a) cutting a magnet
function CutScene({ mode, playing }: { mode: string; playing: boolean }) {
  const t = useTime(playing, mode), s = Math.min(1, Math.max(0, (t % 5 - 1) / 1.5))
  const along = mode === 'along'
  const piece = (k: number) => {
    const off: V3 = along ? [0, k * (0.38 + s * 0.6), 0] : [k * (0.75 + s * 0.9), 0, 0]
    const len = along ? 3 : 1.5, w = along ? (s > 0 ? 0.36 : 0.36) : 0.72
    return <group key={k} position={off}><BarMagnet len={len} w={w} labels={s > 0.5} />
      {s > 0.7 && <Arrow from={[-len / 2 + 0.2, w / 2 + 0.25, 0]} vec={[len - 0.4, 0, 0]} color="#facc15" label="m" r={0.025} />}</group>
  }
  return <group>{s === 0 ? <BarMagnet len={3} w={0.72} pos={[0, 0, 0]} /> : <>{piece(-1)}{piece(1)}</>}
    {s === 0 && <mesh position={along ? [0, 0, 0] : [0, 0, 0]} rotation={along ? [0, 0, 0] : [0, 0, Math.PI / 2]}><boxGeometry args={[along ? 3.4 : 1.1, 0.01, 1.1]} /><meshBasicMaterial color="#facc15" transparent opacity={0.6} /></mesh>}
  </group>
}

// ------------------------------------------------------------------ Table 5.1 the dipole analogy
function AnalogyScene({ r }: { r: number }) {
  const d = r / 4   // scene units
  const side = (x0: number, mag: boolean) => <group position={[x0, 0, 0]}>
    {mag ? <BarMagnet len={1.2} w={0.35} /> : <><mesh position={[0.5, 0, 0]}><sphereGeometry args={[0.16, 16, 12]} /><meshStandardMaterial color={NRED} /></mesh><mesh position={[-0.5, 0, 0]}><sphereGeometry args={[0.16, 16, 12]} /><meshStandardMaterial color={SBLUE} /></mesh>
      <Lbl p={[0.5, 0.35, 0]}>+q</Lbl><Lbl p={[-0.5, 0.35, 0]}>−q</Lbl></>}
    <Arrow from={[-0.4, -0.45, 0]} vec={[0.8, 0, 0]} color="#facc15" label={mag ? 'm' : 'p'} r={0.02} />
    <Line points={[[0, 0, 0], [0.7 + d, 0, 0]]} color="#475569" dashed dashSize={0.1} gapSize={0.08} />
    <Line points={[[0, 0, 0], [0, 0.7 + d, 0]]} color="#475569" dashed dashSize={0.1} gapSize={0.08} />
    <Arrow from={[0.7 + d, 0, 0]} vec={[1, 0, 0]} scale={1.4 / (0.7 + d) ** 1.5} color={mag ? LINE : ECOL} label={mag ? 'B_axial' : 'E_axial'} />
    <Arrow from={[0, 0.7 + d, 0]} vec={[-1, 0, 0]} scale={0.7 / (0.7 + d) ** 1.5} color={mag ? LINE : ECOL} label={mag ? 'B_equatorial' : 'E_equatorial'} />
    <Lbl p={[0, -1.3, 0]} cls="rx-cond">{mag ? 'Bar magnet (magnetic dipole)' : 'Electric dipole'}</Lbl>
  </group>
  return <group>{side(-2.2, false)}{side(2.6, true)}</group>
}

// ------------------------------------------------------------------ Fig 5.4 Example 5.2: needle Q around needle P
const QPOS: Record<string, { p: P2; a: number }> = {
  Q1: { p: [-1.3, 0], a: 0 }, Q2: { p: [1.3, 0], a: 0 }, Q3: { p: [2.6, 0], a: -90 },
  Q4: { p: [0, 2.6], a: -90 }, Q5: { p: [-2.6, 0], a: 90 }, Q6: { p: [0, -2.6], a: 90 },
}
function dipB2(p: P2): P2 {   // field of P (moment +y, unit) in the plane, units μ0 m/4π
  const [x, y] = p, r2 = x * x + y * y, r = Math.sqrt(r2), r5 = r2 * r2 * r
  return [(3 * y * x) / r5, (3 * y * y - r2) / r5]
}
function DipolesScene({ q, released, onAngle }: { q: string; released: boolean; onAngle: (a: number) => void }) {
  const st = useRef({ a: QPOS[q].a * deg, w: 0 })
  useEffect(() => { st.current = { a: QPOS[q].a * deg + (released ? 0.04 : 0), w: 0 } }, [q, released])
  const lines = useMemo(() => [0.3, 0.6, 0.9, 1.3].map(s => fullLine(dipoleField([[0, 1]]), [0.25 * Math.cos(Math.asin(Math.min(1, s / 1.3))), 0.25 * s / 1.3], { Z: 4.5, Y: 4.5, h: 0.03 })), [])
  const { p } = QPOS[q], B = dipB2(p)
  useFrame((_, dt) => {
    if (!released) return
    const tz = Math.cos(st.current.a) * B[1] - Math.sin(st.current.a) * B[0]
    st.current.w += (40 * tz - 1.8 * st.current.w) * Math.min(dt, 0.04); st.current.a += st.current.w * Math.min(dt, 0.04); onAngle(st.current.a)
  })
  return <group>
    <FieldLines lines={lines} axis="y" copies={2} opacity={0.35} arrows={2} />
    <Line points={Array.from({ length: 65 }, (_, i) => [2.6 * Math.cos(i * Math.PI / 32), 2.6 * Math.sin(i * Math.PI / 32), 0] as V3)} color="#38bdf8" dashed dashSize={0.12} gapSize={0.1} />
    <Needle angle={Math.PI / 2} len={0.9} /><Lbl p={[0.4, 0.1, 0]}>P</Lbl><Lbl p={[-0.3, -0.25, 0]} cls="rx-cond small">O</Lbl>
    {Object.entries(QPOS).map(([k, v]) => k === q ? null : <group key={k} position={[v.p[0], v.p[1], 0]}><Needle angle={v.a * deg} len={0.55} /><Lbl p={[0.35, 0.3, 0]} cls="rx-cond small">{k}</Lbl></group>)}
    <group position={[p[0], p[1], 0]}><Needle angle={st.current.a} len={0.9} /><Lbl p={[0.45, 0.45, 0]}>{q}</Lbl>
      <Arrow from={[0, 0, 0.3]} vec={[B[0], B[1], 0]} scale={0.9 / Math.hypot(...B)} color={LINE} label="B of P" r={0.025} /></group>
  </group>
}

// ------------------------------------------------------------------ Gauss's law with a movable closed surface
function GaussScene({ src, gc, gR }: { src: string; gc: number; gR: number }) {
  return <LinesScene mode={src} gauss gc={gc} gR={gR} />
}

// ------------------------------------------------------------------ Fig 5.6 Example 5.3: right and wrong field lines
function WrongScene({ fig, fix }: { fig: string; fix: boolean }) {
  const mag = useMemo(() => magnetLines([0.2, 0.45, 0.7, 0.86]), [])
  const circ = (r: number, y = 0, n = 64): V3[] => Array.from({ length: n + 1 }, (_, i) => [r * Math.cos(i * 2 * Math.PI / n), y, r * Math.sin(i * 2 * Math.PI / n)])
  switch (fig) {
    case 'a': return <group>
      <mesh><cylinderGeometry args={[0.07, 0.07, 6, 12]} /><meshStandardMaterial color="#d97706" /></mesh>
      {!fix ? [-2, -1, 0, 1, 2].flatMap(y => Array.from({ length: 10 }, (_, k) => { const a = k * Math.PI / 5; return <Arrow key={`${y}-${k}`} from={[0.1 * Math.cos(a), y, 0.1 * Math.sin(a)]} vec={[Math.cos(a), 0, Math.sin(a)]} scale={1.3} color={ECOL} r={0.015} /> }))
        : [-2, -0.7, 0.7, 2].flatMap(y => [0.6, 1.2, 1.9].map(r => <group key={`${y}-${r}`}><Line points={circ(r, y)} color={LINE} lineWidth={1.6} />
          <mesh position={[r, y, 0]}><coneGeometry args={[0.06, 0.18, 8]} /><meshBasicMaterial color={LINE} /></mesh></group>))}
      {fix && <Arrow from={[0, 3.1, 0]} vec={[0, 0.8, 0]} color="#facc15" label="I" r={0.03} />}
    </group>
    case 'b': return <group>
      {!fix ? <>{[-1, -0.5, 0, 0.5, 1].map(k => <group key={k}><Line points={[[-2, k - 1.4, 0], [2, k + 1.4, 0]]} color={LINE} lineWidth={1.6} /><Line points={[[-2, k + 1.4, 0], [2, k - 1.4, 0]]} color={LINE} lineWidth={1.6} /></group>)}
        <Line points={circ(0.4).map(([x, , z]) => [x - 2.5, z + 1.2, 0] as V3)} color={LINE} /><Line points={circ(0.4).map(([x, , z]) => [x + 2.5, z + 1.2, 0] as V3)} color={LINE} /><Lbl p={[0, -2.2, 0]} cls="rx-cond">empty space</Lbl></>
        : <>{[0.7, 1.3, 1.9].map(r => <Line key={r} points={circ(r).map(([x, , z]) => [x, z, 0] as V3)} color={LINE} lineWidth={1.6} />)}
          <mesh rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.08, 0.08, 3, 12]} /><meshStandardMaterial color="#d97706" /></mesh><Lbl p={[0.3, 0.3, 1.4]} cls="rx-cond">current</Lbl></>}
    </group>
    case 'c': return <group rotation={[Math.PI / 2.4, 0, 0]}>
      <mesh rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[2, 0.55, 20, 64]} /><meshStandardMaterial color="#64748b" transparent opacity={0.25} /></mesh>
      <Line points={Array.from({ length: 1201 }, (_, i) => { const t = i / 1200, u = t * 2 * Math.PI, v = t * 2 * Math.PI * 40; return [(2 + 0.58 * Math.cos(v)) * Math.cos(u), 0.58 * Math.sin(v), (2 + 0.58 * Math.cos(v)) * Math.sin(u)] as V3 })} color="#d97706" lineWidth={1.3} />
      {[1.65, 2, 2.35].map(r => <group key={r}><Line points={circ(r)} color={LINE} lineWidth={2} />
        {[0, 2, 4].map(k => <mesh key={k} position={[r * Math.cos(k), 0, r * Math.sin(k)]} rotation={[0, -k, 0]}><group rotation={[Math.PI / 2, 0, 0]}><mesh><coneGeometry args={[0.07, 0.2, 8]} /><meshBasicMaterial color={LINE} /></mesh></group></mesh>)}</group>)}
    </group>
    case 'd': return <group>
      <Coil a={A} half={HALF} />
      {!fix ? [-0.35, 0, 0.35].flatMap(y => [-0.35, 0.35].map(z => <Line key={`${y}${z}`} points={[[-4, y, z], [4, y, z]]} color={LINE} lineWidth={1.6} />)) : <FieldLines lines={mag} copies={6} />}
    </group>
    case 'e': return <group><BarMagnet len={2 * HALF} w={2 * A * 0.95} opacity={0.45} /><FieldLines lines={mag} copies={6} /></group>
    case 'f': return <group>
      <mesh position={[0, 1.2, 0]}><boxGeometry args={[4, 0.15, 1.5]} /><meshStandardMaterial color={NRED} /></mesh><Lbl p={[2.4, 1.2, 0]}>+ + +</Lbl>
      <mesh position={[0, -1.2, 0]}><boxGeometry args={[4, 0.15, 1.5]} /><meshStandardMaterial color={SBLUE} /></mesh><Lbl p={[2.4, -1.2, 0]}>− − −</Lbl>
      {[-1.5, -0.75, 0, 0.75, 1.5].map(x => <Line key={x} points={[[x, 1.1, 0], [x, -1.1, 0]]} color={fix ? ECOL : LINE} lineWidth={1.6} />)}
      {[-1.6, -0.8, 0, 0.8, 1.6].map(x => <Line key={'u' + x} points={Array.from({ length: 20 }, (_, i) => [x * (1 + i * 0.08), 1.3 + i * 0.12, 0] as V3)} color={fix ? ECOL : LINE} lineWidth={1.6} />)}
      <Lbl p={[0, 3.8, 0]} cls="rx-cond">{fix ? 'This is the ELECTRIC field of charged plates: lines start on + charge' : 'Shown as magnetic field lines in the book figure'}</Lbl>
    </group>
    default: { // g: pole pieces
      const gapLines = [-1.4, -0.9, -0.45, 0, 0.45, 0.9, 1.4]
      return <group>
        <mesh position={[0, 1.15, 0]}><boxGeometry args={[3.2, 0.7, 1.2]} /><meshStandardMaterial color={NRED} /></mesh><Lbl p={[0, 1.15, 0.7]}>N</Lbl>
        <mesh position={[0, -1.15, 0]}><boxGeometry args={[3.2, 0.7, 1.2]} /><meshStandardMaterial color={SBLUE} /></mesh><Lbl p={[0, -1.15, 0.7]}>S</Lbl>
        {gapLines.map(x => { const bulge = fix ? Math.max(0, Math.abs(x) - 0.8) * 1.1 * Math.sign(x) : 0
          return <Line key={x} points={Array.from({ length: 21 }, (_, i) => { const t = i / 20; return [x + bulge * Math.sin(Math.PI * t), 0.8 - 1.6 * t, 0] as V3 })} color={LINE} lineWidth={1.6} /> })}
      </group>
    }
  }
}

// ------------------------------------------------------------------ §5.4 magnetisation: solenoid with a core (Example 5.5)
function MagnetisationScene({ chi }: { chi: number }) {
  const dips = useMemo(() => { const r = mulberry(3); return Array.from({ length: 60 }, () => ({ p: [(r() * 2 - 1) * 1.3, (r() * 2 - 1) * 0.35, (r() * 2 - 1) * 0.35] as V3, a: r() * 2 * Math.PI, b: r() * Math.PI })) }, [])
  const t = useTime(true)
  const ferro = chi > 10, kind = chi > 10 ? 'ferro' : chi > 0 ? 'para' : chi < 0 ? 'dia' : 'none'
  const Mlen = chi === 0 ? 0 : ferro ? 1.6 : Math.sign(chi) * 0.6
  return <group>
    <Coil a={0.62} half={1.7} turns={22} />
    {chi !== 0 && <mesh rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.5, 0.5, 3.3, 32]} /><meshStandardMaterial color={ferro ? '#94a3b8' : chi > 0 ? '#a7f3d0' : '#fbcfe8'} transparent opacity={0.35} /></mesh>}
    {kind !== 'none' && dips.map((d, i) => {
      const jit = kind === 'para' ? Math.sin(t * 3 + i) * 0.8 : 0
      const a = kind === 'ferro' ? 0 : kind === 'dia' ? Math.PI : d.a * 0.6 + jit
      return <group key={i} position={d.p} rotation={[d.b * (kind === 'ferro' ? 0 : 0.5), 0, a]}>
        <mesh position={[0.06, 0, 0]} rotation={[0, 0, -Math.PI / 2]}><coneGeometry args={[0.03, 0.12, 6]} /><meshBasicMaterial color={NRED} /></mesh>
        <mesh position={[-0.04, 0, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.012, 0.012, 0.1, 6]} /><meshBasicMaterial color="#e2e8f0" /></mesh></group>
    })}
    <Arrow from={[-1.2, 1.25, 0]} vec={[1, 0, 0]} scale={1.2} color="#22d3ee" label="H = nI" />
    {Mlen !== 0 && <Arrow from={[Mlen > 0 ? -1.2 : 0.2, 1.95, 0]} vec={[Math.sign(Mlen), 0, 0]} scale={Math.abs(Mlen)} color="#f472b6" label="M = χH" />}
    <Arrow from={[-1.2, -1.3, 0]} vec={[1, 0, 0]} scale={chi === 0 ? 1.2 : ferro ? 2.8 : 1.2 + Mlen * 0.3} color="#facc15" label="B = μ0(H + M)" />
    <Arrow from={[0, 0.62, 0.62]} vec={[0, 0, -0.5]} color="#d97706" label="I" r={0.02} />
  </group>
}

// ------------------------------------------------------------------ Fig 5.7 + Table 5.2 materials in a uniform field (exact sphere)
const MATERIALS: Record<string, { name: string; mu: number; real: string; color: string }> = {
  dia: { name: 'Diamagnetic (bismuth)', mu: 0.45, real: 'χ ≈ −1.7 × 10⁻⁴ (drawn exaggerated)', color: '#fbcfe8' },
  para: { name: 'Paramagnetic (aluminium)', mu: 2.2, real: 'χ ≈ +2.3 × 10⁻⁵ (drawn exaggerated)', color: '#a7f3d0' },
  ferro: { name: 'Ferromagnetic (iron)', mu: 1000, real: 'μr > 1000', color: '#94a3b8' },
  super: { name: 'Superconductor', mu: 0.0, real: 'χ = −1, μr = 0 (Meissner effect, exact)', color: '#93c5fd' },
}
function MaterialsScene({ mat, pull, playing }: { mat: string; pull: boolean; playing: boolean }) {
  const M = MATERIALS[mat], R = 1.2
  const lines = useMemo(() => {
    const f = sphereField(R, Math.max(M.mu, 1e-4)), out: P2[][] = []
    for (let k = 1; k <= 7; k++) { const y = 2.4 * Math.sqrt(k / 7.5); out.push(trace(f, [-6, y], 1, { Z: 6.2, Y: 5, h: 0.03 }).pts) }
    return out
  }, [mat])
  const t = useTime(playing && pull, mat + pull)
  const dir = mat === 'dia' || mat === 'super' ? 1 : -1, speed = mat === 'ferro' ? 1.4 : mat === 'super' ? 1 : 0.35
  const x = pull ? THREE.MathUtils.clamp(dir * speed * t * t * 0.5, -1.9, 3) : 0
  if (pull) return <group>
    <BarMagnet len={2.4} w={0.8} pos={[-4.2, 0, 0]} />
    <mesh position={[x, 0, 0]}><sphereGeometry args={[0.7, 32, 20]} /><meshStandardMaterial color={M.color} transparent opacity={0.85} /></mesh>
    <Arrow from={[x, 1.0, 0]} vec={[-dir, 0, 0]} scale={1} color="#facc15" label={dir > 0 ? 'pushed to weaker field' : 'pulled to stronger field'} r={0.03} />
    <Lbl p={[-3, -1.3, 0]} cls="rx-cond">strong field</Lbl><Lbl p={[3, -1.3, 0]} cls="rx-cond">weak field</Lbl>
  </group>
  return <group>
    <mesh><sphereGeometry args={[R, 40, 24]} /><meshStandardMaterial color={M.color} transparent opacity={0.3} depthWrite={false} /></mesh>
    <FieldLines lines={lines} copies={8} arrows={2} />
    <Lbl p={[0, -R - 0.4, 0]} cls="rx-cond">{M.name}</Lbl>
  </group>
}

// ------------------------------------------------------------------ Meissner effect: magnet floating over a superconductor (image dipole)
function LevitateScene({ playing }: { playing: boolean }) {
  const t = useTime(playing)
  const h = 1.6 + 0.08 * Math.sin(t * 2)
  const lines = useMemo(() => {
    const f = dipoleField([[1.6, 1], [-1.6, -1]]), out: P2[][] = []
    for (let k = 1; k <= 6; k++) { const a = k * Math.PI / 7, s: P2 = [1.6 + 0.25 * Math.cos(a), 0.25 * Math.sin(a)]
      out.push(fullLine(f, s, { Z: 7, Y: 6, h: 0.025, stop: ([z]) => z < 0.02 }).filter(([z]) => z >= 0)) }
    return out
  }, [])
  return <group>
    <mesh position={[0, -0.12, 0]}><cylinderGeometry args={[3, 3, 0.24, 48]} /><meshStandardMaterial color="#1e3a8a" metalness={0.5} roughness={0.3} /></mesh>
    {Array.from({ length: 14 }, (_, i) => <mesh key={i} position={[Math.cos(i * 2.3) * 2.6, 0.1 + ((t * 0.4 + i * 0.13) % 1) * 0.6, Math.sin(i * 2.3) * 2.6]}><sphereGeometry args={[0.08, 8, 6]} /><meshBasicMaterial color="#e0f2fe" transparent opacity={0.35} /></mesh>)}
    <group position={[0, h - 1.6, 0]}><FieldLines lines={lines} axis="y" copies={8} arrows={2} opacity={0.75} /></group>
    <mesh position={[0, h, 0]}><cylinderGeometry args={[0.45, 0.45, 0.35, 32]} /><meshStandardMaterial color={NRED} /></mesh>
    <mesh position={[0, h - 0.2, 0]}><cylinderGeometry args={[0.45, 0.45, 0.05, 32]} /><meshStandardMaterial color={SBLUE} /></mesh>
    <Lbl p={[0, h + 0.5, 0]}>magnet floats</Lbl><Lbl p={[0, -0.6, 2.2]} cls="rx-cond">superconductor (cooled): B inside = 0</Lbl>
  </group>
}

// ------------------------------------------------------------------ Fig 5.8 domains
const DW = 12, DH = 8
function DomainsScene({ B0, hot, hard, onAligned }: { B0: number; hot: boolean; hard: boolean; onAligned: (f: number) => void }) {
  const init = useMemo(() => { const r = mulberry(11); return Array.from({ length: DW * DH }, () => r() * 2 * Math.PI - Math.PI) }, [])
  const ang = useRef(init.slice()), [, force] = useState(0), tick = useRef(0)
  useFrame((_, dt) => {
    const a = ang.current, k = Math.min(dt, 0.05)
    for (let i = 0; i < a.length; i++) {
      if (hot) a[i] += (Math.random() - 0.5) * 2.5 * k * 8
      else if (B0 > 0.01) { const thr = (1 - B0) * Math.PI * 0.9; if (Math.abs(a[i]) < Math.PI - thr * 0.2 || B0 > 0.6) a[i] += -Math.sin(a[i]) * B0 * 3 * k }
      else if (!hard) a[i] += (init[i] - a[i]) * 1.2 * k
      if (a[i] > Math.PI) a[i] -= 2 * Math.PI; if (a[i] < -Math.PI) a[i] += 2 * Math.PI
    }
    if (++tick.current % 6 === 0) { onAligned(a.reduce((s, x) => s + Math.cos(x), 0) / a.length); force(x => x + 1) }
  })
  const a = ang.current, cell = 0.6, ox = -(DW - 1) * cell / 2, oy = -(DH - 1) * cell / 2
  const same = (i: number, j: number) => Math.abs(Math.atan2(Math.sin(a[i] - a[j]), Math.cos(a[i] - a[j]))) < 0.35
  const walls: V3[][] = []
  for (let r = 0; r < DH; r++) for (let c = 0; c < DW; c++) {
    const i = r * DW + c, x = ox + c * cell, y = oy + r * cell
    if (c < DW - 1 && !same(i, i + 1)) walls.push([[x + cell / 2, y - cell / 2, 0.06], [x + cell / 2, y + cell / 2, 0.06]])
    if (r < DH - 1 && !same(i, i + DW)) walls.push([[x - cell / 2, y + cell / 2, 0.06], [x + cell / 2, y + cell / 2, 0.06]])
  }
  return <group rotation={[-0.35, 0, 0]}>
    <mesh position={[0, 0, -0.05]}><boxGeometry args={[DW * cell, DH * cell, 0.08]} /><meshStandardMaterial color="#0e7490" /></mesh>
    {a.map((v, i) => { const r = Math.floor(i / DW), c = i % DW
      return <group key={i} position={[ox + c * cell, oy + r * cell, 0.08]} rotation={[0, 0, v]}>
        <mesh position={[0.08, 0, 0]} rotation={[0, 0, -Math.PI / 2]}><coneGeometry args={[0.07, 0.18, 8]} /><meshBasicMaterial color="#0f172a" /></mesh>
        <mesh position={[-0.08, 0, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.025, 0.025, 0.2, 6]} /><meshBasicMaterial color="#0f172a" /></mesh></group> })}
    {walls.map((w, i) => <Line key={i} points={w} color="#e0f2fe" lineWidth={1.5} />)}
    {B0 > 0.01 && <Arrow from={[-1.5, oy - 0.9, 0]} vec={[1, 0, 0]} scale={3} color="#facc15" label="B₀" />}
  </group>
}

// ------------------------------------------------------------------ panel helpers
function Slider({ label, value, min, max, step, onChange, show }: { label: string; value: number; min: number; max: number; step: number; onChange: (v: number) => void; show: string }) {
  return <label className="param"><span>{label}</span><input type="range" min={min} max={max} step={step} value={value} onChange={e => onChange(+e.target.value)} /><b>{show}</b></label>
}
function Facts({ rows }: { rows: [string, React.ReactNode][] }) {
  return <table className="facts"><tbody>{rows.map(([k, v]) => <tr key={k}><td>{k}</td><td><b>{v}</b></td></tr>)}</tbody></table>
}
function UGraph({ th }: { th: number }) {
  const W = 240, H = 90, pts = Array.from({ length: 61 }, (_, i) => { const a = -Math.PI + i * 2 * Math.PI / 60; return `${(i / 60) * W},${H / 2 + Math.cos(a) * H * 0.4}` }).join(' ')
  const a = Math.atan2(Math.sin(th), Math.cos(th)), x = ((a + Math.PI) / (2 * Math.PI)) * W, y = H / 2 + Math.cos(a) * H * 0.4
  return <svg width={W} height={H + 16} style={{ display: 'block', margin: '6px 0' }}>
    <line x1={0} y1={H / 2} x2={W} y2={H / 2} stroke="#334155" /><polyline points={pts} fill="none" stroke="#38bdf8" strokeWidth={2} />
    <circle cx={x} cy={y} r={5} fill="#facc15" />
    <text x={2} y={H + 13} fill="#94a3b8" fontSize={10}>−180°</text><text x={W / 2 - 8} y={H + 13} fill="#94a3b8" fontSize={10}>0°</text><text x={W - 30} y={H + 13} fill="#94a3b8" fontSize={10}>180°</text>
    <text x={W / 2 + 6} y={H * 0.1 + 10} fill="#94a3b8" fontSize={10}>U = −mB cos θ (min at 0°)</text>
  </svg>
}

export const MAG_SCENES = ['filings', 'lines-magnet', 'lines-solenoid', 'lines-dipole', 'equiv', 'needle', 'cut-across', 'cut-along', 'analogy', 'dipoles',
  'gauss', 'wrong-a', 'wrong-b', 'wrong-c', 'wrong-d', 'wrong-e', 'wrong-f', 'wrong-g', 'magnetisation', 'materials', 'levitate', 'domains']

const INFO: Record<string, [string, string, string]> = {
  filings: ['Iron filings around a bar magnet', 'Fig. 5.1 · §5.2', 'Tap the glass and the filings line up along the field: the pattern shows two poles, like an electric dipole. A compass needle carried round the magnet points along the field everywhere.'],
  lines: ['Magnetic field lines', 'Fig. 5.2 · §5.2.1', 'Field lines of a bar magnet and a solenoid are continuous closed loops (out of N, into S outside; S to N inside). Electric dipole lines start on +q and end on −q. Far away all three look alike.'],
  equiv: ['Bar magnet as an equivalent solenoid', 'Fig. 5.3(a) · §5.2.2', 'The exact axial field of a finite solenoid approaches B = (μ0/4π)(2m/r³) at large r — the same as a bar magnet. Move P and compare.'],
  needle: ['Magnetic dipole in a uniform field', 'Fig. 5.3(b) · §5.2.3', 'τ = m × B, |τ| = mB sin θ (restoring). U = −m·B = −mB cos θ: minimum −mB at θ = 0° (stable), maximum +mB at 180° (unstable). No net force in a uniform field.'],
  cut: ['Cutting a bar magnet', 'Example 5.1 · §5.1', 'Cut across or along its length, a magnet always gives two smaller magnets, each with its own N and S. Isolated poles (monopoles) do not exist.'],
  analogy: ['The dipole analogy', 'Table 5.1 · §5.2.4', 'Replace E → B, p → m, 1/4πε0 → μ0/4π: B_axial = (μ0/4π)(2m/r³), B_equatorial = −(μ0/4π)(m/r³) for r ≫ l.'],
  dipoles: ['Example 5.2: equilibrium of two needles', 'Fig. 5.4 · Example 5.2', 'Q is in stable equilibrium when m_Q ∥ B_P and unstable when antiparallel. Release a needle and watch it turn.'],
  gauss: ["Gauss's law for magnetism", 'Fig. 5.5 · §5.3', 'The net magnetic flux through ANY closed surface is zero: as many lines enter as leave. For an electric dipole, a surface around +q has net outward flux q/ε0.'],
  wrong: ['Example 5.3: which field lines are wrong?', 'Fig. 5.6 · Example 5.3', 'Magnetic field lines never start or end at a point, never cross, and a closed loop of B must enclose a current. Toggle to see the correct picture.'],
  magnetisation: ['Magnetisation and magnetic intensity', '§5.4 · Example 5.5', 'M = m_net / V. H = B/μ0 − M, so B = μ0(H + M). For linear materials M = χH, B = μ0μr H, μr = 1 + χ.'],
  materials: ['Dia-, para- and ferromagnetism', 'Fig. 5.7 · Table 5.2 · §5.5', 'Dia: χ < 0, field lines pushed out, moves to weaker field. Para: small χ > 0, lines drawn in. Ferro: χ ≫ 1, lines strongly concentrated. Lines here are computed exactly for a sphere.'],
  levitate: ['Superconductor: perfect diamagnet', '§5.5.1 · Meissner effect', 'In a superconductor χ = −1 and μr = 0: the field is completely expelled. The magnet and the superconductor repel, so the magnet floats — the idea behind maglev trains.'],
  domains: ['Ferromagnetic domains', 'Fig. 5.8 · §5.5.3', 'Domains (~1 mm, ~10¹¹ atoms) are each fully magnetised but randomly oriented. A field B₀ turns them and aligned domains grow into one giant domain. Heat destroys the order (ferro → para).'],
}

export default function MagnetLab({ nav, initialScene }: { nav: Nav; initialScene?: string }) {
  const parse = (id?: string): [string, string] => { const s = id && MAG_SCENES.includes(id) ? id : (id && MAG_SCENES.find(x => x.startsWith(id))) || 'lines-magnet'; const [k, ...r] = s.split('-'); return [k, r.join('-')] }
  const [[kind, sub], setScene] = useState<[string, string]>(() => parse(initialScene))
  useEffect(() => setScene(parse(initialScene)), [initialScene])
  const go = (id: string) => setScene(parse(id))
  const [playing, setPlaying] = useState(true)
  const [tapped, setTapped] = useState(false)
  const [gauss, setGauss] = useState(false); const [gc, setGc] = useState(1.5); const [gR, setGR] = useState(1.2); const [src, setSrc] = useState('magnet')
  const [r, setR] = useState(4)
  const [B, setB] = useState(0.25); const [mm, setMm] = useState(0.36); const [th0, setTh0] = useState(60); const [thNow, setThNow] = useState(60 * deg)
  const [ar, setAr] = useState(10); const [am, setAm] = useState(0.48)
  const [q, setQ] = useState('Q3'); const [released, setReleased] = useState(false); const [, setQa] = useState(0)
  const [fix, setFix] = useState(false)
  const [mu, setMu] = useState(400); const [I, setI] = useState(2)
  const [mat, setMat] = useState('ferro'); const [pull, setPull] = useState(false)
  const [B0, setB0] = useState(0); const [hot, setHot] = useState(false); const [hard, setHard] = useState(false); const [aligned, setAligned] = useState(0)
  useEffect(() => { setPlaying(true); setFix(false); setReleased(false); setPull(false); if (kind === 'gauss') setGauss(true); if (kind === 'lines') setGauss(false) }, [kind, sub])
  const [title, fig, intro] = INFO[kind] ?? INFO.lines
  const practice = useMemo((): (() => PracticeQ) | null => {
    if (kind === 'needle') return () => {
      const m = rnd(0.2, 2, 0.1), Bv = rnd(0.05, 0.5, 0.05), th = pick([30, 45, 60, 90, 120, 150]), askU = Math.random() < 0.4
      const tau = m * Bv * Math.sin(th * deg), U = -m * Bv * Math.cos(th * deg)
      return { text: `A bar magnet of moment m = ${f2(m)} J/T is at θ = ${th}° to a uniform field B = ${f2(Bv)} T. Find the ${askU ? 'potential energy U' : 'torque τ'}.`,
        answer: askU ? U : tau, unit: askU ? 'J' : 'N m', apply: () => { setMm(+m.toFixed(2)); setB(+Bv.toFixed(2)); setTh0(th) },
        steps: askU ? [`U = −mB cos θ`, `= −${f2(m)} × ${f2(Bv)} × cos ${th}°`, `= ${f2(U, 4)} J`] : [`τ = mB sin θ`, `= ${f2(m)} × ${f2(Bv)} × sin ${th}°`, `= ${f2(tau, 4)} N m`] }
    }
    if (kind === 'analogy') return () => {
      const m = rnd(0.1, 1, 0.02), r = rnd(5, 30, 1), eq = Math.random() < 0.5, Bv = 1e-7 * (eq ? 1 : 2) * m / (r / 100) ** 3
      return { text: `A short bar magnet has m = ${f2(m)} J/T. Find B at ${r} cm on its ${eq ? 'equatorial line' : 'axis'}, in gauss (1 T = 10⁴ G).`,
        answer: Bv * 1e4, unit: 'G', tol: 0.03, apply: () => { setAm(+m.toFixed(2)); setAr(r) },
        steps: [`B = (μ0/4π) ${eq ? 'm' : '2m'}/r³, μ0/4π = 10⁻⁷`, `= 10⁻⁷ × ${eq ? '' : '2 × '}${f2(m)} / (${r / 100})³`, `= ${Bv.toExponential(3)} T = ${f2(Bv * 1e4, 4)} G`] }
    }
    if (kind === 'magnetisation') return () => {
      const mu = pick([200, 400, 800, 1000, 2000]), I = rnd(0.5, 5, 0.5), n = 1000, askB = Math.random() < 0.6, H = n * I, Bv = 4 * Math.PI * 1e-7 * mu * H
      return { text: `A solenoid (1000 turns/m) carries ${I} A and has a core of μr = ${mu}. Find ${askB ? 'B inside (in tesla)' : 'the magnetisation M (in A/m)'}.`,
        answer: askB ? Bv : (mu - 1) * H, unit: askB ? 'T' : 'A/m', apply: () => { setMu(mu); setI(I) },
        steps: [`H = nI = ${H} A/m`, askB ? `B = μ0 μr H = 4π×10⁻⁷ × ${mu} × ${H} = ${f2(Bv, 4)} T` : `M = (μr − 1)H = ${mu - 1} × ${H} = ${((mu - 1) * H).toExponential(3)} A/m`] }
    }
    if (kind === 'equiv') return () => {
      const N = rnd(100, 2000, 100), I = rnd(0.5, 5, 0.5), A = rnd(1, 5, 0.5) * 1e-4, m = N * I * A
      return { text: `A solenoid has ${N} turns, area ${f2(A * 1e4)} × 10⁻⁴ m² and carries ${I} A. Find its magnetic moment.`, answer: m, unit: 'A m²',
        steps: [`m = NIA = ${N} × ${I} × ${f2(A * 1e4)}×10⁻⁴`, `= ${f2(m, 4)} A m²`] }
    }
    return null
  }, [kind])
  const subChips = (ids: [string, string][]) => <div className="chips">{ids.map(([id, l]) => <button key={id} className={`chip ${kind + (sub ? '-' + sub : '') === id ? 'sel' : ''}`} onClick={() => go(id)}>{l}</button>)}</div>
  const play = <button onClick={() => setPlaying(p => !p)}>{playing ? '⏸ Pause' : '▶ Play'}</button>
  const gaussLines = useMemo(() => src === 'dipole' ? dipoleLines() : magnetLines(), [src])
  const subLines = useMemo(() => kind === 'lines' ? (sub === 'dipole' ? dipoleLines() : magnetLines()) : [], [kind, sub])

  let scene: React.ReactNode = null, panel: React.ReactNode = null
  switch (kind) {
    case 'filings': scene = <FilingsScene tapped={tapped} playing={playing} />
      panel = <><div className="row gap"><button className="primary" onClick={() => setTapped(x => !x)}>{tapped ? '↺ Scatter again' : '👆 Tap the glass'}</button>{play}</div>
        <Facts rows={[['Pattern', 'like an electric dipole: two poles'], ['Compass needle', 'points along B at every point'], ['Same pattern', 'around a current-carrying solenoid']]} /></>; break
    case 'lines': {
      const [o, i2] = crossings(subLines, gc, gR)
      scene = <LinesScene mode={sub} gauss={gauss} gc={gc} gR={gR} />
      panel = <>{subChips([['lines-magnet', '(a) Bar magnet'], ['lines-solenoid', '(b) Solenoid'], ['lines-dipole', '(c) Electric dipole']])}
        <Facts rows={[['Lines', sub === 'dipole' ? 'start on +q, end on −q' : 'closed loops: N → S outside, S → N inside'], ['Tangent', 'gives the direction of the field'], ['Density', 'gives the strength'], ['Crossing?', 'never']]} />
        <label className="pick"><input type="checkbox" checked={gauss} onChange={e => setGauss(e.target.checked)} /> Show a closed (Gaussian) surface</label>
        {gauss && <><Slider label="centre" value={gc} min={-3} max={3} step={0.1} onChange={setGc} show={gc.toFixed(1)} /><Slider label="radius" value={gR} min={0.4} max={3} step={0.1} onChange={setGR} show={gR.toFixed(1)} />
          <Facts rows={[['Lines leaving (per half-plane)', o], ['Lines entering', i2], ['Net', o - i2]]} /></>}</>
      break
    }
    case 'gauss': {
      const [o, i2] = crossings(gaussLines, gc, gR)
      scene = <GaussScene src={src} gc={gc} gR={gR} />
      panel = <><div className="seg inline">{[['magnet', 'Bar magnet'], ['solenoid', 'Solenoid'], ['dipole', 'Electric dipole']].map(([k, l]) => <button key={k} className={src === k ? 'on' : ''} onClick={() => setSrc(k)}>{l}</button>)}</div>
        <Slider label="centre" value={gc} min={-3} max={3} step={0.1} onChange={setGc} show={gc.toFixed(1)} /><Slider label="radius" value={gR} min={0.4} max={3} step={0.1} onChange={setGR} show={gR.toFixed(1)} />
        <Facts rows={[['Lines leaving the surface', o], ['Lines entering', i2], ['Net flux ∝', <span key="n" style={{ color: o - i2 === 0 ? '#4ade80' : '#f59e0b' }}>{o - i2}</span>],
          ['Law', src === 'dipole' ? '∮E·dS = q_enclosed/ε0 (non-zero around one charge)' : '∮B·dS = 0 for every closed surface'], ['Example 5.4(b)', 'if monopoles existed: ∮B·dS = μ0 q_m']]} /></>
      break
    }
    case 'equiv': {
      const l = HALF, ex = (rr: number) => ((rr + l) / Math.hypot(rr + l, A) - (rr - l) / Math.hypot(rr - l, A)) / 2, dp = (rr: number) => A * A * l / rr ** 3
      scene = <EquivScene r={r} />
      panel = <><Slider label="r (distance of P)" value={r} min={1.8} max={8.5} step={0.1} onChange={setR} show={`${(r / l).toFixed(1)} × l`} />
        <Facts rows={[['Exact solenoid field', `${ex(r).toFixed(4)} μ0nI`], ['Dipole formula (μ0/4π)(2m/r³)', `${dp(r).toFixed(4)} μ0nI`], ['Ratio', (ex(r) / dp(r)).toFixed(3)], ['m of solenoid', 'm = n(2l) I πa²'],
          ['Exercise 5.3', 'm = NIA = 800 × 3.0 × 2.5×10⁻⁴ = 0.60 J/T, along the axis'], ['Exercise 5.4', 'τ = mB sin 30° = 0.60 × 0.25 × 0.5 = 7.5×10⁻² N m'], ['Exercise 5.6', 'm = 2000 × 1.6×10⁻⁴ × 4.0 = 1.28 A m²; force 0; τ = 1.28 × 0.075 × 0.5 = 0.048 N m']]} /></>
      break
    }
    case 'needle': scene = <NeedleScene th0={th0 * deg} B={B} m={mm} playing={playing} onState={setThNow} />
      panel = <><div className="chips">{[['Ex 5.1', 0.36, 0.25, 30], ['Ex 5.2', 0.32, 0.15, 175], ['Ex 5.5', 1.5, 0.22, 90]].map(([l, m, b, t]) =>
        <button key={l as string} className="chip" onClick={() => { setMm(m as number); setB(b as number); setTh0(t as number) }}>{l as string}</button>)}</div>
        <Slider label="m" value={mm} min={0.1} max={2} step={0.01} onChange={setMm} show={`${mm.toFixed(2)} J/T`} />
        <Slider label="B" value={B} min={0.05} max={0.5} step={0.01} onChange={setB} show={`${B.toFixed(2)} T`} />
        <Slider label="start angle θ" value={th0} min={0} max={180} step={5} onChange={setTh0} show={`${th0}°`} />
        <UGraph th={thNow} />
        <Facts rows={[['τ = mB sin θ (now)', `${(mm * B * Math.abs(Math.sin(thNow))).toExponential(2)} N m`], ['U = −mB cos θ (now)', `${(-mm * B * Math.cos(thNow)).toFixed(3)} J`],
          ['Ex 5.1', 'm = τ/(B sin θ) = 4.5×10⁻²/(0.25 × 0.5) = 0.36 J/T'], ['Ex 5.2', 'stable θ = 0°: U = −0.048 J; unstable 180°: U = +0.048 J'],
          ['Ex 5.5', 'W to 90° = mB = 0.33 J; to 180° = 2mB = 0.66 J; τ = 0.33 N m at 90°, 0 at 180°']]} />
        <div className="row gap">{play}</div></>; break
    case 'cut': scene = <CutScene mode={sub} playing={playing} />
      panel = <>{subChips([['cut-across', 'Cut across the length'], ['cut-along', 'Cut along the length']])}
        <Facts rows={[['Result', 'two magnets, each with N and S'], ['Ex 5.1(b)', 'uniform field: torque but no force; iron nail near a magnet: non-uniform field → force too'], ['Ex 5.1(c)', 'a toroid has no poles (net moment zero)'], ['Ex 5.1(d)', 'a magnet attracts strongly at its ends, not at its middle']]} />
        <div className="row gap">{play}</div></>; break
    case 'analogy': {
      const Bax = 1e-7 * 2 * am / (ar / 100) ** 3, Beq = 1e-7 * am / (ar / 100) ** 3
      scene = <AnalogyScene r={ar / 3} />
      panel = <><Slider label="m" value={am} min={0.1} max={1} step={0.01} onChange={setAm} show={`${am.toFixed(2)} J/T`} /><Slider label="r" value={ar} min={5} max={30} step={1} onChange={setAr} show={`${ar} cm`} />
        <Facts rows={[['Electric dipole axial', '2p / 4πε0r³'], ['Magnet axial', '(μ0/4π) 2m / r³'], ['Equatorial', '−p/4πε0r³ ↔ −(μ0/4π) m/r³'], ['Torque', 'p × E ↔ m × B'], ['Energy', '−p·E ↔ −m·B'],
          ['B axial here', `${Bax.toExponential(2)} T = ${(Bax * 1e4).toFixed(3)} G`], ['B equatorial here', `${Beq.toExponential(2)} T = ${(Beq * 1e4).toFixed(3)} G, opposite to m`],
          ['Exercise 5.7 (m = 0.48, r = 10 cm)', 'axis: 0.96 G along S→N; equator: 0.48 G along N→S']]} /></>
      break
    }
    case 'dipoles': {
      const Bq = dipB2(QPOS[q].p), aq = QPOS[q].a * deg, U = -(Math.cos(aq) * Bq[0] + Math.sin(aq) * Bq[1]) * 2.6 ** 3, tz = Math.cos(aq) * Bq[1] - Math.sin(aq) * Bq[0]
      const verdict = Math.abs(tz) > 1e-6 ? 'not in equilibrium' : U < 0 ? 'stable equilibrium' : 'unstable equilibrium'
      scene = <DipolesScene q={q} released={released} onAngle={setQa} />
      panel = <><div className="chips">{Object.keys(QPOS).map(k => <button key={k} className={`chip ${k === q ? 'sel' : ''}`} onClick={() => { setQ(k); setReleased(false) }}>P{k}</button>)}</div>
        <Facts rows={[['Configuration', `P${q}`], ['Torque on Q', Math.abs(tz) > 1e-6 ? 'non-zero (m ⊥ B)' : 'zero'], ['Verdict', verdict], ['U (units of μ0m²/4πR³)', U.toFixed(2)],
          ['Book answer', '(a) PQ₁, PQ₂ not in equilibrium; (b) stable PQ₃, PQ₆; unstable PQ₅, PQ₄; (c) lowest energy PQ₆']]} />
        <div className="row gap"><button className="primary" onClick={() => setReleased(x => !x)}>{released ? '↺ Reset Q' : '🧲 Release Q (nudge)'}</button></div></>
      break
    }
    case 'wrong': {
      const V: Record<string, [string, boolean, string]> = {
        a: ['(a) Lines from a point/wire', false, 'B lines cannot emanate from a point. This is the E field of a charged wire; B circles the wire.'],
        b: ['(b) Crossing lines, loops in empty space', false, 'Lines never cross; a closed B loop must enclose a current.'],
        c: ['(c) Toroid', true, 'Right: B is confined inside the toroid; each loop encloses current.'],
        d: ['(d) Solenoid with straight lines', false, 'Wrong: outside and at the ends the lines must curve and close (Ampere’s law).'],
        e: ['(e) Bar magnet', true, 'Right: closed loops outside and inside; net flux round each pole is zero.'],
        f: ['(f) Charged plates', false, 'Wrong for B: lines emanate from the plate (non-zero flux). These are E lines of a capacitor.'],
        g: ['(g) Between pole pieces', false, 'Wrong: some fringing at the edges is inevitable.'],
      }
      const [lab, ok, why] = V[sub] ?? V.a
      scene = <WrongScene fig={sub} fix={fix} />
      panel = <>{subChips(Object.entries(V).map(([k, v]) => [`wrong-${k}`, v[0]]))}
        <Facts rows={[['Figure', lab], ['Verdict', <span key="v" style={{ color: ok ? '#4ade80' : '#f87171' }}>{ok ? '✓ Right' : '✗ Wrong'}</span>], ['Why', why]]} />
        {!ok && <button className="primary" onClick={() => setFix(x => !x)}>{fix ? 'Show the book figure' : '✓ Show the correct picture'}</button>}</>
      break
    }
    case 'magnetisation': {
      const chi = mu - 1, n = 1000, H = n * I, M = chi * H, Bt = 4 * Math.PI * 1e-7 * mu * H
      scene = <MagnetisationScene chi={mu > 1.5 ? 20 : mu > 1 ? 1e-3 : mu < 1 ? -1e-3 : 0} />
      panel = <><div className="chips">{[['Vacuum', 1], ['Aluminium (para)', 1.000023], ['Bismuth (dia)', 0.99983], ['Example 5.5 core', 400], ['Soft iron', 5000]].map(([l, v]) =>
        <button key={l as string} className={`chip ${mu === v ? 'sel' : ''}`} onClick={() => setMu(v as number)}>{l as string}</button>)}</div>
        <Slider label="I" value={I} min={0.5} max={5} step={0.1} onChange={setI} show={`${I.toFixed(1)} A`} />
        <Facts rows={[['n', '1000 turns/m'], ['μr', mu.toString()], ['χ = μr − 1', chi.toPrecision(3)], ['H = nI', `${H.toExponential(2)} A/m`], ['M = χH', `${M.toExponential(2)} A/m`], ['B = μ0μr H', `${Bt.toPrecision(3)} T`],
          ['I_M = χ I', `${(chi * I).toPrecision(3)} A`], ['Example 5.5 (μr = 400, I = 2 A)', 'H = 2×10³ A/m, B = 1.0 T, M ≈ 8×10⁵ A/m, I_M = 794 A (book, with B rounded to 1.0 T)']]} /></>
      break
    }
    case 'materials': {
      const M = MATERIALS[mat], muv = M.mu === 0.45 ? 'μr < 1' : M.mu
      scene = <MaterialsScene mat={mat} pull={pull} playing={playing} />
      panel = <><div className="chips">{Object.entries(MATERIALS).map(([k, v]) => <button key={k} className={`chip ${k === mat ? 'sel' : ''}`} onClick={() => setMat(k)}>{v.name}</button>)}</div>
        <Facts rows={[['Susceptibility', M.real], ['Field inside (sphere)', `${(3 * Math.max(M.mu, 0) / (Math.max(M.mu, 0) + 2)).toFixed(2)} × B₀`], ['μr', String(muv)],
          ['Table 5.2', 'dia: −1 ≤ χ < 0 · para: 0 < χ < ε · ferro: χ ≫ 1'], ['Examples', mat === 'dia' ? 'Bi, Cu, Pb, Si, N₂, water, NaCl' : mat === 'para' ? 'Al, Na, Ca, O₂, CuCl₂' : mat === 'ferro' ? 'Fe, Co, Ni, Gd; Alnico (hard), soft iron (soft)' : 'metals cooled to very low T']]} />
        <label className="pick"><input type="checkbox" checked={pull} onChange={e => setPull(e.target.checked)} /> Bring near a magnet pole (non-uniform field)</label>
        <div className="row gap">{play}</div></>
      break
    }
    case 'levitate': scene = <LevitateScene playing={playing} />
      panel = <><Facts rows={[['χ', '−1'], ['μr', '0'], ['B inside', '0 — field expelled'], ['Force', 'repulsion (Newton’s third law both ways)'], ['Theory', 'BCS (1957), Nobel Prize 1972']]} /><div className="row gap">{play}</div></>; break
    default: scene = <DomainsScene B0={B0} hot={hot} hard={hard} onAligned={setAligned} />
      panel = <><Slider label="External field B₀" value={B0} min={0} max={1} step={0.05} onChange={setB0} show={B0 === 0 ? 'off' : `${(B0 * 100).toFixed(0)}%`} />
        <label className="pick"><input type="checkbox" checked={hot} onChange={e => setHot(e.target.checked)} /> Heat above the Curie temperature</label>
        <div className="seg inline"><button className={!hard ? 'on' : ''} onClick={() => setHard(false)}>Soft iron</button><button className={hard ? 'on' : ''} onClick={() => setHard(true)}>Hard (Alnico)</button></div>
        <Facts rows={[['Net magnetisation', `${(aligned * 100).toFixed(0)}% of saturation`], ['Domain size', '~1 mm, ~10¹¹ atoms'], ['Remove B₀', hard ? 'hard magnet keeps its magnetisation' : 'soft iron loses it'], ['Heat', 'ferromagnet → paramagnet']]} /></>
  }

  const cam: V3 = kind === 'filings' ? [0, 8, 5.5] : kind === 'dipoles' ? [0, 0, 9] : kind === 'needle' ? [0, 0.5, 7] : kind === 'domains' ? [0, -0.5, 7.5] : kind === 'levitate' ? [0, 2.2, 7] : kind === 'analogy' ? [0.2, 0.4, 10.5] : kind === 'cut' || kind === 'magnetisation' ? [0, 1, 7] : [0, 1.5, 13]
  return <div className="explore-grid phys">
    <div className="canvas-wrap">
      <Canvas key={kind + sub} camera={{ position: cam, fov: 45 }} dpr={[1, 2]}>
        <color attach="background" args={['#05070d']} />
        <ambientLight intensity={0.6} /><directionalLight position={[5, 8, 6]} intensity={1.5} /><directionalLight position={[-6, -3, -4]} intensity={0.4} />
        <OrbitControls makeDefault minDistance={2} maxDistance={40} />
        {scene}
      </Canvas>
    </div>
    <aside className="card info physics">
      <small className="muted">NCERT Physics XII · Ch. 5 Magnetism and Matter · {fig}</small>
      <h3>🧲 {title}</h3>
      <p>{intro}</p>
      {panel}
      {practice && <Practice key={kind + sub} make={practice} />}
      <div className="row gap wrap" style={{ marginTop: 10 }}><button className="primary" onClick={() => nav.go('quiz', { topic: 'Magnetism and matter', focus: title })}>✍️ Quiz me on this</button></div>
    </aside>
  </div>
}
