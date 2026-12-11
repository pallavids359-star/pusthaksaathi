// 3D circuit: wires, resistors, cells and a galvanometer on a board, with moving charges,
// heating resistors and a "potential landscape" where height = electric potential.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useFrame, ThreeEvent } from '@react-three/fiber'
import { Html } from '@react-three/drei'
import * as THREE from 'three'
import { CElem, Circuit, Loop, Solution, V3, elemValue, fmt, fraction } from '../physics/circuit'

export type Carrier = 'conventional' | 'electrons'
export type Sel = { kind: 'elem' | 'node'; id: string } | null

type Props = {
  c: Circuit; s: Solution; refs: { I: number; P: number }
  carrier: Carrier; landscape: boolean; labels: boolean; showValues: boolean
  sel: Sel; onSelect: (s: Sel) => void
  loop: Loop | null; deviceColor?: string
}

const v3 = (p: V3) => new THREE.Vector3(...p)
const UP = new THREE.Vector3(0, 1, 0)
const BODY_LEN: Record<string, number> = { R: 1.5, cell: 1.0, galv: 0.8, device: 0.9, wire: 0 }

type Pt = { p: THREE.Vector3; V: number }
/** An element laid out: wire parts before/after the component and the component itself. */
type Laid = { e: CElem; pre: Pt[]; c0: Pt; c1: Pt; post: Pt[]; all: Pt[]; len: number }

function layout(c: Circuit, s: Solution): Laid[] {
  const nodes = new Map(c.nodes.map(n => [n.id, n]))
  return c.elems.map(e => {
    const base = [nodes.get(e.a)!.p, ...(e.via ?? []), nodes.get(e.b)!.p].map(v3)
    const body = e.body ?? Math.floor((base.length - 2) / 2)
    const Va = s.V[e.a] ?? 0, Vb = s.V[e.b] ?? 0
    const s0 = base[body], s1 = base[body + 1]
    const segLen = s0.distanceTo(s1)
    const bl = e.kind === 'wire' ? 0 : Math.min(segLen * (e.kind === 'R' ? 0.72 : 0.6), BODY_LEN[e.kind])
    const mid = s0.clone().lerp(s1, 0.5), dir = s1.clone().sub(s0).normalize()
    const c0 = mid.clone().addScaledVector(dir, -bl / 2), c1 = mid.clone().addScaledVector(dir, bl / 2)
    const pre = base.slice(0, body + 1).map(p => ({ p, V: Va }))
    const post = base.slice(body + 1).map(p => ({ p, V: Vb }))
    const all = [...pre, { p: c0, V: Va }, { p: c1, V: Vb }, ...post]
    let len = 0
    for (let i = 1; i < base.length; i++) len += base[i].distanceTo(base[i - 1])
    return { e, pre, c0: { p: c0, V: Va }, c1: { p: c1, V: Vb }, post, all, len }
  })
}

/** Height of a point: on the board, or lifted to its potential in landscape mode. */
function useLift(c: Circuit, s: Solution, t: number) {
  return useMemo(() => {
    const vs = Object.values(s.V), lo = Math.min(...vs), hi = Math.max(...vs)
    const k = 2.6 / Math.max(hi - lo, 1e-9)
    const off = c.flat ? 0 : -1.3
    const f = (q: Pt) => new THREE.Vector3(q.p.x, THREE.MathUtils.lerp(q.p.y, (q.V - lo) * k + off, t), q.p.z)
    return { f, lo, hi, k, off }
  }, [c, s, t])
}

function Rod({ a, b, r, color, emissive, ei = 0, opacity = 1, onClick }: {
  a: THREE.Vector3; b: THREE.Vector3; r: number; color: string; emissive?: string; ei?: number; opacity?: number
  onClick?: (e: ThreeEvent<MouseEvent>) => void
}) {
  const { pos, quat, len } = useMemo(() => {
    const d = b.clone().sub(a), len = d.length()
    return { pos: a.clone().addScaledVector(d, 0.5), quat: new THREE.Quaternion().setFromUnitVectors(UP, d.normalize()), len }
  }, [a, b])
  if (len < 1e-5) return null
  return <mesh position={pos} quaternion={quat} onClick={onClick}>
    <cylinderGeometry args={[r, r, len, 10]} />
    <meshStandardMaterial color={color} emissive={emissive ?? '#000'} emissiveIntensity={ei} metalness={0.35} roughness={0.45}
      transparent={opacity < 1} opacity={opacity} depthWrite={opacity >= 1} />
  </mesh>
}

function side(a: THREE.Vector3, b: THREE.Vector3) {
  const d = b.clone().sub(a).normalize()
  let n = new THREE.Vector3().crossVectors(d, UP)
  if (n.lengthSq() < 1e-3) n = new THREE.Vector3().crossVectors(d, new THREE.Vector3(0, 0, 1))
  return n.normalize()
}

function polyline(pts: THREE.Vector3[]) {
  const segs: [THREE.Vector3, THREE.Vector3][] = []
  for (let i = 1; i < pts.length; i++) segs.push([pts[i - 1], pts[i]])
  return segs
}

function curLabel(i: number, hide: boolean, signed: boolean) {
  if (hide) return '? A'
  if (Math.abs(i) < 1e-9) return '0 A'
  const x = signed ? i : Math.abs(i), f = fraction(x)
  return f && f.length < 8 ? `${f} A` : fmt(x, 'A')
}

export default function CircuitView({ c, s, refs, carrier, landscape, labels, showValues, sel, onSelect, loop }: Props) {
  // animate the landscape in small steps so geometry is rebuilt only a few times
  const [t, setT] = useState(0)
  const tRef = useRef(0)
  useFrame((_, dt) => {
    const goal = landscape ? 1 : 0
    if (Math.abs(tRef.current - goal) < 1e-3) return
    tRef.current = THREE.MathUtils.clamp(tRef.current + Math.sign(goal - tRef.current) * dt * 1.6, 0, 1)
    const q = Math.round(tRef.current * 20) / 20
    if (q !== t) setT(q)
  })
  const laid = useMemo(() => layout(c, s), [c, s])
  const lift = useLift(c, s, t)
  const pick = (x: Sel) => (ev: ThreeEvent<MouseEvent>) => { ev.stopPropagation(); onSelect(x) }
  const degree = useMemo(() => {
    const d: Record<string, number> = {}
    for (const e of c.elems) { d[e.a] = (d[e.a] ?? 0) + 1; d[e.b] = (d[e.b] ?? 0) + 1 }
    return d
  }, [c])
  const loopSet = new Set(loop?.elems ?? [])

  return <group>
    <ambientLight intensity={0.55} />
    <directionalLight position={[5, 9, 6]} intensity={1.4} />
    <directionalLight position={[-6, 4, -5]} intensity={0.5} color="#8fb4ff" />
    {c.flat && <Board c={c} />}
    {t > 0 && <Ruler lo={lift.lo} hi={lift.hi} k={lift.k} off={lift.off} t={t} x={Math.min(...c.nodes.map(n => n.p[0])) - 1.1} z={c.flat ? 0 : 0} />}

    {c.boxes?.map((b, i) => {
      const lo = v3(b.from).min(v3(b.to)), hi = v3(b.from).max(v3(b.to))
      const size = hi.clone().sub(lo), ctr = lo.clone().add(hi).multiplyScalar(0.5)
      const op = 0.13 * (1 - t)
      return op > 0.01 && <group key={i} position={[ctr.x, 0.25, ctr.z]}>
        <mesh><boxGeometry args={[size.x, 0.6, Math.max(size.z, 0.6)]} /><meshStandardMaterial color="#38bdf8" transparent opacity={op} depthWrite={false} /></mesh>
        {labels && <Html position={[0, 0.45, -Math.max(size.z, 0.6) / 2]} center><div className="tag small">{b.label}</div></Html>}
      </group>
    })}

    {laid.map(L => {
      const { e } = L
      const I = s.I[e.id] ?? 0
      const isSel = sel?.kind === 'elem' && sel.id === e.id
      const inLoop = loopSet.has(e.id)
      const pre = L.pre.map(lift.f), post = L.post.map(lift.f)
      const c0 = lift.f(L.c0), c1 = lift.f(L.c1)
      const wires = e.kind === 'wire' ? polyline([...pre, ...post]) : [...polyline([...pre, c0]), ...polyline([c1, ...post])]
      const P = I * I * (e.R ?? 0)
      const heat = e.kind === 'R' && showValues ? Math.min(1, Math.pow(P / refs.P, 0.6)) : 0
      const n = side(c0, c1), mid = c0.clone().lerp(c1, 0.5)
      // labels sit either side of the part; further apart when the part runs towards the viewer (labels are wide)
      const across = Math.abs(c1.clone().sub(c0).normalize().z) > 0.7 ? 0.95 : 0.42
      const valuePos = mid.clone().addScaledVector(n, e.kind === 'galv' ? 0.75 : across).add(new THREE.Vector3(0, 0.12, 0))
      const curPos = mid.clone().addScaledVector(n, e.kind === 'galv' ? -0.75 : -across).add(new THREE.Vector3(0, 0.12, 0))
      const click = pick({ kind: 'elem', id: e.id })
      return <group key={e.id}>
        {wires.map(([a, b], i) => <Rod key={i} a={a} b={b} r={0.035} color={isSel ? '#f5b301' : '#b8c2d6'} onClick={click} />)}
        {inLoop && [...polyline([...pre, c0, c1, ...post])].map(([a, b], i) => <Rod key={'l' + i} a={a} b={b} r={0.11} color="#22d3ee" opacity={0.28} />)}
        {e.kind === 'R' && <Zigzag a={c0} b={c1} n={n} heat={heat} internal={!!e.internal} sel={isSel} onClick={click} />}
        {e.kind === 'cell' && <Cell a={c0} b={c1} sel={isSel} onClick={click} labels={labels} />}
        {e.kind === 'galv' && <Galvo a={c0} b={c1} I={I} Iref={refs.I} sel={isSel} onClick={click} />}
        {e.kind === 'device' && <Device a={c0} b={c1} sel={isSel} onClick={click} name={e.name ?? ''} />}
        {showValues && Math.abs(I) > 1e-9 && <Arrow L={L} f={lift.f} I={I} />}
        {labels && e.kind !== 'wire' && (!c.compact || isSel || e.kind === 'cell') && <Html position={valuePos} center zIndexRange={[20, 0]}>
          <div className={`tag ${isSel ? 'on' : ''}`} onClick={() => setTimeout(() => onSelect({ kind: 'elem', id: e.id }))} style={{ cursor: 'pointer' }}>
            {e.kind === 'device' ? e.name : !e.name || e.name.includes(elemValue(e)) ? e.name ?? elemValue(e) : `${e.name}: ${elemValue(e)}`}
          </div>
        </Html>}
        {labels && e.kind !== 'wire' && (e.arrow || showValues) && <Html position={curPos} center zIndexRange={[20, 0]}>
          <div className="tag small cur">{e.arrow ? `${e.arrow} = ` : ''}{curLabel(I, !showValues, !!e.arrow)}</div>
        </Html>}
      </group>
    })}

    <Charges laid={laid} f={lift.f} s={s} Iref={refs.I} carrier={carrier} frozen={!showValues} />

    {c.nodes.filter(nd => nd.label || (degree[nd.id] ?? 0) >= 3).map(nd => {
      const V = s.V[nd.id] ?? 0
      const p = lift.f({ p: v3(nd.p), V })
      const isSel = sel?.kind === 'node' && sel.id === nd.id
      return <group key={nd.id} position={p}>
        <mesh onClick={pick({ kind: 'node', id: nd.id })}>
          <sphereGeometry args={[isSel ? 0.15 : 0.11, 16, 12]} />
          <meshStandardMaterial color={isSel ? '#f5b301' : '#38bdf8'} emissive={isSel ? '#f5b301' : '#0ea5e9'} emissiveIntensity={0.5} />
        </mesh>
        {t > 0 && c.flat && <Rod a={new THREE.Vector3(0, 0, 0)} b={new THREE.Vector3(0, -p.y, 0)} r={0.01} color="#38bdf8" opacity={0.35} />}
        {nd.label && <Html position={[0, 0.32, 0]} center zIndexRange={[20, 0]}>
          <div className="tag nodelabel" onClick={() => setTimeout(() => onSelect({ kind: 'node', id: nd.id }))} style={{ cursor: 'pointer' }}>
            {nd.label}{t > 0.5 && showValues ? ` · ${fmt(V - lift.lo, 'V')}` : ''}
          </div>
        </Html>}
      </group>
    })}

    {loop && <Walker c={c} laid={laid} f={lift.f} loop={loop} lo={lift.lo} showValues={showValues} />}
  </group>
}

function Board({ c }: { c: Circuit }) {
  const xs = c.nodes.map(n => n.p[0]).concat(c.elems.flatMap(e => (e.via ?? []).map(v => v[0])))
  const zs = c.nodes.map(n => n.p[2]).concat(c.elems.flatMap(e => (e.via ?? []).map(v => v[2])))
  const w = Math.max(...xs) - Math.min(...xs) + 2.4, d = Math.max(...zs) - Math.min(...zs) + 2.4
  const cx = (Math.max(...xs) + Math.min(...xs)) / 2, cz = (Math.max(...zs) + Math.min(...zs)) / 2
  return <group position={[cx, -0.06, cz]}>
    <mesh rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[w, d]} /><meshStandardMaterial color="#0d1a2b" roughness={0.9} /></mesh>
    <gridHelper args={[Math.max(w, d), Math.round(Math.max(w, d) * 2), '#1d3550', '#14263b']} position={[0, 0.005, 0]} />
  </group>
}

/** Volt scale shown beside the landscape. */
function Ruler({ lo, hi, k, off, t, x }: { lo: number; hi: number; k: number; off: number; t: number; x: number; z: number }) {
  const span = hi - lo
  const step = [0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10000].find(s => span / s <= 6) ?? 10000
  const ticks: number[] = []
  for (let v = 0; v <= span + 1e-9; v += step) ticks.push(v)
  return <group position={[x, 0, 0]}>
    <Rod a={new THREE.Vector3(0, off * t, 0)} b={new THREE.Vector3(0, (span * k + off) * t, 0)} r={0.02} color="#94a3b8" opacity={t} />
    {t > 0.6 && ticks.map(v => <Html key={v} position={[0, v * k + off, 0]} center zIndexRange={[10, 0]}>
      <div className="tag small">{fmt(v, 'V')}</div></Html>)}
    {t > 0.6 && <Html position={[0, (span * k + off) + 0.45, 0]} center><div className="tag small">potential ↑</div></Html>}
  </group>
}

function Zigzag({ a, b, n, heat, internal, sel, onClick }: { a: THREE.Vector3; b: THREE.Vector3; n: THREE.Vector3; heat: number; internal: boolean; sel: boolean; onClick: (e: ThreeEvent<MouseEvent>) => void }) {
  const pts = useMemo(() => {
    const out = [a]
    const k = 8, amp = 0.16
    for (let i = 1; i < k; i++) out.push(a.clone().lerp(b, i / k).addScaledVector(n, (i % 2 ? 1 : -1) * amp))
    out.push(b)
    return out
  }, [a, b, n])
  const color = sel ? '#f5b301' : internal ? '#a5b4fc' : '#e6c48f'
  const hot = heat > 0.02
  return <group>
    {polyline(pts).map(([p, q], i) => <Rod key={i} a={p} b={q} r={0.05} color={hot ? '#ffd2a8' : color} emissive={hot ? '#ff4d00' : sel ? '#f5b301' : undefined} ei={hot ? heat * 2.2 : sel ? 0.4 : 0} onClick={onClick} />)}
    <Rod a={a} b={b} r={0.2} color="#000" opacity={0.001} onClick={onClick} />
    {hot && <pointLight position={a.clone().lerp(b, 0.5).add(new THREE.Vector3(0, 0.3, 0))} color="#ff6a00" intensity={heat * 3} distance={2.2} />}
  </group>
}

function Cell({ a, b, sel, onClick, labels }: { a: THREE.Vector3; b: THREE.Vector3; sel: boolean; onClick: (e: ThreeEvent<MouseEvent>) => void; labels: boolean }) {
  const m = a.clone().lerp(b, 0.5), d = b.clone().sub(a).normalize()
  const nub = b.clone().addScaledVector(d, 0.06)
  return <group>
    <Rod a={a} b={m} r={0.2} color={sel ? '#f5b301' : '#2b3140'} emissive={sel ? '#f5b301' : undefined} ei={sel ? 0.3 : 0} onClick={onClick} />
    <Rod a={m} b={b} r={0.2} color={sel ? '#f5b301' : '#c2410c'} emissive={sel ? '#f5b301' : undefined} ei={sel ? 0.3 : 0} onClick={onClick} />
    <Rod a={b} b={nub} r={0.08} color="#d1d5db" />
    {labels && <>
      <Html position={b.clone().add(new THREE.Vector3(0, 0.34, 0))} center zIndexRange={[20, 0]}><div className="pm">+</div></Html>
      <Html position={a.clone().add(new THREE.Vector3(0, 0.34, 0))} center zIndexRange={[20, 0]}><div className="pm">−</div></Html>
    </>}
  </group>
}

function Galvo({ a, b, I, Iref, sel, onClick }: { a: THREE.Vector3; b: THREE.Vector3; I: number; Iref: number; sel: boolean; onClick: (e: ThreeEvent<MouseEvent>) => void }) {
  const m = a.clone().lerp(b, 0.5)
  const needle = useRef<THREE.Group>(null)
  const goal = THREE.MathUtils.degToRad(70) * Math.tanh(I / (0.03 * Math.max(Iref, 1e-9)))
  useFrame(() => { if (needle.current) needle.current.rotation.z = THREE.MathUtils.lerp(needle.current.rotation.z, -goal, 0.12) })
  return <group>
    <Rod a={a} b={b} r={0.05} color="#94a3b8" onClick={onClick} />
    <group position={[m.x, m.y + 0.55, m.z]} onClick={onClick}>
      <mesh rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.46, 0.46, 0.08, 40]} />
        <meshStandardMaterial color={sel ? '#f5b301' : '#1e293b'} metalness={0.4} roughness={0.4} /></mesh>
      <mesh position={[0, 0, 0.045]}><circleGeometry args={[0.4, 40]} /><meshStandardMaterial color="#f8fafc" /></mesh>
      {[-60, -30, 0, 30, 60].map(d => <mesh key={d} position={[Math.sin(THREE.MathUtils.degToRad(d)) * 0.33, Math.cos(THREE.MathUtils.degToRad(d)) * 0.33 - 0.1, 0.05]} rotation={[0, 0, -THREE.MathUtils.degToRad(d)]}>
        <boxGeometry args={[0.015, d === 0 ? 0.1 : 0.06, 0.01]} /><meshBasicMaterial color={d === 0 ? '#16a34a' : '#334155'} /></mesh>)}
      <group ref={needle} position={[0, -0.12, 0.06]}>
        <mesh position={[0, 0.2, 0]}><boxGeometry args={[0.025, 0.42, 0.01]} /><meshBasicMaterial color="#dc2626" /></mesh>
      </group>
      <mesh position={[0, -0.12, 0.07]}><circleGeometry args={[0.04, 16]} /><meshBasicMaterial color="#111" /></mesh>
    </group>
    <Rod a={m} b={m.clone().add(new THREE.Vector3(0, 0.12, 0))} r={0.04} color="#475569" />
  </group>
}

function Device({ a, b, sel, onClick, name }: { a: THREE.Vector3; b: THREE.Vector3; sel: boolean; onClick: (e: ThreeEvent<MouseEvent>) => void; name: string }) {
  const m = a.clone().lerp(b, 0.5)
  const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), b.clone().sub(a).normalize())
  const len = a.distanceTo(b)
  return <group position={m} quaternion={quat} onClick={onClick}>
    <mesh><boxGeometry args={[len, 0.34, 0.34]} /><meshStandardMaterial color={sel ? '#f5b301' : '#334155'} metalness={0.3} roughness={0.5} /></mesh>
    {name.startsWith('Diode') && <mesh position={[len * 0.3, 0, 0]}><boxGeometry args={[0.07, 0.35, 0.35]} /><meshStandardMaterial color="#e5e7eb" /></mesh>}
    {name.startsWith('Resistor') && [-0.25, -0.08, 0.1].map(x => <mesh key={x} position={[x * len, 0, 0]}><boxGeometry args={[0.06, 0.35, 0.35]} /><meshStandardMaterial color={x < -0.2 ? '#a16207' : x < 0 ? '#111' : '#dc2626'} /></mesh>)}
  </group>
}

/** Point at arc length d along a polyline. */
function at(pts: THREE.Vector3[], cum: number[], d: number, out: THREE.Vector3) {
  let i = 1
  while (i < cum.length - 1 && cum[i] < d) i++
  const seg = cum[i] - cum[i - 1] || 1
  return out.copy(pts[i - 1]).lerp(pts[i], (d - cum[i - 1]) / seg)
}

function Arrow({ L, f, I }: { L: Laid; f: (q: Pt) => THREE.Vector3; I: number }) {
  // place the arrow on the longest plain-wire stretch, pointing the way conventional current flows
  const { pos, quat } = useMemo(() => {
    const pts = L.all.map(f)
    let best = 0, bi = 0
    for (let i = 1; i < pts.length; i++) {
      if (i === L.pre.length + 1 && L.e.kind !== 'wire') continue          // skip the component itself
      const d = pts[i].distanceTo(pts[i - 1]); if (d > best) { best = d; bi = i }
    }
    if (!bi || best < 0.05) bi = Math.min(L.pre.length + 1, pts.length - 1)   // wires collapsed (landscape): use the component
    if (pts[bi].distanceTo(pts[bi - 1]) < 1e-4) return { pos: null, quat: null }
    const a = pts[bi - 1], b = pts[bi]
    const dir = (I > 0 ? b.clone().sub(a) : a.clone().sub(b)).normalize()
    return { pos: a.clone().lerp(b, 0.5), quat: new THREE.Quaternion().setFromUnitVectors(UP, dir) }
  }, [L, f, I])
  if (!pos || !quat) return null
  return <mesh position={pos} quaternion={quat}><coneGeometry args={[0.1, 0.26, 14]} /><meshStandardMaterial color="#f5b301" emissive="#f5b301" emissiveIntensity={0.5} /></mesh>
}

/** Moving charges: gold = conventional current (+ → −), blue = electrons (opposite). */
function Charges({ laid, f, s, Iref, carrier, frozen }: { laid: Laid[]; f: (q: Pt) => THREE.Vector3; s: Solution; Iref: number; carrier: Carrier; frozen: boolean }) {
  const mesh = useRef<THREE.InstancedMesh>(null)
  const tracks = useMemo(() => laid.map(L => {
    const pts = L.all.map(f), cum = [0]
    for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + pts[i].distanceTo(pts[i - 1]))
    const total = cum[cum.length - 1], n = Math.max(2, Math.floor(total / 0.34))
    const I = s.I[L.e.id] ?? 0
    const sp = Math.abs(I) < 1e-9 || frozen ? 0 : Math.sign(I) * 1.5 * Math.sqrt(Math.min(Math.abs(I) / Iref, 4))
    return { pts, cum, total, n, sp }
  }), [laid, f, s, Iref, frozen])
  const count = tracks.reduce((a, t) => a + t.n, 0)
  const phase = useRef(0)
  const m4 = useMemo(() => new THREE.Matrix4(), []), p = useMemo(() => new THREE.Vector3(), [])
  const color = carrier === 'electrons' ? '#60a5fa' : '#fbbf24'
  useLayoutEffect(() => { if (mesh.current) mesh.current.count = count }, [count])
  useFrame((_, dt) => {
    if (!mesh.current) return
    phase.current += Math.min(dt, 0.05)
    let k = 0
    const dirSign = carrier === 'electrons' ? -1 : 1
    for (const t of tracks) {
      for (let i = 0; i < t.n; i++) {
        let d = (i / t.n) * t.total + dirSign * t.sp * phase.current
        d = ((d % t.total) + t.total) % t.total
        at(t.pts, t.cum, d, p)
        const sc = t.sp === 0 ? 0.55 : 1
        m4.makeScale(sc, sc, sc).setPosition(p)
        mesh.current.setMatrixAt(k++, m4)
      }
    }
    mesh.current.instanceMatrix.needsUpdate = true
  })
  return <instancedMesh ref={mesh} args={[undefined, undefined, Math.max(count, 1)]} key={count}>
    <sphereGeometry args={[0.065, 10, 8]} />
    <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.9} />
  </instancedMesh>
}

/** A marker that walks around a loop, showing the potential as it goes (Kirchhoff's loop rule). */
function Walker({ c, laid, f, loop, lo, showValues }: { c: Circuit; laid: Laid[]; f: (q: Pt) => THREE.Vector3; loop: Loop; lo: number; showValues: boolean }) {
  const ref = useRef<THREE.Group>(null)
  const [V, setV] = useState(0)
  const route = useMemo(() => {
    const pts: Pt[] = []
    let atNode = loop.start
    for (const id of loop.elems) {
      const L = laid.find(l => l.e.id === id)!
      const seq = L.e.a === atNode ? L.all : [...L.all].reverse()
      pts.push(...(pts.length ? seq.slice(1) : seq))
      atNode = L.e.a === atNode ? L.e.b : L.e.a
    }
    const P = pts.map(f), cum = [0]
    for (let i = 1; i < P.length; i++) cum.push(cum[i - 1] + P[i].distanceTo(P[i - 1]))
    return { pts, P, cum, total: cum[cum.length - 1] }
  }, [laid, f, loop])
  const d = useRef(0)
  useEffect(() => { d.current = 0 }, [loop])
  const tmp = useMemo(() => new THREE.Vector3(), [])
  useFrame((_, dt) => {
    if (!ref.current) return
    d.current = (d.current + Math.min(dt, 0.05) * 1.1) % route.total
    at(route.P, route.cum, d.current, tmp)
    ref.current.position.copy(tmp)
    let i = 1
    while (i < route.cum.length - 1 && route.cum[i] < d.current) i++
    const u = (d.current - route.cum[i - 1]) / ((route.cum[i] - route.cum[i - 1]) || 1)
    const v = THREE.MathUtils.lerp(route.pts[i - 1].V, route.pts[i].V, u) - lo
    if (Math.abs(v - V) > 0.005 * Math.max(1, Math.abs(v))) setV(v)
  })
  return <group ref={ref}>
    <mesh><sphereGeometry args={[0.17, 20, 16]} /><meshStandardMaterial color="#22d3ee" emissive="#22d3ee" emissiveIntensity={1} /></mesh>
    <Html position={[0, 0.42, 0]} center zIndexRange={[30, 0]}><div className="tag walker">{showValues ? fmt(V, 'V') : 'V = ?'}</div></Html>
  </group>
}
