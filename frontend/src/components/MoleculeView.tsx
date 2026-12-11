// 3D molecule (inside a react-three-fiber Canvas). Positions morph smoothly between conformers.
import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Html } from '@react-three/drei'
import * as THREE from 'three'
import { Compound, elem } from '../chem/sdf'

export type Style = 'ballstick' | 'spacefill' | 'wire'
export type ColorMode = 'element' | 'charge' | 'pharm'
export type Pick = { kind: 'atom' | 'bond'; i: number } | null

const PHARM_COLOR: Record<string, string> = { acceptor: '#ef4444', donor: '#3b82f6', rings: '#a855f7', hydrophobe: '#eab308', anion: '#f97316', cation: '#06b6d4' }
const GOLD = new THREE.Color('#f5b301')

function chargeColor(q: number) {
  // red = negative, white = neutral, blue = positive (as in electrostatic maps)
  const t = Math.max(-1, Math.min(1, q / 0.6))
  return t < 0 ? new THREE.Color(1, 1 + t, 1 + t) : new THREE.Color(1 - t, 1 - t, 1)
}

export default function MoleculeView({ comp, conf, style, colorMode, showH, labels, pick, onPick, highlight }: {
  comp: Compound; conf: number; style: Style; colorMode: ColorMode; showH: boolean; labels: boolean
  pick: Pick; onPick: (p: Pick) => void; highlight: number[]
}) {
  const n = comp.conformers[0].atoms.length
  const cur = useRef<Float32Array>(new Float32Array(n * 3))
  const atomRefs = useRef<(THREE.Mesh | null)[]>([])
  const bondRefs = useRef<(THREE.Mesh | null)[]>([])
  const labelRefs = useRef<(THREE.Group | null)[]>([])
  const sphere = useMemo(() => new THREE.SphereGeometry(1, 28, 20), [])
  const cyl = useMemo(() => new THREE.CylinderGeometry(1, 1, 1, 14, 1), [])
  const { camera, controls } = useThree() as any

  // jump to the new compound and frame it
  useEffect(() => {
    const a = comp.conformers[0].atoms
    cur.current = new Float32Array(a.flatMap(p => [p.x, p.y, p.z]))
    const r = Math.max(4, ...a.map(p => Math.hypot(p.x, p.y, p.z))) + 2
    camera.position.set(0, r * 0.25, r * 2.3)
    controls?.target.set(0, 0, 0); controls?.update()
  }, [comp])

  const atoms = comp.conformers[0].atoms
  const visible = (i: number) => showH || atoms[i].el !== 'H'
  const hl = useMemo(() => new Set(highlight), [highlight])

  const atomColor = useMemo(() => {
    const pharmOf = new Map<number, string>()
    if (colorMode === 'pharm') for (const p of comp.pharm) for (const i of p.atoms) if (!pharmOf.has(i)) pharmOf.set(i, PHARM_COLOR[p.type] ?? '#ffffff')
    return atoms.map((a, i) => colorMode === 'charge' ? chargeColor(a.charge)
      : colorMode === 'pharm' ? new THREE.Color(pharmOf.get(i) ?? '#4b5563')
      : new THREE.Color(elem(a.el).color))
  }, [comp, colorMode])

  const radius = (i: number) => style === 'spacefill' ? elem(atoms[i].el).vdw : style === 'wire' ? 0.07 : atoms[i].el === 'H' ? 0.18 : 0.3

  // one cylinder per (bond, line of a multiple bond, half): half 0 near atom a, half 1 near atom b
  const segs = useMemo(() => {
    const s: { bond: number; line: number; lines: number; half: 0 | 1 }[] = []
    comp.bonds.forEach((b, bi) => {
      const lines = b.order === 2 || b.order === 4 ? 2 : b.order === 3 ? 3 : 1
      for (let l = 0; l < lines; l++) for (const h of [0, 1] as const) s.push({ bond: bi, line: l, lines, half: h })
    })
    return s
  }, [comp])

  // neighbour used to put the second line of a double bond in the molecule's plane
  const refAtom = useMemo(() => comp.bonds.map(b => {
    const other = comp.bonds.find(x => (x.a === b.a && x.b !== b.b) || (x.b === b.a && x.a !== b.b))
      ?? comp.bonds.find(x => (x.a === b.b && x.b !== b.a) || (x.b === b.b && x.a !== b.a))
    return other ? (other.a === b.a || other.a === b.b ? other.b : other.a) : -1
  }), [comp])

  const tmp = useMemo(() => ({ A: new THREE.Vector3(), B: new THREE.Vector3(), D: new THREE.Vector3(), O: new THREE.Vector3(), R: new THREE.Vector3(), up: new THREE.Vector3(0, 1, 0) }), [])

  useFrame((_, dt) => {
    // ease positions toward the selected conformer
    const target = comp.conformers[Math.min(conf, comp.conformers.length - 1)].atoms
    const k = 1 - Math.exp(-dt * 5)
    const c = cur.current
    for (let i = 0; i < n; i++) {
      c[i * 3] += (target[i].x - c[i * 3]) * k; c[i * 3 + 1] += (target[i].y - c[i * 3 + 1]) * k; c[i * 3 + 2] += (target[i].z - c[i * 3 + 2]) * k
      atomRefs.current[i]?.position.set(c[i * 3], c[i * 3 + 1], c[i * 3 + 2])
      labelRefs.current[i]?.position.set(c[i * 3], c[i * 3 + 1], c[i * 3 + 2])
    }
    const { A, B, D, O, R, up } = tmp
    segs.forEach((sg, si) => {
      const m = bondRefs.current[si]; if (!m) return
      const b = comp.bonds[sg.bond]
      A.set(c[b.a * 3], c[b.a * 3 + 1], c[b.a * 3 + 2]); B.set(c[b.b * 3], c[b.b * 3 + 1], c[b.b * 3 + 2])
      D.subVectors(B, A); const len = D.length(); D.normalize()
      O.set(0, 0, 0)
      if (sg.lines > 1) {
        const ra = refAtom[sg.bond]
        R.set(ra >= 0 ? c[ra * 3] - A.x : 1, ra >= 0 ? c[ra * 3 + 1] - A.y : 0, ra >= 0 ? c[ra * 3 + 2] - A.z : 0)
        O.copy(R).sub(D.clone().multiplyScalar(R.dot(D))); if (O.lengthSq() < 1e-6) O.set(D.y, -D.x, 0)
        // lines of a double/triple bond sit side by side, centred on the bond axis
        O.normalize().multiplyScalar((sg.line - (sg.lines - 1) / 2) * (style === 'wire' ? 0.12 : 0.2))
      }
      const start = sg.half === 0 ? A : B
      m.position.copy(start).addScaledVector(D, (sg.half === 0 ? 1 : -1) * len / 4).add(O)
      m.quaternion.setFromUnitVectors(up, D)
      const r = style === 'wire' ? 0.035 : sg.lines > 1 ? 0.07 : 0.11
      m.scale.set(r, len / 2, r)
    })
  })

  const sel = (p: Pick) => (e: any) => { e.stopPropagation(); onPick(p) }
  return (
    <group>
      <hemisphereLight args={['#ffffff', '#334155', 0.9]} />
      <directionalLight position={[5, 8, 10]} intensity={2.2} />
      <directionalLight position={[-6, -3, -4]} intensity={0.6} />
      {atoms.map((a, i) => visible(i) && (
        <mesh key={'a' + i} ref={el => (atomRefs.current[i] = el)} geometry={sphere} scale={radius(i)} onClick={sel({ kind: 'atom', i })}
          onPointerOver={() => (document.body.style.cursor = 'pointer')} onPointerOut={() => (document.body.style.cursor = '')}>
          <meshStandardMaterial color={atomColor[i]} roughness={0.35} metalness={0.05}
            emissive={pick?.kind === 'atom' && pick.i === i || hl.has(i) ? GOLD : new THREE.Color(0)} emissiveIntensity={pick?.kind === 'atom' && pick.i === i ? 0.7 : 0.45} />
        </mesh>
      ))}
      {style !== 'spacefill' && segs.map((sg, si) => {
        const b = comp.bonds[sg.bond]
        if (!visible(b.a) || !visible(b.b)) return null
        const on = pick?.kind === 'bond' && pick.i === sg.bond
        return (
          <mesh key={'b' + si} ref={el => (bondRefs.current[si] = el)} geometry={cyl} onClick={sel({ kind: 'bond', i: sg.bond })}
            onPointerOver={() => (document.body.style.cursor = 'pointer')} onPointerOut={() => (document.body.style.cursor = '')}>
            <meshStandardMaterial color={atomColor[sg.half === 0 ? b.a : b.b]} roughness={0.4} emissive={on ? GOLD : new THREE.Color(0)} emissiveIntensity={0.7} />
          </mesh>
        )
      })}
      {labels && atoms.map((a, i) => a.el !== 'H' && (
        <group key={'l' + i} ref={el => (labelRefs.current[i] = el)}>
          <Html center distanceFactor={14} style={{ pointerEvents: 'none' }}><div className="alabel">{a.el}{i + 1}</div></Html>
        </group>
      ))}
    </group>
  )
}
