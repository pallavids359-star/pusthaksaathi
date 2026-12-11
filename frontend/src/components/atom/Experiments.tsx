// NCERT Chemistry XI, Unit 2 Structure of Atom — the discovery experiments as live 3D:
// cathode ray tube (Fig 2.1), Thomson e/m apparatus (Fig 2.2), Millikan oil drop (Fig 2.3),
// Thomson model (Fig 2.4), Rutherford scattering (Fig 2.5). Real constants are used for the readouts.
import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { Html } from '@react-three/drei'
import * as THREE from 'three'

export const E_CHARGE = 1.602176e-19, M_E = 9.1094e-31, E_OVER_M = 1.758820e11
const tag = (p: [number, number, number], t: string, cls = '') => <Html position={p} center zIndexRange={[20, 0]}><div className={`tag ${cls}`}>{t}</div></Html>

function Glass({ len, r, x = 0 }: { len: number; r: number; x?: number }) {
  return <group position={[x, 0, 0]}>
    <mesh rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[r, r, len, 48, 1, true]} />
      <meshPhysicalMaterial color="#cfe8ff" transparent opacity={0.13} roughness={0.05} side={THREE.DoubleSide} depthWrite={false} /></mesh>
    {[-1, 1].map(s => <mesh key={s} position={[s * len / 2, 0, 0]}><sphereGeometry args={[r, 32, 16, 0, Math.PI * 2, 0, Math.PI]} />
      <meshPhysicalMaterial color="#cfe8ff" transparent opacity={0.1} side={THREE.DoubleSide} depthWrite={false} /></mesh>)}
  </group>
}

// =========================================================== CATHODE RAY TUBE + e/m (Fig 2.1, 2.2)
export type CrtMode = 'a' | 'b' | 'em'
export type CrtState = { mode: CrtMode; V: number; E: number; B: number }
/** Deflection on the screen (m) of an electron accelerated through V volts (Thomson's set-up). */
export function crtDeflection(V: number, E: number, B: number) {
  const v = Math.sqrt(2 * E_OVER_M * V)          // speed after the anode
  const L = 0.05, D = 0.2                        // plate length, plates→screen distance (m)
  const a = E_OVER_M * (E - v * B)               // + = towards the + plate (up)
  const t = L / v
  return { v, y: 0.5 * a * t * t + a * t * (D / v) }
}

export function CathodeTube({ s }: { s: CrtState }) {
  const N = 60
  const pts = useRef<THREE.InstancedMesh>(null)
  const phase = useRef(0)
  const m4 = useMemo(() => new THREE.Matrix4(), [])
  const { y } = crtDeflection(s.V, s.mode === 'em' ? s.E : 0, s.mode === 'em' ? s.B : 0)
  const yScreen = THREE.MathUtils.clamp(y / 0.04, -1, 1) * 0.85        // screen half-height 4 cm → 0.85 units
  const xC = -4.2, xA = -1.6, xP0 = -0.6, xP1 = 0.8, xS = 4.15
  // path of an electron: straight to the plates, curves inside them, straight to the screen
  const path = (u: number) => {
    const x = xC + (xS - xC) * u
    if (s.mode === 'a' && x > xA) return null
    if (x <= xP0) return new THREE.Vector3(x, 0, 0)
    const fullDefl = yScreen
    const k = fullDefl / ((xP1 - xP0) / 2 + (xS - xP1))
    if (x <= xP1) { const d = x - xP0; return new THREE.Vector3(x, k * d * d / (2 * (xP1 - xP0)), 0) }
    const yP1 = k * (xP1 - xP0) / 2
    return new THREE.Vector3(x, yP1 + k * (x - xP1), 0)
  }
  useFrame((_, dt) => {
    phase.current = (phase.current + Math.min(dt, 0.05) * (0.25 + s.V / 8000)) % 1
    if (!pts.current) return
    for (let i = 0; i < N; i++) {
      const u = (i / N + phase.current) % 1
      const p = path(u)
      if (p) m4.makeTranslation(p.x, p.y, (Math.sin(i * 7.3) * 0.08)); else m4.makeScale(0, 0, 0)
      pts.current.setMatrixAt(i, m4)
    }
    pts.current.instanceMatrix.needsUpdate = true
  })
  const spot = s.mode !== 'a'
  return <group>
    <ambientLight intensity={0.6} /><directionalLight position={[3, 5, 6]} intensity={1.2} />
    <Glass len={8.4} r={1.05} />
    {/* cathode (−) and anode (+) */}
    <mesh position={[xC, 0, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.55, 0.55, 0.08, 32]} /><meshStandardMaterial color="#64748b" metalness={0.8} roughness={0.3} /></mesh>
    <mesh position={[xA, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
      <ringGeometry args={[s.mode === 'a' ? 0 : 0.12, 0.7, 40]} /><meshStandardMaterial color="#b45309" metalness={0.7} roughness={0.3} side={THREE.DoubleSide} /></mesh>
    {tag([xC, 0.95, 0], 'Cathode (−)')}{tag([xA, 1.0, 0], s.mode === 'a' ? 'Anode (+)' : 'Anode (+) with a hole')}
    {/* phosphorescent ZnS coating at the end */}
    {spot && <mesh position={[xS, 0, 0]} rotation={[0, -Math.PI / 2, 0]}><circleGeometry args={[1.0, 48]} />
      <meshStandardMaterial color="#14532d" emissive="#166534" emissiveIntensity={0.3} side={THREE.DoubleSide} /></mesh>}
    {spot && <mesh position={[xS - 0.02, yScreen, 0]}><sphereGeometry args={[0.1, 20, 16]} /><meshStandardMaterial color="#bbf7d0" emissive="#4ade80" emissiveIntensity={2.5} /></mesh>}
    {spot && tag([xS, -1.3, 0], s.mode === 'em' ? 'Fluorescent screen' : 'ZnS coating (bright spot)')}
    {/* electric plates and magnet (Fig. 2.2) */}
    {s.mode === 'em' && <>
      <mesh position={[(xP0 + xP1) / 2, 0.55, 0]}><boxGeometry args={[xP1 - xP0, 0.05, 0.8]} /><meshStandardMaterial color="#3b82f6" emissive="#1d4ed8" emissiveIntensity={s.E > 0 ? 0.6 : 0} /></mesh>
      <mesh position={[(xP0 + xP1) / 2, -0.55, 0]}><boxGeometry args={[xP1 - xP0, 0.05, 0.8]} /><meshStandardMaterial color="#f59e0b" emissive="#b45309" emissiveIntensity={s.E > 0 ? 0.6 : 0} /></mesh>
      {tag([(xP0 + xP1) / 2, 0.85, 0], '+ plate')}{tag([(xP0 + xP1) / 2, -0.85, 0], '− plate')}
      {/* magnet poles in front and behind the tube */}
      {[-1, 1].map(sg => <mesh key={sg} position={[(xP0 + xP1) / 2, 0, sg * 1.35]}><boxGeometry args={[1.2, 1.0, 0.4]} />
        <meshStandardMaterial color={sg > 0 ? '#ef4444' : '#64748b'} transparent opacity={s.B > 0 ? 0.95 : 0.3} /></mesh>)}
      {tag([(xP0 + xP1) / 2, 0, 1.75], 'N')}{tag([(xP0 + xP1) / 2, 0, -1.75], 'S')}
      {[['A', 0.85], ['B', 0], ['C', -0.85]].map(([l, yy]) => <group key={l as string}>
        <mesh position={[xS - 0.01, yy as number, 0]}><ringGeometry args={[0.04, 0.07, 16]} /><meshBasicMaterial color="#fde68a" side={THREE.DoubleSide} /></mesh>
        {tag([xS + 0.35, yy as number, 0], l as string, 'small')}</group>)}
    </>}
    <instancedMesh ref={pts} args={[undefined, undefined, N]}>
      <sphereGeometry args={[0.045, 8, 6]} /><meshStandardMaterial color="#60a5fa" emissive="#3b82f6" emissiveIntensity={1.5} />
    </instancedMesh>
    {tag([0, -1.45, 0], `${(s.V / 1000).toFixed(1)} kV across the electrodes · gas at very low pressure`, 'small')}
  </group>
}

// =========================================================== MILLIKAN OIL DROP (Fig 2.3)
export const OIL = { r: 1.0e-6, rho: 886, d: 0.01, eta: 1.8e-5 }
export const dropMass = () => (4 / 3) * Math.PI * OIL.r ** 3 * OIL.rho
/** Terminal velocity (m/s, + = downwards) of a drop carrying n electrons for plate voltage V. */
export function dropVelocity(n: number, V: number) {
  const mg = dropMass() * 9.81, qE = n * E_CHARGE * (V / OIL.d)
  return (mg - qE) / (6 * Math.PI * OIL.eta * OIL.r)
}

export function Millikan({ V, n, xray }: { V: number; n: number; xray: boolean }) {
  const drops = useMemo(() => Array.from({ length: 22 }, (_, i) => ({ x: (Math.random() - 0.5) * 2.4, z: (Math.random() - 0.5) * 2.4, y: Math.random() * 1.8 - 0.6, k: 1 + (i % 4) })), [])
  const ref = useRef<THREE.InstancedMesh>(null), tracked = useRef<THREE.Mesh>(null), ty = useRef(0.3)
  const m4 = useMemo(() => new THREE.Matrix4(), [])
  useFrame((_, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05)
    // the drop we watch: scale real terminal velocity (≈ 0.1 mm/s) up for visibility
    const v = dropVelocity(n, V)
    ty.current -= v * 4000 * dt
    if (ty.current < -1.1) ty.current = 1.2
    if (ty.current > 1.25) ty.current = -1.05
    tracked.current?.position.set(0.2, ty.current, 0.2)
    if (!ref.current) return
    drops.forEach((d, i) => {
      const vv = dropVelocity(d.k, V) * 4000
      d.y -= vv * dt
      if (d.y < -1.1) d.y = 1.2; if (d.y > 1.25) d.y = -1.05
      m4.makeTranslation(d.x, d.y, d.z); ref.current!.setMatrixAt(i, m4)
    })
    ref.current.instanceMatrix.needsUpdate = true
  })
  const still = Math.abs(dropVelocity(n, V)) < 2e-6
  return <group>
    <ambientLight intensity={0.6} /><directionalLight position={[3, 6, 5]} intensity={1.2} />
    {/* chamber and condenser plates */}
    <mesh><cylinderGeometry args={[2.0, 2.0, 3.2, 48, 1, true]} /><meshPhysicalMaterial color="#c4b5fd" transparent opacity={0.12} side={THREE.DoubleSide} depthWrite={false} /></mesh>
    <mesh position={[0, 1.35, 0]}><cylinderGeometry args={[1.7, 1.7, 0.08, 48]} /><meshStandardMaterial color="#a8a29e" metalness={0.7} roughness={0.3} /></mesh>
    <mesh position={[0, -1.35, 0]}><cylinderGeometry args={[1.7, 1.7, 0.08, 48]} /><meshStandardMaterial color="#a8a29e" metalness={0.7} roughness={0.3} /></mesh>
    <mesh position={[0, 1.4, 0]}><cylinderGeometry args={[0.08, 0.08, 0.1, 16]} /><meshBasicMaterial color="#111" /></mesh>
    {tag([0, 1.75, 0], `Charged plate (+) · ${V.toFixed(0)} V`)}{tag([0, -1.75, 0], 'Charged plate (−)')}{tag([0.45, 1.55, 0.6], 'Small hole', 'small')}
    {/* atomiser and telescope */}
    <mesh position={[-2.6, 2.2, 0]} rotation={[0, 0, -0.6]}><coneGeometry args={[0.25, 0.7, 20]} /><meshStandardMaterial color="#94a3b8" /></mesh>
    {tag([-2.9, 2.7, 0], 'Atomiser (oil mist)')}
    <mesh position={[-2.6, 0, 0.6]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.14, 0.2, 1.2, 20]} /><meshStandardMaterial color="#334155" /></mesh>
    {tag([-2.9, -0.45, 0.6], 'Telescope')}
    {xray && <mesh position={[2.6, 0, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.1, 0.1, 2.4, 12]} /><meshBasicMaterial color="#a78bfa" transparent opacity={0.4} /></mesh>}
    {tag([3.0, 0.4, 0], 'X-rays (ionise the air)', 'small')}
    <instancedMesh ref={ref} args={[undefined, undefined, drops.length]}>
      <sphereGeometry args={[0.035, 8, 6]} /><meshStandardMaterial color="#fde68a" emissive="#ca8a04" emissiveIntensity={0.5} />
    </instancedMesh>
    <mesh ref={tracked}><sphereGeometry args={[0.08, 16, 12]} /><meshStandardMaterial color={still ? '#4ade80' : '#facc15'} emissive={still ? '#22c55e' : '#eab308'} emissiveIntensity={1.4} /></mesh>
    {tag([0.75, 0, 0.2], still ? 'stationary drop!' : 'watched drop', still ? 'on' : 'small')}
  </group>
}

// =========================================================== THOMSON MODEL (Fig 2.4)
export function ThomsonAtom() {
  const electrons = useMemo(() => {
    const out: THREE.Vector3[] = []
    for (let i = 0; i < 14; i++) {
      const y = 1 - (i + 0.5) * 2 / 14, r = Math.sqrt(1 - y * y), t = i * 2.4
      out.push(new THREE.Vector3(Math.cos(t) * r, y, Math.sin(t) * r).multiplyScalar(1.35 + (i % 3) * 0.12))
    }
    return out
  }, [])
  const g = useRef<THREE.Group>(null)
  useFrame((_, dt) => { if (g.current) g.current.rotation.y += dt * 0.25 })
  return <group>
    <ambientLight intensity={0.6} /><directionalLight position={[3, 5, 6]} intensity={1.3} /><pointLight position={[0, 0, 0]} color="#fb923c" intensity={2} />
    <group ref={g}>
      <mesh><sphereGeometry args={[1.8, 64, 48]} /><meshPhysicalMaterial color="#fdba74" transparent opacity={0.45} roughness={0.4} depthWrite={false} /></mesh>
      {electrons.map((p, i) => <group key={i} position={p}>
        <mesh><sphereGeometry args={[0.13, 20, 16]} /><meshStandardMaterial color="#2563eb" emissive="#1d4ed8" emissiveIntensity={0.6} /></mesh>
      </group>)}
    </group>
    {tag([0, 2.25, 0], 'Positive sphere (radius ≈ 10⁻¹⁰ m)')}{tag([2.4, -0.4, 0], 'Electron')}
    {tag([0, -2.25, 0], 'Mass spread evenly over the whole atom', 'small')}
  </group>
}

// =========================================================== RUTHERFORD SCATTERING (Fig 2.5)
type Alpha = { p: THREE.Vector3; v: THREE.Vector3; done: boolean }
export function RutherfordSetup({ running, onCount }: { running: boolean; onCount: (c: { straight: number; small: number; back: number }) => void }) {
  const [flashes, setFlashes] = useState<{ p: THREE.Vector3; t: number }[]>([])
  const alphas = useRef<Alpha[]>([])
  const ref = useRef<THREE.InstancedMesh>(null)
  const counts = useRef({ straight: 0, small: 0, back: 0 })
  const spawn = useRef(0), report = useRef(0)
  const m4 = useMemo(() => new THREE.Matrix4(), [])
  const R = 3.6
  useEffect(() => { counts.current = { straight: 0, small: 0, back: 0 }; onCount(counts.current) }, [])
  useFrame((_, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05)
    if (running) {
      spawn.current += dt * 14
      while (spawn.current > 1) { spawn.current--; alphas.current.push({ p: new THREE.Vector3(-4.2, (Math.random() - 0.5) * 0.1, (Math.random() - 0.5) * 0.1), v: new THREE.Vector3(5, 0, 0), done: false }) }
    }
    for (const a of alphas.current) {
      const before = a.p.x
      a.p.addScaledVector(a.v, dt)
      if (before < 0 && a.p.x >= 0 && !a.done) {
        // passing the gold foil: most go straight, some small angles, very few bounce back (rate exaggerated ×200)
        const r = Math.random()
        let ang = r < 0.86 ? (Math.random() - 0.5) * 0.04 : r < 0.985 ? (0.1 + Math.random() * 0.5) * (Math.random() < 0.5 ? -1 : 1) : (2.3 + Math.random() * 0.8) * (Math.random() < 0.5 ? -1 : 1)
        const phi = Math.random() * Math.PI * 2
        a.v.set(Math.cos(ang), Math.sin(ang) * Math.cos(phi) * 0.25, Math.sin(ang) * Math.sin(phi)).normalize().multiplyScalar(5)
        a.done = true
      }
      if (a.done && Math.hypot(a.p.x, a.p.z) >= R) {
        const deg = Math.abs(THREE.MathUtils.radToDeg(Math.atan2(Math.hypot(a.v.y, a.v.z), a.v.x)))
        if (deg < 5) counts.current.straight++; else if (deg < 90) counts.current.small++; else counts.current.back++
        setFlashes(f => [...f.slice(-80), { p: a.p.clone(), t: performance.now() }])
        a.p.set(1e9, 0, 0)
      }
    }
    alphas.current = alphas.current.filter(a => a.p.x < 1e8 && Math.abs(a.p.x) < 20)
    if (ref.current) {
      for (let i = 0; i < 200; i++) {
        const a = alphas.current[i]
        if (a) m4.makeTranslation(a.p); else m4.makeScale(0, 0, 0)
        ref.current.setMatrixAt(i, m4)
      }
      ref.current.instanceMatrix.needsUpdate = true
    }
    report.current += dt
    if (report.current > 0.3) { report.current = 0; onCount({ ...counts.current }) }
  })
  const now = performance.now()
  return <group>
    <ambientLight intensity={0.6} /><directionalLight position={[3, 6, 5]} intensity={1.2} />
    <mesh position={[-4.6, 0, 0]}><boxGeometry args={[0.7, 0.7, 0.7]} /><meshStandardMaterial color="#6b7280" /></mesh>
    {tag([-4.6, 0.7, 0], 'Source of α-particles')}
    <mesh position={[-3.4, 0, 0]}><boxGeometry args={[0.12, 1.4, 1.4]} /><meshStandardMaterial color="#475569" /></mesh>
    {tag([-3.4, -1.0, 0], 'Lead plate (slit)', 'small')}
    <mesh position={[0, 0, 0]} rotation={[0, Math.PI / 2, 0]}><planeGeometry args={[0.9, 0.9]} /><meshStandardMaterial color="#fbbf24" metalness={0.9} roughness={0.25} side={THREE.DoubleSide} /></mesh>
    {tag([0, 0.75, 0], 'Thin gold foil (~100 nm)')}
    <mesh><cylinderGeometry args={[R, R, 1.4, 64, 1, true, 0.35, Math.PI * 2 - 0.7]} /><meshStandardMaterial color="#d1d5db" transparent opacity={0.22} side={THREE.DoubleSide} depthWrite={false} /></mesh>
    {tag([0, -1.0, -R], 'ZnS screen (circular)', 'small')}
    <instancedMesh ref={ref} args={[undefined, undefined, 200]}>
      <sphereGeometry args={[0.05, 8, 6]} /><meshStandardMaterial color="#f472b6" emissive="#db2777" emissiveIntensity={1.2} />
    </instancedMesh>
    {flashes.filter(f => now - f.t < 2500).map((f, i) => <mesh key={i} position={f.p}><sphereGeometry args={[0.07, 8, 6]} />
      <meshBasicMaterial color="#fef9c3" transparent opacity={1 - (now - f.t) / 2500} /></mesh>)}
  </group>
}

/** Fig 2.5(B): α-particles near gold nuclei, deflected by real Coulomb repulsion. */
export function RutherfordAtoms() {
  const nuclei = useMemo(() => { const n: THREE.Vector2[] = []; for (let r = -2; r <= 2; r++) for (let c = 0; c < 3; c++) n.push(new THREE.Vector2(c * 1.2 - 1.2, r * 1.1)); return n }, [])
  const tracks = useMemo(() => {
    // integrate F = k/r² (repulsive) from each nucleus for many impact parameters
    const out: THREE.Vector3[][] = []
    const k = 0.012
    const starts = [-2.25, -1.62, -1.12, -1.02, -0.55, -0.04, 0.03, 0.5, 1.0, 1.13, 1.55, 2.18, 2.22]
    for (const y0 of starts) {
      let p = new THREE.Vector2(-4, y0), v = new THREE.Vector2(3, 0)
      const pts: THREE.Vector3[] = []
      for (let i = 0; i < 1200 && Math.abs(p.x) < 4.5 && Math.abs(p.y) < 3.5; i++) {
        const a = new THREE.Vector2()
        for (const n of nuclei) { const d = p.clone().sub(n), r2 = Math.max(d.lengthSq(), 1e-4); a.addScaledVector(d.normalize(), k / r2) }
        v.addScaledVector(a, 0.005); p = p.clone().addScaledVector(v, 0.005)
        if (i % 6 === 0) pts.push(new THREE.Vector3(p.x, p.y, 0))
      }
      out.push(pts)
    }
    return out
  }, [nuclei])
  const curves = useMemo(() => tracks.filter(t => t.length > 2).map(t => new THREE.CatmullRomCurve3(t)), [tracks])
  return <group>
    <ambientLight intensity={0.7} /><directionalLight position={[2, 4, 6]} intensity={1} />
    {nuclei.map((n, i) => <group key={i} position={[n.x, n.y, 0]}>
      <mesh><sphereGeometry args={[0.42, 32, 24]} /><meshStandardMaterial color="#bae6fd" transparent opacity={0.18} depthWrite={false} /></mesh>
      <mesh><sphereGeometry args={[0.05, 12, 10]} /><meshStandardMaterial color="#0284c7" emissive="#0369a1" emissiveIntensity={0.8} /></mesh>
    </group>)}
    {curves.map((c, i) => <mesh key={i}><tubeGeometry args={[c, 120, 0.018, 6, false]} /><meshBasicMaterial color="#f472b6" /></mesh>)}
    {tag([-3.4, 2.9, 0], 'Beam of α-particles →')}{tag([2.6, 2.9, 0], 'Deflected α-particle')}
    {tag([0, -3.2, 0], 'Tiny dense nucleus at the centre of each mostly-empty gold atom', 'small')}
  </group>
}
