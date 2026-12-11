// 3D chemistry for NCERT Chemistry XII Unit 8 (aldehydes, ketones, carboxylic acids).
// Molecules come from public/data/carbonyl.json (RDKit 3D coordinates, see tools/build_carbonyl_data.py).
import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Html } from '@react-three/drei'
import * as THREE from 'three'

export type Atom = [string, number, number, number, number] // element, x, y, z, formal charge
export type Mol = { name: string; smiles: string; formula: string; fg?: string[]; atoms: Atom[]; bonds: [number, number, number][] }
export type Species = { mol: string; coef: number }
export type Reaction = { title: string; ref: string; stages: Species[][]; arrows: string[]; note: string; group: string | null; reversible: number[] }
export type MechStage = { caption: string; pos: Record<string, [number, number, number]>; bonds: [string, string, number][]; charges: Record<string, number> }
export type Mechanism = { title: string; ref: string; note: string; els: Record<string, string>; stages: MechStage[] }
export type HBondScene = { title: string; ref: string; note: string; mols: { atoms: Atom[]; bonds: [number, number, number][] }[]; hbonds: [number, number, number, number][]; lengths: number[] }
export type Acid = Mol & { pka: number; book: boolean }
export type Resonance = Mol & { title: string; forms: number[][]; hybrid: Record<string, number>; note: string }
export type CarbonylData = { molecules: Record<string, Mol>; reactions: Record<string, Reaction>; groups: Record<string, string>; mechanisms: Record<string, Mechanism>;
  hbond: Record<string, HBondScene>; acids: Acid[]; resonance: Record<string, Resonance> }

let cache: Promise<CarbonylData> | null = null
export function useCarbonylData() {
  const [d, setD] = useState<CarbonylData | null>(null)
  useEffect(() => {
    cache ??= fetch('/data/carbonyl.json').then(r => r.json())
    cache.then(setD)
  }, [])
  return d
}

const COLORS: Record<string, string> = { H: '#f1f5f9', C: '#7c8796', O: '#ef4444', N: '#3b82f6', Cl: '#22c55e', Br: '#b45309', I: '#a855f7', F: '#a3e635', S: '#facc15',
  P: '#f97316', Na: '#8b5cf6', K: '#8b5cf6', Mg: '#16a34a', Cr: '#94a3b8', Cd: '#fbbf24', Cu: '#c2410c', Ag: '#e5e7eb', Sn: '#9ca3af', Al: '#cbd5e1', B: '#fda4af', Li: '#c084fc' }
export const elColor = (el: string) => COLORS[el] ?? '#e879f9'
const VDW: Record<string, number> = { H: 1.1, C: 1.7, O: 1.52, N: 1.55, Cl: 1.75, Br: 1.85, I: 1.98, F: 1.47, S: 1.8, P: 1.8 }
export function atomR(el: string, style: 'ballstick' | 'spacefill') {
  if (style === 'spacefill') return (VDW[el] ?? 1.9) * 0.85
  return el === 'H' ? 0.2 : ['Cl', 'Br', 'I', 'S', 'P'].includes(el) ? 0.42 : ['C', 'N', 'O', 'F'].includes(el) ? 0.33 : 0.5
}
export const SPH = new THREE.SphereGeometry(1, 28, 18)
export const CYL = new THREE.CylinderGeometry(1, 1, 1, 12, 1)
const UP = new THREE.Vector3(0, 1, 0)
export function placeCyl(o: THREE.Object3D, a: THREE.Vector3, b: THREE.Vector3, r: number) {
  const d = b.clone().sub(a), L = d.length()
  o.position.copy(a).addScaledVector(d, 0.5)
  o.quaternion.setFromUnitVectors(UP, d.normalize())
  o.scale.set(r, Math.max(L, 1e-4), r)
}
export const sub = (s: string) => s.replace(/(\d+)/g, m => m.split('').map(c => '₀₁₂₃₄₅₆₇₈₉'[+c]).join('')).replace(/\+$/, '⁺').replace(/-$/, '⁻')

/** bond segments for one molecule: each bond split in two halves coloured by atom, multiple bonds offset */
export function bondSegments(atoms: Atom[], bonds: [number, number, number][], showH: boolean) {
  const P = atoms.map(a => new THREE.Vector3(a[1], a[2], a[3]))
  const nb: number[][] = atoms.map(() => [])
  bonds.forEach(([a, b]) => { nb[a].push(b); nb[b].push(a) })
  const segs: { a: THREE.Vector3; b: THREE.Vector3; color: string; r: number }[] = []
  for (const [a, b, o] of bonds) {
    if (!showH && (atoms[a][0] === 'H' || atoms[b][0] === 'H')) continue
    const d = P[b].clone().sub(P[a]).normalize()
    const ref = nb[a].find(x => x !== b) ?? nb[b].find(x => x !== a)
    let off = ref !== undefined ? P[ref].clone().sub(P[a]) : new THREE.Vector3(0, 0, 1)
    off.sub(d.clone().multiplyScalar(off.dot(d)))
    if (off.length() < 1e-3) off = new THREE.Vector3(0, 0, 1).cross(d)
    off.normalize()
    const lines = o === 2 ? [-0.11, 0.11] : o === 3 ? [-0.15, 0, 0.15] : [0]
    const r = o === 1 ? 0.09 : 0.06
    const mid = P[a].clone().add(P[b]).multiplyScalar(0.5)
    for (const s of lines) {
      const sh = off.clone().multiplyScalar(s)
      segs.push({ a: P[a].clone().add(sh), b: mid.clone().add(sh), color: elColor(atoms[a][0]), r })
      segs.push({ a: mid.clone().add(sh), b: P[b].clone().add(sh), color: elColor(atoms[b][0]), r })
    }
  }
  return segs
}

function Seg({ a, b, color, r, opacity = 1 }: { a: THREE.Vector3; b: THREE.Vector3; color: string; r: number; opacity?: number }) {
  const ref = useRef<THREE.Mesh>(null)
  useEffect(() => { if (ref.current) placeCyl(ref.current, a, b, r) }, [a, b, r])
  return <mesh ref={ref} geometry={CYL}><meshStandardMaterial color={color} roughness={0.45} transparent={opacity < 1} opacity={opacity} /></mesh>
}

/** ball-and-stick (or space-filling) molecule */
export function MolMesh({ atoms, bonds, showH = true, style = 'ballstick', opacity = 1, glow, labels = true, onAtom }: {
  atoms: Atom[]; bonds: [number, number, number][]; showH?: boolean; style?: 'ballstick' | 'spacefill'; opacity?: number
  glow?: Record<number, number>; labels?: boolean; onAtom?: (i: number) => void
}) {
  const segs = useMemo(() => style === 'spacefill' ? [] : bondSegments(atoms, bonds, showH), [atoms, bonds, showH, style])
  return <group>
    {atoms.map((a, i) => (showH || a[0] !== 'H') && <mesh key={i} geometry={SPH} position={[a[1], a[2], a[3]]} scale={atomR(a[0], style)}
      onClick={onAtom ? e => { e.stopPropagation(); onAtom(i) } : undefined}>
      <meshStandardMaterial color={elColor(a[0])} roughness={a[0] === 'Ag' ? 0.15 : 0.35} metalness={['Ag', 'Cu', 'Cr', 'Cd', 'Sn', 'Mg', 'Al'].includes(a[0]) ? 0.6 : 0.05}
        transparent={opacity < 1} opacity={opacity} />
    </mesh>)}
    {segs.map((s, i) => <Seg key={i} {...s} opacity={opacity} />)}
    {labels && atoms.map((a, i) => a[4] !== 0 && <Html key={'q' + i} position={[a[1] + 0.35, a[2] + 0.45, a[3]]} center zIndexRange={[5, 0]}>
      <span className={`qlabel ${a[4] > 0 ? 'pos' : 'neg'}`}>{a[4] > 0 ? (a[4] > 1 ? a[4] : '') + '+' : (a[4] < -1 ? -a[4] : '') + '−'}</span></Html>)}
    {glow && Object.entries(glow).map(([i, q]) => { const a = atoms[+i]; return a && <mesh key={'g' + i} geometry={SPH} position={[a[1], a[2], a[3]]} scale={0.45 + Math.abs(q) * 0.9}>
      <meshBasicMaterial color={q < 0 ? '#f43f5e' : '#38bdf8'} transparent opacity={0.18 + Math.abs(q) * 0.3} depthWrite={false} />
    </mesh> })}
  </group>
}

/** slowly rocks its children so a molecule reads as 3D */
export function Rock({ children, amp = 0.35, speed = 0.5, phase = 0 }: { children: React.ReactNode; amp?: number; speed?: number; phase?: number }) {
  const g = useRef<THREE.Group>(null)
  useFrame(({ clock }) => { if (g.current) g.current.rotation.y = Math.sin(clock.elapsedTime * speed + phase) * amp })
  return <group ref={g}>{children}</group>
}

/** sets the camera so a w × h box (centred at origin) fills the view */
export function Fit({ w, h, depth = 6, deps }: { w: number; h: number; depth?: number; deps: unknown }) {
  const { camera, size, controls } = useThree() as any
  useEffect(() => {
    const fov = (camera.fov * Math.PI) / 180, aspect = size.width / Math.max(1, size.height)
    const dist = Math.max(h / (2 * Math.tan(fov / 2)), w / (2 * Math.tan(fov / 2) * aspect)) * 1.12 + depth
    camera.position.set(0, h * 0.05, dist); camera.near = 0.1; camera.far = dist * 10; camera.updateProjectionMatrix()
    controls?.target.set(0, 0, 0); controls?.update()
  }, [deps, size.width, size.height])
  return null
}

const extent = (m: { atoms: Atom[] }) => {
  const xs = m.atoms.map(a => a[1]), ys = m.atoms.map(a => a[2])
  return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) }
}

/** whole molecule centred, with a fitted camera */
export function SingleMol({ m, showH, style, glow, onAtom }: { m: Mol; showH: boolean; style: 'ballstick' | 'spacefill'; glow?: Record<number, number>; onAtom?: (i: number) => void }) {
  const e = extent(m)
  return <>
    <Fit w={e.x1 - e.x0 + 3} h={e.y1 - e.y0 + 3} deps={m.smiles + style} depth={2} />
    <Rock amp={0.5} speed={0.35}><MolMesh atoms={m.atoms} bonds={m.bonds} showH={showH} style={style} glow={glow} onAtom={onAtom} /></Rock>
  </>
}

// -------------------------------------------------------------------- reactions
type Placed = { mol: Mol; coef: number; x: number; y: number; w: number; h: number; stage: number }
export function layoutReaction(rx: Reaction, mols: Record<string, Mol>) {
  const GAP = 1.6, ARROW = 4.2
  const stages = rx.stages.map(st => st.map(sp => { const m = mols[sp.mol]; const e = extent(m); return { mol: m, coef: sp.coef, w: e.x1 - e.x0 + 1, h: e.y1 - e.y0 + 1, cx: (e.x1 + e.x0) / 2, cy: (e.y1 + e.y0) / 2 } }))
  const widths = stages.map(st => st.reduce((s, p) => s + p.w + (p.coef > 1 ? 1.2 : 0), 0) + GAP * (st.length - 1))
  const total = widths.reduce((a, b) => a + b, 0) + ARROW * (stages.length - 1)
  const vertical = total > 34 && stages.length > 1
  const placed: Placed[] = [], arrows: { a: [number, number]; b: [number, number]; label: string; rev: boolean }[] = [], plus: [number, number, number][] = []
  if (!vertical) {
    let x = -total / 2
    stages.forEach((st, si) => {
      for (let k = 0; k < st.length; k++) {
        const p = st[k]; if (p.coef > 1) x += 1.2
        placed.push({ mol: p.mol, coef: p.coef, x: x + p.w / 2 - p.cx, y: -p.cy, w: p.w, h: p.h, stage: si }); x += p.w
        if (k < st.length - 1) { plus.push([x + GAP / 2, 0, si]); x += GAP }
      }
      if (si < stages.length - 1) { arrows.push({ a: [x + 0.5, 0], b: [x + ARROW - 0.5, 0], label: rx.arrows[si] ?? '', rev: rx.reversible.includes(si) }); x += ARROW }
    })
    const H = Math.max(...placed.map(p => p.h))
    return { placed, arrows, plus, W: total, H: H + 3 }
  }
  // one stage per row, arrows pointing down
  const rowH = stages.map(st => Math.max(...st.map(p => p.h)))
  const Htot = rowH.reduce((a, b) => a + b, 0) + 3.2 * (stages.length - 1)
  let y = Htot / 2
  stages.forEach((st, si) => {
    const yc = y - rowH[si] / 2
    let x = -widths[si] / 2
    for (let k = 0; k < st.length; k++) {
      const p = st[k]; if (p.coef > 1) x += 1.2
      placed.push({ mol: p.mol, coef: p.coef, x: x + p.w / 2 - p.cx, y: yc - p.cy, w: p.w, h: p.h, stage: si }); x += p.w
      if (k < st.length - 1) { plus.push([x + GAP / 2, yc, si]); x += GAP }
    }
    y -= rowH[si]
    if (si < stages.length - 1) { arrows.push({ a: [0, y - 0.4], b: [0, y - 2.8], label: rx.arrows[si] ?? '', rev: rx.reversible.includes(si) }); y -= 3.2 }
  })
  return { placed, arrows, plus, W: Math.max(...widths) + 2, H: Htot + 2 }
}

function Grow({ on, children, position }: { on: boolean; children: React.ReactNode; position: [number, number, number] }) {
  const g = useRef<THREE.Group>(null), s = useRef(on ? 1 : 0)
  useFrame((_, dt) => { if (!g.current) return; s.current += ((on ? 1 : 0) - s.current) * Math.min(1, dt * 5); g.current.scale.setScalar(Math.max(0.001, s.current)); g.current.visible = s.current > 0.01 })
  return <group ref={g} position={position}>{children}</group>
}

function Arrow3D({ a, b, label, rev, on }: { a: [number, number]; b: [number, number]; label: string; rev: boolean; on: boolean }) {
  const A = new THREE.Vector3(a[0], a[1], 0), B = new THREE.Vector3(b[0], b[1], 0)
  const shaft = useRef<THREE.Mesh>(null), head = useRef<THREE.Mesh>(null), shaft2 = useRef<THREE.Mesh>(null), head2 = useRef<THREE.Mesh>(null)
  const prog = useRef(0)
  useFrame((_, dt) => {
    prog.current += ((on ? 1 : 0) - prog.current) * Math.min(1, dt * 4)
    const d = B.clone().sub(A), n = new THREE.Vector3(-d.y, d.x, 0).normalize().multiplyScalar(rev ? 0.14 : 0)
    const end = A.clone().addScaledVector(d, Math.max(0.02, prog.current))
    if (shaft.current) placeCyl(shaft.current, A.clone().add(n), end.clone().add(n).addScaledVector(d.clone().normalize(), -0.3), 0.06)
    if (head.current) { head.current.position.copy(end.clone().add(n).addScaledVector(d.clone().normalize(), -0.15)); head.current.quaternion.setFromUnitVectors(UP, d.clone().normalize()); head.current.visible = prog.current > 0.1 }
    if (rev && shaft2.current && head2.current) {
      placeCyl(shaft2.current, end.clone().sub(n).addScaledVector(d.clone().normalize(), -0.05), A.clone().sub(n).addScaledVector(d.clone().normalize(), 0.3), 0.06)
      head2.current.position.copy(A.clone().sub(n).addScaledVector(d.clone().normalize(), 0.15)); head2.current.quaternion.setFromUnitVectors(UP, d.clone().normalize().negate())
      head2.current.visible = prog.current > 0.6
    }
  })
  const mid = A.clone().add(B).multiplyScalar(0.5)
  const vertical = Math.abs(b[0] - a[0]) < 0.01
  return <group>
    <mesh ref={shaft} geometry={CYL}><meshStandardMaterial color="#fbbf24" emissive="#7c5a00" /></mesh>
    <mesh ref={head}><coneGeometry args={[0.22, 0.4, 16]} /><meshStandardMaterial color="#fbbf24" emissive="#7c5a00" /></mesh>
    {rev && <><mesh ref={shaft2} geometry={CYL}><meshStandardMaterial color="#fbbf24" emissive="#7c5a00" /></mesh>
      <mesh ref={head2}><coneGeometry args={[0.22, 0.4, 16]} /><meshStandardMaterial color="#fbbf24" emissive="#7c5a00" /></mesh></>}
    {label && <Html position={[mid.x + (vertical ? 0.5 : 0), mid.y + (vertical ? 0 : 0.75), 0]} center={!vertical} zIndexRange={[5, 0]}>
      <span className="rx-cond">{label}</span></Html>}
  </group>
}

export function ReactionView({ rx, mols, shown, showH, style }: { rx: Reaction; mols: Record<string, Mol>; shown: number; showH: boolean; style: 'ballstick' | 'spacefill' }) {
  const L = useMemo(() => layoutReaction(rx, mols), [rx, mols])
  return <>
    <Fit w={L.W} h={L.H} deps={rx.title} depth={1} />
    {L.placed.map((p, i) => <Grow key={i} on={p.stage <= shown} position={[p.x, p.y, 0]}>
      <Rock amp={0.4} speed={0.45} phase={i}><MolMesh atoms={p.mol.atoms} bonds={p.mol.bonds} showH={showH} style={style} /></Rock>
      <Html position={[0, -p.h / 2 - 0.5, 0]} center zIndexRange={[5, 0]}><span className="rx-name">{p.coef > 1 ? <b>{p.coef} × </b> : null}{p.mol.name}</span></Html>
    </Grow>)}
    {L.plus.map(([x, y, s], i) => s <= shown && <Html key={'p' + i} position={[x, y, 0]} center zIndexRange={[5, 0]}><span className="rx-plus">+</span></Html>)}
    {L.arrows.map((a, i) => <Arrow3D key={i} {...a} on={i < shown} />)}
  </>
}

// -------------------------------------------------------------------- mechanisms (atoms move between stages)
export function MechanismView({ mech, tRef, showH }: { mech: Mechanism; tRef: React.MutableRefObject<number>; showH: boolean }) {
  const ids = useMemo(() => Object.keys(mech.els), [mech])
  const bondKeys = useMemo(() => {
    const s = new Set<string>()
    mech.stages.forEach(st => st.bonds.forEach(([a, b]) => s.add([a, b].sort().join('|'))))
    return [...s]
  }, [mech])
  const orders = useMemo(() => mech.stages.map(st => { const m = new Map<string, number>(); st.bonds.forEach(([a, b, o]) => m.set([a, b].sort().join('|'), o)); return m }), [mech])
  const atomRefs = useRef<(THREE.Mesh | null)[]>([]), lineRefs = useRef<(THREE.Mesh | null)[][]>([]), labRefs = useRef<(THREE.Group | null)[]>([])
  const [labels, setLabels] = useState<Record<string, number>>({})
  const lastStage = useRef(-1)
  const extentAll = useMemo(() => {
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9
    mech.stages.forEach(st => Object.values(st.pos).forEach(([x, y]) => { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y) }))
    return { w: x1 - x0 + 2, h: y1 - y0 + 2 }
  }, [mech])
  const tmp = useMemo(() => ({ a: new THREE.Vector3(), b: new THREE.Vector3(), d: new THREE.Vector3(), o: new THREE.Vector3() }), [])

  const posAt = (id: string, t: number, out: THREE.Vector3) => {
    const n = mech.stages.length, k = Math.max(0, Math.min(n - 1, Math.floor(t))), k2 = Math.min(n - 1, k + 1)
    let f = t - k; f = f * f * (3 - 2 * f)
    const pa = mech.stages[k].pos[id], pb = mech.stages[k2].pos[id]
    const A = pa ?? pb, B = pb ?? pa
    out.set(A[0] + (B[0] - A[0]) * f, A[1] + (B[1] - A[1]) * f, A[2] + (B[2] - A[2]) * f)
    return f
  }

  useFrame(() => {
    const t = tRef.current, n = mech.stages.length
    const k = Math.max(0, Math.min(n - 1, Math.floor(t))), k2 = Math.min(n - 1, k + 1)
    ids.forEach((id, i) => {
      const m = atomRefs.current[i]; if (!m) return
      posAt(id, t, m.position)
      m.visible = showH || mech.els[id] !== 'H'
      const lg = labRefs.current[i]; if (lg) lg.position.copy(m.position).add(new THREE.Vector3(0.35, 0.45, 0))
    })
    bondKeys.forEach((key, bi) => {
      const [a, b] = key.split('|')
      let f = t - k; f = f * f * (3 - 2 * f)
      const oa = orders[k].get(key) ?? 0, ob = orders[k2].get(key) ?? 0
      const ord = f < 0.5 ? (oa || ob) : (ob || oa)
      const vis = oa && ob ? 1 : oa ? 1 - f : ob ? f : 0
      const hidden = !showH && (mech.els[a] === 'H' || mech.els[b] === 'H')
      posAt(a, t, tmp.a); posAt(b, t, tmp.b)
      tmp.d.copy(tmp.b).sub(tmp.a)
      const len = tmp.d.length(); tmp.d.normalize()
      tmp.o.set(0, 0, 1).cross(tmp.d); if (tmp.o.length() < 1e-3) tmp.o.set(1, 0, 0); tmp.o.normalize()
      const offs = ord === 2 ? [-0.11, 0.11] : ord === 3 ? [-0.15, 0, 0.15] : [0]
      const lines = lineRefs.current[bi] ?? []
      lines.forEach((mesh, li) => {
        if (!mesh) return
        const s = offs[li]
        mesh.visible = !hidden && vis > 0.05 && s !== undefined && len < 3.2
        if (!mesh.visible) return
        const A = tmp.a.clone().addScaledVector(tmp.o, s), B = tmp.b.clone().addScaledVector(tmp.o, s)
        placeCyl(mesh, A, B, ord === 1 ? 0.09 : 0.06);
        (mesh.material as THREE.MeshStandardMaterial).opacity = vis
      })
    })
    const near = Math.round(Math.max(0, Math.min(n - 1, t)))
    if (near !== lastStage.current) { lastStage.current = near; setLabels(mech.stages[near].charges) }
  })

  return <>
    <Fit w={extentAll.w} h={extentAll.h} deps={mech.title} depth={2} />
    {ids.map((id, i) => <mesh key={id} ref={el => { atomRefs.current[i] = el }} geometry={SPH} scale={atomR(mech.els[id], 'ballstick')}>
      <meshStandardMaterial color={elColor(mech.els[id])} roughness={0.35} />
    </mesh>)}
    {bondKeys.map((k, bi) => <group key={k}>{[0, 1, 2].map(li => <mesh key={li} ref={el => { (lineRefs.current[bi] ??= [])[li] = el }} geometry={CYL}>
      <meshStandardMaterial color="#cbd5e1" roughness={0.5} transparent />
    </mesh>)}</group>)}
    {ids.map((id, i) => <group key={'l' + id} ref={el => { labRefs.current[i] = el }}>
      {labels[id] ? <Html center zIndexRange={[5, 0]}><span className={`qlabel ${labels[id] > 0 ? 'pos' : 'neg'}`}>{labels[id] > 0 ? '+' : '−'}</span></Html> : null}
    </group>)}
  </>
}

// -------------------------------------------------------------------- hydrogen bonds
export function HBondView({ scene, showH }: { scene: HBondScene; showH: boolean }) {
  const all = scene.mols.flatMap(m => m.atoms)
  const xs = all.map(a => a[1]), ys = all.map(a => a[2])
  const W = Math.max(...xs) - Math.min(...xs) + 3, H = Math.max(...ys) - Math.min(...ys) + 3
  const dashes = useMemo(() => scene.hbonds.flatMap(([a, h, b, o]) => {
    const A = new THREE.Vector3(...scene.mols[a].atoms[h].slice(1, 4) as [number, number, number]), B = new THREE.Vector3(...scene.mols[b].atoms[o].slice(1, 4) as [number, number, number])
    const out: { a: THREE.Vector3; b: THREE.Vector3 }[] = []
    const N = 6
    for (let i = 0; i < N; i++) out.push({ a: A.clone().lerp(B, (i + 0.15) / N), b: A.clone().lerp(B, (i + 0.6) / N) })
    return out
  }), [scene])
  return <>
    <Fit w={W} h={H} deps={scene.title} depth={2} />
    <Rock amp={0.45} speed={0.3}>
      {scene.mols.map((m, i) => <MolMesh key={i} atoms={m.atoms} bonds={m.bonds} showH={showH} />)}
      {dashes.map((d, i) => <Seg key={i} a={d.a} b={d.b} color="#38bdf8" r={0.05} />)}
      {scene.hbonds.map(([a, h, b, o], i) => { const A = scene.mols[a].atoms[h], B = scene.mols[b].atoms[o]
        return <Html key={'t' + i} position={[(A[1] + B[1]) / 2, (A[2] + B[2]) / 2 + 0.35, (A[3] + B[3]) / 2]} center zIndexRange={[5, 0]}><span className="rx-cond">H-bond {scene.lengths[i]} Å</span></Html> })}
    </Rock>
  </>
}
