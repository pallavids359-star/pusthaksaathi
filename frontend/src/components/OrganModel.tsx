/*  Generic viewer for organ models built from BodyParts3D (CC BY 4.0).
    /models/<id>.glb holds one named mesh per part; colours are baked into the vertices.   */
import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import type { OrganMeta } from '../data/organs'
import { Hotspot } from './RealisticHeart'

function verts(mesh: THREE.Mesh) {
  const pos = mesh.geometry.attributes.position as THREE.BufferAttribute
  const step = Math.max(1, Math.floor(pos.count / 3000))
  const out: THREE.Vector3[] = []
  for (let i = 0; i < pos.count; i += step) out.push(new THREE.Vector3().fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld))
  return out
}

export default function OrganModel({ meta, slice, sliceAxis = 'z', sliceThrough, xray, labels, selected, onSelect }: {
  meta: OrganMeta; slice: boolean; sliceAxis?: 'z' | 'x'; sliceThrough?: string; xray: boolean; labels: boolean; selected: string | null; onSelect: (id: string) => void
}) {
  const { scene } = useGLTF(`/models/${meta.id}.glb`)
  const model = useMemo(() => scene.clone(true), [scene])
  const partOf = useMemo(() => Object.fromEntries(meta.parts.map(p => [p.id, p])), [meta])

  // one material per part; back faces darkened so cut surfaces read as "inside"
  const meshes = useMemo(() => {
    const m: Record<string, THREE.Mesh> = {}
    model.traverse(o => {
      const mesh = o as THREE.Mesh
      if (!mesh.isMesh) return
      const id = mesh.name || mesh.parent?.name || ''
      const mat = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.55, clearcoat: 0.3, clearcoatRoughness: 0.5, sheen: 0.3, side: THREE.DoubleSide })
      mat.onBeforeCompile = sh => {
        sh.fragmentShader = sh.fragmentShader.replace('#include <dithering_fragment>',
          '#include <dithering_fragment>\n  if (!gl_FrontFacing) gl_FragColor.rgb *= 0.55;')
      }
      mesh.material = mat
      mesh.userData.part = id
      m[id] = mesh
    })
    return m
  }, [model])

  // marker positions: the outermost point of each part, in the direction away from the model's centre
  const { markers, centroids } = useMemo(() => {
    model.updateMatrixWorld(true)
    const vs: Record<string, THREE.Vector3[]> = {}
    const all: THREE.Vector3[] = []
    for (const [id, me] of Object.entries(meshes)) { vs[id] = verts(me); all.push(...vs[id]) }
    const box = new THREE.Box3().setFromPoints(all)
    const center = box.getCenter(new THREE.Vector3()), size = box.getSize(new THREE.Vector3()).length()
    const out: { id: string; at: THREE.Vector3; inner: THREE.Vector3 }[] = []
    const centroids: Record<string, THREE.Vector3> = {}
    for (const p of meta.parts) {
      const v = vs[p.id]; if (!v?.length) continue
      const c = v.reduce((a, b) => a.add(b), new THREE.Vector3()).multiplyScalar(1 / v.length)
      centroids[p.id] = c
      let dir = c.clone().sub(center)
      if (dir.length() < size * 0.06) dir = new THREE.Vector3(0, 0, 1)
      dir.normalize()
      let best = v[0], b = -Infinity
      for (const q of v) { const d = q.clone().sub(center).dot(dir); if (d > b) { b = d; best = q } }
      out.push({ id: p.id, at: best.clone().addScaledVector(dir, 0.06), inner: c })
    }
    return { markers: out, centroids }
  }, [model, meshes, meta])

  // z: cut away the front half · x: cut away the viewer's-right half (a side-to-side cut, e.g. through the eye)
  const cut = (sliceThrough && centroids[sliceThrough]
    ? (sliceAxis === 'x' ? centroids[sliceThrough].x : centroids[sliceThrough].z) : 0) + 0.02
  const clip = useMemo(() => [new THREE.Plane(sliceAxis === 'x' ? new THREE.Vector3(-1, 0, 0) : new THREE.Vector3(0, 0, -1), cut)], [sliceAxis, cut])
  const kept = (p: THREE.Vector3) => (sliceAxis === 'x' ? p.x : p.z) <= cut

  // opacity (normal / x-ray) and slicing
  useEffect(() => {
    for (const [id, me] of Object.entries(meshes)) {
      const p = partOf[id]; const mat = me.material as THREE.MeshPhysicalMaterial
      const a = p ? (xray ? Math.min(p.opacity, p.xray) : p.opacity) : 1
      mat.transparent = a < 1; mat.opacity = a; mat.depthWrite = a >= 1
      me.renderOrder = a < 1 ? 2 : 0
      mat.clippingPlanes = slice ? clip : []
      mat.needsUpdate = true
    }
  }, [meshes, partOf, xray, slice, clip])


  useFrame(({ clock }) => {
    const glow = 0.25 + 0.2 * Math.sin(clock.elapsedTime * 4)
    for (const [id, me] of Object.entries(meshes)) {
      const mat = me.material as THREE.MeshPhysicalMaterial
      const on = id === selected
      mat.emissive.set(on ? '#f5b301' : '#000000'); mat.emissiveIntensity = on ? glow : 0
    }
  })

  const pick = (e: any) => {
    e.stopPropagation()
    const hits = (e.intersections as THREE.Intersection[]).filter(i => !slice || kept(i.point))
    // prefer solid parts over see-through shells (e.g. airways inside a transparent lung lobe)
    const solid = hits.find(i => ((i.object as THREE.Mesh).material as THREE.Material).opacity >= 0.5)
    const id = (solid ?? hits[0])?.object?.userData?.part as string | undefined
    if (id) onSelect(id)
  }

  const lights = useRef(null)
  return (
    <group>
      <hemisphereLight ref={lights} args={['#fff1e6', '#2a1a1a', 0.7]} />
      <directionalLight position={[3, 4, 5]} intensity={2} />
      <directionalLight position={[-4, 1, -3]} intensity={0.9} color="#ffe0d0" />
      <primitive object={model} onClick={pick}
        onPointerOver={() => (document.body.style.cursor = 'pointer')} onPointerOut={() => (document.body.style.cursor = '')} />
      {labels && markers.map((m, i) => (
        <Hotspot key={m.id + slice} id={m.id} label={partOf[m.id]?.name}
          at={slice ? (sliceAxis === 'x' ? m.inner.clone().setX(cut + 0.01) : m.inner.clone().setZ(cut + 0.01)) : m.at}
          labelY={slice ? [0.3, -0.35, 0.65, -0.7][i % 4] : 0.22}
          selected={selected === m.id} onSelect={id => onSelect(id as string)} always={slice} />
      ))}
    </group>
  )
}
