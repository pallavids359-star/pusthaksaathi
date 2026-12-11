import { Suspense, useEffect, useMemo, useState } from 'react'
import { Canvas } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import * as THREE from 'three'
import MoleculeView, { ColorMode, Pick, Style } from '../components/MoleculeView'
import { Compound, angleDeg, dist, elem, parseSDF, toCompounds } from '../chem/sdf'
import { findGroups } from '../chem/groups'
import type { Nav } from '../App'

const SAMPLE = '/data/sample-molecules.sdf'
const ORDER_NAME: Record<number, string> = { 1: 'Single bond', 2: 'Double bond', 3: 'Triple bond', 4: 'Aromatic bond' }
// typical textbook bond lengths (Å) to compare against
const TYPICAL: Record<string, number> = { 'C-C1': 1.54, 'C-C2': 1.34, 'C-C3': 1.20, 'C-C4': 1.39, 'C-O1': 1.43, 'C-O2': 1.23, 'C-N1': 1.47, 'C-N2': 1.29, 'C-H1': 1.09, 'H-O1': 0.96, 'H-N1': 1.01 }

function Formula({ f }: { f: string }) {
  return <>{f.split(/(\d+)/).map((p, i) => /\d/.test(p) ? <sub key={i}>{p}</sub> : p)}</>
}

export default function MoleculeExplorer({ nav }: { nav: Nav }) {
  const [comps, setComps] = useState<Compound[]>([])
  const [key, setKey] = useState('')
  const [conf, setConf] = useState(0)
  const [style, setStyle] = useState<Style>('ballstick')
  const [colorMode, setColorMode] = useState<ColorMode>('element')
  const [showH, setShowH] = useState(true)
  const [labels, setLabels] = useState(false)
  const [pick, setPick] = useState<Pick>(null)
  const [group, setGroup] = useState<number | null>(null)
  const [playing, setPlaying] = useState(false)
  const [err, setErr] = useState('')

  useEffect(() => {
    fetch(SAMPLE).then(r => r.text()).then(t => {
      const cs = toCompounds(parseSDF(t)); setComps(cs); if (cs[0]) setKey(cs[0].key)
    }).catch(() => setErr('Could not load the sample molecules.'))
  }, [])

  const comp = comps.find(c => c.key === key) ?? null
  const groups = useMemo(() => comp ? findGroups(comp.conformers[0].atoms, comp.bonds) : [], [comp])
  const atoms = comp?.conformers[Math.min(conf, comp.conformers.length - 1)].atoms ?? []
  const lowest = comp ? comp.conformers.reduce((b, c, i) => (c.energy ?? 1e9) < (comp.conformers[b].energy ?? 1e9) ? i : b, 0) : 0

  // "morph" through all conformers to show how flexible the molecule is
  useEffect(() => {
    if (!playing || !comp) return
    const id = setInterval(() => setConf(c => (c + 1) % comp.conformers.length), 1800)
    return () => clearInterval(id)
  }, [playing, comp])

  function choose(k: string) { setKey(k); setConf(0); setPick(null); setGroup(null); setPlaying(false) }

  async function upload(files: FileList | null) {
    if (!files?.length) return
    setErr('')
    try {
      const recs = (await Promise.all([...files].map(f => f.text()))).flatMap(parseSDF)
      const cs = toCompounds(recs)
      if (!cs.length) { setErr('No molecules found. Use an SDF or MOL file (V2000), e.g. a PubChem 3D download.'); return }
      setComps(old => [...cs, ...old.filter(o => !cs.some(c => c.key === o.key))])
      choose(cs[0].key)
    } catch (e: any) { setErr('Could not read that file: ' + e.message) }
  }

  // details for the selected atom or bond
  const detail = useMemo(() => {
    if (!comp || !pick) return null
    if (pick.kind === 'atom') {
      const a = atoms[pick.i]
      const nbs = comp.bonds.filter(b => b.a === pick.i || b.b === pick.i).map(b => ({ j: b.a === pick.i ? b.b : b.a, o: b.order }))
      const angles: string[] = []
      for (let x = 0; x < nbs.length; x++) for (let y = x + 1; y < nbs.length; y++)
        angles.push(`${atoms[nbs[x].j].el}${nbs[x].j + 1}–${a.el}${pick.i + 1}–${atoms[nbs[y].j].el}${nbs[y].j + 1}: ${angleDeg(atoms[nbs[x].j], a, atoms[nbs[y].j]).toFixed(1)}°`)
      return { title: `${elem(a.el).name} atom (${a.el}${pick.i + 1})`, lines: [
        `Bonded to: ${nbs.map(n => `${atoms[n.j].el}${n.j + 1}${n.o === 2 ? ' (double)' : n.o === 3 ? ' (triple)' : ''}`).join(', ') || 'nothing'}`,
        `Partial charge (MMFF94): ${a.charge > 0 ? '+' : ''}${a.charge.toFixed(2)}${a.charge === 0 ? ' (about neutral)' : a.charge < 0 ? ' (slightly negative)' : ' (slightly positive)'}`,
        ...(angles.length ? ['Bond angles: ' + angles.slice(0, 4).join(' · ')] : []),
      ] }
    }
    const b = comp.bonds[pick.i]; const A = atoms[b.a], B = atoms[b.b]
    const pair = [A.el, B.el].sort().join('-') + b.order
    const typ = TYPICAL[pair]
    return { title: `${ORDER_NAME[b.order] ?? 'Bond'}: ${A.el}${b.a + 1}–${B.el}${b.b + 1}`, lines: [
      `Length in this conformer: ${dist(A, B).toFixed(3)} Å`,
      ...(typ ? [`Typical ${A.el}${b.order === 2 ? '=' : b.order === 3 ? '≡' : '–'}${B.el} length: ~${typ} Å. Double bonds are shorter and stronger than single bonds.`] : []),
    ] }
  }, [pick, atoms, comp])

  const bondCounts = comp ? [1, 2, 3, 4].map(o => comp.bonds.filter(b => b.order === o).length) : []

  return (
    <div className="explore-grid">
      <div className="canvas-wrap">
        <div className="viewbar">
          <div className="seg">
            {([['ballstick', 'Ball & stick'], ['spacefill', 'Space-filling'], ['wire', 'Wireframe']] as [Style, string][]).map(([s, l]) =>
              <button key={s} className={style === s ? 'on' : ''} onClick={() => setStyle(s)}>{l}</button>)}
          </div>
          <div className="seg">
            <span>Colour</span>
            {([['element', 'Elements'], ['charge', 'Charge'], ['pharm', 'Features']] as [ColorMode, string][]).map(([s, l]) =>
              <button key={s} className={colorMode === s ? 'on' : ''} onClick={() => setColorMode(s)}>{l}</button>)}
            <button className={showH ? 'on' : ''} onClick={() => setShowH(h => !h)}>H</button>
            <button className={labels ? 'on' : ''} onClick={() => setLabels(l => !l)}>Labels</button>
          </div>
        </div>
        <Canvas camera={{ position: [0, 3, 22], fov: 45 }} dpr={[1, 2]} onCreated={({ gl }) => { gl.toneMapping = THREE.ACESFilmicToneMapping }}
          onPointerMissed={() => setPick(null)}>
          <color attach="background" args={['#05070d']} />
          <OrbitControls makeDefault enablePan minDistance={3} maxDistance={80} />
          <Suspense fallback={null}>
            {comp && <MoleculeView comp={comp} conf={conf} style={style} colorMode={colorMode} showH={showH} labels={labels}
              pick={pick} onPick={setPick} highlight={group !== null ? groups[group]?.atoms ?? [] : []} />}
          </Suspense>
        </Canvas>
        {comp && comp.conformers.length > 1 && <div className="controls">
          <button className={playing ? 'primary' : ''} onClick={() => setPlaying(p => !p)}>{playing ? '⏸ Stop' : '▶ Flex the molecule'}</button>
          <label>Conformer {conf + 1}/{comp.conformers.length}
            <input type="range" min={0} max={comp.conformers.length - 1} value={conf} onChange={e => { setPlaying(false); setConf(+e.target.value) }} />
          </label>
          {comp.conformers[conf].energy != null && <label>Energy {comp.conformers[conf].energy!.toFixed(1)} kcal/mol{conf === lowest ? ' · lowest' : ''}</label>}
        </div>}
        {colorMode !== 'element' && <div className="legend3d">
          {colorMode === 'charge'
            ? <><span style={{ background: '#ff4d4d' }} />negative<span style={{ background: '#ffffff' }} />neutral<span style={{ background: '#4d6bff' }} />positive</>
            : <><span style={{ background: '#ef4444' }} />H-bond acceptor<span style={{ background: '#3b82f6' }} />donor<span style={{ background: '#a855f7' }} />ring<span style={{ background: '#eab308' }} />hydrophobic<span style={{ background: '#f97316' }} />anion</>}
        </div>}
      </div>

      <aside className="card info">
        <div className="row between">
          <h3 style={{ margin: 0 }}>Molecules</h3>
          <label className="chip" style={{ cursor: 'pointer' }}>⬆ Upload SDF
            <input type="file" accept=".sdf,.mol,.sd" multiple hidden onChange={e => upload(e.target.files)} /></label>
        </div>
        {err && <div className="error" style={{ marginTop: 10 }}>{err}</div>}
        <div className="mollist">
          {comps.map(c => (
            <button key={c.key} className={c.key === key ? 'on' : ''} onClick={() => choose(c.key)}>
              <b>{c.name}</b><small><Formula f={c.formula} /> · {c.conformers.length} conformer{c.conformers.length > 1 ? 's' : ''}</small>
            </button>
          ))}
        </div>

        {comp && <>
          {comp.nameSource === 'structure' && <p className="muted" style={{ fontSize: 12 }}>Name worked out from the structure (not stored in the file).</p>}
          <table className="facts"><tbody>
            <tr><td>Formula</td><td><b><Formula f={comp.formula} /></b></td></tr>
            <tr><td>Molar mass</td><td>{comp.mw.toFixed(2)} g/mol</td></tr>
            <tr><td>Atoms</td><td>{atoms.length} ({comp.heavyAtoms} non-hydrogen)</td></tr>
            <tr><td>Bonds</td><td>{bondCounts[0]} single · {bondCounts[1]} double{bondCounts[2] ? ` · ${bondCounts[2]} triple` : ''}{bondCounts[3] ? ` · ${bondCounts[3]} aromatic` : ''}</td></tr>
            {comp.rotors != null && <tr><td>Rotatable bonds</td><td>{comp.rotors}</td></tr>}
            {comp.volume != null && <tr><td>Volume</td><td>{comp.volume} Å³</td></tr>}
            {comp.stereo > 0 && <tr><td>Chiral centres</td><td>{comp.stereo}</td></tr>}
            {comp.cid && <tr><td>PubChem</td><td><a href={`https://pubchem.ncbi.nlm.nih.gov/compound/${comp.cid}`} target="_blank" rel="noreferrer">CID {comp.cid} ↗</a></td></tr>}
          </tbody></table>

          {groups.length > 0 && <>
            <h4>Functional groups</h4>
            <div className="chips">
              {groups.map((g, i) => <button key={i} className={`chip ${group === i ? 'sel' : ''}`} onClick={() => setGroup(group === i ? null : i)}>{g.name}</button>)}
            </div>
            {group !== null && groups[group] && <p className="note">{groups[group].info}</p>}
          </>}

          {detail ? <div className="note"><b>{detail.title}</b>{detail.lines.map((l, i) => <p key={i} style={{ margin: '6px 0 0' }}>{l}</p>)}</div>
            : <p className="muted">Click an atom or a bond for details. Drag to rotate, scroll to zoom.</p>}

          <div className="row gap wrap" style={{ marginTop: 10 }}>
            <button className="primary" onClick={() => nav.go('quiz', { topic: `${comp.name} (${comp.formula}) – structure and functional groups`, focus: groups.map(g => g.name).join(', ') })}>✍️ Quiz me on this</button>
          </div>
          <p className="credit">3D coordinates and conformers from the uploaded SDF (PubChem). Colours: CPK convention.</p>
        </>}
      </aside>
    </div>
  )
}
