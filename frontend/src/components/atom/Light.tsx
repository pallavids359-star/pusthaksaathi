// Unit 2 Structure of Atom — light and atoms: EM wave (Fig 2.6/2.7), black body (Fig 2.8),
// photoelectric effect (Fig 2.9), emission/absorption spectra (Fig 2.10), Bohr model & H transitions (Fig 2.11).
import { useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { Html } from '@react-three/drei'
import * as THREE from 'three'

export const H = 6.626e-34, C = 3.0e8, KB = 1.380649e-23, EV = 1.602e-19, NA = 6.022e23, RH_CM = 109677
const tag = (p: [number, number, number], t: string, cls = '') => <Html position={p} center zIndexRange={[20, 0]}><div className={`tag ${cls}`}>{t}</div></Html>

/** Approximate colour of visible light (nm). */
export function nmColor(nm: number): THREE.Color {
  let r = 0, g = 0, b = 0
  if (nm >= 380 && nm < 440) { r = -(nm - 440) / 60; b = 1 } else if (nm < 490) { g = (nm - 440) / 50; b = 1 } else if (nm < 510) { g = 1; b = -(nm - 510) / 20 }
  else if (nm < 580) { r = (nm - 510) / 70; g = 1 } else if (nm < 645) { r = 1; g = -(nm - 645) / 65 } else if (nm <= 750) { r = 1 }
  const f = nm < 420 ? 0.35 + 0.65 * (nm - 380) / 40 : nm > 700 ? 0.35 + 0.65 * (750 - nm) / 50 : 1
  return new THREE.Color(r * f, g * f, b * f)
}
export function region(lambda: number) {
  if (lambda < 1e-11) return 'γ-rays'
  if (lambda < 1e-8) return 'X-rays'
  if (lambda < 4e-7) return 'Ultraviolet'
  if (lambda <= 7.5e-7) return 'Visible light'
  if (lambda < 1e-3) return 'Infrared'
  if (lambda < 0.3) return 'Microwave'
  if (lambda < 10) return 'Radio waves (FM)'
  if (lambda < 1000) return 'Radio waves (AM)'
  return 'Long radio waves'
}

// =========================================================== EM WAVE (Fig 2.6)
export function EMWave({ lambda }: { lambda: number }) {
  const N = 140, L = 9
  const eLine = useMemo(() => new THREE.BufferGeometry().setFromPoints(Array.from({ length: N }, () => new THREE.Vector3())), [])
  const bLine = useMemo(() => new THREE.BufferGeometry().setFromPoints(Array.from({ length: N }, () => new THREE.Vector3())), [])
  const arrows = useRef<THREE.Group>(null), t = useRef(0)
  const nm = lambda * 1e9
  const col = nm >= 380 && nm <= 750 ? nmColor(nm) : new THREE.Color('#ef4444')
  const eMat = useMemo(() => new THREE.LineBasicMaterial({ color: col }), [col.getHex()])
  const bMat = useMemo(() => new THREE.LineBasicMaterial({ color: '#38bdf8' }), [])
  const eObj = useMemo(() => new THREE.Line(eLine, eMat), [eLine, eMat]), bObj = useMemo(() => new THREE.Line(bLine, bMat), [bLine, bMat])
  useFrame((_, dt) => {
    t.current += Math.min(dt, 0.05)
    const k = (2 * Math.PI) / 2.2
    const pe = eLine.attributes.position as THREE.BufferAttribute, pb = bLine.attributes.position as THREE.BufferAttribute
    for (let i = 0; i < N; i++) {
      const x = -L / 2 + (i / (N - 1)) * L, ph = k * x - t.current * 3
      pe.setXYZ(i, x, 1.3 * Math.sin(ph), 0); pb.setXYZ(i, x, 0, 1.3 * Math.sin(ph))
    }
    pe.needsUpdate = true; pb.needsUpdate = true
    arrows.current?.children.forEach((c, i) => {
      const x = -L / 2 + (i / 23) * L, v = 1.3 * Math.sin(k * x - t.current * 3)
      const [e, b] = c.children as THREE.Mesh[]
      e.scale.set(1, Math.max(Math.abs(v), 0.001), 1); e.position.set(x, v / 2, 0)
      b.scale.set(1, Math.max(Math.abs(v), 0.001), 1); b.position.set(x, 0, v / 2)
    })
  })
  return <group>
    <ambientLight intensity={0.8} />
    <primitive object={eObj} /><primitive object={bObj} />
    <group ref={arrows}>{Array.from({ length: 24 }, (_, i) => <group key={i}>
      <mesh><boxGeometry args={[0.02, 1, 0.02]} /><meshBasicMaterial color={col} transparent opacity={0.6} /></mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]}><boxGeometry args={[0.02, 1, 0.02]} /><meshBasicMaterial color="#38bdf8" transparent opacity={0.6} /></mesh>
    </group>)}</group>
    <mesh rotation={[0, 0, -Math.PI / 2]} position={[L / 2 + 0.3, 0, 0]}><coneGeometry args={[0.12, 0.35, 16]} /><meshBasicMaterial color="#e2e8f0" /></mesh>
    <mesh position={[0, 0, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.01, 0.01, L, 6]} /><meshBasicMaterial color="#e2e8f0" /></mesh>
    <mesh position={[0, 0, 0]}><planeGeometry args={[L, 2.8]} /><meshBasicMaterial color="#ef4444" transparent opacity={0.05} side={THREE.DoubleSide} depthWrite={false} /></mesh>
    <mesh rotation={[Math.PI / 2, 0, 0]}><planeGeometry args={[L, 2.8]} /><meshBasicMaterial color="#38bdf8" transparent opacity={0.05} side={THREE.DoubleSide} depthWrite={false} /></mesh>
    {tag([-3.2, 1.75, 0], 'Electric field component')}{tag([-3.0, -0.3, 1.8], 'Magnetic field component')}
    {tag([L / 2 + 0.4, 0.45, 0], 'Direction of propagation →')}
    {tag([0, -2.0, 0], 'E ⟂ B ⟂ direction · same wavelength, frequency, speed and amplitude', 'small')}
  </group>
}

// =========================================================== BLACK BODY (Fig 2.8)
export function planck(lambdaM: number, T: number) {
  return (2 * H * C * C) / lambdaM ** 5 / (Math.exp((H * C) / (lambdaM * KB * T)) - 1)
}
export function tempColor(T: number) {
  // rough black-body colour: dull red → orange → white → bluish
  const t = THREE.MathUtils.clamp((T - 800) / 9000, 0, 1)
  const stops = [new THREE.Color('#2b0000'), new THREE.Color('#ff3300'), new THREE.Color('#ffae42'), new THREE.Color('#fff5e6'), new THREE.Color('#cfe0ff')]
  const x = t * (stops.length - 1), i = Math.min(stops.length - 2, Math.floor(x))
  return stops[i].clone().lerp(stops[i + 1], x - i)
}
export function BlackBody({ T }: { T: number }) {
  const ray = useMemo(() => {
    // a ray entering the hole bounces around the cavity (Fig. 2.8a)
    const pts: THREE.Vector3[] = [new THREE.Vector3(-3.2, 0.9, 0), new THREE.Vector3(-1.75, 0.35, 0)]
    let p = new THREE.Vector2(-1.75, 0.35), d = new THREE.Vector2(1, -0.38).normalize()
    for (let i = 0; i < 7; i++) {
      const b = 2 * p.dot(d), c = p.lengthSq() - 1.8 * 1.8, tt = (-b + Math.sqrt(b * b - 4 * c)) / 2
      p = p.clone().addScaledVector(d, tt); pts.push(new THREE.Vector3(p.x, p.y, 0))
      const n = p.clone().normalize(); d = d.clone().sub(n.multiplyScalar(2 * d.dot(p.clone().normalize()))).rotateAround(new THREE.Vector2(), 0.35)
    }
    return new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0)
  }, [])
  const glow = tempColor(T)
  return <group>
    <ambientLight intensity={0.5} /><pointLight position={[0, 0, 0]} color={glow} intensity={THREE.MathUtils.clamp((T - 700) / 600, 0, 8)} distance={10} />
    <mesh><sphereGeometry args={[1.85, 48, 32, 0.3, Math.PI * 2 - 0.6]} />
      <meshStandardMaterial color="#1f2937" emissive={glow} emissiveIntensity={THREE.MathUtils.clamp((T - 700) / 1800, 0, 1.2)} side={THREE.DoubleSide}
        roughness={0.9} transparent opacity={0.55} depthWrite={false} /></mesh>
    <mesh><tubeGeometry args={[ray, 200, 0.025, 6, false]} /><meshBasicMaterial color="#fde047" /></mesh>
    {tag([-2.2, 1.6, 0], 'Tiny hole: any ray that enters is absorbed')}
    {tag([0, -2.3, 0], `Black body at ${T.toFixed(0)} K`, 'on')}
  </group>
}

// =========================================================== PHOTOELECTRIC EFFECT (Fig 2.9)
export function Photoelectric({ nu, W0, intensity }: { nu: number; W0: number; intensity: number }) {
  const photonEV = (H * nu) / EV
  const ke = photonEV - W0
  const N = 40
  const e = useRef<THREE.InstancedMesh>(null)
  const st = useRef(Array.from({ length: N }, () => ({ x: -1.6, y: 0, z: 0, v: 0, alive: false })))
  const spawn = useRef(0), m4 = useMemo(() => new THREE.Matrix4(), [])
  const nm = (C / nu) * 1e9
  const col = nm >= 380 && nm <= 750 ? nmColor(nm) : nm < 380 ? new THREE.Color('#a78bfa') : new THREE.Color('#7f1d1d')
  useFrame((_, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05)
    if (ke > 0) {
      spawn.current += dt * intensity * 0.25
      while (spawn.current > 1) {
        spawn.current--
        const s = st.current.find(q => !q.alive)
        if (s) Object.assign(s, { x: -1.55, y: (Math.random() - 0.5) * 1.0, z: (Math.random() - 0.5) * 0.6, v: 0.8 + 2.2 * Math.sqrt(ke * Math.random()), alive: true })
      }
    }
    st.current.forEach((s, i) => {
      if (s.alive) { s.x += s.v * dt; if (s.x > 1.5) s.alive = false }
      if (s.alive) m4.makeTranslation(s.x, s.y, s.z); else m4.makeScale(0, 0, 0)
      e.current?.setMatrixAt(i, m4)
    })
    if (e.current) e.current.instanceMatrix.needsUpdate = true
  })
  const beamLen = 2.6
  return <group>
    <ambientLight intensity={0.6} /><directionalLight position={[3, 5, 6]} intensity={1.1} />
    <mesh rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[1.05, 1.05, 3.8, 40, 1, true]} /><meshPhysicalMaterial color="#cfe8ff" transparent opacity={0.13} side={THREE.DoubleSide} depthWrite={false} /></mesh>
    <mesh position={[-1.75, 0, 0]}><boxGeometry args={[0.15, 1.5, 1.0]} /><meshStandardMaterial color="#d1d5db" metalness={0.6} roughness={0.3} emissive="#334155" emissiveIntensity={0.4} /></mesh>
    <mesh position={[1.75, 0, 0]}><boxGeometry args={[0.15, 1.5, 1.0]} /><meshStandardMaterial color="#64748b" metalness={0.6} roughness={0.4} /></mesh>
    {tag([-1.75, -1.25, 0], 'Metal surface')}{tag([1.75, -1.25, 0], 'Detector')}{tag([0, 1.35, 0], 'Vacuum chamber', 'small')}
    <Beam from={[-3.9, 2.6, 0.4]} to={[-1.68, 0.1, 0]} color={col} opacity={0.15 + 0.5 * intensity / 10} />
    {tag([-3.9, 2.95, 0.4], `Light: ν = ${(nu / 1e14).toFixed(2)} × 10¹⁴ Hz`)}
    <instancedMesh ref={e} args={[undefined, undefined, N]}><sphereGeometry args={[0.06, 10, 8]} /><meshStandardMaterial color="#60a5fa" emissive="#3b82f6" emissiveIntensity={1.4} /></instancedMesh>
    {ke <= 0 && tag([0, 0, 0], 'No electrons: ν is below the threshold ν₀', 'on')}
  </group>
}

function Beam({ from, to, color, opacity }: { from: [number, number, number]; to: [number, number, number]; color: THREE.Color; opacity: number }) {
  const a = new THREE.Vector3(...from), b = new THREE.Vector3(...to), d = b.clone().sub(a)
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize())
  return <mesh position={a.clone().lerp(b, 0.5)} quaternion={q}>
    <cylinderGeometry args={[0.32, 0.1, d.length(), 24, 1, true]} />
    <meshBasicMaterial color={color} transparent opacity={opacity} side={THREE.DoubleSide} depthWrite={false} /></mesh>
}

// =========================================================== SPECTRA (Fig 2.10)
export const BALMER = [3, 4, 5, 6].map(n => ({ n, nm: 1e7 / (RH_CM * (1 / 4 - 1 / (n * n))) }))
export function Spectra({ mode }: { mode: 'emission' | 'absorption' }) {
  const screenX = 3.2
  const lines = BALMER.map(b => ({ ...b, y: THREE.MathUtils.mapLinear(b.nm, 400, 700, -1.0, 1.0) }))
  const cont = useMemo(() => {
    const g = new THREE.PlaneGeometry(0.05, 2.2, 1, 60), pos = g.attributes.position, col = new Float32Array(pos.count * 3)
    for (let i = 0; i < pos.count; i++) { const nm = THREE.MathUtils.mapLinear(pos.getY(i), -1.1, 1.1, 390, 720); const c = nmColor(nm); col.set([c.r, c.g, c.b], i * 3) }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); return g
  }, [])
  return <group>
    <ambientLight intensity={0.6} /><directionalLight position={[2, 4, 6]} intensity={1} />
    {mode === 'emission'
      ? <><mesh position={[-3.4, 0, 0]}><sphereGeometry args={[0.45, 24, 16]} /><meshStandardMaterial color="#f0abfc" emissive="#d946ef" emissiveIntensity={1.5} transparent opacity={0.85} /></mesh>
          {tag([-3.4, 0.8, 0], 'Excited hydrogen (electric discharge)')}</>
      : <><mesh position={[-4.2, 0, 0]}><boxGeometry args={[0.6, 0.6, 0.6]} /><meshStandardMaterial color="#e5e7eb" emissive="#ffffff" emissiveIntensity={0.8} /></mesh>
          {tag([-4.2, 0.7, 0], 'White light source')}
          <mesh position={[-2.9, 0, 0]}><sphereGeometry args={[0.38, 24, 16]} /><meshStandardMaterial color="#93c5fd" transparent opacity={0.5} /></mesh>
          {tag([-2.9, -0.7, 0], 'Absorbing sample (H atoms)', 'small')}</>}
    <mesh position={[-1.9, 0, 0]}><boxGeometry args={[0.05, 1.2, 1.0]} /><meshStandardMaterial color="#334155" /></mesh>
    {tag([-1.9, 0.85, 0], 'Slit', 'small')}
    <mesh position={[-0.6, 0, 0]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.75, 0.75, 1.1, 3]} />
      <meshPhysicalMaterial color="#e0f2fe" transparent opacity={0.4} roughness={0.05} transmission={0.5} /></mesh>
    {tag([-0.6, -0.95, 0], 'Prism')}
    <mesh position={[-1.25, 0, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.03, 0.03, 1.4, 6]} /><meshBasicMaterial color="#f8fafc" /></mesh>
    {(mode === 'emission' ? lines : lines.concat([{ n: 0, nm: 550, y: 0 }])).map((l, i) => {
      const end = new THREE.Vector3(screenX, l.y, 0), start = new THREE.Vector3(-0.3, 0, 0)
      const mid = start.clone().lerp(end, 0.5), d = end.clone().sub(start)
      return mode === 'emission' || i === 0 ? <mesh key={i} position={mid} quaternion={new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), d.clone().normalize())}>
        <boxGeometry args={[d.length(), mode === 'emission' ? 0.02 : 2.0, 0.02]} />
        <meshBasicMaterial color={mode === 'emission' ? nmColor(l.nm) : '#ffffff'} transparent opacity={mode === 'emission' ? 0.7 : 0.08} /></mesh> : null
    })}
    <mesh position={[screenX + 0.05, 0, 0]} rotation={[0, -Math.PI / 2, 0]}><planeGeometry args={[1.2, 2.6]} /><meshStandardMaterial color="#0b1020" side={THREE.DoubleSide} /></mesh>
    {mode === 'absorption' && <mesh position={[screenX, 0, 0]} rotation={[0, -Math.PI / 2, 0]} geometry={cont} scale={[18, 1, 1]}><meshBasicMaterial vertexColors side={THREE.DoubleSide} /></mesh>}
    {lines.map((l, i) => <group key={i}>
      <mesh position={[screenX - 0.01, l.y, 0]}><boxGeometry args={[0.02, 0.035, 0.9]} /><meshBasicMaterial color={mode === 'emission' ? nmColor(l.nm) : '#000000'} /></mesh>
      {tag([screenX + 0.9, l.y, 0], `${l.nm.toFixed(0)} nm (n=${l.n}→2)`, 'small')}
    </group>)}
    {tag([screenX, 1.55, 0], mode === 'emission' ? 'Film: bright lines (line spectrum)' : 'Film: dark lines in a continuous spectrum')}
  </group>
}

// =========================================================== BOHR MODEL + TRANSITIONS (Fig 2.11)
export const SERIES = ['', 'Lyman', 'Balmer', 'Paschen', 'Brackett', 'Pfund']
export const bohrE = (n: number, Z = 1) => -2.18e-18 * Z * Z / (n * n)
export const orbitR = (n: number) => 0.16 * n * n
export function transition(ni: number, nf: number) {
  const dE = bohrE(nf) - bohrE(ni)                                // J (negative = emitted)
  const nu = Math.abs(dE) / H, lambda = C / nu
  const series = SERIES[Math.min(ni, nf)] ?? ''
  return { dE, nu, lambda, series, region: region(lambda), wn: RH_CM * Math.abs(1 / (nf * nf) - 1 / (ni * ni)) }
}

export function BohrAtom({ ni, nf, play }: { ni: number; nf: number; play: number }) {
  const el = useRef<THREE.Mesh>(null), photon = useRef<THREE.Group>(null)
  const t = useRef(0), [phase, setPhase] = useState(0)
  const tr = transition(ni, nf)
  const col = tr.lambda * 1e9 >= 380 && tr.lambda * 1e9 <= 750 ? nmColor(tr.lambda * 1e9) : tr.lambda < 3.8e-7 ? new THREE.Color('#c084fc') : new THREE.Color('#f87171')
  const wave = useMemo(() => {
    const pts: THREE.Vector3[] = []; for (let i = 0; i <= 80; i++) pts.push(new THREE.Vector3(i / 80 * 1.6, 0.12 * Math.sin(i / 80 * Math.PI * 8), 0))
    return new THREE.CatmullRomCurve3(pts)
  }, [])
  useFrame((_, dt) => {
    t.current += Math.min(dt, 0.05)
    const cyc = 4.5, u = (t.current % cyc) / cyc
    // stay on ni, jump to nf, stay, then reset
    const n = u < 0.35 ? ni : nf
    const ang = t.current * (2.2 / Math.sqrt(n))
    const r = u < 0.35 ? orbitR(ni) : u < 0.45 ? THREE.MathUtils.lerp(orbitR(ni), orbitR(nf), (u - 0.35) / 0.1) : orbitR(nf)
    el.current?.position.set(Math.cos(ang) * r, Math.sin(ang) * r, 0)
    if (photon.current) {
      const emitted = ni > nf
      const show = u > 0.35 && u < 0.95
      photon.current.visible = show
      const k = (u - 0.35) / 0.6
      const d = emitted ? orbitR(nf) + k * 5 : orbitR(ni) + (1 - k) * 5
      photon.current.position.set(d * 0.8, d * 0.6, 0)
    }
    const ph = u < 0.35 ? 0 : 1
    if (ph !== phase) setPhase(ph)
  })
  return <group key={play}>
    <ambientLight intensity={0.7} /><pointLight position={[0, 0, 2]} intensity={2} color="#fca5a5" />
    <mesh><sphereGeometry args={[0.09, 20, 16]} /><meshStandardMaterial color="#ef4444" emissive="#b91c1c" emissiveIntensity={1} /></mesh>
    {[1, 2, 3, 4, 5, 6].map(n => <group key={n}>
      <mesh><torusGeometry args={[orbitR(n), n === ni || n === nf ? 0.016 : 0.008, 8, 128]} /><meshBasicMaterial color={n === ni ? '#fbbf24' : n === nf ? '#34d399' : '#475569'} /></mesh>
      {tag([orbitR(n) * 0.71, -orbitR(n) * 0.71, 0], `n=${n}`, 'small')}
    </group>)}
    <mesh ref={el}><sphereGeometry args={[0.1, 16, 12]} /><meshStandardMaterial color="#60a5fa" emissive="#2563eb" emissiveIntensity={1.4} /></mesh>
    <group ref={photon} rotation={[0, 0, Math.atan2(0.6, 0.8)]}>
      <mesh><tubeGeometry args={[wave, 80, 0.03, 6, false]} /><meshBasicMaterial color={col} /></mesh>
    </group>
    {tag([0, orbitR(6) + 0.5, 0], `${ni > nf ? 'Emission' : 'Absorption'}: n = ${ni} → ${nf} · ${tr.series} series · λ = ${(tr.lambda * 1e9).toFixed(1)} nm`, 'on')}
  </group>
}
