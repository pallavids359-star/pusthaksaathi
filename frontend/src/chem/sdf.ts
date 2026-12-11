// SDF (MDL V2000) reader for PubChem-style files, plus element data and molecule maths.

export type Atom = { el: string; x: number; y: number; z: number; charge: number }
export type Bond = { a: number; b: number; order: number } // 0-based atom indices; order 1,2,3 or 4 (aromatic)
export type Record3D = { title: string; atoms: Atom[]; bonds: Bond[]; props: Record<string, string> }
export type Pharm = { type: string; atoms: number[] }
export type Conformer = { atoms: Atom[]; energy: number | null; id: string }
export type Compound = {
  key: string; cid: string | null; name: string; nameSource: 'file' | 'known' | 'structure' | 'none'
  formula: string; mw: number; bonds: Bond[]; conformers: Conformer[]
  pharm: Pharm[]; heavyAtoms: number; rotors: number | null; volume: number | null; stereo: number
}

// ------------------------------------------------------------------ elements
// CPK/Jmol colours, van der Waals radii (Å, Bondi), average atomic masses
export const ELEMENTS: Record<string, { color: string; vdw: number; mass: number; name: string }> = {
  H: { color: '#ffffff', vdw: 1.20, mass: 1.008, name: 'Hydrogen' },
  C: { color: '#909090', vdw: 1.70, mass: 12.011, name: 'Carbon' },
  N: { color: '#3050f8', vdw: 1.55, mass: 14.007, name: 'Nitrogen' },
  O: { color: '#ff0d0d', vdw: 1.52, mass: 15.999, name: 'Oxygen' },
  F: { color: '#90e050', vdw: 1.47, mass: 18.998, name: 'Fluorine' },
  P: { color: '#ff8000', vdw: 1.80, mass: 30.974, name: 'Phosphorus' },
  S: { color: '#ffff30', vdw: 1.80, mass: 32.06, name: 'Sulfur' },
  Cl: { color: '#1ff01f', vdw: 1.75, mass: 35.45, name: 'Chlorine' },
  Br: { color: '#a62929', vdw: 1.85, mass: 79.904, name: 'Bromine' },
  I: { color: '#940094', vdw: 1.98, mass: 126.90, name: 'Iodine' },
  Na: { color: '#ab5cf2', vdw: 2.27, mass: 22.990, name: 'Sodium' },
  K: { color: '#8f40d4', vdw: 2.75, mass: 39.098, name: 'Potassium' },
  Mg: { color: '#8aff00', vdw: 1.73, mass: 24.305, name: 'Magnesium' },
  Ca: { color: '#3dff00', vdw: 2.31, mass: 40.078, name: 'Calcium' },
  Fe: { color: '#e06633', vdw: 2.00, mass: 55.845, name: 'Iron' },
  B: { color: '#ffb5b5', vdw: 1.92, mass: 10.81, name: 'Boron' },
  Si: { color: '#f0c8a0', vdw: 2.10, mass: 28.085, name: 'Silicon' },
}
export const elem = (s: string) => ELEMENTS[s] ?? { color: '#ff1493', vdw: 1.8, mass: 0, name: s }

// Names for compounds in the bundled sample file (checked against PubChem-linked sources)
const KNOWN: Record<string, { name: string; source: 'known' | 'structure' }> = {
  '115175': { name: 'TOFA (5-tetradecoxyfuran-2-carboxylic acid)', source: 'known' },
  '71312816': { name: 'Ethyl 4-acetamido-3-hydroxybenzoate', source: 'known' },
  '6950955': { name: 'N-Acetyl-O-methyl-tyrosine methyl ester', source: 'structure' },
}

// ------------------------------------------------------------------ parser
export function parseSDF(text: string): Record3D[] {
  const out: Record3D[] = []
  const blocks = text.replace(/\r/g, '').split(/^\$\$\$\$\s*$/m)
  for (const raw of blocks) {
    const lines = raw.replace(/^\n+/, '').split('\n')
    if (lines.length < 4) continue
    const countsIdx = lines.findIndex(l => /V2000/.test(l))
    if (countsIdx < 0) continue
    const c = lines[countsIdx]
    const na = parseInt(c.slice(0, 3)), nb = parseInt(c.slice(3, 6))
    if (!(na > 0)) continue
    const atoms: Atom[] = []
    for (let i = 0; i < na; i++) {
      const l = lines[countsIdx + 1 + i]
      atoms.push({ x: parseFloat(l.slice(0, 10)), y: parseFloat(l.slice(10, 20)), z: parseFloat(l.slice(20, 30)),
        el: l.slice(31, 34).trim(), charge: 0 })
    }
    const bonds: Bond[] = []
    for (let i = 0; i < nb; i++) {
      const l = lines[countsIdx + 1 + na + i]
      bonds.push({ a: parseInt(l.slice(0, 3)) - 1, b: parseInt(l.slice(3, 6)) - 1, order: parseInt(l.slice(6, 9)) || 1 })
    }
    // data fields:  > <NAME>  then value lines until a blank line
    const props: Record<string, string> = {}
    let key: string | null = null, buf: string[] = []
    for (const l of lines.slice(countsIdx + 1 + na + nb)) {
      const m = l.match(/^>.*<([^>]+)>/)
      if (m) { if (key) props[key] = buf.join('\n').trim(); key = m[1]; buf = [] }
      else if (key) { if (l.trim() === '') { props[key] = buf.join('\n').trim(); key = null; buf = [] } else buf.push(l) }
    }
    if (key) props[key] = buf.join('\n').trim()
    // MMFF94 partial charges (PubChem): first line = count, then "atomIndex charge"
    const pc = props.PUBCHEM_MMFF94_PARTIAL_CHARGES
    if (pc) for (const l of pc.split('\n').slice(1)) {
      const [i, q] = l.trim().split(/\s+/); const k = parseInt(i) - 1
      if (atoms[k]) atoms[k].charge = parseFloat(q)
    }
    out.push({ title: lines[0].trim(), atoms, bonds, props })
  }
  return out
}

export function formulaOf(atoms: Atom[]) {
  const n: Record<string, number> = {}
  for (const a of atoms) n[a.el] = (n[a.el] ?? 0) + 1
  const keys = Object.keys(n)
  // Hill order: C, H, then alphabetical (alphabetical only if there is no carbon)
  const order = n.C ? ['C', 'H', ...keys.filter(k => k !== 'C' && k !== 'H').sort()] : keys.sort()
  const sub = (k: string) => (n[k] > 1 ? String(n[k]) : '')
  return order.filter(k => n[k]).map(k => k + sub(k)).join('')
}
export const massOf = (atoms: Atom[]) => atoms.reduce((s, a) => s + elem(a.el).mass, 0)

function parsePharm(s?: string): Pharm[] {
  if (!s) return []
  return s.split('\n').slice(1).map(l => {
    const p = l.trim().split(/\s+/); const n = parseInt(p[0])
    return { atoms: p.slice(1, 1 + n).map(x => parseInt(x) - 1), type: p.slice(1 + n).join(' ') }
  }).filter(p => p.type)
}

/** Group records into compounds (by PubChem CID, or by title + formula); each record becomes a conformer. */
export function toCompounds(recs: Record3D[]): Compound[] {
  const map = new Map<string, Compound>()
  for (const r of recs) {
    const cid = r.props.PUBCHEM_COMPOUND_CID ?? (/^\d+$/.test(r.title) ? r.title : null)
    const formula = formulaOf(r.atoms)
    const key = cid ?? `${r.title}|${formula}`
    let c = map.get(key)
    if (!c) {
      const fileName = r.props.PUBCHEM_IUPAC_NAME ?? r.props.NAME ?? r.props.Name ?? (r.title && !/^\d+$/.test(r.title) ? r.title : '')
      const known = cid ? KNOWN[cid] : undefined
      c = {
        key, cid, formula, mw: massOf(r.atoms), bonds: r.bonds, conformers: [],
        name: fileName || known?.name || (cid ? `PubChem CID ${cid}` : formula),
        nameSource: fileName ? 'file' : known ? known.source : 'none',
        pharm: parsePharm(r.props.PUBCHEM_PHARMACOPHORE_FEATURES),
        heavyAtoms: r.atoms.filter(a => a.el !== 'H').length,
        rotors: r.props.PUBCHEM_EFFECTIVE_ROTOR_COUNT ? parseInt(r.props.PUBCHEM_EFFECTIVE_ROTOR_COUNT) : null,
        volume: r.props.PUBCHEM_SHAPE_VOLUME ? parseFloat(r.props.PUBCHEM_SHAPE_VOLUME) : null,
        stereo: parseInt(r.props.PUBCHEM_ATOM_DEF_STEREO_COUNT ?? '0') || 0,
      }
      map.set(key, c)
    }
    c.conformers.push({ atoms: r.atoms, id: r.props.PUBCHEM_CONFORMER_ID ?? String(c.conformers.length + 1),
      energy: r.props.PUBCHEM_MMFF94_ENERGY ? parseFloat(r.props.PUBCHEM_MMFF94_ENERGY) : null })
  }
  // centre and align every conformer on the first one so switching/morphing does not spin the molecule
  for (const c of map.values()) {
    const ref = centre(c.conformers[0].atoms)
    c.conformers[0].atoms = ref
    for (let i = 1; i < c.conformers.length; i++) c.conformers[i].atoms = alignTo(centre(c.conformers[i].atoms), ref)
  }
  return [...map.values()]
}

// ------------------------------------------------------------------ geometry
export const dist = (p: Atom, q: Atom) => Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z)

export function angleDeg(a: Atom, b: Atom, c: Atom) {
  const u = [a.x - b.x, a.y - b.y, a.z - b.z], v = [c.x - b.x, c.y - b.y, c.z - b.z]
  const d = u[0] * v[0] + u[1] * v[1] + u[2] * v[2]
  return (Math.acos(Math.max(-1, Math.min(1, d / (Math.hypot(...u) * Math.hypot(...v))))) * 180) / Math.PI
}

function centre(atoms: Atom[]): Atom[] {
  const heavy = atoms.filter(a => a.el !== 'H')
  const n = heavy.length || 1
  const cx = heavy.reduce((s, a) => s + a.x, 0) / n, cy = heavy.reduce((s, a) => s + a.y, 0) / n, cz = heavy.reduce((s, a) => s + a.z, 0) / n
  return atoms.map(a => ({ ...a, x: a.x - cx, y: a.y - cy, z: a.z - cz }))
}

/** Best rotation of `mov` onto `ref` (both centred) using Horn's quaternion method (heavy atoms). */
function alignTo(mov: Atom[], ref: Atom[]): Atom[] {
  let Sxx = 0, Sxy = 0, Sxz = 0, Syx = 0, Syy = 0, Syz = 0, Szx = 0, Szy = 0, Szz = 0
  for (let i = 0; i < mov.length; i++) {
    if (mov[i].el === 'H') continue
    const a = mov[i], b = ref[i]
    Sxx += a.x * b.x; Sxy += a.x * b.y; Sxz += a.x * b.z
    Syx += a.y * b.x; Syy += a.y * b.y; Syz += a.y * b.z
    Szx += a.z * b.x; Szy += a.z * b.y; Szz += a.z * b.z
  }
  const N = [
    [Sxx + Syy + Szz, Syz - Szy, Szx - Sxz, Sxy - Syx],
    [Syz - Szy, Sxx - Syy - Szz, Sxy + Syx, Szx + Sxz],
    [Szx - Sxz, Sxy + Syx, -Sxx + Syy - Szz, Syz + Szy],
    [Sxy - Syx, Szx + Sxz, Syz + Szy, -Sxx - Syy + Szz],
  ]
  const [w, x, y, z] = topEigenvector(N)
  const R = [
    [w * w + x * x - y * y - z * z, 2 * (x * y - w * z), 2 * (x * z + w * y)],
    [2 * (x * y + w * z), w * w - x * x + y * y - z * z, 2 * (y * z - w * x)],
    [2 * (x * z - w * y), 2 * (y * z + w * x), w * w - x * x - y * y + z * z],
  ]
  return mov.map(a => ({ ...a, x: R[0][0] * a.x + R[0][1] * a.y + R[0][2] * a.z, y: R[1][0] * a.x + R[1][1] * a.y + R[1][2] * a.z, z: R[2][0] * a.x + R[2][1] * a.y + R[2][2] * a.z }))
}

/** Eigenvector of the largest eigenvalue of a symmetric 4x4 matrix (Jacobi rotations). */
function topEigenvector(A0: number[][]): number[] {
  const A = A0.map(r => [...r]); const V = [[1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 1, 0], [0, 0, 0, 1]]
  for (let sweep = 0; sweep < 50; sweep++) {
    let off = 0
    for (let p = 0; p < 4; p++) for (let q = p + 1; q < 4; q++) off += A[p][q] * A[p][q]
    if (off < 1e-18) break
    for (let p = 0; p < 4; p++) for (let q = p + 1; q < 4; q++) {
      if (Math.abs(A[p][q]) < 1e-15) continue
      const th = (A[q][q] - A[p][p]) / (2 * A[p][q])
      const t = Math.sign(th || 1) / (Math.abs(th) + Math.sqrt(th * th + 1))
      const c = 1 / Math.sqrt(t * t + 1), s = t * c
      for (let k = 0; k < 4; k++) { const akp = A[k][p], akq = A[k][q]; A[k][p] = c * akp - s * akq; A[k][q] = s * akp + c * akq }
      for (let k = 0; k < 4; k++) { const apk = A[p][k], aqk = A[q][k]; A[p][k] = c * apk - s * aqk; A[q][k] = s * apk + c * aqk }
      for (let k = 0; k < 4; k++) { const vkp = V[k][p], vkq = V[k][q]; V[k][p] = c * vkp - s * vkq; V[k][q] = s * vkp + c * vkq }
    }
  }
  let best = 0
  for (let i = 1; i < 4; i++) if (A[i][i] > A[best][best]) best = i
  return [V[0][best], V[1][best], V[2][best], V[3][best]]
}
