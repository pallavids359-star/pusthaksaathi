/*  Real human heart from BodyParts3D (MRI-based reference anatomy).
    3D data: BodyParts3D © The Database Center for Life Science, licensed under CC BY 4.0.
    Each structure is a separate named mesh in /models/heart.glb:
      ra, la, rv, lv, valves, coronary, veins, aorta, pa, vc, pv                       */
import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import type { PartId } from './heartData'
import { Hotspot } from './RealisticHeart'

export const MODEL_URL = '/models/heart.glb'
const PARTS_IN_MODEL: PartId[] = ['ra', 'la', 'rv', 'lv', 'valves', 'coronary', 'veins', 'aorta', 'pa', 'vc', 'pv']

/** Points used to place markers and to route the blood-flow animation. */
export type Anchors = {
  center: THREE.Vector3
  centroid: Partial<Record<PartId, THREE.Vector3>>
  svcTop: THREE.Vector3; ivcBottom: THREE.Vector3
  paTop: THREE.Vector3; pvOuter: THREE.Vector3
  aortaTop: THREE.Vector3; aortaBottom: THREE.Vector3
  hotspot: Partial<Record<PartId, THREE.Vector3>>
}

// direction (from the heart's centre) in which each marker sits on the surface
const MARKER_DIR: Partial<Record<PartId, [number, number, number]>> = {
  ra: [-1, 0.1, 0.35], rv: [-0.15, -0.35, 1], lv: [1, -0.25, 0.25], la: [0.35, 0.3, -1],
  aorta: [0.05, 1, 0.35], pa: [0.35, 0.5, 1], vc: [-0.55, 1, 0.1], pv: [1, 0.15, -0.8],
  coronary: [0.05, 0.35, 1], veins: [0.3, -1, -0.3],
}

function verts(mesh: THREE.Mesh) {
  const pos = mesh.geometry.attributes.position as THREE.BufferAttribute
  const out: THREE.Vector3[] = []
  const step = Math.max(1, Math.floor(pos.count / 4000))
  for (let i = 0; i < pos.count; i += step) out.push(new THREE.Vector3().fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld))
  return out
}
const extreme = (vs: THREE.Vector3[], dir: THREE.Vector3, origin = new THREE.Vector3()) => {
  let best = vs[0], b = -Infinity
  for (const v of vs) { const d = v.clone().sub(origin).dot(dir); if (d > b) { b = d; best = v } }
  return best.clone()
}
const mean = (vs: THREE.Vector3[]) => vs.reduce((a, v) => a.add(v), new THREE.Vector3()).multiplyScalar(1 / vs.length)

export default function AnatomyHeart({ slice, selected, onSelect, onAnchors }: {
  slice: boolean; selected: PartId | null; onSelect: (p: PartId) => void; onAnchors?: (a: Anchors) => void
}) {
  const { scene } = useGLTF(MODEL_URL)
  const model = useMemo(() => scene.clone(true), [scene])
  const group = useRef<THREE.Group>(null!)
  // slice view keeps everything behind this plane: the front half of the heart is cut away
  const clip = useMemo(() => [new THREE.Plane(new THREE.Vector3(0, 0, -1), 0.05)], [])

  // one material per part; back faces darkened so cut vessel ends look hollow
  const meshes = useMemo(() => {
    const m: Partial<Record<PartId, THREE.Mesh>> = {}
    model.traverse(o => {
      const mesh = o as THREE.Mesh
      if (!mesh.isMesh) return
      const id = (mesh.name || mesh.parent?.name || '') as PartId
      const mat = new THREE.MeshPhysicalMaterial({
        vertexColors: true, roughness: 0.55, clearcoat: 0.35, clearcoatRoughness: 0.45,
        sheen: 0.35, sheenColor: new THREE.Color('#fff2e6'), side: THREE.DoubleSide,
      })
      const uBack = { value: 0.3 }
      mat.userData.uBack = uBack
      mat.onBeforeCompile = sh => {
        sh.uniforms.uBack = uBack
        sh.fragmentShader = 'uniform float uBack;\n' + sh.fragmentShader.replace('#include <dithering_fragment>',
          '#include <dithering_fragment>\n  if (!gl_FrontFacing) gl_FragColor.rgb *= uBack * vec3(1.0, 0.55, 0.5);')
      }
      mesh.material = mat
      mesh.userData.part = id
      if (PARTS_IN_MODEL.includes(id)) m[id] = mesh
    })
    return m
  }, [model])

  // anchors for markers and blood flow, computed once from the real geometry
  const anchors = useMemo<Anchors>(() => {
    model.updateMatrixWorld(true)
    const all: THREE.Vector3[] = []
    const vs: Partial<Record<PartId, THREE.Vector3[]>> = {}
    for (const id of PARTS_IN_MODEL) { const me = meshes[id]; if (me) { vs[id] = verts(me); all.push(...vs[id]!) } }
    const box = new THREE.Box3().setFromPoints(all)
    const center = box.getCenter(new THREE.Vector3())
    const centroid: Anchors['centroid'] = {}
    for (const id of PARTS_IN_MODEL) if (vs[id]) centroid[id] = mean(vs[id]!)
    const hotspot: Anchors['hotspot'] = {}
    for (const [id, d] of Object.entries(MARKER_DIR) as [PartId, [number, number, number]][]) {
      if (!vs[id]) continue
      const dir = new THREE.Vector3(...d).normalize()
      hotspot[id] = extreme(vs[id]!, dir, center).addScaledVector(dir, 0.08)
    }
    const up = new THREE.Vector3(0, 1, 0), down = new THREE.Vector3(0, -1, 0)
    return {
      center, centroid, hotspot,
      svcTop: extreme(vs.vc ?? all, up), ivcBottom: extreme(vs.vc ?? all, down),
      paTop: extreme(vs.pa ?? all, new THREE.Vector3(0.1, 1, 0.5).normalize()),
      pvOuter: extreme(vs.pv ?? all, new THREE.Vector3(1, 0, -0.4).normalize()),
      aortaTop: extreme(vs.aorta ?? all, up), aortaBottom: extreme(vs.aorta ?? all, down),
    }
  }, [model, meshes])

  useEffect(() => { onAnchors?.(anchors) }, [anchors, onAnchors])

  // slice on/off and selection highlight
  useEffect(() => {
    for (const me of Object.values(meshes)) {
      const mat = me!.material as THREE.MeshPhysicalMaterial
      mat.clippingPlanes = slice ? clip : []
      mat.userData.uBack.value = slice ? 0.75 : 0.3   // inside of a cut chamber: dark red, not black
      mat.needsUpdate = true
    }
  }, [slice, meshes, clip])

  useFrame(({ clock }) => {
    const glow = 0.25 + 0.2 * Math.sin(clock.elapsedTime * 4)
    for (const [id, me] of Object.entries(meshes)) {
      const mat = me!.material as THREE.MeshPhysicalMaterial
      const on = id === selected
      mat.emissive.set(on ? '#f5b301' : '#000000')
      mat.emissiveIntensity = on ? glow : 0
    }
    const beat = Math.max(0, Math.sin(clock.elapsedTime * 5.2))
    group.current.scale.setScalar(1 + 0.018 * beat)
  })

  const pick = (e: any) => {
    e.stopPropagation()
    // in slice view ignore hits on the cut-away (invisible) front half
    const hit = (e.intersections as THREE.Intersection[]).find(i => !slice || i.point.z <= 0.05)
    const id = hit?.object?.userData?.part as PartId | undefined
    if (id) onSelect(id)
  }

  const markers: PartId[] = slice ? ['ra', 'rv', 'la', 'lv', 'valves'] : ['ra', 'rv', 'lv', 'la', 'aorta', 'pa', 'vc', 'pv', 'coronary']
  return (
    <group ref={group}>
      <primitive object={model} onClick={pick}
        onPointerOver={() => (document.body.style.cursor = 'pointer')} onPointerOut={() => (document.body.style.cursor = '')} />
      {markers.map(id => {
        // in slice view the markers sit inside the chambers, right at the cut
        const at = slice ? anchors.centroid[id]?.clone().setZ(0.06) : anchors.hotspot[id]
        return at ? <Hotspot key={id + slice} id={id} at={at} selected={selected === id} onSelect={onSelect} always={slice} /> : null
      })}
    </group>
  )
}

useGLTF.preload(MODEL_URL)
