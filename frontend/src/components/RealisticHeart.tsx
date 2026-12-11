import { useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { Html } from '@react-three/drei'
import * as THREE from 'three'
import { PARTS } from './heartData'
import type { PartId } from './heartData'

/* ------------------------------------------------------------------ shape
   A unit sphere is reshaped into a heart: wide base on top, apex pointing
   down and to the viewer's right (the patient's left), a bulging right
   atrium and a left auricle. Patient's right = viewer's left, as in books. */
const PHI_START = -Math.PI / 2 // puts the UV seam at the back, out of sight

function unit(u: number, v: number) {
  const phi = PHI_START + u * Math.PI * 2
  const theta = v * Math.PI
  return new THREE.Vector3(-Math.cos(phi) * Math.sin(theta), Math.cos(theta), Math.sin(phi) * Math.sin(theta))
}

const bump = (p: THREE.Vector3, c: [number, number, number], w: number) =>
  Math.exp(-((p.x - c[0]) ** 2 + (p.y - c[1]) ** 2 + (p.z - c[2]) ** 2) / w)

function deform(p: THREE.Vector3) {
  const v = p.clone()
  v.x *= 1.35; v.y *= 1.5; v.z *= 1.0
  const k = Math.pow(Math.max(0, -v.y / 1.5), 1.4) // 0 at equator → 1 at apex
  v.x *= 1 - 0.5 * k; v.z *= 1 - 0.5 * k; v.x += 0.55 * k
  v.addScaledVector(p, 0.24 * bump(p, [-0.85, 0.3, 0.3], 0.13))  // right atrium
  v.addScaledVector(p, 0.16 * bump(p, [0.55, 0.62, 0.55], 0.05)) // left auricle
  v.addScaledVector(p, -0.05 * bump(p, [0.1, 0.2, 0.95], 0.06))  // slight groove between RA and RV
  v.y -= 0.2
  return v
}

/** point on the heart surface at texture coords (u, v), lifted off the surface */
export function surf(u: number, v: number, lift = 0) {
  const p = unit(u, v)
  return deform(p).addScaledVector(p, lift)
}

function heartGeometry() {
  const g = new THREE.SphereGeometry(1, 180, 140, PHI_START)
  const pos = g.attributes.position as THREE.BufferAttribute
  const t = new THREE.Vector3()
  for (let i = 0; i < pos.count; i++) {
    t.fromBufferAttribute(pos, i).normalize()
    const d = deform(t)
    pos.setXYZ(i, d.x, d.y, d.z)
  }
  g.computeVertexNormals()
  return g
}

/* ------------------------------------------------------------------ seeded random, so the vessels look the same every load */
function rng(seed: number) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/* ------------------------------------------------------------------ texture
   Anatomical-atlas look: pale cream atria and fat, blending into red
   ventricles, darker towards the apex, with a fine waxy crackle.        */
function heartTexture() {
  const W = 2048, H = 1024
  const c = document.createElement('canvas'); c.width = W; c.height = H
  const g = c.getContext('2d')!
  const r = rng(7)

  const base = g.createLinearGradient(0, 0, 0, H)
  base.addColorStop(0, '#e8d2ae')
  base.addColorStop(0.3, '#e0c098')
  base.addColorStop(0.4, '#cf8466')
  base.addColorStop(0.5, '#b8433b')
  base.addColorStop(0.78, '#9c2428')
  base.addColorStop(1, '#78171c')
  g.fillStyle = base; g.fillRect(0, 0, W, H)

  const blob = (x: number, y: number, rad: number, col: string) => {
    const rg = g.createRadialGradient(x * W, y * H, 0, x * W, y * H, rad * W)
    rg.addColorStop(0, col); rg.addColorStop(1, col.replace(/[\d.]+\)$/, '0)'))
    g.fillStyle = rg; g.fillRect(0, 0, W, H)
  }
  // cream fat over the upper right ventricle and along the grooves
  blob(0.46, 0.41, 0.06, 'rgba(232,200,160,0.6)')
  blob(0.6, 0.42, 0.035, 'rgba(232,200,160,0.45)')
  // red blush on the left ventricle (viewer's right) and the apex
  blob(0.72, 0.68, 0.12, 'rgba(160,30,35,0.45)')
  blob(0.62, 0.92, 0.12, 'rgba(120,20,25,0.4)')
  // soft mottling
  for (let i = 0; i < 260; i++) {
    const warm = r() < 0.5
    blob(r(), r(), 0.01 + r() * 0.03, warm ? `rgba(255,220,180,${0.06 + r() * 0.08})` : `rgba(120,40,30,${0.05 + r() * 0.07})`)
  }
  // fine waxy crackle
  g.lineWidth = 1
  for (let i = 0; i < 1400; i++) {
    let x = r() * W, y = r() * H
    g.strokeStyle = `rgba(110,60,40,${0.08 + r() * 0.12})`
    g.beginPath(); g.moveTo(x, y)
    const n = 3 + Math.floor(r() * 5)
    for (let j = 0; j < n; j++) { x += (r() - 0.5) * 26; y += (r() - 0.5) * 18; g.lineTo(x, y) }
    g.stroke()
  }
  // fibre streaks on the ventricles
  for (let i = 0; i < 2500; i++) {
    const x = r() * W, y = H * (0.45 + r() * 0.55), l = 20 + r() * 50, a = -0.7 + r() * 0.3
    g.strokeStyle = `rgba(90,20,15,${0.03 + r() * 0.06})`; g.lineWidth = 1 + r()
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke()
  }

  const map = new THREE.CanvasTexture(c)
  map.colorSpace = THREE.SRGBColorSpace
  map.anisotropy = 8
  return map
}

/* ------------------------------------------------------------------ tubes */
function tubeGeometry(pts: THREE.Vector3[], r: number, taper: number, tubular = 48, radial = 20) {
  const curve = new THREE.CatmullRomCurve3(pts)
  const geo = new THREE.TubeGeometry(curve, tubular, r, radial, false)
  if (taper > 0) {
    const pos = geo.attributes.position as THREE.BufferAttribute
    const center = new THREE.Vector3(), p = new THREE.Vector3()
    for (let i = 0; i <= tubular; i++) {
      curve.getPointAt(i / tubular, center)
      const s = 1 - taper * (i / tubular)
      for (let j = 0; j <= radial; j++) {
        const idx = i * (radial + 1) + j
        p.fromBufferAttribute(pos, idx).sub(center).multiplyScalar(s).add(center)
        pos.setXYZ(idx, p.x, p.y, p.z)
      }
    }
    geo.computeVertexNormals()
  }
  return { geo, curve }
}

/** A great vessel with an open, hollow-looking cut end, as in anatomy models. */
function Vessel({ pts, r, color, onClick, openEnd = true }: {
  pts: THREE.Vector3[]; r: number; color: string; onClick?: () => void; openEnd?: boolean
}) {
  const { geo, end, quat } = useMemo(() => {
    const { geo, curve } = tubeGeometry(pts, r, 0)
    const end = curve.getPointAt(1)
    const tan = curve.getTangentAt(1)
    const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), tan)
    return { geo, end, quat }
  }, [pts, r])
  const handlers = onClick ? {
    onClick: (e: any) => { e.stopPropagation(); onClick() },
    onPointerOver: () => (document.body.style.cursor = 'pointer'),
    onPointerOut: () => (document.body.style.cursor = ''),
  } : {}
  return (
    <group>
      <mesh geometry={geo} {...handlers}>
        <meshPhysicalMaterial color={color} roughness={0.62} clearcoat={0.25} clearcoatRoughness={0.5} sheen={0.3} sheenColor="#ffffff" side={THREE.DoubleSide} />
      </mesh>
      {openEnd && <group position={end} quaternion={quat}>
        {/* dark lumen just inside the opening */}
        <mesh position={[0, 0, -0.02]}><circleGeometry args={[r * 0.86, 32]} /><meshBasicMaterial color="#2a0c0c" side={THREE.DoubleSide} /></mesh>
        {/* thick wall rim */}
        <mesh><ringGeometry args={[r * 0.84, r * 1.0, 32]} /><meshStandardMaterial color={color} roughness={0.7} side={THREE.DoubleSide} /></mesh>
      </group>}
    </group>
  )
}

/* ------------------------------------------------------------------ branching surface vessels
   Grown in (u, v) surface coordinates so they hug the heart, like the red
   arteries and blue veins on anatomy models.                            */
type Branch = { pts: THREE.Vector3[]; r: number }

function growTree(seed: number, u0: number, v0: number, angle0: number, length: number, r0: number, depth: number): Branch[] {
  const rand = rng(seed)
  const out: Branch[] = []
  const step = 0.1
  const grow = (u: number, v: number, a: number, len: number, r: number, d: number) => {
    const uv: [number, number][] = [[u, v]]
    let travelled = 0
    while (travelled < len && v < 0.975 && v > 0.33) {
      a += (rand() - 0.5) * 0.45
      u += (Math.cos(a) * step) / 7.4
      v += (Math.sin(a) * step) / 4.4
      travelled += step
      uv.push([u, v])
      if (d > 0 && rand() < 0.32 && travelled > 0.15) {
        const side = rand() < 0.5 ? -1 : 1
        grow(u, v, a + side * (0.55 + rand() * 0.5), len * (0.35 + rand() * 0.25), r * 0.6, d - 1)
      }
    }
    if (uv.length > 2) out.push({ pts: uv.map(([uu, vv]) => surf(((uu % 1) + 1) % 1, vv, 0.012 + r * 0.6)), r })
  }
  grow(u0, v0, angle0, length, r0, depth)
  return out
}

function SurfaceVessels({ onSelect }: { onSelect: (p: PartId) => void }) {
  const trees = useMemo(() => {
    const down = Math.PI / 2
    const art = [
      growTree(11, 0.555, 0.39, down + 0.05, 2.0, 0.026, 4),
      growTree(15, 0.5, 0.42, down - 0.6, 1.1, 0.018, 3),        // conus / RV branches
      growTree(16, 0.62, 0.42, down + 0.5, 1.2, 0.018, 3),       // diagonal  // left anterior descending
      growTree(12, 0.37, 0.4, down - 0.15, 1.5, 0.022, 3),     // right coronary / marginal
      growTree(13, 0.72, 0.4, down + 0.25, 1.5, 0.02, 2),      // circumflex / obtuse marginal
      growTree(14, 0.97, 0.4, down, 1.6, 0.022, 2),            // posterior descending
    ]
    const vein = [
      growTree(21, 0.575, 0.4, down, 1.9, 0.028, 4),
      growTree(25, 0.45, 0.43, down - 0.4, 1.0, 0.018, 3),           // great cardiac vein
      growTree(22, 0.33, 0.41, down + 0.1, 1.4, 0.024, 3),     // anterior cardiac veins
      growTree(23, 0.76, 0.41, down - 0.2, 1.4, 0.022, 2),
      growTree(24, 0.02, 0.41, down, 1.5, 0.024, 2),           // middle cardiac vein
    ]
    const toGeo = (b: Branch) => tubeGeometry(b.pts, b.r, 0.75, Math.max(8, b.pts.length * 3), 8).geo
    return {
      art: art.flat().map(toGeo),
      vein: vein.flat().map(toGeo),
    }
  }, [])
  const h = {
    onClick: (e: any) => { e.stopPropagation(); onSelect('coronary') },
    onPointerOver: () => (document.body.style.cursor = 'pointer'),
    onPointerOut: () => (document.body.style.cursor = ''),
  }
  return (
    <group>
      {trees.art.map((g, i) => <mesh key={'a' + i} geometry={g} {...h}><meshStandardMaterial color="#d3262a" roughness={0.45} /></mesh>)}
      {trees.vein.map((g, i) => <mesh key={'v' + i} geometry={g} {...h}><meshStandardMaterial color="#2348c9" roughness={0.45} /></mesh>)}
    </group>
  )
}

/* ------------------------------------------------------------------ hotspots */
const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)

const HOTSPOTS: { id: PartId; at: THREE.Vector3 }[] = [
  { id: 'ra', at: surf(0.29, 0.3, 0.06) },
  { id: 'rv', at: surf(0.47, 0.58, 0.05) },
  { id: 'lv', at: surf(0.7, 0.74, 0.05) },
  { id: 'la', at: surf(0.66, 0.29, 0.1) },
  { id: 'aorta', at: v(-0.05, 1.95, 0.35) },
  { id: 'pa', at: v(0.55, 1.35, 0.75) },
  { id: 'vc', at: v(-1.0, 2.0, 0.2) },
  { id: 'coronary', at: surf(0.56, 0.56, 0.06) },
]
const CHAMBERS: PartId[] = ['ra', 'rv', 'la', 'lv']

export function Hotspot({ id, at, selected, onSelect, always = false, label, labelY = 0.22 }: { id: PartId | string; at: THREE.Vector3; selected: boolean; onSelect: (p: PartId) => void; always?: boolean; label?: string; labelY?: number }) {
  const ring = useRef<THREE.Mesh>(null!)
  const root = useRef<THREE.Group>(null!)
  const [show, setShow] = useState(true)
  // outward direction around the heart's vertical axis
  const flat = useMemo(() => new THREE.Vector3(at.x - 0.1, 0, at.z), [at])
  const normal = useMemo(() => flat.clone().normalize(), [flat])
  const tmp = useMemo(() => new THREE.Vector3(), [])
  useFrame(({ clock, camera }) => {
    ring.current.scale.setScalar(1 + 0.25 * Math.sin(clock.elapsedTime * 3))
    ring.current.quaternion.copy(camera.quaternion)
    // only show markers on the side of the heart that faces the camera
    root.current.getWorldPosition(tmp)
    // markers straight above/below the centre (e.g. skull, feet) are always shown
    const facing = always || flat.length() < 0.35 || camera.position.clone().sub(tmp).setY(0).normalize().dot(normal) > -0.2
    if (facing !== show) setShow(facing)
  })
  const col = selected ? '#f5b301' : '#4fa3ff'
  return (
    <group position={at} ref={root} visible={show}>
      <mesh onClick={e => { e.stopPropagation(); onSelect(id as PartId) }}
        onPointerOver={() => (document.body.style.cursor = 'pointer')} onPointerOut={() => (document.body.style.cursor = '')}>
        <sphereGeometry args={[0.07, 20, 20]} />
        <meshBasicMaterial color={col} toneMapped={false} />
      </mesh>
      <mesh ref={ring}>
        <ringGeometry args={[0.1, 0.13, 32]} />
        <meshBasicMaterial color={col} transparent opacity={0.7} toneMapped={false} side={THREE.DoubleSide} />
      </mesh>
      {show && <Html center distanceFactor={9.5} position={[0, labelY, 0]} style={{ pointerEvents: 'none' }}>
        <div className={`tag small ${selected ? 'on' : ''}`}>{label ?? PARTS[id as PartId]?.name ?? id}</div>
      </Html>}
    </group>
  )
}

/* ------------------------------------------------------------------ main */
const RED = '#b8262c', CREAM = '#e6d0ad', GREY = '#a3aaa4'

export default function RealisticHeart({ slice, selected, onSelect }: {
  slice: boolean; selected: PartId | null; onSelect: (p: PartId) => void
}) {
  const geo = useMemo(heartGeometry, [])
  const map = useMemo(heartTexture, [])
  const group = useRef<THREE.Group>(null!)
  // keep everything behind z = 0.05 when slicing: the front half is cut away
  const clip = useMemo(() => [new THREE.Plane(new THREE.Vector3(0, 0, -1), 0.05)], [])

  useFrame(({ clock }) => {
    const beat = Math.max(0, Math.sin(clock.elapsedTime * 5.2))
    group.current.scale.setScalar(1 + 0.025 * beat)
  })

  const vs = useMemo(() => ({
    aorta: [v(0.05, 0.7, 0.15), v(-0.05, 1.5, 0.3), v(0.15, 2.25, 0.2), v(0.65, 2.45, -0.1), v(1.0, 2.1, -0.45), v(1.05, 1.1, -0.7), v(0.95, -0.3, -0.85)],
    branches: [
      [v(0.2, 2.32, 0.15), v(0.1, 2.75, 0.15), v(0.05, 3.05, 0.15)],
      [v(0.5, 2.45, -0.02), v(0.5, 2.8, -0.02), v(0.5, 3.1, -0.02)],
      [v(0.78, 2.38, -0.2), v(0.88, 2.75, -0.24), v(0.95, 3.0, -0.26)],
    ],
    pulTrunk: [v(0.3, 0.65, 0.7), v(0.48, 1.25, 0.72), v(0.58, 1.62, 0.45)],
    lpa: [v(0.58, 1.62, 0.45), v(1.0, 1.78, 0.15), v(1.55, 1.72, -0.1)],
    rpa: [v(0.58, 1.62, 0.45), v(0.1, 1.74, -0.25), v(-0.6, 1.74, -0.35), v(-1.25, 1.68, -0.35)],
    svc: [v(-0.78, 0.7, 0.05), v(-0.8, 1.5, 0.05), v(-0.82, 2.55, 0.0)],
    ivc: [v(-0.62, -0.85, -0.35), v(-0.7, -1.6, -0.45), v(-0.72, -2.05, -0.45)],
    pv1: [v(0.55, 0.6, -0.75), v(1.2, 0.8, -0.95), v(1.7, 0.85, -1.0)],
    pv2: [v(0.6, 0.3, -0.75), v(1.25, 0.3, -0.95), v(1.7, 0.25, -1.0)],
    pv3: [v(-0.1, 0.55, -0.8), v(-0.6, 0.75, -1.0), v(-1.1, 0.8, -1.05)],
    pv4: [v(-0.1, 0.25, -0.8), v(-0.6, 0.25, -1.0), v(-1.1, 0.2, -1.05)],
  }), [])

  const sel = (p: PartId) => () => onSelect(p)

  return (
    <group ref={group}>
      {/* heart muscle */}
      <mesh geometry={geo} onClick={e => {
        e.stopPropagation()
        const local = group.current.worldToLocal(e.point.clone())
        let best: PartId = 'rv', d = Infinity
        HOTSPOTS.filter(h => CHAMBERS.includes(h.id)).forEach(h => { const dd = h.at.distanceTo(local); if (dd < d) { d = dd; best = h.id } })
        onSelect(best)
      }}>
        <meshPhysicalMaterial map={map} roughness={0.6} clearcoat={0.3} clearcoatRoughness={0.5} sheen={0.5} sheenColor="#fff0e0"
          clippingPlanes={slice ? clip : []} side={THREE.DoubleSide} />
      </mesh>

      {/* great vessels and surface vessels: outside view only (the slice view has colour-coded ones) */}
      {!slice && <>
        <Vessel pts={vs.aorta} r={0.24} color={RED} onClick={sel('aorta')} />
        {vs.branches.map((b, i) => <Vessel key={i} pts={b} r={0.09} color={RED} onClick={sel('aorta')} />)}
        <Vessel pts={vs.pulTrunk} r={0.21} color={CREAM} onClick={sel('pa')} openEnd={false} />
        <Vessel pts={vs.lpa} r={0.15} color={GREY} onClick={sel('pa')} />
        <Vessel pts={vs.rpa} r={0.15} color={GREY} onClick={sel('pa')} />
        <Vessel pts={vs.svc} r={0.18} color={GREY} onClick={sel('vc')} />
        <Vessel pts={vs.ivc} r={0.19} color={CREAM} onClick={sel('vc')} />
        <Vessel pts={vs.pv1} r={0.085} color={CREAM} onClick={sel('pv')} />
        <Vessel pts={vs.pv2} r={0.085} color={CREAM} onClick={sel('pv')} />
        <Vessel pts={vs.pv3} r={0.085} color={CREAM} onClick={sel('pv')} />
        <Vessel pts={vs.pv4} r={0.085} color={CREAM} onClick={sel('pv')} />
        <SurfaceVessels onSelect={onSelect} />
        {HOTSPOTS.map(h => <Hotspot key={h.id} id={h.id} at={h.at} selected={selected === h.id} onSelect={onSelect} />)}
      </>}
    </group>
  )
}
