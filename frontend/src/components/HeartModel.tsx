import { Component, ReactNode, Suspense, useCallback, useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { Html } from '@react-three/drei'
import * as THREE from 'three'

import { PARTS } from './heartData'
import type { PartId } from './heartData'
import RealisticHeart from './RealisticHeart'
import AnatomyHeart, { Anchors } from './AnatomyHeart'
export { PARTS }
export type { PartId }

const BLUE = new THREE.Color('#3b82f6')
const RED = new THREE.Color('#ef4444')
const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)

// One full loop of double circulation. Index 3 = lungs (becomes oxygenated), 9 = body (becomes deoxygenated).
const LOOP = [
  v(-0.7, 0.45, 0.35),  // 0 right atrium
  v(-0.45, -0.65, 0.45),// 1 right ventricle
  v(-0.1, 1.35, 0.55),  // 2 pulmonary artery
  v(-0.3, 2.45, 0.4),   // 3 lungs
  v(1.35, 1.25, 0.0),   // 4 pulmonary veins
  v(0.7, 0.5, 0.15),    // 5 left atrium
  v(0.4, -0.7, 0.35),   // 6 left ventricle
  v(0.25, 1.55, 0.2),   // 7 aorta
  v(1.0, 2.0, 0.0),     // 8 aortic arch
  v(1.9, -0.9, 0.0),    // 9 body
  v(0.0, -2.3, 0.0),    // 10 lower body
  v(-1.5, -0.6, 0.0),   // 11 inferior vena cava
  v(-0.7, 0.45, 0.35),  // 12 back to right atrium
]

// which LOOP step each part corresponds to (for "follow the flow" highlighting)
export const STEP_OF: Partial<Record<PartId, number>> = { vc: 11, ra: 0, rv: 1, pa: 2, lungs: 3, pv: 4, la: 5, lv: 6, aorta: 7 }

function Chamber({ id, pos, scale, color, selected, onSelect }: {
  id: PartId; pos: [number, number, number]; scale: [number, number, number]; color: string; selected: boolean; onSelect: (p: PartId) => void
}) {
  const ref = useRef<THREE.Mesh>(null!)
  useFrame(({ clock }) => {
    // atria and ventricles beat out of phase
    const ventricle = id === 'rv' || id === 'lv'
    const beat = Math.max(0, Math.sin(clock.elapsedTime * 5.2 + (ventricle ? 0 : Math.PI)))
    const k = 1 + 0.06 * beat
    ref.current.scale.set(scale[0] * k, scale[1] * k, scale[2] * k)
  })
  return (
    <mesh ref={ref} position={pos} onClick={e => { e.stopPropagation(); onSelect(id) }}
      onPointerOver={() => (document.body.style.cursor = 'pointer')} onPointerOut={() => (document.body.style.cursor = '')}>
      <sphereGeometry args={[1, 48, 48]} />
      <meshStandardMaterial color={color} roughness={0.45} metalness={0.05} transparent opacity={selected ? 0.95 : 0.78}
        emissive={selected ? '#f5b301' : '#000000'} emissiveIntensity={selected ? 0.35 : 0} />
      <Html center distanceFactor={7} style={{ pointerEvents: 'none' }}>
        <div className={`tag ${selected ? 'on' : ''}`}>{PARTS[id].name}</div>
      </Html>
    </mesh>
  )
}

function Vessel({ id, pts, color, radius, selected, onSelect, label }: {
  id: PartId; pts: THREE.Vector3[]; color: string; radius: number; selected: boolean; onSelect: (p: PartId) => void; label?: THREE.Vector3
}) {
  const geo = useMemo(() => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 48, radius, 16, false), [pts, radius])
  return (
    <group>
      <mesh geometry={geo} onClick={e => { e.stopPropagation(); onSelect(id) }}
        onPointerOver={() => (document.body.style.cursor = 'pointer')} onPointerOut={() => (document.body.style.cursor = '')}>
        <meshStandardMaterial color={color} roughness={0.5} emissive={selected ? '#f5b301' : '#000000'} emissiveIntensity={selected ? 0.45 : 0} />
      </mesh>
      {label && <Html position={label} center distanceFactor={7} style={{ pointerEvents: 'none' }}>
        <div className={`tag small ${selected ? 'on' : ''}`}>{PARTS[id].name}</div>
      </Html>}
    </group>
  )
}

function BloodFlow({ speed, count = 90, loop = LOOP, red = [3, 9] as [number, number] }: {
  speed: number; count?: number; loop?: THREE.Vector3[]; red?: [number, number]
}) {
  const curve = useMemo(() => new THREE.CatmullRomCurve3(loop, false, 'catmullrom', 0.5), [loop])
  const segs = loop.length - 1
  const isRedAt = (t: number) => { const s = t * segs; return s >= red[0] && s < red[1] }
  const ref = useRef<THREE.InstancedMesh>(null!)
  const dummy = useMemo(() => new THREE.Object3D(), [])
  const offsets = useMemo(() => Array.from({ length: count }, (_, i) => i / count + Math.random() * 0.004), [count])
  const t0 = useRef(0)
  useFrame((_, dt) => {
    t0.current += dt * speed * 0.06
    offsets.forEach((o, i) => {
      const t = (o + t0.current) % 1
      curve.getPoint(t, dummy.position)
      dummy.scale.setScalar(0.055)
      dummy.updateMatrix()
      ref.current.setMatrixAt(i, dummy.matrix)
      ref.current.setColorAt(i, isRedAt(t) ? RED : BLUE)
    })
    ref.current.instanceMatrix.needsUpdate = true
    if (ref.current.instanceColor) ref.current.instanceColor.needsUpdate = true
  })
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, count]}>
      <sphereGeometry args={[1, 10, 10]} />
      <meshStandardMaterial emissiveIntensity={0.6} toneMapped={false} />
    </instancedMesh>
  )
}

type HeartProps = { selected: PartId | null; onSelect: (p: PartId) => void; flow: boolean; speed: number; view: 'outside' | 'slice' }

function Lights() {
  return <>
    <hemisphereLight args={['#fff1e6', '#2a1010', 0.65]} />
    <directionalLight position={[3, 4, 5]} intensity={1.9} />
    <directionalLight position={[-4, 1, -3]} intensity={0.8} color="#ffcfc0" />
    <pointLight position={[-3, -2, 4]} intensity={4} color="#ffd0d0" />
  </>
}

/** Code-built heart: used while the real model loads, or if it cannot load. */
function ProceduralHeart({ selected, onSelect, flow, speed, view }: HeartProps) {
  const s = (p: PartId) => selected === p
  return (
    <group onPointerMissed={() => {}}>
      <Lights />

      <RealisticHeart slice={view === 'slice'} selected={selected} onSelect={onSelect} />

      {view === 'slice' && <group>

      {/* The patient's right side is on the viewer's left, as in textbook diagrams */}
      <Chamber id="ra" pos={[-0.7, 0.45, 0]} scale={[0.55, 0.5, 0.5]} color="#5b8def" selected={s('ra')} onSelect={onSelect} />
      <Chamber id="rv" pos={[-0.4, -0.65, 0.1]} scale={[0.6, 0.75, 0.55]} color="#3d6fd6" selected={s('rv')} onSelect={onSelect} />
      <Chamber id="la" pos={[0.7, 0.5, -0.15]} scale={[0.55, 0.48, 0.5]} color="#ef6b6b" selected={s('la')} onSelect={onSelect} />
      <Chamber id="lv" pos={[0.4, -0.75, 0]} scale={[0.68, 0.85, 0.62]} color="#d64545" selected={s('lv')} onSelect={onSelect} />

      <Vessel id="vc" color="#4a78d8" radius={0.13} selected={s('vc')} onSelect={onSelect}
        pts={[v(-0.85, 1.8, 0), v(-0.8, 1.1, 0), v(-0.75, 0.6, 0)]} label={v(-1.45, 1.95, 0)} />
      <Vessel id="vc" color="#4a78d8" radius={0.13} selected={s('vc')} onSelect={onSelect}
        pts={[v(-0.75, 0.2, 0), v(-0.95, -0.6, -0.1), v(-1.1, -1.5, -0.1)]} />
      <Vessel id="pa" color="#3a62c4" radius={0.14} selected={s('pa')} onSelect={onSelect}
        pts={[v(-0.3, -0.2, 0.35), v(-0.1, 1.0, 0.45), v(-0.3, 1.7, 0.4), v(-0.9, 2.1, 0.3)]} label={v(-0.75, 1.55, 0.55)} />
      <Vessel id="aorta" color="#c93a3a" radius={0.17} selected={s('aorta')} onSelect={onSelect}
        pts={[v(0.3, -0.1, 0.1), v(0.2, 1.3, 0.1), v(0.6, 2.0, 0), v(1.15, 1.7, -0.1), v(1.25, 0.2, -0.2), v(1.2, -1.6, -0.2)]} label={v(0.55, 2.25, 0)} />
      <Vessel id="pv" color="#e05858" radius={0.1} selected={s('pv')} onSelect={onSelect}
        pts={[v(2.0, 1.0, -0.2), v(1.4, 0.75, -0.2), v(0.95, 0.55, -0.2)]} label={v(2.0, 1.25, -0.2)} />

      <mesh position={[-0.3, 2.45, 0.2]} onClick={e => { e.stopPropagation(); onSelect('lungs') }}>
        <sphereGeometry args={[0.35, 32, 32]} />
        <meshStandardMaterial color="#f9a8d4" transparent opacity={s('lungs') ? 0.6 : 0.3} />
        <Html center distanceFactor={7} style={{ pointerEvents: 'none' }}><div className={`tag small ${s('lungs') ? 'on' : ''}`}>To lungs</div></Html>
      </mesh>

      {flow && <BloodFlow speed={speed} />}
      </group>}
    </group>
  )
}

/** Blood-flow route through the real chambers, built from the model's own geometry. */
function realLoop(a: Anchors) {
  const c = a.centroid
  if (!c.ra || !c.rv || !c.la || !c.lv) return null
  const lungs = a.paTop.clone().add(new THREE.Vector3(-0.2, 0.9, 0))
  return [
    c.ra.clone(),                                            // 0 right atrium
    c.rv.clone(),                                            // 1 right ventricle
    a.paTop.clone(),                                         // 2 pulmonary artery
    lungs,                                                   // 3 lungs: blood picks up oxygen
    a.pvOuter.clone(),                                       // 4 pulmonary veins
    c.la.clone(),                                            // 5 left atrium
    c.lv.clone(),                                            // 6 left ventricle
    a.aortaTop.clone(),                                      // 7 aorta
    a.aortaBottom.clone(),                                   // 8 descending aorta
    a.center.clone().add(new THREE.Vector3(0.4, -3.4, 0)),   // 9 body: blood gives up oxygen
    a.ivcBottom.clone(),                                     // 10 inferior vena cava
    c.ra.clone(),                                            // 11 back to right atrium
  ]
}

class Fallback extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  componentDidCatch(e: unknown) { console.warn('3D model failed to load, using the built-in heart', e) }
  render() { return this.state.failed ? this.props.fallback : this.props.children }
}

export default function HeartModel(props: HeartProps) {
  const [anchors, setAnchors] = useState<Anchors | null>(null)
  const onAnchors = useCallback((a: Anchors) => setAnchors(a), [])
  const loop = useMemo(() => (anchors ? realLoop(anchors) : null), [anchors])
  const slice = props.view === 'slice'
  const procedural = <ProceduralHeart {...props} />
  return (
    <Fallback fallback={procedural}>
      <Suspense fallback={procedural}>
        <Lights />
        <AnatomyHeart slice={slice} selected={props.selected} onSelect={props.onSelect} onAnchors={onAnchors} />
        {slice && loop && <>
          {props.flow && <BloodFlow speed={props.speed} loop={loop} red={[3, 9]} count={110} />}
          <mesh position={loop[3]} onClick={e => { e.stopPropagation(); props.onSelect('lungs') }}>
            <sphereGeometry args={[0.32, 32, 32]} />
            <meshStandardMaterial color="#f9a8d4" transparent opacity={props.selected === 'lungs' ? 0.6 : 0.3} />
            <Html center distanceFactor={7} style={{ pointerEvents: 'none' }}><div className={`tag small ${props.selected === 'lungs' ? 'on' : ''}`}>To lungs</div></Html>
          </mesh>
        </>}
      </Suspense>
    </Fallback>
  )
}
