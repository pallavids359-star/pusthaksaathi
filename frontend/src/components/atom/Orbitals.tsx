// Unit 2 — atomic orbitals computed from the real hydrogen wave functions (Fig 2.12–2.15),
// and the aufbau / Pauli / Hund configuration builder (Fig 2.16–2.18, Tables 2.5, 2.6).
import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Html } from '@react-three/drei'
import * as THREE from 'three'
import { MarchingCubes } from 'three/examples/jsm/objects/MarchingCubes.js'

const tag = (p: [number, number, number], t: string, cls = '') => <Html position={p} center zIndexRange={[20, 0]}><div className={`tag ${cls}`}>{t}</div></Html>

// ------------------------------------------------------------------ wave functions (r in units of a₀)
export const ORBITALS: Record<string, { n: number; l: number; name: string; psi: (x: number, y: number, z: number) => number }> = {
  '1s': { n: 1, l: 0, name: '1s', psi: (x, y, z) => Math.exp(-Math.hypot(x, y, z)) },
  '2s': { n: 2, l: 0, name: '2s', psi: (x, y, z) => { const r = Math.hypot(x, y, z); return (2 - r) * Math.exp(-r / 2) } },
  '3s': { n: 3, l: 0, name: '3s', psi: (x, y, z) => { const r = Math.hypot(x, y, z); return (27 - 18 * r + 2 * r * r) * Math.exp(-r / 3) } },
  '2px': { n: 2, l: 1, name: '2pₓ', psi: (x, y, z) => x * Math.exp(-Math.hypot(x, y, z) / 2) },
  '2py': { n: 2, l: 1, name: '2p_y', psi: (x, y, z) => y * Math.exp(-Math.hypot(x, y, z) / 2) },
  '2pz': { n: 2, l: 1, name: '2p_z', psi: (x, y, z) => z * Math.exp(-Math.hypot(x, y, z) / 2) },
  '3pz': { n: 3, l: 1, name: '3p_z', psi: (x, y, z) => { const r = Math.hypot(x, y, z); return (6 - r) * z * Math.exp(-r / 3) } },
  '3dxy': { n: 3, l: 2, name: '3d_xy', psi: (x, y, z) => x * y * Math.exp(-Math.hypot(x, y, z) / 3) },
  '3dyz': { n: 3, l: 2, name: '3d_yz', psi: (x, y, z) => y * z * Math.exp(-Math.hypot(x, y, z) / 3) },
  '3dxz': { n: 3, l: 2, name: '3d_xz', psi: (x, y, z) => x * z * Math.exp(-Math.hypot(x, y, z) / 3) },
  '3dx2y2': { n: 3, l: 2, name: '3d_x²−y²', psi: (x, y, z) => (x * x - y * y) / 2 * Math.exp(-Math.hypot(x, y, z) / 3) },
  '3dz2': { n: 3, l: 2, name: '3d_z²', psi: (x, y, z) => (3 * z * z - (x * x + y * y + z * z)) / (2 * Math.sqrt(3)) * Math.exp(-Math.hypot(x, y, z) / 3) },
}
export const extentOf = (n: number) => (n === 1 ? 6 : n === 2 ? 15 : 25)
/** Radial part for Fig. 2.12-style plots. */
export const radialPsi = (key: string, r: number) => ORBITALS[key].psi(r, 0, 0) || ORBITALS[key].psi(0, 0, r) || ORBITALS[key].psi(r / Math.SQRT2, r / Math.SQRT2, 0)

/** Grid of ψ values; textbook axes (z up) → three.js (x, y=z, z=−y). */
function sampleGrid(key: string, N: number) {
  const o = ORBITALS[key], L = extentOf(o.n)
  const psi = new Float32Array(N * N * N)
  for (let k = 0; k < N; k++) for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const X = (i / (N - 1) * 2 - 1) * L, Y3 = (j / (N - 1) * 2 - 1) * L, Z3 = (k / (N - 1) * 2 - 1) * L
    psi[i + j * N + k * N * N] = o.psi(X, -Z3, Y3)                 // (x, y_book, z_book)
  }
  return { psi, L }
}
/** Probability-density value whose surface encloses `frac` of the probability (boundary surface diagram). */
function containmentLevel(dens: Float32Array, frac: number) {
  const sorted = Array.from(dens).sort((a, b) => b - a)
  const total = sorted.reduce((a, b) => a + b, 0)
  let acc = 0
  for (const v of sorted) { acc += v; if (acc >= frac * total) return v }
  return sorted[sorted.length - 1]
}

function Lobes({ keyName, frac, scale, sign, color, opacity }: { keyName: string; frac: number; scale: number; sign: 1 | -1; color: string; opacity: number }) {
  const N = 56
  const mc = useMemo(() => {
    const m = new MarchingCubes(N, new THREE.MeshStandardMaterial({ color, transparent: opacity < 1, opacity, roughness: 0.35, metalness: 0.05, side: THREE.DoubleSide, depthWrite: opacity >= 1 }), false, false, 120000)
    return m
  }, [color, opacity])
  useEffect(() => {
    const { psi } = sampleGrid(keyName, N)
    const dens = psi.map(v => v * v)
    const level = containmentLevel(dens, frac)
    mc.reset()
    for (let i = 0; i < psi.length; i++) mc.field[i] = Math.sign(psi[i]) === sign ? dens[i] / level : 0
    mc.isolation = 1
    mc.update()
  }, [keyName, frac, mc, sign])
  return <primitive object={mc} scale={scale} />
}

function Cloud({ keyName, scale, count = 9000 }: { keyName: string; scale: number; count?: number }) {
  const geo = useMemo(() => {
    const o = ORBITALS[keyName], L = extentOf(o.n)
    let max = 0
    for (let i = 0; i < 20000; i++) { const x = (Math.random() * 2 - 1) * L, y = (Math.random() * 2 - 1) * L, z = (Math.random() * 2 - 1) * L; max = Math.max(max, o.psi(x, y, z) ** 2) }
    const pos: number[] = [], col: number[] = []
    const cp = new THREE.Color('#f472b6'), cn = new THREE.Color('#60a5fa')
    let tries = 0
    while (pos.length < count * 3 && tries < 4e6) {
      tries++
      const x = (Math.random() * 2 - 1) * L, y = (Math.random() * 2 - 1) * L, z = (Math.random() * 2 - 1) * L
      const p = o.psi(x, y, z)
      if (Math.random() * max < p * p) {
        pos.push(x / L * scale, z / L * scale, -y / L * scale)
        const c = p >= 0 ? cp : cn; col.push(c.r, c.g, c.b)
      }
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
    return g
  }, [keyName, scale, count])
  return <points geometry={geo}><pointsMaterial size={0.035} vertexColors transparent opacity={0.75} depthWrite={false} /></points>
}

function Axes({ len }: { len: number }) {
  return <group>
    {([[1, 0, 0, 'x'], [0, 1, 0, 'z'], [0, 0, -1, 'y']] as [number, number, number, string][]).map(([x, y, z, l]) => <group key={l}>
      <mesh position={[x * len / 2, y * len / 2, z * len / 2]} quaternion={new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(x, y, z))}>
        <cylinderGeometry args={[0.008, 0.008, len * 2, 6]} /><meshBasicMaterial color="#94a3b8" /></mesh>
      {tag([x * len * 1.05, y * len * 1.05, z * len * 1.05], l, 'small')}
    </group>)}
  </group>
}

export function OrbitalView({ keyName, mode, cut }: { keyName: string; mode: 'surface' | 'cloud'; cut: boolean }) {
  const o = ORBITALS[keyName]
  const scale = o.n === 1 ? 1.1 : o.n === 2 ? 2.2 : 3.2
  const g = useRef<THREE.Group>(null)
  useFrame((_, dt) => { if (g.current) g.current.rotation.y += dt * 0.15 })
  return <group>
    <ambientLight intensity={0.55} /><directionalLight position={[4, 6, 5]} intensity={1.4} /><directionalLight position={[-4, -2, -4]} intensity={0.5} />
    <group ref={g}>
      <Axes len={scale * 1.15} />
      <mesh><sphereGeometry args={[0.04, 12, 10]} /><meshStandardMaterial color="#f8fafc" emissive="#ffffff" emissiveIntensity={0.6} /></mesh>
      {mode === 'surface' ? <>
        <Lobes keyName={keyName} frac={0.9} scale={scale} sign={1} color="#f472b6" opacity={o.l === 0 ? 0.45 : 0.92} />
        <Lobes keyName={keyName} frac={0.9} scale={scale} sign={-1} color="#60a5fa" opacity={o.l === 0 ? 0.45 : 0.92} />
      </> : <Cloud keyName={keyName} scale={scale} />}
      {cut && o.l > 0 && <NodalPlanes keyName={keyName} size={scale * 1.1} />}
    </group>
    {tag([0, -scale * 1.25, 0], `${o.name}: n = ${o.n}, l = ${o.l} · ${o.n - o.l - 1} radial and ${o.l} angular node${o.l === 1 ? '' : 's'}`, 'on')}
  </group>
}

function NodalPlanes({ keyName, size }: { keyName: string; size: number }) {
  // angular nodes for p and d orbitals (book axes → three axes)
  const planes: [number, number, number][] = {
    '2px': [[0, Math.PI / 2, 0]], '2py': [[0, 0, 0]], '2pz': [[Math.PI / 2, 0, 0]], '3pz': [[Math.PI / 2, 0, 0]],
    '3dxy': [[0, Math.PI / 2, 0], [0, 0, 0]], '3dyz': [[0, 0, 0], [Math.PI / 2, 0, 0]], '3dxz': [[0, Math.PI / 2, 0], [Math.PI / 2, 0, 0]],
    '3dx2y2': [[0, Math.PI / 4, 0], [0, -Math.PI / 4, 0]], '3dz2': [],
  }[keyName] as [number, number, number][] ?? []
  return <group>{planes.map((r, i) => <mesh key={i} rotation={r}><planeGeometry args={[size * 2, size * 2]} />
    <meshBasicMaterial color="#facc15" transparent opacity={0.12} side={THREE.DoubleSide} depthWrite={false} /></mesh>)}</group>
}

// ------------------------------------------------------------------ AUFBAU
export const SYMBOLS = ['', 'H', 'He', 'Li', 'Be', 'B', 'C', 'N', 'O', 'F', 'Ne', 'Na', 'Mg', 'Al', 'Si', 'P', 'S', 'Cl', 'Ar', 'K', 'Ca', 'Sc', 'Ti', 'V', 'Cr', 'Mn', 'Fe', 'Co', 'Ni', 'Cu', 'Zn',
  'Ga', 'Ge', 'As', 'Se', 'Br', 'Kr', 'Rb', 'Sr', 'Y', 'Zr', 'Nb', 'Mo', 'Tc', 'Ru', 'Rh', 'Pd', 'Ag', 'Cd', 'In', 'Sn', 'Sb', 'Te', 'I', 'Xe', 'Cs', 'Ba', 'La', 'Ce', 'Pr', 'Nd', 'Pm', 'Sm',
  'Eu', 'Gd', 'Tb', 'Dy', 'Ho', 'Er', 'Tm', 'Yb', 'Lu', 'Hf', 'Ta', 'W', 'Re', 'Os', 'Ir', 'Pt', 'Au', 'Hg', 'Tl', 'Pb', 'Bi', 'Po', 'At', 'Rn']
export const ORDER = ['1s', '2s', '2p', '3s', '3p', '4s', '3d', '4p', '5s', '4d', '5p', '6s', '4f', '5d', '6p', '7s', '5f', '6d', '7p']
const L_OF: Record<string, number> = { s: 0, p: 1, d: 2, f: 3 }
export const cap = (sub: string) => 2 * (2 * L_OF[sub[1]] + 1)
// exceptions marked * in Table 2.6 (up to Rn): electrons moved between subshells
const EXCEPT: Record<number, Record<string, number>> = {
  24: { '4s': 1, '3d': 5 }, 29: { '4s': 1, '3d': 10 }, 41: { '5s': 1, '4d': 4 }, 42: { '5s': 1, '4d': 5 }, 44: { '5s': 1, '4d': 7 }, 45: { '5s': 1, '4d': 8 },
  46: { '5s': 0, '4d': 10 }, 47: { '5s': 1, '4d': 10 }, 57: { '4f': 0, '5d': 1 }, 58: { '4f': 1, '5d': 1 }, 64: { '4f': 7, '5d': 1 }, 78: { '6s': 1, '5d': 9 }, 79: { '6s': 1, '5d': 10 },
}
export function configOf(Z: number): Record<string, number> {
  const c: Record<string, number> = {}
  let left = Z
  for (const s of ORDER) { if (!left) break; const k = Math.min(cap(s), left); c[s] = k; left -= k }
  if (EXCEPT[Z]) Object.assign(c, EXCEPT[Z])
  for (const k of Object.keys(c)) if (!c[k]) delete c[k]
  return c
}
const byShell = (a: string, b: string) => (+a[0] - +b[0]) || (L_OF[a[1]] - L_OF[b[1]])
const SUP = '⁰¹²³⁴⁵⁶⁷⁸⁹'
const sup = (n: number) => String(n).split('').map(d => SUP[+d]).join('')
export function configString(Z: number, short = false) {
  const c = configOf(Z)
  let core = '', skip: string[] = []
  if (short) {
    const nobles = [86, 54, 36, 18, 10, 2].filter(n => n < Z)
    const ng = nobles[0]
    if (ng) { core = `[${SYMBOLS[ng]}] `; const cc = configOf(ng); skip = Object.keys(cc) }
  }
  return core + Object.keys(c).filter(k => !skip.includes(k)).sort(byShell).map(k => `${k}${sup(c[k])}`).join(' ')
}
/** Electrons in each orbital box of a subshell following Hund's rule: [up, down] per orbital. */
export function boxes(sub: string, e: number) {
  const n = 2 * L_OF[sub[1]] + 1
  return Array.from({ length: n }, (_, i) => [e > i ? 1 : 0, e > n + i ? 1 : 0])
}
export const unpaired = (Z: number) => Object.entries(configOf(Z)).reduce((a, [s, e]) => a + boxes(s, e).filter(([u, d]) => u + d === 1).length, 0)

function Arrow({ up, at }: { up: boolean; at: [number, number, number] }) {
  return <group position={at} rotation={[0, 0, up ? 0 : Math.PI]}>
    <mesh position={[0, -0.04, 0]}><cylinderGeometry args={[0.018, 0.018, 0.2, 8]} /><meshStandardMaterial color={up ? '#fbbf24' : '#38bdf8'} emissive={up ? '#d97706' : '#0284c7'} emissiveIntensity={0.6} /></mesh>
    <mesh position={[0, 0.09, 0]}><coneGeometry args={[0.05, 0.1, 12]} /><meshStandardMaterial color={up ? '#fbbf24' : '#38bdf8'} emissive={up ? '#d97706' : '#0284c7'} emissiveIntensity={0.6} /></mesh>
  </group>
}

/** Energy ladder (Fig. 2.16b) with orbital boxes filled electron by electron (aufbau, Pauli, Hund). */
export function AufbauView({ Z, shown }: { Z: number; shown: number }) {
  // electrons shown so far follow the aufbau order; at the end the real configuration (with exceptions) is used
  const final = configOf(Z)
  const partial = (k: number) => { const c: Record<string, number> = {}; let left = k
    for (const s of ORDER) { if (!left) break; const m = Math.min(cap(s), left); c[s] = m; left -= m }
    return c }
  const conf = shown >= Z ? final : partial(shown)
  const last = Math.max(...Object.keys(final).map(k => ORDER.indexOf(k)))
  const used = ORDER.slice(0, Math.min(ORDER.length, last + 2))
  const xOf = (s: string) => ({ s: -2.6, p: -1.2, d: 0.7, f: 3.0 }[s[1]] as number)
  return <group position={[0, -2.2, 0]}>
    <ambientLight intensity={0.7} /><directionalLight position={[3, 5, 6]} intensity={1.1} />
    <mesh position={[-3.6, used.length * 0.24, 0]}><cylinderGeometry args={[0.015, 0.015, used.length * 0.5 + 0.6, 6]} /><meshBasicMaterial color="#94a3b8" /></mesh>
    <mesh position={[-3.6, used.length * 0.48 + 0.35, 0]}><coneGeometry args={[0.06, 0.16, 12]} /><meshBasicMaterial color="#94a3b8" /></mesh>
    {tag([-3.6, used.length * 0.48 + 0.65, 0], 'Energy', 'small')}
    {used.map((s, i) => {
      const y = i * 0.48, x0 = xOf(s)
      const e = conf[s] ?? 0
      return <group key={s} position={[x0, y, 0]}>
        {tag([-0.45, 0, 0], s, e ? '' : 'small')}
        {boxes(s, e).map(([u, d], j) => <group key={j} position={[j * 0.36, 0, 0]}>
          <mesh><boxGeometry args={[0.32, 0.32, 0.05]} /><meshStandardMaterial color={u || d ? '#1e293b' : '#0f172a'} transparent opacity={0.85} /></mesh>
          <lineSegments><edgesGeometry args={[new THREE.BoxGeometry(0.32, 0.32, 0.05)]} /><lineBasicMaterial color={u || d ? '#e2e8f0' : '#475569'} /></lineSegments>
          {u ? <Arrow up at={[-0.06, 0, 0.05]} /> : null}
          {d ? <Arrow up={false} at={[0.06, 0, 0.05]} /> : null}
        </group>)}
      </group>
    })}
  </group>
}
