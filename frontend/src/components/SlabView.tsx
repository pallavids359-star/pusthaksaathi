// R = ρl/A with real materials (NCERT §3.4, 3.7, 3.8; Fig. 3.2, 3.8–3.10).
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Html } from '@react-three/drei'
import * as THREE from 'three'
import { fmt } from '../physics/circuit'

// resistivity at 20 °C (Ω m) and temperature coefficient α (per °C). Semiconductor uses an exponential law.
export const MATERIALS: Record<string, { name: string; rho: number; alpha: number; color: string; semi?: number; note: string }> = {
  silver: { name: 'Silver', rho: 1.6e-8, alpha: 0.0041, color: '#d9dde3', note: 'best conductor' },
  copper: { name: 'Copper', rho: 1.7e-8, alpha: 0.0068, color: '#c87533', note: 'household wiring' },
  aluminium: { name: 'Aluminium', rho: 2.7e-8, alpha: 0.0043, color: '#b8bec7', note: 'transmission cables' },
  tungsten: { name: 'Tungsten', rho: 5.6e-8, alpha: 0.0045, color: '#8d8f94', note: 'bulb filaments' },
  nichrome: { name: 'Nichrome', rho: 1.0e-6, alpha: 0.00017, color: '#7d7f86', note: 'heaters & toasters (Ex. 3.3)' },
  manganin: { name: 'Manganin', rho: 4.8e-7, alpha: 0.000002, color: '#9a8466', note: 'standard resistors' },
  germanium: { name: 'Germanium', rho: 0.46, alpha: 0, color: '#4b5563', semi: 3890, note: 'semiconductor' },
}
export type Arrangement = 'one' | 'series' | 'split'

const T0 = 20
/** ρ at temperature T (°C). Metals: ρ₀[1 + α(T − T₀)], levelling off at very low T (Fig. 3.8). */
export function rhoAt(m: string, T: number) {
  const M = MATERIALS[m]
  if (M.semi) return M.rho * Math.exp(M.semi * (1 / (T + 273.15) - 1 / (T0 + 273.15)))
  const x = 1 + M.alpha * (T - T0)
  return M.rho * (x >= 0.3 ? x : 0.15 + 0.15 * Math.exp((x - 0.3) / 0.15))
}
export function slabR(m: string, T: number, l: number, Amm2: number) { return rhoAt(m, T) * l / (Amm2 * 1e-6) }

function glow(T: number) {
  // red heat from ~500 °C, orange/yellow towards 1000 °C
  const k = THREE.MathUtils.clamp((T - 480) / 520, 0, 1)
  return { k, color: new THREE.Color().setHSL(0.02 + 0.1 * k, 1, 0.45 + 0.1 * k) }
}

type Props = { material: string; l: number; A: number; T: number; arr: Arrangement; V: number }

export default function SlabView({ material, l, A, T, arr, V }: Props) {
  const M = MATERIALS[material]
  const len = 0.8 + 0.55 * l, side = 0.35 + 0.45 * Math.sqrt(A)
  const R1 = slabR(material, T, l, A)
  const pieces = useMemo(() => {
    if (arr === 'series') return [{ x: -len / 2 - 0.02, w: len, h: side, d: side, z: 0, R: R1 }, { x: len / 2 + 0.02, w: len, h: side, d: side, z: 0, R: R1 }]
    if (arr === 'split') return [{ x: 0, w: len, h: side, d: side / 2, z: -side / 4 - 0.12, R: 2 * R1 }, { x: 0, w: len, h: side, d: side / 2, z: side / 4 + 0.12, R: 2 * R1 }]
    return [{ x: 0, w: len, h: side, d: side, z: 0, R: R1 }]
  }, [arr, len, side, R1])
  const Rtot = arr === 'series' ? 2 * R1 : R1
  const totalW = arr === 'series' ? 2 * len + 0.04 : len
  // drift speed ∝ j/n ∝ V/(ρ L): independent of the area, slower for longer / more resistive slabs
  const speed = Math.min(3, 0.9 * Math.sqrt((1.7e-8 * 2) / (rhoAt(material, T) * l * (arr === 'series' ? 2 : 1))) * Math.sqrt(V))
  const g = glow(T)

  return <group>
    <ambientLight intensity={0.5} />
    <directionalLight position={[4, 7, 6]} intensity={1.3} />
    <directionalLight position={[-5, 2, -4]} intensity={0.5} color="#9cc0ff" />
    {pieces.map((pc, i) => <group key={i} position={[pc.x, 0, pc.z]}>
      <mesh>
        <boxGeometry args={[pc.w, pc.h, pc.d]} />
        <meshStandardMaterial color={g.k > 0 ? g.color : M.color} metalness={M.semi ? 0.2 : g.k > 0 ? 0.1 : 0.75} roughness={0.35} transparent opacity={0.42 + 0.45 * g.k}
          emissive={g.color} emissiveIntensity={g.k * 1.7} depthWrite={false} />
      </mesh>
      <lineSegments><edgesGeometry args={[new THREE.BoxGeometry(pc.w, pc.h, pc.d)]} /><lineBasicMaterial color="#e2e8f0" transparent opacity={0.5} /></lineSegments>
      <Flow w={pc.w} h={pc.h} d={pc.d} speed={speed} />
      <Html position={[arr === 'split' ? (i ? 0.55 : -0.55) : 0, pc.h / 2 + 0.35, 0]} center><div className="tag">R = {fmt(pc.R, 'Ω')}</div></Html>
    </group>)}
    {g.k > 0 && <pointLight position={[0, 1, 1]} color={g.color} intensity={g.k * 6} distance={8} />}
    {/* end plates (the battery connections) */}
    {[-1, 1].map(sg => <mesh key={sg} position={[sg * (totalW / 2 + 0.06), 0, 0]}>
      <boxGeometry args={[0.08, side + 0.5, (arr === 'split' ? side + 0.24 : side) + 0.5]} />
      <meshStandardMaterial color={sg < 0 ? '#ef4444' : '#3b82f6'} metalness={0.5} roughness={0.3} />
    </mesh>)}
    <Html position={[-(totalW / 2 + 0.06), side / 2 + 0.6, 0]} center><div className="pm">+</div></Html>
    <Html position={[totalW / 2 + 0.06, side / 2 + 0.6, 0]} center><div className="pm">−</div></Html>
    {/* dimension markers */}
    <Dim from={[-totalW / 2, -side / 2 - 0.45, 0]} to={[totalW / 2, -side / 2 - 0.45, 0]} label={`length ${arr === 'series' ? '2l = ' + fmt(2 * l, 'm') : 'l = ' + fmt(l, 'm')}`} />
    <Html position={[totalW / 2 + 0.75, -side / 2, 0]} center><div className="tag small">A = {arr === 'split' ? `${A / 2} mm² each` : `${A} mm²`}</div></Html>
    <Html position={[0, -side / 2 - 1.15, 0]} center><div className="tag on">Total R = {fmt(Rtot, 'Ω')} · I = {fmt(V / Rtot, 'A')}</div></Html>
  </group>
}

function Dim({ from, to, label }: { from: [number, number, number]; to: [number, number, number]; label: string }) {
  const a = new THREE.Vector3(...from), b = new THREE.Vector3(...to), m = a.clone().lerp(b, 0.5)
  return <group>
    <mesh position={m} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.012, 0.012, a.distanceTo(b), 6]} /><meshBasicMaterial color="#94a3b8" /></mesh>
    <Html position={[m.x, m.y - 0.22, m.z]} center><div className="tag small">{label}</div></Html>
  </group>
}

/** Electrons drifting through the slab (density fixed by the material, so more area = more electrons). */
function Flow({ w, h, d, speed }: { w: number; h: number; d: number; speed: number }) {
  const n = Math.min(900, Math.round(110 * w * h * d * 2.2) + 8)
  const seeds = useMemo(() => Array.from({ length: n }, () => [Math.random(), (Math.random() - 0.5) * (h - 0.06), (Math.random() - 0.5) * (d - 0.06)]), [n, h, d])
  const ref = useRef<THREE.InstancedMesh>(null)
  const m4 = useMemo(() => new THREE.Matrix4(), [])
  const ph = useRef(0)
  useFrame((_, dt) => {
    ph.current += Math.min(dt, 0.05) * speed
    if (!ref.current) return
    seeds.forEach(([u, y, z], i) => {
      const x = (((u * w - ph.current) % w) + w) % w - w / 2        // electrons move towards + (−x)
      m4.makeTranslation(x, y + Math.sin(ph.current * 9 + i) * 0.015, z); ref.current!.setMatrixAt(i, m4)
    })
    ref.current.instanceMatrix.needsUpdate = true
  })
  return <instancedMesh ref={ref} args={[undefined, undefined, n]} key={n}>
    <sphereGeometry args={[0.035, 6, 5]} />
    <meshStandardMaterial color="#60a5fa" emissive="#2563eb" emissiveIntensity={1} />
  </instancedMesh>
}
