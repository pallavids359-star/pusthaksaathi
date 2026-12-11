// Electron drift in a metal wire (NCERT §3.3–3.5): a Drude-model particle simulation.
// Electrons move at thermal speed, collide with vibrating ions at random (mean time τ),
// and are accelerated by E between collisions → a small average drift velocity v_d = eEτ/m.
import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Html } from '@react-three/drei'
import * as THREE from 'three'

export type DriftParams = {
  E: number              // field strength 0..1 (sim units)
  T: number              // temperature, K
  material: 'metal' | 'semi'
  source: 'battery' | 'discs'
  trace: boolean
  resetKey: number
}
export type DriftStats = { vd: number; vdTheory: number; tau: number; n: number; current: number; field: number; vth: number }

const LEN = 9, RAD = 1.25, NMAX = 340
const ACC = 5.5                       // acceleration per unit field (sim units)
const tauOf = (T: number) => 0.32 * (300 / T)                 // collisions get more frequent as ions vibrate more
const vthOf = (T: number) => 2.6 * Math.sqrt(T / 300)
export const nOf = (T: number, m: 'metal' | 'semi') =>
  m === 'metal' ? NMAX : Math.round(Math.min(NMAX, Math.max(6, NMAX * Math.exp(-2400 * (1 / T - 1 / 650)))))

export default function DriftView({ p, onStats }: { p: DriftParams; onStats: (s: DriftStats) => void }) {
  const ions = useMemo(() => {
    const out: THREE.Vector3[] = []
    for (let x = -LEN / 2 + 0.35; x < LEN / 2; x += 0.75)
      for (let y = -RAD; y <= RAD; y += 0.75)
        for (let z = -RAD; z <= RAD; z += 0.75)
          if (y * y + z * z < (RAD - 0.15) ** 2) out.push(new THREE.Vector3(x, y, z))
    return out
  }, [])
  const st = useRef({
    pos: new Float32Array(NMAX * 3), vel: new Float32Array(NMAX * 3),
    charge: 1, crossings: [] as number[], time: 0, vdAvg: 0, trail: [] as THREE.Vector3[], statT: 0,
  })
  const eMesh = useRef<THREE.InstancedMesh>(null), iMesh = useRef<THREE.InstancedMesh>(null)
  const trailGeo = useMemo(() => new THREE.BufferGeometry(), [])
  const trailLine = useMemo(() => new THREE.Line(trailGeo, new THREE.LineBasicMaterial({ color: '#fde047' })), [trailGeo])
  const tracked = useRef<THREE.Mesh>(null)
  const plus = useRef<THREE.Mesh>(null), minus = useRef<THREE.Mesh>(null)
  const fieldArrows = useRef<THREE.Group>(null)

  // (re)start: random positions & thermal velocities
  useEffect(() => {
    const s = st.current, vth = vthOf(p.T)
    for (let i = 0; i < NMAX; i++) {
      let y = 0, z = 0
      do { y = (Math.random() * 2 - 1) * RAD; z = (Math.random() * 2 - 1) * RAD } while (y * y + z * z > (RAD - 0.08) ** 2)
      s.pos.set([(Math.random() - 0.5) * LEN, y, z], i * 3)
      const d = new THREE.Vector3().randomDirection().multiplyScalar(vth)
      s.vel.set([d.x, d.y, d.z], i * 3)
    }
    s.charge = 1; s.crossings = []; s.time = 0; s.vdAvg = 0; s.trail = []
  }, [p.resetKey, p.source])

  const m4 = useMemo(() => new THREE.Matrix4(), []), q = useMemo(() => new THREE.Vector3(), [])
  const rnd = useMemo(() => new THREE.Vector3(), [])

  useFrame((_, dtRaw) => {
    const s = st.current, dt = Math.min(dtRaw, 1 / 30)
    s.time += dt
    const tau = tauOf(p.T), vth = vthOf(p.T), n = nOf(p.T, p.material)
    // with plain charged discs (Fig. 3.1) the field dies away as electrons neutralise the charge
    const field = p.source === 'discs' ? p.E * Math.max(0, s.charge) : p.E
    const a = -ACC * field                                    // electrons pushed against E (E points +x)
    let sumVx = 0, crossed = 0
    for (let i = 0; i < n; i++) {
      const k = i * 3
      if (Math.random() < dt / tau) {                         // collision: same speed, random direction
        rnd.randomDirection().multiplyScalar(vth)
        s.vel[k] = rnd.x; s.vel[k + 1] = rnd.y; s.vel[k + 2] = rnd.z
      }
      s.vel[k] += a * dt
      const x0 = s.pos[k]
      s.pos[k] += s.vel[k] * dt; s.pos[k + 1] += s.vel[k + 1] * dt; s.pos[k + 2] += s.vel[k + 2] * dt
      // cross-section at x = 0 (Fig. 3.4): count electrons crossing (right → left counts +)
      if (x0 >= 0 && s.pos[k] < 0) crossed++
      else if (x0 < 0 && s.pos[k] >= 0) crossed--
      // ends: the battery keeps the wire supplied (loop round); discs simply stop electrons
      if (s.pos[k] < -LEN / 2) {
        if (p.source === 'battery') s.pos[k] += LEN
        else { s.pos[k] = -LEN / 2; s.vel[k] = Math.abs(s.vel[k]) }
      } else if (s.pos[k] > LEN / 2) {
        if (p.source === 'battery') s.pos[k] -= LEN
        else { s.pos[k] = LEN / 2; s.vel[k] = -Math.abs(s.vel[k]) }
      }
      const r2 = s.pos[k + 1] ** 2 + s.pos[k + 2] ** 2
      if (r2 > (RAD - 0.06) ** 2) {                           // bounce off the wire surface
        const r = Math.sqrt(r2), ny = s.pos[k + 1] / r, nz = s.pos[k + 2] / r
        const dot = s.vel[k + 1] * ny + s.vel[k + 2] * nz
        if (dot > 0) { s.vel[k + 1] -= 2 * dot * ny; s.vel[k + 2] -= 2 * dot * nz }
        s.pos[k + 1] = ny * (RAD - 0.07); s.pos[k + 2] = nz * (RAD - 0.07)
      }
      sumVx += s.vel[k]
    }
    if (p.source === 'discs') s.charge = THREE.MathUtils.clamp(s.charge - crossed * 0.006, 0, 1)
    s.crossings.push(crossed)
    if (s.crossings.length > 240) s.crossings.shift()
    s.vdAvg += ((n ? sumVx / n : 0) - s.vdAvg) * Math.min(1, dt * 1.2)

    if (eMesh.current) {
      for (let i = 0; i < NMAX; i++) {
        if (i < n) m4.makeScale(1, 1, 1).setPosition(s.pos[i * 3], s.pos[i * 3 + 1], s.pos[i * 3 + 2])
        else m4.makeScale(0, 0, 0)
        eMesh.current.setMatrixAt(i, m4)
      }
      eMesh.current.instanceMatrix.needsUpdate = true
    }
    if (iMesh.current) {                                      // ions vibrate more when hotter
      const amp = 0.06 * Math.sqrt(p.T / 300)
      ions.forEach((o, i) => {
        q.set(o.x + Math.sin(s.time * 23 + i * 1.7) * amp, o.y + Math.sin(s.time * 19 + i * 2.3) * amp, o.z + Math.sin(s.time * 29 + i * 0.9) * amp)
        m4.makeScale(1, 1, 1).setPosition(q); iMesh.current!.setMatrixAt(i, m4)
      })
      iMesh.current.instanceMatrix.needsUpdate = true
    }
    // trace one electron (Fig. 3.3)
    if (tracked.current) tracked.current.position.set(s.pos[0], s.pos[1], s.pos[2])
    if (!p.trace) s.trail = []
    else {
      const last = s.trail[s.trail.length - 1]
      const cur = new THREE.Vector3(s.pos[0], s.pos[1], s.pos[2])
      if (last && last.distanceTo(cur) > LEN / 2) s.trail = []     // wrapped round: start a new trace
      s.trail.push(cur); if (s.trail.length > 420) s.trail.shift()
      trailGeo.setFromPoints(s.trail)
    }
    const op = p.source === 'discs' ? Math.max(0.08, s.charge) : 1
    for (const m of [plus.current, minus.current]) if (m) (m.material as THREE.MeshStandardMaterial).opacity = op * 0.75
    if (fieldArrows.current) fieldArrows.current.children.forEach((c, i) => {
      c.visible = field > 0.01
      c.position.x = ((s.time * 1.2 + i * 1.5) % 9) - 4.5
      c.scale.setScalar(0.4 + 0.8 * field)
    })

    s.statT += dt
    if (s.statT > 0.25) {
      s.statT = 0
      const net = s.crossings.reduce((x, y) => x + y, 0) / (s.crossings.length * dt || 1)
      onStats({ vd: s.vdAvg, vdTheory: a * tau, tau, n, current: net, field, vth })
    }
  })

  return <group>
    <ambientLight intensity={0.6} />
    <directionalLight position={[4, 8, 6]} intensity={1.2} />
    <pointLight position={[-6, 0, 0]} color="#ef4444" intensity={2} distance={6} />
    {/* the wire */}
    <mesh rotation={[0, 0, Math.PI / 2]}>
      <cylinderGeometry args={[RAD, RAD, LEN, 48, 1, true]} />
      <meshStandardMaterial color="#c87533" metalness={0.6} roughness={0.3} transparent opacity={0.14} side={THREE.DoubleSide} depthWrite={false} />
    </mesh>
    {/* cross-section used to count the current (Fig. 3.4) */}
    <mesh rotation={[0, Math.PI / 2, 0]}>
      <circleGeometry args={[RAD, 48]} />
      <meshBasicMaterial color="#22d3ee" transparent opacity={0.12} side={THREE.DoubleSide} depthWrite={false} />
    </mesh>
    <Html position={[0, RAD + 0.35, 0]} center><div className="tag small">area A (count crossings here)</div></Html>
    {/* +Q and −Q ends */}
    <mesh ref={plus} position={[-LEN / 2 - 0.05, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
      <cylinderGeometry args={[RAD + 0.05, RAD + 0.05, 0.1, 48]} />
      <meshStandardMaterial color="#ef4444" transparent opacity={0.75} emissive="#7f1d1d" />
    </mesh>
    <mesh ref={minus} position={[LEN / 2 + 0.05, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
      <cylinderGeometry args={[RAD + 0.05, RAD + 0.05, 0.1, 48]} />
      <meshStandardMaterial color="#3b82f6" transparent opacity={0.75} emissive="#1e3a8a" />
    </mesh>
    <Html position={[-LEN / 2 - 0.1, RAD + 0.5, 0]} center><div className="tag">{p.source === 'discs' ? '+Q disc' : '+ (to battery)'}</div></Html>
    <Html position={[LEN / 2 + 0.1, RAD + 0.5, 0]} center><div className="tag">{p.source === 'discs' ? '−Q disc' : '− (to battery)'}</div></Html>
    {/* field arrows E → (from + to −) */}
    <group ref={fieldArrows} position={[0, -RAD - 0.55, 0]}>
      {Array.from({ length: 6 }, (_, i) => <mesh key={i} rotation={[0, 0, -Math.PI / 2]}>
        <coneGeometry args={[0.13, 0.36, 12]} /><meshStandardMaterial color="#f5b301" emissive="#f5b301" emissiveIntensity={0.6} /></mesh>)}
    </group>
    <Html position={[0, -RAD - 1.05, 0]} center><div className="tag small">{p.E > 0 ? 'electric field E →' : 'no electric field'}</div></Html>

    <instancedMesh ref={iMesh} args={[undefined, undefined, ions.length]}>
      <sphereGeometry args={[0.13, 12, 10]} />
      <meshStandardMaterial color="#f87171" emissive="#7f1d1d" emissiveIntensity={0.4} />
    </instancedMesh>
    <instancedMesh ref={eMesh} args={[undefined, undefined, NMAX]}>
      <sphereGeometry args={[0.06, 8, 6]} />
      <meshStandardMaterial color="#60a5fa" emissive="#2563eb" emissiveIntensity={1} />
    </instancedMesh>
    <mesh ref={tracked}>
      <sphereGeometry args={[0.11, 14, 10]} />
      <meshStandardMaterial color="#fde047" emissive="#facc15" emissiveIntensity={1.2} />
    </mesh>
    {p.trace && <primitive object={trailLine} />}
  </group>
}
