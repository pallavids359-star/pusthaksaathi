// Fig. 8.1 carbonyl orbitals and a virtual test-tube bench (Tollens', Fehling's, iodoform, 2,4-DNP, NaHCO₃).
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Html } from '@react-three/drei'
import * as THREE from 'three'
import { SPH, CYL, placeCyl, Fit } from './Chem3D'

// -------------------------------------------------------------------- Fig. 8.1
function Lobe({ from, dir, len = 0.75, w = 0.28, color, opacity = 0.85 }: { from: THREE.Vector3; dir: THREE.Vector3; len?: number; w?: number; color: string; opacity?: number }) {
  const d = dir.clone().normalize()
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), d)
  return <mesh geometry={SPH} position={from.clone().addScaledVector(d, len * 0.72)} quaternion={q} scale={[len, w, w]}>
    <meshStandardMaterial color={color} transparent opacity={opacity} roughness={0.4} depthWrite={opacity > 0.9} />
  </mesh>
}
const dirAt = (deg: number) => new THREE.Vector3(Math.cos(deg * Math.PI / 180), 0, -Math.sin(deg * Math.PI / 180))

/** step 0: sp² and p orbitals · 1: σ bond · 2: π bond · 3: polarised C=O (resonance) */
export function CarbonylOrbitals({ step }: { step: number }) {
  const O = useRef<THREE.Group>(null), pC = useRef<THREE.Group>(null), pO = useRef<THREE.Group>(null), pi = useRef<THREE.Group>(null)
  const st = useRef({ ox: 2.7, p: 1, pi: 0, shift: 0 })
  const C0 = useMemo(() => new THREE.Vector3(0, 0, 0), [])
  useFrame((_, dt) => {
    const s = st.current, k = Math.min(1, dt * 3)
    const T = { ox: step === 0 ? 2.7 : 1.9, p: step <= 1 ? 1 : 0, pi: step >= 2 ? 1 : 0, shift: step >= 3 ? 1 : 0 }
    s.ox += (T.ox - s.ox) * k; s.p += (T.p - s.p) * k; s.pi += (T.pi - s.pi) * k; s.shift += (T.shift - s.shift) * k
    if (O.current) O.current.position.x = s.ox
    for (const g of [pC.current, pO.current]) if (g) { g.visible = s.p > 0.02; g.scale.setScalar(0.4 + 0.6 * s.p); g.traverse(o => { const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial; if (m) m.opacity = 0.85 * s.p }) }
    if (pi.current) {
      pi.current.visible = s.pi > 0.02
      pi.current.position.x = 0.95 + 0.3 * s.shift
      pi.current.scale.set(1 + 0.15 * s.shift, 1, 1)
      pi.current.traverse(o => { const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial; if (m) m.opacity = 0.75 * s.pi })
    }
  })
  return <group rotation={[0.35, -0.5, 0]}>
    <Fit w={7.6} h={4.6} deps="orbital" depth={0} />
    {/* the sp² plane */}
    <mesh position={[0.6, -0.01, 0]}><boxGeometry args={[5.4, 0.02, 4]} /><meshStandardMaterial color="#fde68a" transparent opacity={0.28} side={THREE.DoubleSide} depthWrite={false} /></mesh>
    {/* carbon: three sp² lobes at 120°, p orbital along y */}
    <mesh geometry={SPH} scale={0.32}><meshStandardMaterial color="#6b7280" /></mesh>
    <Html position={[-0.25, -0.45, 0.25]} center><span className="rx-name">C</span></Html>
    <Lobe from={C0} dir={dirAt(0)} color="#c4b5fd" />
    <Lobe from={C0} dir={dirAt(120)} color="#c4b5fd" /><Lobe from={C0} dir={dirAt(240)} color="#c4b5fd" />
    {[120, 240].map(a => <mesh key={a} geometry={SPH} position={dirAt(a).multiplyScalar(1.55)} scale={0.26}><meshStandardMaterial color="#94a3b8" /></mesh>)}
    {[120, 240].map(a => <Html key={'r' + a} position={dirAt(a).multiplyScalar(1.95)} center><span className="rx-name">{a === 120 ? 'R' : "R′ (or H)"}</span></Html>)}
    <group ref={pC}><Lobe from={C0} dir={new THREE.Vector3(0, 1, 0)} len={0.8} w={0.3} color="#7c3aed" /><Lobe from={C0} dir={new THREE.Vector3(0, -1, 0)} len={0.8} w={0.3} color="#7c3aed" /></group>
    {/* oxygen with sp² lobe to C, two lone-pair lobes, p orbital */}
    <group ref={O} position={[2.7, 0, 0]}>
      <mesh geometry={SPH} scale={0.3}><meshStandardMaterial color="#ef4444" /></mesh>
      <Html position={[0.25, -0.45, 0.25]} center><span className="rx-name">O</span></Html>
      <Lobe from={new THREE.Vector3()} dir={dirAt(180)} color="#c4b5fd" />
      {[60, -60].map(a => <group key={a}><Lobe from={new THREE.Vector3()} dir={dirAt(a)} color="#fca5a5" opacity={0.7} />
        {[-0.12, 0.12].map(o => <mesh key={o} geometry={SPH} position={dirAt(a).multiplyScalar(1.0).add(new THREE.Vector3(0, o, 0))} scale={0.07}><meshBasicMaterial color="#fde047" /></mesh>)}</group>)}
      <group ref={pO}><Lobe from={new THREE.Vector3()} dir={new THREE.Vector3(0, 1, 0)} len={0.8} w={0.3} color="#7c3aed" /><Lobe from={new THREE.Vector3()} dir={new THREE.Vector3(0, -1, 0)} len={0.8} w={0.3} color="#7c3aed" /></group>
    </group>
    {/* π cloud above and below the plane */}
    <group ref={pi} visible={false}>
      {[0.62, -0.62].map(y => <mesh key={y} geometry={SPH} position={[0, y, 0]} scale={[1.35, 0.33, 0.45]}><meshStandardMaterial color="#8b5cf6" transparent opacity={0} depthWrite={false} /></mesh>)}
    </group>
    {step >= 1 && <Html position={[0.95, 0.12, 0.55]} center><span className="rx-cond">σ bond</span></Html>}
    {step >= 2 && <Html position={[1.1, 1.15, 0]} center><span className="rx-cond">π bond</span></Html>}
    {step >= 1 && <Html position={[-0.55, 0.1, 0]} center><span className="rx-cond small">120°</span></Html>}
    {step >= 3 && <><Html position={[-0.1, 0.55, -0.35]} center><span className="qlabel pos">δ+</span></Html><Html position={[2.1, 0.6, 0.3]} center><span className="qlabel neg">δ−</span></Html></>}
  </group>
}

// -------------------------------------------------------------------- test-tube bench
export type TestId = 'tollens' | 'fehling' | 'iodoform' | 'dnp' | 'bicarb'
export const TESTS: Record<TestId, { name: string; reagent: string; color: string; warm: boolean; positive: string }> = {
  tollens: { name: "Tollens' test", reagent: "Tollens' reagent (ammoniacal AgNO₃)", color: '#e2e8f0', warm: true, positive: 'Silver mirror on the inside of the tube' },
  fehling: { name: "Fehling's test", reagent: "Fehling's A + B (CuSO₄ + alkaline Rochelle salt)", color: '#1d4ed8', warm: true, positive: 'Reddish-brown precipitate of Cu₂O' },
  iodoform: { name: 'Iodoform test', reagent: 'I₂ + NaOH (sodium hypoiodite)', color: '#b45309', warm: true, positive: 'Yellow precipitate of CHI₃ (iodoform)' },
  dnp: { name: '2,4-DNP test', reagent: "2,4-DNP (Brady's) reagent", color: '#f59e0b', warm: false, positive: 'Yellow, orange or red precipitate (2,4-DNP derivative)' },
  bicarb: { name: 'Sodium hydrogencarbonate test', reagent: 'NaHCO₃ solution', color: '#e0f2fe', warm: false, positive: 'Brisk effervescence of CO₂' },
}
type Cmp = { name: string; mol: string; tags: ('ald' | 'arom' | 'ketone' | 'methylco' | 'acid' | 'phenol' | 'ester' | 'alcohol')[] }
export const COMPOUNDS: Record<string, Cmp> = {
  methanal: { name: 'Methanal', mol: 'methanal', tags: ['ald'] },
  ethanal: { name: 'Ethanal', mol: 'ethanal', tags: ['ald', 'methylco'] },
  propanal: { name: 'Propanal', mol: 'propanal', tags: ['ald'] },
  benzaldehyde: { name: 'Benzaldehyde', mol: 'benzaldehyde', tags: ['ald', 'arom'] },
  propanone: { name: 'Propanone', mol: 'propanone', tags: ['ketone', 'methylco'] },
  'pentan-2-one': { name: 'Pentan-2-one', mol: 'pentan-2-one', tags: ['ketone', 'methylco'] },
  'pentan-3-one': { name: 'Pentan-3-one', mol: 'pentan-3-one', tags: ['ketone'] },
  acetophenone: { name: 'Acetophenone', mol: 'acetophenone', tags: ['ketone', 'methylco', 'arom'] },
  benzophenone: { name: 'Benzophenone', mol: 'benzophenone', tags: ['ketone', 'arom'] },
  ethanol: { name: 'Ethanol', mol: 'ethanol', tags: ['alcohol', 'methylco'] },
  'benzoic': { name: 'Benzoic acid', mol: 'benzoic', tags: ['acid', 'arom'] },
  phenol: { name: 'Phenol', mol: 'phenol', tags: ['phenol', 'arom'] },
  'ethyl-benzoate': { name: 'Ethyl benzoate', mol: 'ethyl-benzoate', tags: ['ester', 'arom'] },
}
export type Outcome = { positive: boolean; kind: 'mirror' | 'redppt' | 'yellowppt' | 'orangeppt' | 'bubbles' | 'none'; why: string }
export function outcome(test: TestId, id: string): Outcome {
  const t = COMPOUNDS[id].tags, has = (x: Cmp['tags'][number]) => t.includes(x)
  switch (test) {
    case 'tollens': return has('ald') ? { positive: true, kind: 'mirror', why: 'Aldehydes are oxidised to RCOO⁻; Ag⁺ is reduced to silver metal.' }
      : { positive: false, kind: 'none', why: has('ketone') ? 'Ketones are not oxidised by mild oxidising agents.' : 'No aldehyde group.' }
    case 'fehling': return has('ald') && !has('arom') ? { positive: true, kind: 'redppt', why: 'Aliphatic aldehydes reduce Cu²⁺ to red-brown Cu₂O.' }
      : { positive: false, kind: 'none', why: has('ald') ? 'Aromatic aldehydes do not respond to Fehling\'s test.' : 'No aldehyde group.' }
    case 'iodoform': return has('methylco') ? { positive: true, kind: 'yellowppt', why: has('alcohol') ? 'CH₃CH(OH)– is oxidised to CH₃CO–, which gives CHI₃.' : 'Has a CH₃CO– group: the CH₃ becomes CHI₃.' }
      : { positive: false, kind: 'none', why: 'No CH₃CO– (or CH₃CH(OH)–) group.' }
    case 'dnp': return has('ald') || has('ketone') ? { positive: true, kind: has('arom') ? 'orangeppt' : 'yellowppt', why: 'The C=O group condenses with 2,4-DNPH to give a coloured 2,4-DNP derivative.' }
      : { positive: false, kind: 'none', why: has('acid') || has('ester') ? 'The C=O of acids and esters does not give this derivative (only aldehydes and ketones).' : 'No aldehyde or ketone C=O group.' }
    case 'bicarb': return has('acid') ? { positive: true, kind: 'bubbles', why: 'RCOOH + NaHCO₃ → RCOONa + H₂O + CO₂↑' }
      : { positive: false, kind: 'none', why: has('phenol') ? 'Phenol is too weak an acid (pKₐ 10) to react with hydrogencarbonate.' : 'No carboxyl group.' }
  }
}

const rnd = (i: number) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x) }

export function TestTube({ x, test, out, runAt, label }: { x: number; test: TestId; out: Outcome; runAt: number; label: string }) {
  const liqMat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#dbeafe', transparent: true, opacity: 0.72 }), [])
  const liquid = useRef<THREE.MeshStandardMaterial>(liqMat), mirror = useRef<THREE.Mesh>(null), flame = useRef<THREE.Group>(null)
  const ppt = useRef<THREE.InstancedMesh>(null), sediment = useRef<THREE.Mesh>(null), pour = useRef<THREE.Mesh>(null)
  const N = 140, dummy = useMemo(() => new THREE.Object3D(), [])
  const T = TESTS[test]
  const base = new THREE.Color('#dbeafe')
  const pptColor = out.kind === 'redppt' ? '#9a3412' : out.kind === 'yellowppt' ? '#facc15' : out.kind === 'orangeppt' ? '#ea580c' : '#e0f2fe'
  useFrame(({ clock }) => {
    const e = runAt ? clock.elapsedTime - runAt : -1
    const pourP = e < 0 ? 0 : Math.min(1, e / 1.2)            // reagent added 0–1.2 s
    const warmP = !T.warm ? 1 : e < 1.4 ? 0 : Math.min(1, (e - 1.4) / 1.6) // warming 1.4–3 s
    const res = e < 0 ? 0 : Math.max(0, Math.min(1, (e - (T.warm ? 2.4 : 1.4)) / 2.2))
    if (liquid.current) {
      const c = base.clone().lerp(new THREE.Color(T.color), pourP * 0.85)
      if (out.positive && out.kind === 'redppt') c.lerp(new THREE.Color('#65a30d'), res * 0.35)
      if (out.positive && out.kind === 'yellowppt' && test === 'iodoform') c.lerp(new THREE.Color('#fef3c7'), res * 0.7)
      if (out.positive && out.kind === 'mirror') c.lerp(new THREE.Color('#9ca3af'), res * 0.5)
      liquid.current.color.copy(c)
    }
    if (pour.current) { pour.current.visible = pourP > 0 && pourP < 1; pour.current.scale.y = 1 }
    if (flame.current) { flame.current.visible = T.warm && e > 1.3 && e < 4.8; flame.current.scale.y = 1 + 0.15 * Math.sin(clock.elapsedTime * 20) }
    if (mirror.current) { const on = out.positive && out.kind === 'mirror'; mirror.current.visible = on && res > 0; mirror.current.scale.y = Math.max(0.001, res); mirror.current.position.y = -1.85 + 1.25 * res }
    if (ppt.current) {
      const bubbles = out.kind === 'bubbles'
      for (let i = 0; i < N; i++) {
        const r = (out.kind === 'bubbles' ? 0.42 : 0.38) * Math.sqrt(rnd(i)), a = rnd(i + 99) * Math.PI * 2
        let y: number, s: number
        if (!out.positive || out.kind === 'mirror' || res <= 0) { s = 0; y = 0 }
        else if (bubbles) {
          const ph = (clock.elapsedTime * (0.6 + rnd(i + 5)) + rnd(i + 7) * 3) % 1
          y = -1.9 + ph * 2.4; s = 0.03 + 0.05 * rnd(i + 3); s *= res
        } else {
          const fall = Math.min(1, res * 1.6 - rnd(i + 11) * 0.5)
          const top = -0.6 + rnd(i + 21) * 0.9, bottom = -2.05 + rnd(i + 31) * 0.35
          y = fall <= 0 ? top : top + (bottom - top) * Math.min(1, fall); s = fall <= 0 ? 0.06 * res : 0.085
        }
        dummy.position.set(Math.cos(a) * r, y, Math.sin(a) * r); dummy.scale.setScalar(s); dummy.updateMatrix()
        ppt.current.setMatrixAt(i, dummy.matrix)
      }
      ppt.current.instanceMatrix.needsUpdate = true
    }
    if (sediment.current) { const on = out.positive && ['redppt', 'yellowppt', 'orangeppt'].includes(out.kind) && res > 0.35; sediment.current.visible = on; sediment.current.scale.y = on ? Math.min(1, (res - 0.35) * 2) : 0.01 }
  })
  return <group position={[x, 0, 0]}>
    {/* glass */}
    <mesh position={[0, 0.2, 0]}><cylinderGeometry args={[0.55, 0.55, 4.2, 40, 1, true]} /><meshPhysicalMaterial color="#e0f2fe" transparent opacity={0.18} roughness={0.05} side={THREE.DoubleSide} depthWrite={false} /></mesh>
    <mesh position={[0, -1.9, 0]}><sphereGeometry args={[0.55, 32, 16, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2]} /><meshPhysicalMaterial color="#e0f2fe" transparent opacity={0.18} side={THREE.DoubleSide} depthWrite={false} /></mesh>
    {/* liquid */}
    <mesh position={[0, -1.1, 0]} material={liqMat}><cylinderGeometry args={[0.5, 0.5, 1.6, 40]} /></mesh>
    <mesh position={[0, -1.9, 0]} material={liqMat}><sphereGeometry args={[0.5, 32, 16, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2]} /></mesh>
    <mesh ref={sediment} position={[0, -1.9, 0]} visible={false}><sphereGeometry args={[0.47, 32, 12, 0, Math.PI * 2, Math.PI * 0.62, Math.PI * 0.38]} /><meshStandardMaterial color={pptColor} roughness={0.8} /></mesh>
    {/* silver mirror */}
    <mesh ref={mirror} position={[0, -1.85, 0]} visible={false}><cylinderGeometry args={[0.535, 0.535, 2.5, 40, 1, true]} /><meshStandardMaterial color="#e5e7eb" emissive="#94a3b8" emissiveIntensity={0.55} metalness={0.35} roughness={0.18} side={THREE.DoubleSide} /></mesh>
    {/* reagent stream */}
    <mesh ref={pour} position={[0, 1.2, 0]} visible={false}><cylinderGeometry args={[0.05, 0.05, 3, 8]} /><meshStandardMaterial color={T.color} transparent opacity={0.7} /></mesh>
    <instancedMesh ref={ppt} args={[SPH, undefined, N]}><meshStandardMaterial color={pptColor} roughness={0.6} transparent opacity={out.kind === 'bubbles' ? 0.55 : 1} /></instancedMesh>
    {/* burner flame */}
    <group ref={flame} position={[0, -3.0, 0]} visible={false}>
      <mesh><coneGeometry args={[0.28, 0.9, 20]} /><meshBasicMaterial color="#60a5fa" transparent opacity={0.75} /></mesh>
      <mesh position={[0, 0.15, 0]}><coneGeometry args={[0.16, 0.6, 20]} /><meshBasicMaterial color="#fde68a" /></mesh>
    </group>
    <mesh position={[0, -3.55, 0]}><cylinderGeometry args={[0.25, 0.35, 0.3, 20]} /><meshStandardMaterial color="#475569" /></mesh>
    <Html position={[0, 2.7, 0]} center zIndexRange={[5, 0]}><span className="rx-name tube">{label}</span></Html>
  </group>
}

// keep tree-shakers happy for shared geometry imports
export const _unused = [CYL, placeCyl]
