// Procedural 3D models for NCERT Biology XI Ch. 16 (Excretory Products and their Elimination):
// Fig 16.2 kidney L.S., Fig 16.3 nephron, Fig 16.4 Malpighian body, Fig 16.5 reabsorption/secretion,
// Fig 16.6 counter-current mechanism. Shapes follow the textbook diagrams; every part is clickable.
import { useMemo, useRef } from 'react'
import { useFrame, ThreeEvent } from '@react-three/fiber'
import { Html } from '@react-three/drei'
import * as THREE from 'three'

type V = [number, number, number]
const v3 = (p: V) => new THREE.Vector3(...p)
const curve = (pts: V[], tension = 0.5) => new THREE.CatmullRomCurve3(pts.map(v3), false, 'catmullrom', tension)

export type Pick = (id: string) => void
type Common = { sel: string | null; onPick: Pick; labels: boolean }

/** deterministic random numbers */
function rng(seed: number) { return () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646 } }

function Tube({ c, r, color, id, sel, onPick, opacity = 1, emissive, seg = 200, colors }: {
  c: THREE.Curve<THREE.Vector3>; r: number; color: string; id?: string; sel?: string | null; onPick?: Pick; opacity?: number; emissive?: string; seg?: number
  colors?: (u: number) => THREE.Color
}) {
  const geo = useMemo(() => {
    const g = new THREE.TubeGeometry(c, seg, r, 12, false)
    if (colors) {
      const n = g.attributes.position.count, col = new Float32Array(n * 3)
      for (let i = 0; i <= seg; i++) {
        const cc = colors(i / seg)
        for (let j = 0; j <= 12; j++) { const k = (i * 13 + j) * 3; col[k] = cc.r; col[k + 1] = cc.g; col[k + 2] = cc.b }
      }
      g.setAttribute('color', new THREE.BufferAttribute(col, 3))
    }
    return g
  }, [c, r, seg, colors])
  const on = id && sel === id
  return <mesh geometry={geo} onClick={id && onPick ? (e: ThreeEvent<MouseEvent>) => { e.stopPropagation(); onPick(id) } : undefined}>
    <meshStandardMaterial color={colors ? '#ffffff' : on ? '#fde047' : color} vertexColors={!!colors} roughness={0.45} metalness={0.05}
      emissive={on ? '#f5b301' : emissive ?? '#000'} emissiveIntensity={on ? 0.55 : emissive ? 0.25 : 0}
      transparent={opacity < 1} opacity={opacity} depthWrite={opacity >= 1} />
  </mesh>
}

function Label({ at, text, on, onClick, small }: { at: V | THREE.Vector3; text: string; on?: boolean; onClick?: () => void; small?: boolean }) {
  const p = Array.isArray(at) ? at : at.toArray()
  return <Html position={p as V} center zIndexRange={[20, 0]}>
    <div className={`tag ${small ? 'small' : ''} ${on ? 'on' : ''}`} style={{ cursor: onClick ? 'pointer' : 'default' }}
      onClick={onClick ? () => setTimeout(onClick, 0) : undefined}>{text}</div>
  </Html>
}

/** Particles moving along a curve (filtrate / blood). */
function Flow({ c, n, color, speed = 0.08, size = 0.045, offset = 0 }: { c: THREE.Curve<THREE.Vector3>; n: number; color: string; speed?: number; size?: number; offset?: number }) {
  const ref = useRef<THREE.InstancedMesh>(null)
  const m = useMemo(() => new THREE.Matrix4(), []), t = useRef(offset)
  useFrame((_, dt) => {
    t.current += Math.min(dt, 0.05) * speed
    if (!ref.current) return
    for (let i = 0; i < n; i++) {
      const u = (i / n + t.current) % 1
      m.makeTranslation(c.getPointAt(u)); ref.current.setMatrixAt(i, m)
    }
    ref.current.instanceMatrix.needsUpdate = true
  })
  return <instancedMesh ref={ref} args={[undefined, undefined, n]}>
    <sphereGeometry args={[size, 8, 6]} /><meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.7} />
  </instancedMesh>
}

/** A tangle of capillary loops (glomerulus). */
function Glomerulus({ at, R, n, r, id, sel, onPick, color = '#e11d48' }: { at: V; R: number; n: number; r: number; id: string; sel: string | null; onPick: Pick; color?: string }) {
  const curves = useMemo(() => {
    const rand = rng(7), out: THREE.Curve<THREE.Vector3>[] = []
    for (let k = 0; k < n; k++) {
      const pts: THREE.Vector3[] = []
      const axis = new THREE.Vector3(rand() - 0.5, rand() - 0.5, rand() - 0.5).normalize()
      const base = new THREE.Vector3().crossVectors(axis, new THREE.Vector3(0.3, 1, 0.2)).normalize()
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * Math.PI * 2
        const p = base.clone().applyAxisAngle(axis, a).multiplyScalar(R * (0.55 + 0.45 * rand()))
        p.add(new THREE.Vector3(rand() - 0.5, rand() - 0.5, rand() - 0.5).multiplyScalar(R * 0.35))
        pts.push(p.add(v3(at)))
      }
      out.push(new THREE.CatmullRomCurve3(pts, true, 'catmullrom', 0.5))
    }
    return out
  }, [at, R, n])
  return <group>{curves.map((c, i) => <Tube key={i} c={c} r={r} color={color} id={id} sel={sel} onPick={onPick} seg={60} />)}</group>
}

/** Open cup = Bowman's capsule, cut away at the front so the glomerulus shows. */
function Capsule({ at, R, id, sel, onPick, wall = '#c7e86b', space = '#7dd3fc', cut = true }: { at: V; R: number; id: string; sel: string | null; onPick: Pick; wall?: string; space?: string; cut?: boolean }) {
  const on = sel === id
  const click = (e: ThreeEvent<MouseEvent>) => { e.stopPropagation(); onPick(id) }
  // sphere opened at the top (vascular pole) and, when cut, at the front
  // three.js sphere: phi = π/2 faces +z (the viewer); leave a window there
  const phiStart = cut ? Math.PI * 0.5 + Math.PI * 0.42 : 0, phiLen = cut ? Math.PI * 1.16 : Math.PI * 2
  return <group position={at} onClick={click}>
    <mesh rotation={[0, 0, 0]}>
      <sphereGeometry args={[R, 40, 28, phiStart, phiLen, 0.42, Math.PI - 0.42]} />
      <meshStandardMaterial color={on ? '#fde047' : wall} side={THREE.DoubleSide} roughness={0.6} emissive={on ? '#f5b301' : '#000'} emissiveIntensity={on ? 0.4 : 0} />
    </mesh>
    <mesh>
      <sphereGeometry args={[R * 0.86, 40, 28, phiStart, phiLen, 0.5, Math.PI - 0.5]} />
      <meshStandardMaterial color={space} side={THREE.DoubleSide} transparent opacity={0.55} depthWrite={false} />
    </mesh>
  </group>
}

function Arrow({ from, to, color, label, labels, flow = true }: { from: THREE.Vector3; to: THREE.Vector3; color: string; label: string; labels: boolean; flow?: boolean }) {
  const dir = to.clone().sub(from), len = dir.length()
  const q = useMemo(() => new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize()), [from, to])
  const dot = useRef<THREE.Mesh>(null), t = useRef(Math.random())
  useFrame((_, dt) => {
    t.current = (t.current + Math.min(dt, 0.05) * 0.7) % 1
    if (dot.current) dot.current.position.copy(from.clone().lerp(to, t.current))
  })
  const mid = from.clone().lerp(to, 0.5)
  return <group>
    <mesh position={mid} quaternion={q}><cylinderGeometry args={[0.018, 0.018, len * 0.82, 6]} /><meshBasicMaterial color={color} /></mesh>
    <mesh position={to} quaternion={q}><coneGeometry args={[0.07, 0.18, 12]} /><meshBasicMaterial color={color} /></mesh>
    {flow && <mesh ref={dot}><sphereGeometry args={[0.055, 10, 8]} /><meshStandardMaterial color={color} emissive={color} emissiveIntensity={1} /></mesh>}
    {labels && <Html position={to.clone().add(dir.clone().normalize().multiplyScalar(0.28))} center zIndexRange={[15, 0]}>
      <div className="chem" style={{ borderColor: color, color }}>{label}</div></Html>}
  </group>
}

// =================================================================================== NEPHRON
export type NephronMode = 'structure' | 'reabsorb' | 'counter'
const Y_TOP_MED = 0, Y_BOTTOM = -5.8
const interstitium = (y: number) => y >= Y_TOP_MED ? 300 : 300 + 900 * Math.min(1, (Y_TOP_MED - y) / (Y_TOP_MED - Y_BOTTOM + 0.2))
const osmColor = (o: number) => {
  // book colours: dilute = red, concentrated = light blue
  const k = THREE.MathUtils.clamp((o - 200) / 1000, 0, 1)
  return new THREE.Color('#e11d48').lerp(new THREE.Color('#7dd3fc'), k)
}

function coil(a: V, b: V, turns: number, amp: number, n = 40, phase = 0): V[] {
  const A = v3(a), B = v3(b), d = B.clone().sub(A)
  const perp = new THREE.Vector3(-d.y, d.x, 0).normalize()
  const out: V[] = []
  for (let i = 0; i <= n; i++) {
    const u = i / n, env = Math.sin(Math.PI * u)
    const p = A.clone().addScaledVector(d, u).addScaledVector(perp, amp * env * Math.sin(u * Math.PI * 2 * turns + phase))
    p.z += amp * 0.8 * env * Math.cos(u * Math.PI * 2 * turns + phase)
    out.push(p.toArray() as V)
  }
  return out
}

export function useNephronGeometry() {
  return useMemo(() => {
    const capC: V = [-3, 3.3, 0]
    const pct = curve([[-3, 2.72, 0], ...coil([-3, 2.5, 0], [-1.3, 1.1, 0], 2.5, 0.38).slice(1), [-1.2, 0.6, 0]])
    const desc = curve([[-1.2, 0.6, 0], [-1.2, -1.5, 0], [-1.2, -4.6, 0], [-1.18, Y_BOTTOM + 0.35, 0]])
    const bend = curve([[-1.18, Y_BOTTOM + 0.35, 0], [-1.05, Y_BOTTOM, 0], [-0.75, Y_BOTTOM, 0], [-0.62, Y_BOTTOM + 0.35, 0]])
    const ascThin = curve([[-0.62, Y_BOTTOM + 0.35, 0], [-0.6, -4, 0], [-0.6, -2.2, 0]])
    const ascThick = curve([[-0.6, -2.2, 0], [-0.6, 0.4, 0], [-0.7, 1.8, 0.35], [-1.5, 3.3, 0.45], [-2.25, 3.95, 0.4]])
    const dct = curve([[-2.25, 3.95, 0.4], ...coil([-2.0, 4.1, 0.3], [1.55, 3.0, 0], 2.5, 0.3, 40, 1).slice(1), [1.78, 2.9, 0]])
    const cd = curve([[1.85, 4.7, 0], [1.85, 2.9, 0], [1.9, -1, 0], [2.0, Y_BOTTOM - 0.4, 0]])
    const affer = curve([[-5, 4.7, 0.1], [-4.1, 4.3, 0.1], [-3.4, 4.05, 0.05], [-3.1, 3.72, 0]])
    const effer = curve([[-2.9, 3.74, 0], [-2.65, 4.05, -0.1], [-2.3, 4.25, -0.35], [-1.9, 3.6, -0.45], [-1.9, 2.2, -0.45]])
    const vasa = curve([[-1.9, 2.2, -0.45], [-1.75, 0.5, -0.3], [-1.72, -3, -0.25], [-1.62, Y_BOTTOM - 0.25, -0.2], [-0.9, Y_BOTTOM - 0.6, -0.2],
      [-0.15, Y_BOTTOM - 0.25, -0.2], [-0.08, -3, -0.25], [-0.1, 0.5, -0.3], [0.2, 1.6, -0.4], [0.9, 2.4, -0.5]])
    // peritubular capillaries: wavy vessels following the PCT and DCT
    const rand = rng(3)
    const peri: THREE.Curve<THREE.Vector3>[] = []
    for (const [c, k] of [[pct, 3], [dct, 3]] as [THREE.Curve<THREE.Vector3>, number][]) {
      for (let j = 0; j < k; j++) {
        const pts: THREE.Vector3[] = []
        for (let i = 0; i <= 14; i++) {
          const p = c.getPointAt(Math.min(1, Math.max(0, (i / 14) * 0.92 + 0.04)))
          pts.push(p.add(new THREE.Vector3(rand() - 0.5, rand() - 0.5, rand() - 0.5).multiplyScalar(0.55)))
        }
        peri.push(new THREE.CatmullRomCurve3(pts))
      }
    }
    // ladder links of the vasa recta
    const rungs = [-1.2, -2.6, -4, -5.2].map(y => curve([[-1.72, y, -0.25], [-0.9, y - 0.25, -0.45], [-0.08, y, -0.25]]))
    const all = new THREE.CurvePath<THREE.Vector3>()
    ;[pct, desc, bend, ascThin, ascThick, dct].forEach(c => all.add(c))
    return { capC, pct, desc, bend, ascThin, ascThick, dct, cd, affer, effer, vasa, peri, rungs, all }
  }, [])
}

const NEPHRON_LABELS: { id: string; text: string; at: V }[] = [
  { id: 'glomerulus', text: 'Glomerulus', at: [-4.15, 3.25, 0.3] },
  { id: 'bowman', text: "Bowman's capsule", at: [-3.9, 2.55, 0.3] },
  { id: 'afferent', text: 'Afferent arteriole', at: [-4.7, 4.95, 0] },
  { id: 'efferent', text: 'Efferent arteriole', at: [-1.55, 5.05, 0] },
  { id: 'pct', text: 'Proximal convoluted tubule', at: [-3.15, 1.35, 0.4] },
  { id: 'dct', text: 'Distal convoluted tubule', at: [0.15, 4.35, 0.4] },
  { id: 'jga', text: 'JGA', at: [-2.65, 4.3, 0.6] },
  { id: 'desc', text: 'Descending limb', at: [-2.25, -3.3, 0.2] },
  { id: 'asc', text: 'Ascending limb', at: [0.45, -3.9, 0.2] },
  { id: 'cd', text: 'Collecting duct', at: [3.05, -2.4, 0] },
  { id: 'vasa', text: 'Vasa recta', at: [-1.1, Y_BOTTOM - 0.95, 0] },
  { id: 'peri', text: 'Peritubular capillaries', at: [-0.05, 2.15, 0.9] },
]

// reabsorption (out of the tubule) and secretion (into it): Fig. 16.5 and §16.3
const EXCHANGE: { seg: 'pct' | 'desc' | 'ascThin' | 'ascThick' | 'dct' | 'cd'; u: number; dir: 'out' | 'in'; label: string; side?: number }[] = [
  { seg: 'pct', u: 0.08, dir: 'out', label: 'HCO₃⁻' }, { seg: 'pct', u: 0.27, dir: 'out', label: 'NaCl' }, { seg: 'pct', u: 0.46, dir: 'out', label: 'H₂O' },
  { seg: 'pct', u: 0.65, dir: 'out', label: 'Nutrients' }, { seg: 'pct', u: 0.84, dir: 'out', label: 'K⁺' },
  { seg: 'pct', u: 0.36, dir: 'in', label: 'H⁺' }, { seg: 'pct', u: 0.74, dir: 'in', label: 'NH₃' },
  { seg: 'desc', u: 0.55, dir: 'out', label: 'H₂O', side: -1 },
  { seg: 'ascThick', u: 0.2, dir: 'out', label: 'NaCl', side: 1 }, { seg: 'ascThin', u: 0.12, dir: 'out', label: 'NaCl', side: 1 },
  { seg: 'ascThin', u: 0.85, dir: 'in', label: 'Urea', side: 1 },
  { seg: 'dct', u: 0.25, dir: 'out', label: 'NaCl' }, { seg: 'dct', u: 0.5, dir: 'out', label: 'H₂O' }, { seg: 'dct', u: 0.75, dir: 'out', label: 'HCO₃⁻' },
  { seg: 'dct', u: 0.45, dir: 'in', label: 'K⁺' }, { seg: 'dct', u: 0.85, dir: 'in', label: 'H⁺' },
  { seg: 'cd', u: 0.55, dir: 'out', label: 'H₂O', side: 1 }, { seg: 'cd', u: 0.82, dir: 'out', label: 'Urea', side: -1 },
  { seg: 'cd', u: 0.9, dir: 'out', label: 'H₂O', side: 1 }, { seg: 'cd', u: 0.3, dir: 'in', label: 'H⁺ / K⁺', side: 1 },
]

export function NephronView({ mode, sel, onPick, labels, flow }: Common & { mode: NephronMode; flow: boolean }) {
  const g = useNephronGeometry()
  const counter = mode === 'counter'
  // filtrate osmolarity along each segment (Fig. 16.6)
  const osm = useMemo(() => ({
    desc: (u: number) => osmColor(interstitium(g.desc.getPointAt(u).y)),
    bend: () => osmColor(1200),
    ascThin: (u: number) => osmColor(Math.max(200, interstitium(g.ascThin.getPointAt(u).y) - 200)),
    ascThick: (u: number) => osmColor(Math.max(200, interstitium(g.ascThick.getPointAt(u).y) - 250 - 60 * u)),
    dct: (u: number) => osmColor(200 + 100 * u),
    cd: (u: number) => osmColor(Math.max(300, interstitium(g.cd.getPointAt(u).y))),
    pct: () => osmColor(300),
    vasa: (u: number) => osmColor(interstitium(g.vasa.getPointAt(u).y)),
  }), [g])
  const yellow = '#f5c542', red = '#dc2626'
  const tubeR = 0.1
  const P = (id: string) => ({ id, sel, onPick })

  const arrows = useMemo(() => EXCHANGE.map(x => {
    const c = x.seg === 'cd' ? g.cd : g[x.seg]
    const p = c.getPointAt(x.u), t = c.getTangentAt(x.u)
    let n: THREE.Vector3
    if (x.seg === 'pct' || x.seg === 'dct') {
      // as in Fig. 16.5: reabsorbed substances leave upwards, secreted ones come in from below
      n = new THREE.Vector3(0, x.dir === 'out' ? 1 : -1, 0)
    } else {
      n = new THREE.Vector3(-t.y, t.x, 0).normalize()
      if (Math.sign(n.x || 1) !== (x.side ?? 1)) n.negate()
    }
    const far = p.clone().addScaledVector(n, x.seg === 'pct' || x.seg === 'dct' ? 0.95 : 0.8), near = p.clone().addScaledVector(n, 0.15)
    return { ...x, from: x.dir === 'out' ? near : far, to: x.dir === 'out' ? far : near }
  }), [g])

  return <group position={[0.4, 0.6, 0]}>
    {/* cortex and medulla (the interstitium) */}
    <Zones counter={counter} labels={labels} />
    <Glomerulus at={g.capC} R={0.34} n={7} r={0.035} {...P('glomerulus')} />
    <Capsule at={g.capC} R={0.56} {...P('bowman')} />
    <Tube c={g.affer} r={0.075} color={red} {...P('afferent')} />
    <Tube c={g.effer} r={0.055} color="#f43f5e" {...P('efferent')} />
    {g.peri.map((c, i) => <Tube key={i} c={c} r={0.022} color="#ef4444" {...P('peri')} opacity={mode === 'structure' ? 1 : 0.35} seg={80} />)}
    <Tube c={g.vasa} r={0.05} color={red} {...P('vasa')} colors={counter ? osm.vasa : undefined} />
    {g.rungs.map((c, i) => <Tube key={i} c={c} r={0.022} color={red} {...P('vasa')} seg={30} />)}
    <Tube c={g.pct} r={tubeR} color={yellow} {...P('pct')} colors={counter ? osm.pct : undefined} />
    <Tube c={g.desc} r={tubeR * 0.8} color={yellow} {...P('desc')} colors={counter ? osm.desc : undefined} />
    <Tube c={g.bend} r={tubeR * 0.8} color={yellow} {...P('desc')} colors={counter ? osm.bend : undefined} seg={30} />
    <Tube c={g.ascThin} r={tubeR * 0.75} color={yellow} {...P('asc')} colors={counter ? osm.ascThin : undefined} />
    <Tube c={g.ascThick} r={tubeR * 1.05} color={yellow} {...P('asc')} colors={counter ? osm.ascThick : undefined} />
    <Tube c={g.dct} r={tubeR} color={yellow} {...P('dct')} colors={counter ? osm.dct : undefined} />
    <Tube c={g.cd} r={0.16} color="#eab308" {...P('cd')} colors={counter ? osm.cd : undefined} />
    {/* JGA: where the DCT touches the afferent arteriole */}
    <mesh position={[-2.45, 4.05, 0.3]} onClick={e => { e.stopPropagation(); onPick('jga') }}>
      <sphereGeometry args={[0.2, 18, 14]} /><meshStandardMaterial color={sel === 'jga' ? '#fde047' : '#a855f7'} transparent opacity={0.75} />
    </mesh>

    {flow && <>
      <Flow c={g.all as unknown as THREE.Curve<THREE.Vector3>} n={70} color={counter ? '#fef08a' : '#fde68a'} speed={0.035} />
      <Flow c={g.cd} n={14} color="#fde68a" speed={0.08} />
      <Flow c={g.affer} n={8} color="#fecaca" speed={0.3} size={0.05} />
      <Flow c={g.vasa} n={30} color="#fecaca" speed={0.05} size={0.035} />
    </>}

    {mode === 'reabsorb' && arrows.map((a, i) =>
      <Arrow key={i} from={a.from} to={a.to} color={a.dir === 'out' ? '#22c55e' : '#fb923c'} label={a.label} labels={labels} />)}

    {counter && <CounterOverlay g={g} labels={labels} />}

    {labels && mode === 'structure' && NEPHRON_LABELS.map(l => <Label key={l.id} at={l.at} text={l.text} on={sel === l.id} onClick={() => onPick(l.id)} />)}
    {labels && mode === 'reabsorb' && [['pct', 'PCT', [-3.4, 1.5, 0.3]], ['desc', 'Descending limb', [-2.6, -4.7, 0.2]], ['asc', 'Ascending limb', [0.75, -5.1, 0.2]], ['dct', 'DCT', [1.15, 4.75, 0.3]], ['cd', 'Collecting duct', [3.0, -5.6, 0]]].map(([id, text, at]) =>
      <Label key={id as string} at={at as V} text={text as string} on={sel === id} onClick={() => onPick(id as string)} />)}
    {labels && counter && [['glomerulus', [-4.15, 3.25, 0.3]], ['desc', [-2.75, -4.7, 0.2]], ['asc', [0.95, -5.0, 0.2]], ['cd', [3.1, 4.4, 0]], ['vasa', [-1.1, Y_BOTTOM - 0.95, 0]]].map(([id, at]) =>
      <Label key={id as string} at={at as V} text={NEPHRON_LABELS.find(l => l.id === id)!.text} on={sel === id} onClick={() => onPick(id as string)} small />)}
  </group>
}

function Zones({ counter, labels }: { counter: boolean; labels: boolean }) {
  const med = useMemo(() => {
    const g = new THREE.PlaneGeometry(9.4, 6.8, 1, 40)
    const pos = g.attributes.position, col = new Float32Array(pos.count * 3)
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i) + (Y_TOP_MED - 3.4)
      const c = counter ? osmColor(interstitium(y)) : new THREE.Color('#5b7a2a')
      col.set([c.r, c.g, c.b], i * 3)
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3))
    return g
  }, [counter])
  return <group>
    <mesh position={[-1.4, 2.6, -1.1]}><planeGeometry args={[9.4, 5.2]} />
      <meshBasicMaterial color={counter ? osmColor(300) : '#3f6212'} transparent opacity={counter ? 0.16 : 0.22} depthWrite={false} /></mesh>
    <mesh position={[-1.4, Y_TOP_MED - 3.4, -1.1]} geometry={med}><meshBasicMaterial vertexColors transparent opacity={counter ? 0.3 : 0.2} depthWrite={false} /></mesh>
    <mesh position={[-1.4, Y_TOP_MED, -1.05]}><boxGeometry args={[9.4, 0.02, 0.02]} /><meshBasicMaterial color="#e2e8f0" /></mesh>
    {labels && <>
      <Html position={[-5.6, 4.6, -1]} center><div className="tag zone">Cortex</div></Html>
      <Html position={[-5.6, -0.6, -1]} center><div className="tag zone">Medulla</div></Html>
    </>}
  </group>
}

function CounterOverlay({ g, labels }: { g: ReturnType<typeof useNephronGeometry>; labels: boolean }) {
  // osmolarity scale (mOsmol/L) and the main exchanges of Fig. 16.6
  const levels = [300, 600, 900, 1200]
  const yOf = (o: number) => Y_TOP_MED - ((o - 300) / 900) * (Y_TOP_MED - Y_BOTTOM + 0.2)
  const A = (x1: number, y1: number, x2: number, y2: number) => [new THREE.Vector3(x1, y1, 0.3), new THREE.Vector3(x2, y2, 0.3)] as const
  const ex: [readonly [THREE.Vector3, THREE.Vector3], string, string][] = [
    [A(-1.3, -1.2, -2.0, -1.2), '#38bdf8', 'H₂O'], [A(-1.3, -3.4, -2.0, -3.4), '#38bdf8', 'H₂O'],
    [A(-0.5, -0.9, 0.2, -0.9), '#f472b6', 'NaCl'], [A(-0.5, -2.0, 0.2, -2.0), '#f472b6', 'NaCl'], [A(-0.5, -3.6, 0.2, -3.6), '#f472b6', 'NaCl'],
    [A(2.05, -1.6, 2.8, -1.6), '#38bdf8', 'H₂O'], [A(2.08, -3.6, 2.8, -3.6), '#38bdf8', 'H₂O'], [A(2.05, -4.6, 1.1, -4.6), '#a3e635', 'Urea'],
  ]
  const nums: [number, number, number][] = [[-1.45, 0.2, 300], [-1.45, -1.6, 600], [-1.45, -3.4, 900], [-1.45, -5.2, 1200],
    [-0.35, -4.6, 900], [-0.35, -2.6, 600], [-0.35, -0.6, 400], [-0.35, 1.3, 200], [2.35, 1.0, 300], [2.4, -5.6, 1200]]
  return <group>
    {levels.map(o => <group key={o}>
      <mesh position={[-1.4, yOf(o), -0.9]}><boxGeometry args={[9.4, 0.015, 0.015]} /><meshBasicMaterial color="#cbd5e1" transparent opacity={0.6} /></mesh>
      {labels && <Html position={[-6.4, yOf(o), -0.9]} center><div className="tag small">{o} mOsmol L⁻¹</div></Html>}
    </group>)}
    {ex.map(([[a, b], c, l], i) => <Arrow key={i} from={a} to={b} color={c} label={l} labels={labels} />)}
    {labels && nums.map(([x, y, o], i) => <Html key={i} position={[x, y, 0.35]} center><div className="osm">{o}</div></Html>)}
  </group>
}

// =================================================================================== MALPIGHIAN BODY
export function CorpuscleView({ sel, onPick, labels, flow }: Common & { flow: boolean }) {
  const P = (id: string) => ({ id, sel, onPick })
  const affer = useMemo(() => curve([[-3.2, 3.6, 0], [-2.2, 2.9, 0], [-1.1, 2.0, 0], [-0.5, 1.4, 0]]), [])
  const effer = useMemo(() => curve([[0.45, 1.45, 0], [0.95, 2.0, -0.1], [1.6, 2.6, -0.1], [2.3, 3.0, 0]]), [])
  const pct = useMemo(() => curve([[0, -2.2, 0], [0, -2.9, 0], [0.1, -3.8, 0], [0.6, -4.6, 0.2]]), [])
  // capillary loops hang from the vascular pole
  const loops = useMemo(() => {
    const out: THREE.Curve<THREE.Vector3>[] = []
    const rand = rng(11)
    for (let k = 0; k < 9; k++) {
      const a = (k / 9) * Math.PI * 2, rr = 0.6 + rand() * 0.55
      const dx = Math.cos(a) * rr, dz = Math.sin(a) * rr, depth = -0.6 - rand() * 0.9
      out.push(curve([[-0.35, 1.25, 0], [dx * 0.8 - 0.3, 0.6, dz * 0.8], [dx * 1.1, depth, dz * 1.1], [dx * 0.6 + 0.4, depth + 0.4, dz * 0.6], [dx * 0.7 + 0.35, 0.5, dz * 0.7], [0.35, 1.25, 0]]))
    }
    return out
  }, [])
  // what passes: small plasma solutes; what stays: blood cells and proteins
  const filtrate = useMemo(() => curve([[0.2, 0.2, 0.6], [0.6, -0.8, 1.0], [0.3, -1.8, 0.6], [0, -2.6, 0], [0.1, -3.8, 0], [0.6, -4.6, 0.2]]), [])
  return <group>
    <Tube c={affer} r={0.32} color="#e11d48" {...P('afferent')} />
    <Tube c={effer} r={0.2} color="#f43f5e" {...P('efferent')} />
    {loops.map((c, i) => <Tube key={i} c={c} r={0.11} color="#e11d48" {...P('glomerulus')} seg={80} />)}
    <Capsule at={[0, -0.1, 0]} R={2.3} {...P('bowman')} />
    <Tube c={pct} r={0.32} color="#c7e86b" {...P('pct')} />
    <Tube c={pct} r={0.22} color="#7dd3fc" opacity={0.0} />
    {flow && <>
      <Flow c={affer} n={10} color="#7f1d1d" size={0.13} speed={0.25} />
      <Flow c={effer} n={8} color="#7f1d1d" size={0.1} speed={0.3} />
      {loops.slice(0, 5).map((c, i) => <Flow key={i} c={c} n={5} color="#991b1b" size={0.07} speed={0.2} offset={i * 0.13} />)}
      <Flow c={filtrate} n={26} color="#fde047" size={0.06} speed={0.12} />
    </>}
    {labels && <>
      <Label at={[-3.1, 4.1, 0]} text="Afferent arteriole" on={sel === 'afferent'} onClick={() => onPick('afferent')} />
      <Label at={[2.5, 3.5, 0]} text="Efferent arteriole" on={sel === 'efferent'} onClick={() => onPick('efferent')} />
      <Label at={[0, 0.1, 1.9]} text="Glomerulus" on={sel === 'glomerulus'} onClick={() => onPick('glomerulus')} />
      <Label at={[2.75, -0.6, 0]} text="Bowman's capsule" on={sel === 'bowman'} onClick={() => onPick('bowman')} />
      <Label at={[1.9, -4.3, 0]} text="Proximal convoluted tubule" on={sel === 'pct'} onClick={() => onPick('pct')} />
      <Label at={[-1.9, -1.9, 1.2]} text="filtrate (no proteins)" small />
    </>}
  </group>
}

// =================================================================================== KIDNEY L.S.
function beanPoint(t: number, s = 1): [number, number] {
  // bean outline: an ellipse pulled in on the right side (the hilum)
  const x = 1.45 * Math.cos(t) - 0.62 * Math.exp(-((Math.atan2(Math.sin(t), Math.cos(t)) / 0.5) ** 2))
  const y = 2.05 * Math.sin(t)
  return [x * s, y * s]
}
function beanShape(s: number) {
  const sh = new THREE.Shape()
  for (let i = 0; i <= 120; i++) { const [x, y] = beanPoint((i / 120) * Math.PI * 2, s); i ? sh.lineTo(x, y) : sh.moveTo(x, y) }
  return sh
}

export function KidneySectionView({ sel, onPick, labels }: Common) {
  const P = (id: string) => ({ id, sel, onPick })
  const click = (id: string) => (e: ThreeEvent<MouseEvent>) => { e.stopPropagation(); onPick(id) }
  const geo = useMemo(() => {
    const back = new THREE.ExtrudeGeometry(beanShape(0.93), { depth: 0.5, bevelEnabled: true, bevelThickness: 0.55, bevelSize: 0.12, bevelSegments: 10, curveSegments: 60 })
    back.translate(0, 0, -1.05)
    const capsule = new THREE.ShapeGeometry(beanShape(1.0), 60)
    const cortex = new THREE.ShapeGeometry(beanShape(0.95), 60)
    // pyramids: cones fanning out from the pelvis
    const c = new THREE.Vector2(0.35, 0)
    const pyr: { geo: THREE.ExtrudeGeometry; apex: THREE.Vector2; mid: THREE.Vector2 }[] = []
    const angles = [70, 100, 130, 160, 190, 220, 250, 285]
    for (const deg of angles) {
      const t = THREE.MathUtils.degToRad(deg)
      const [ox, oy] = beanPoint(t, 0.8)
      const dir = new THREE.Vector2(ox - c.x, oy - c.y), L = dir.length(); dir.normalize()
      const perp = new THREE.Vector2(-dir.y, dir.x)
      const apex = c.clone().addScaledVector(dir, 0.62)
      const baseC = c.clone().addScaledVector(dir, L)
      const w = 0.36
      const sh = new THREE.Shape()
      sh.moveTo(apex.x, apex.y)
      sh.lineTo(baseC.x + perp.x * w, baseC.y + perp.y * w)
      sh.quadraticCurveTo(baseC.x + dir.x * 0.12, baseC.y + dir.y * 0.12, baseC.x - perp.x * w, baseC.y - perp.y * w)
      sh.lineTo(apex.x, apex.y)
      pyr.push({ geo: new THREE.ExtrudeGeometry(sh, { depth: 0.06, bevelEnabled: false }), apex, mid: apex.clone().lerp(baseC, 0.55) })
    }
    // pelvis: polygon joining the calyces to the hilum
    const pel = new THREE.Shape()
    const tips = pyr.map(p => p.apex.clone().lerp(c, 0.15))
    pel.moveTo(1.15, 0.3)
    for (const p of tips) pel.lineTo(p.x, p.y)
    pel.lineTo(1.15, -0.3); pel.lineTo(1.15, 0.3)
    return { back, capsule, cortex, pyr, pelvis: new THREE.ExtrudeGeometry(pel, { depth: 0.08, bevelEnabled: false }), tips }
  }, [])
  const ureter = useMemo(() => curve([[1.1, -0.15, 0.1], [1.5, -0.6, 0.05], [1.75, -1.6, 0], [1.8, -3.4, 0]]), [])
  const artery = useMemo(() => curve([[1.05, 0.35, 0.18], [1.6, 0.5, 0.2], [2.5, 0.55, 0.2]]), [])
  const vein = useMemo(() => curve([[1.05, 0.12, 0.22], [1.7, 0.0, 0.3], [2.5, -0.05, 0.3]]), [])
  const on = (id: string) => sel === id
  const mat = (id: string, color: string) => <meshStandardMaterial color={on(id) ? '#fde047' : color} emissive={on(id) ? '#f5b301' : '#000'} emissiveIntensity={on(id) ? 0.35 : 0} roughness={0.6} side={THREE.DoubleSide} />
  return <group>
    <mesh geometry={geo.back} onClick={click('capsule')}>{mat('capsule', '#b4314f')}</mesh>
    <mesh geometry={geo.capsule} position={[0, 0, 0.01]} onClick={click('capsule')}>{mat('capsule', '#f5d0c5')}</mesh>
    <mesh geometry={geo.cortex} position={[0, 0, 0.02]} onClick={click('cortex')}>{mat('cortex', '#e8637d')}</mesh>
    {geo.pyr.map((p, i) => <group key={i}>
      <mesh geometry={p.geo} position={[0, 0, 0.03]} onClick={click('pyramid')}>{mat('pyramid', '#9f1239')}</mesh>
      <Stripes apex={p.apex} geoKey={i} />
    </group>)}
    {/* columns of Bertini: the cortex between pyramids — clickable markers */}
    {geo.pyr.slice(0, -1).map((p, i) => {
      const m = p.mid.clone().lerp(geo.pyr[i + 1].mid, 0.5)
      return <mesh key={i} position={[m.x, m.y, 0.05]} onClick={click('column')}><circleGeometry args={[0.09, 16]} />
        <meshBasicMaterial color={on('column') ? '#fde047' : '#fda4af'} transparent opacity={on('column') ? 1 : 0.0} /></mesh>
    })}
    <mesh geometry={geo.pelvis} position={[0, 0, 0.06]} onClick={click('pelvis')}>{mat('pelvis', '#fdba74')}</mesh>
    {geo.tips.map((t, i) => <mesh key={i} position={[t.x, t.y, 0.16]} onClick={click('calyx')}>
      <sphereGeometry args={[0.13, 16, 12]} />{mat('calyx', '#7dd3fc')}</mesh>)}
    <Tube c={ureter} r={0.13} color="#fdba74" {...P('ureter')} />
    <Tube c={artery} r={0.09} color="#e11d48" {...P('artery')} />
    <Tube c={vein} r={0.11} color="#38bdf8" {...P('vein')} />
    {labels && <>
      <Label at={[-1.2, 2.25, 0.2]} text="Renal capsule" on={on('capsule')} onClick={() => onPick('capsule')} />
      <Label at={[-1.75, 0.6, 0.2]} text="Cortex" on={on('cortex')} onClick={() => onPick('cortex')} />
      <Label at={[-0.4, 1.75, 0.25]} text="Medullary pyramid" on={on('pyramid')} onClick={() => onPick('pyramid')} />
      <Label at={[-0.95, -1.05, 0.25]} text="Renal column (Bertini)" on={on('column')} onClick={() => onPick('column')} />
      <Label at={[0.25, 0.95, 0.3]} text="Calyx" on={on('calyx')} onClick={() => onPick('calyx')} />
      <Label at={[0.85, -0.55, 0.3]} text="Renal pelvis" on={on('pelvis')} onClick={() => onPick('pelvis')} />
      <Label at={[2.65, 0.85, 0.2]} text="Renal artery" on={on('artery')} onClick={() => onPick('artery')} />
      <Label at={[2.7, -0.35, 0.3]} text="Renal vein" on={on('vein')} onClick={() => onPick('vein')} />
      <Label at={[2.25, -2.6, 0]} text="Ureter" on={on('ureter')} onClick={() => onPick('ureter')} />
      <Label at={[1.15, 1.05, 0.2]} text="Hilum" on={on('hilum')} onClick={() => onPick('hilum')} />
    </>}
  </group>
}

/** Radial stripes inside a pyramid (collecting ducts), like the textbook drawing. */
function Stripes({ apex, geoKey }: { apex: THREE.Vector2; geoKey: number }) {
  const geo = useMemo(() => {
    const c = new THREE.Vector2(0.35, 0)
    const dir = apex.clone().sub(c).normalize(), perp = new THREE.Vector2(-dir.y, dir.x)
    const pts: number[] = []
    for (let k = -3; k <= 3; k++) {
      const a = apex.clone().addScaledVector(dir, 0.08)
      const b = apex.clone().addScaledVector(dir, 0.75).addScaledVector(perp, k * 0.085)
      pts.push(a.x, a.y, 0.1, b.x, b.y, 0.1)
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); return g
  }, [apex, geoKey])
  return <lineSegments geometry={geo}><lineBasicMaterial color="#fecdd3" transparent opacity={0.7} /></lineSegments>
}
