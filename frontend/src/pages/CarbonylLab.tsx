// NCERT Chemistry XII · Unit 8 Aldehydes, Ketones and Carboxylic Acids — 3D lab.
// Scene ids: orbital · mechanism-<id> · reaction-<id> · molecules-<set or molecule> · tests-<test> · hbond-<id> · acidity-series · acidity-<resonance>
import { useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import * as THREE from 'three'
import { HBondView, MechanismView, ReactionView, SingleMol, sub, useCarbonylData, type Reaction } from '../components/carbonyl/Chem3D'
import { COMPOUNDS, CarbonylOrbitals, TESTS, TestTube, outcome, type TestId } from '../components/carbonyl/Scenes'
import type { Nav } from '../App'

export const MOL_SETS: Record<string, { title: string; ref: string; ids: string[] }> = {
  classes: { title: 'Carbonyl compound families', ref: 'p. 227', ids: ['ethanal', 'propanone', 'ethanoic', 'acetyl-chloride', 'ethanamide', 'methyl-ethanoate', 'ethanoic-anhydride'] },
  natural: { title: 'Natural aldehydes with pleasant fragrances', ref: 'p. 228', ids: ['vanillin', 'salicylaldehyde', 'cinnamaldehyde'] },
  common: { title: 'Common names', ref: '§8.1.1 (a) · p. 228–229', ids: ['ethanal', 'benzaldehyde', '3-bromobutanal', 'propanone', 'acetophenone', 'propiophenone', 'benzophenone'] },
  iupac: { title: 'IUPAC names', ref: '§8.1.1 (b) · p. 229–230', ids: ['ethanal', '4-bromo-3-methylheptanal', '3-methylcyclopentanone', 'cyclohexanecarbaldehyde', 'pent-2-enal', 'propiophenone', '3-oxopentanal', '2,4-dimethylpentan-3-one', '4-nitrobenzaldehyde', 'propane-1,2,3-tricarbaldehyde'] },
  table81: { title: 'Table 8.1 Common and IUPAC names', ref: 'Table 8.1 · p. 230', ids: ['methanal', 'ethanal', '2-methylpropanal', '3-methylcyclohexanecarbaldehyde', '2-methoxypropanal', 'pentanal', 'prop-2-enal', 'phthaldehyde', '3-bromobenzaldehyde', 'pentan-2-one', '2,4-dimethylpentan-3-one', '2-methylcyclohexanone', 'mesityl-oxide'] },
  table83: { title: 'Table 8.3 Carboxylic acids', ref: 'Table 8.3 · p. 244–245', ids: ['methanoic', 'ethanoic', 'propanoic', 'butanoic', '2-methylpropanoic', 'ethanedioic', 'propanedioic', 'butanedioic', 'pentanedioic', 'hexanedioic', 'propane-1,2,3-tricarboxylic', 'benzoic', 'phenylethanoic', 'phthalic'] },
}
const MECH_FOR: Record<string, string> = { hcn: 'nucleophilic', acetal: 'acetal', aldol: 'aldol', 'cannizzaro-hcho': 'cannizzaro', esterification: 'esterification' }
const REACTION_FOR: Record<string, string> = { nucleophilic: 'hcn', acetal: 'acetal', aldol: 'aldol', cannizzaro: 'cannizzaro-hcho', esterification: 'esterification' }
const PAIRS: [string, string, TestId, string][] = [
  ['propanal', 'propanone', 'tollens', '8.13 (i)'], ['acetophenone', 'benzophenone', 'iodoform', '8.13 (ii)'], ['phenol', 'benzoic', 'bicarb', '8.13 (iii)'],
  ['benzoic', 'ethyl-benzoate', 'bicarb', '8.13 (iv)'], ['pentan-2-one', 'pentan-3-one', 'iodoform', '8.13 (v)'], ['benzaldehyde', 'acetophenone', 'tollens', '8.13 (vi)'],
  ['ethanal', 'propanal', 'iodoform', '8.13 (vii)'],
]

type Kind = 'orbital' | 'mechanism' | 'reaction' | 'molecules' | 'tests' | 'hbond' | 'acidity'
function parse(id?: string): [Kind, string] {
  if (!id || id === 'addition') return ['mechanism', 'nucleophilic']
  if (id === 'orbital') return ['orbital', '']
  const m = id.match(/^(mechanism|reaction|molecules|tests|hbond|acidity)-(.+)$/)
  return m ? [m[1] as Kind, m[2]] : ['orbital', '']
}

function Facts({ rows }: { rows: [string, React.ReactNode][] }) {
  return <table className="facts"><tbody>{rows.map(([k, v]) => <tr key={k}><td>{k}</td><td><b>{v}</b></td></tr>)}</tbody></table>
}
const equation = (rx: Reaction, mols: Record<string, { name: string; formula: string }>) => rx.stages.map((st, i) =>
  st.map(sp => `${sp.coef > 1 ? sp.coef + ' ' : ''}${mols[sp.mol].name.split(' (')[0]}`).join(' + ') + (i < rx.stages.length - 1 ? `  ${rx.reversible.includes(i) ? '⇌' : '⟶'}${rx.arrows[i] ? ` [${rx.arrows[i]}]` : ''}  ` : '')).join('')

function Clock({ onTime }: { onTime: (t: number) => void }) { useFrame(({ clock }) => onTime(clock.elapsedTime)); return null }

export default function CarbonylLab({ nav, initialScene }: { nav: Nav; initialScene?: string }) {
  const data = useCarbonylData()
  const [[kind, sub0], setScene] = useState<[Kind, string]>(() => parse(initialScene))
  useEffect(() => setScene(parse(initialScene)), [initialScene])
  const go = (k: Kind, s: string) => setScene([k, s])
  const [showH, setShowH] = useState(true)
  const [style, setStyle] = useState<'ballstick' | 'spacefill'>('ballstick')
  // reaction
  const [shown, setShown] = useState(99)
  const [playing, setPlaying] = useState(false)
  // mechanism
  const tRef = useRef(0); const [t, setT] = useState(0); const [mPlay, setMPlay] = useState(false)
  // orbital
  const [ostep, setOstep] = useState(3)
  // molecules
  const [molId, setMolId] = useState('')
  // tests
  const [test, setTest] = useState<TestId>('tollens'); const [cA, setCA] = useState('propanal'); const [cB, setCB] = useState('propanone')
  const [runAt, setRunAt] = useState(0); const now = useRef(0); const [ran, setRan] = useState(false)
  // acidity
  const [acid, setAcid] = useState(11); const [form, setForm] = useState(-1)

  useEffect(() => { setShown(99); setPlaying(false); tRef.current = 0; setT(0); setMPlay(false); setForm(-1); setRan(false); setRunAt(0) }, [kind, sub0])
  useEffect(() => {
    if (kind === 'tests') { const p = PAIRS.find(p => p[2] === sub0); if (p) { setTest(p[2]); setCA(p[0]); setCB(p[1]) } else if (sub0 in TESTS) setTest(sub0 as TestId) }
    if (kind === 'molecules' && data) { const set = MOL_SETS[sub0] ? sub0 : Object.keys(MOL_SETS).find(k => MOL_SETS[k].ids.includes(sub0)); setMolId(MOL_SETS[sub0] ? MOL_SETS[sub0].ids[0] : sub0 in data.molecules ? sub0 : set ? MOL_SETS[set].ids[0] : 'ethanal') }
    if (kind === 'mechanism') setMPlay(true)
    if (kind === 'reaction') { setShown(0); setPlaying(true) }
    if (kind === 'orbital') { setOstep(0); const ids = [1, 2, 3].map((s, i) => setTimeout(() => setOstep(s), 1500 * (i + 1))); return () => ids.forEach(clearTimeout) }
  }, [kind, sub0, data])
  // reaction autoplay
  useEffect(() => {
    if (kind !== 'reaction' || !playing || !data) return
    const rx = data.reactions[sub0]; if (!rx) return
    if (shown >= rx.stages.length - 1) { setPlaying(false); return }
    const id = setTimeout(() => setShown(s => s + 1), shown === 0 ? 1400 : 1900)
    return () => clearTimeout(id)
  }, [kind, sub0, playing, shown, data])
  // mechanism autoplay
  useEffect(() => {
    if (kind !== 'mechanism' || !mPlay || !data) return
    const m = data.mechanisms[sub0]; if (!m) return
    let raf = 0, last = performance.now()
    const tick = (now: number) => {
      const dt = (now - last) / 1000; last = now
      const k = Math.floor(tRef.current), f = tRef.current - k
      const speed = f < 0.02 || f > 0.98 ? 0.35 : 0.55 // linger near each stage
      tRef.current = Math.min(m.stages.length - 1, tRef.current + dt * speed)
      setT(tRef.current)
      if (tRef.current >= m.stages.length - 1) { setMPlay(false); return }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [kind, sub0, mPlay, data])

  if (!data) return <div className="card"><p className="muted">Loading 3D molecules…</p></div>
  const M = data.molecules
  const quiz = (focus: string) => <div className="row gap wrap" style={{ marginTop: 10 }}>
    <button className="primary" onClick={() => nav.go('quiz', { topic: 'Aldehydes, ketones and carboxylic acids', focus })}>✍️ Quiz me on this</button></div>
  const viewToggles = <div className="row gap wrap">
    <div className="seg inline"><button className={style === 'ballstick' ? 'on' : ''} onClick={() => setStyle('ballstick')}>Ball and stick</button><button className={style === 'spacefill' ? 'on' : ''} onClick={() => setStyle('spacefill')}>Space filling</button></div>
    <label className="pick"><input type="checkbox" checked={showH} onChange={e => setShowH(e.target.checked)} /> Show H atoms</label>
  </div>

  let title = '', fig = '', intro = '', panel: React.ReactNode = null, scene: React.ReactNode = null

  if (kind === 'orbital') {
    title = 'Structure of the carbonyl group'; fig = 'Fig. 8.1 · §8.1.2'
    intro = 'The carbonyl carbon is sp²-hybridised: three σ bonds in one plane at about 120° (trigonal planar). Its fourth electron sits in a p orbital that overlaps sideways with a p orbital of oxygen to form the π bond, above and below the plane. Oxygen also keeps two lone pairs.'
    scene = <CarbonylOrbitals step={ostep} />
    panel = <>
      <div className="seg inline">{['sp² + p orbitals', 'σ bonds', 'π bond', 'Polar C=O'].map((l, i) => <button key={l} className={ostep === i ? 'on' : ''} onClick={() => setOstep(i)}>{i + 1}. {l}</button>)}</div>
      <ul className="keypoints">
        <li>Bond angles ≈ 120°: the carbonyl carbon and the three atoms on it lie in one plane.</li>
        <li>Oxygen is more electronegative, so C=O is polar: carbon is electrophilic (Lewis acid, δ+), oxygen nucleophilic (Lewis base, δ−).</li>
        <li>Resonance between a neutral structure (A) &gt;C=O and a dipolar one (B) &gt;C⁺–O⁻ explains the large dipole moment; carbonyl compounds are more polar than ethers.</li>
      </ul>
      <div className="row gap wrap"><button onClick={() => go('mechanism', 'nucleophilic')}>▶ How a nucleophile attacks (Fig. 8.2)</button><button onClick={() => go('acidity', 'benzaldehyde')}>Resonance in benzaldehyde</button></div>
    </>
  } else if (kind === 'mechanism') {
    const mech = data.mechanisms[sub0] ?? data.mechanisms.nucleophilic
    title = mech.title; fig = mech.ref; intro = mech.note
    const near = Math.round(t)
    scene = <MechanismView mech={mech} tRef={tRef} showH={showH} />
    panel = <>
      <ol className="stages">{mech.stages.map((s, i) => <li key={i} className={i === near ? 'on' : ''} onClick={() => { tRef.current = i; setT(i); setMPlay(false) }}>{s.caption}</li>)}</ol>
      <label className="param"><span>Step</span><input type="range" min={0} max={mech.stages.length - 1} step={0.01} value={t} onChange={e => { tRef.current = +e.target.value; setT(+e.target.value); setMPlay(false) }} /><b>{near + 1} / {mech.stages.length}</b></label>
      <div className="row gap wrap">
        <button className="primary" onClick={() => { if (tRef.current >= mech.stages.length - 1) { tRef.current = 0; setT(0) } setMPlay(p => !p) }}>{mPlay ? '⏸ Pause' : '▶ Play mechanism'}</button>
        <button onClick={() => { const n = Math.min(mech.stages.length - 1, Math.floor(tRef.current + 1e-6) + 1); tRef.current = n; setT(n); setMPlay(false) }}>Next step ›</button>
        <label className="pick"><input type="checkbox" checked={showH} onChange={e => setShowH(e.target.checked)} /> Show H atoms</label>
      </div>
      <p className="muted">The same atoms move from step to step. Charges (+/−) are shown on the atoms that carry them.</p>
      {REACTION_FOR[sub0] && <button onClick={() => go('reaction', REACTION_FOR[sub0])}>See the overall reaction</button>}
    </>
  } else if (kind === 'reaction') {
    const rx = data.reactions[sub0] ?? data.reactions.rosenmund
    title = rx.title; fig = rx.ref; intro = rx.note
    scene = <ReactionView rx={rx} mols={M} shown={shown} showH={showH} style={style} />
    const related = rx.group ? Object.entries(data.reactions).filter(([, r]) => r.group === rx.group) : []
    panel = <>
      <div className="equation">{equation(rx, M)}</div>
      <div className="row gap wrap">
        <button className="primary" onClick={() => { setShown(0); setPlaying(true) }}>▶ Play reaction</button>
        <button disabled={shown >= rx.stages.length - 1} onClick={() => { setPlaying(false); setShown(s => Math.min(rx.stages.length - 1, s + 1)) }}>Next step ›</button>
        {MECH_FOR[sub0] && <button onClick={() => go('mechanism', MECH_FOR[sub0])}>🔬 Watch the mechanism</button>}
        {(sub0 === 'tollens' || sub0 === 'fehling' || sub0.startsWith('ex84')) && <button onClick={() => go('tests', sub0 === 'fehling' ? 'fehling' : sub0 === 'ex84-iodoform' ? 'iodoform' : sub0 === 'ex84' ? 'dnp' : 'tollens')}>🧪 Do the test</button>}
        {sub0 === 'acid-nahco3' && <button onClick={() => go('tests', 'bicarb')}>🧪 Do the test</button>}
        {sub0 === 'acid-dissociation' && <button onClick={() => go('acidity', 'carboxylate')}>Resonance of the carboxylate ion</button>}
      </div>
      {viewToggles}
      <Facts rows={rx.stages.flat().filter((s, i, a) => a.findIndex(x => x.mol === s.mol) === i).map(s => [M[s.mol].name, sub(M[s.mol].formula)] as [string, React.ReactNode])} />
      {related.length > 1 && <><h4>{data.groups[rx.group!]}</h4>
        <div className="chips">{related.map(([id, r]) => <button key={id} className={`chip ${id === sub0 ? 'sel' : ''}`} onClick={() => go('reaction', id)}>{r.title}</button>)}</div></>}
    </>
  } else if (kind === 'molecules') {
    const setKey = MOL_SETS[sub0] ? sub0 : Object.keys(MOL_SETS).find(k => MOL_SETS[k].ids.includes(sub0)) ?? ''
    const set = MOL_SETS[setKey]
    const m = M[molId] ?? M[set?.ids[0] ?? 'ethanal']
    title = set ? set.title : m.name; fig = set ? set.ref : 'Unit 8'
    intro = 'Real 3D shapes computed from the structures (RDKit, MMFF force field). Drag to rotate; pick another compound from the list.'
    scene = <SingleMol m={m} showH={showH} style={style} />
    panel = <>
      <h4 style={{ margin: '6px 0' }}>{m.name}</h4>
      <Facts rows={[['Molecular formula', sub(m.formula)], ['Functional group', m.fg?.join(', ') || '—']]} />
      {viewToggles}
      {set && <div className="chips">{set.ids.map(id => <button key={id} className={`chip ${id === molId ? 'sel' : ''}`} onClick={() => setMolId(id)}>{M[id].name.split(' (')[0]}</button>)}</div>}
    </>
  } else if (kind === 'tests') {
    const T = TESTS[test]
    const oA = outcome(test, cA), oB = outcome(test, cB)
    title = 'Tests to tell carbonyl compounds apart'; fig = '§8.4 · §8.9.1 · Exercise 8.13'
    intro = 'Pick a test and two compounds, then run it. Tollens\' and Fehling\'s tests oxidise aldehydes only; the iodoform test finds CH₃CO– groups; 2,4-DNP finds aldehydes and ketones; NaHCO₃ finds carboxylic acids.'
    scene = <><Clock onTime={x => { now.current = x }} />
      <TestTube x={-1.6} test={test} out={oA} runAt={ran ? runAt : 0} label={COMPOUNDS[cA].name} />
      <TestTube x={1.6} test={test} out={oB} runAt={ran ? runAt : 0} label={COMPOUNDS[cB].name} /></>
    const sel = (v: string, set: (s: string) => void) => <select value={v} onChange={e => { set(e.target.value); setRan(false) }}>{Object.entries(COMPOUNDS).map(([k, c]) => <option key={k} value={k}>{c.name}</option>)}</select>
    panel = <>
      <div className="chips">{(Object.keys(TESTS) as TestId[]).map(k => <button key={k} className={`chip ${k === test ? 'sel' : ''}`} onClick={() => { setTest(k); setRan(false) }}>{TESTS[k].name}</button>)}</div>
      <div className="row gap wrap"><label className="pick">Tube A {sel(cA, setCA)}</label><label className="pick">Tube B {sel(cB, setCB)}</label></div>
      <p className="muted">Reagent: {T.reagent}{T.warm ? ', then warm' : ''}. Positive: {T.positive[0].toLowerCase() + T.positive.slice(1)}.</p>
      <div className="row gap wrap"><button className="primary" onClick={() => { setRunAt(now.current); setRan(true) }}>🧪 Run the test</button></div>
      {ran && <Facts rows={[[COMPOUNDS[cA].name, <span key="a" className={oA.positive ? 'pos-text' : 'neg-text'}>{oA.positive ? '✓ Positive: ' + T.positive[0].toLowerCase() + T.positive.slice(1) : '✗ No change'}. {oA.why}</span>],
        [COMPOUNDS[cB].name, <span key="b" className={oB.positive ? 'pos-text' : 'neg-text'}>{oB.positive ? '✓ Positive: ' + T.positive[0].toLowerCase() + T.positive.slice(1) : '✗ No change'}. {oB.why}</span>]]} />}
      <h4>Exercise 8.13 pairs</h4>
      <div className="chips">{PAIRS.map(([a, b, tt, l]) => <button key={l} className="chip" onClick={() => { setCA(a); setCB(b); setTest(tt); setRan(false) }}>{l}: {COMPOUNDS[a].name} / {COMPOUNDS[b].name}</button>)}</div>
    </>
  } else if (kind === 'hbond') {
    const hb = data.hbond[sub0] ?? data.hbond.dimer
    title = hb.title; fig = hb.ref; intro = hb.note
    scene = <HBondView scene={hb} showH={showH} />
    panel = <>
      <div className="chips">{Object.entries(data.hbond).map(([k, v]) => <button key={k} className={`chip ${k === sub0 ? 'sel' : ''}`} onClick={() => go('hbond', k)}>{v.title}</button>)}</div>
      <h4>Boiling points of compounds of similar mass (p. 235)</h4>
      <Facts rows={[['n-Butane (58)', '273 K'], ['Methoxyethane (60)', '281 K'], ['Propanal (58)', '322 K'], ['Acetone (58)', '329 K'], ['Propan-1-ol (60)', '370 K']]} />
      <p className="muted">Order: hydrocarbons &lt; ethers &lt; aldehydes, ketones (dipole–dipole) &lt; alcohols (H-bonds) &lt; carboxylic acids (stronger, dimeric H-bonds). Blue dashes = hydrogen bonds (about 1.8 Å).</p>
    </>
  } else {
    // acidity: series or resonance
    const isSeries = sub0 === 'series' || !data.resonance[sub0]
    title = isSeries ? 'Acidity of carboxylic acids' : data.resonance[sub0].title; fig = '§8.9.1 · p. 249–251'
    intro = isSeries ? 'Smaller pKₐ = stronger acid. Electron-withdrawing groups (F, Cl, NO₂, CN, CF₃) stabilise the carboxylate ion and increase acidity; electron-donating groups (alkyl, OCH₃) decrease it. A phenyl or vinyl group directly on –COOH increases acidity (sp² carbon is more electronegative).'
      : data.resonance[sub0].note
    if (isSeries) {
      const a = data.acids[Math.min(acid, data.acids.length - 1)]
      scene = <SingleMol m={a} showH={showH} style={style} />
      panel = <>
        <div className="pka-list">{data.acids.map((x, i) => <button key={x.name} className={i === acid ? 'on' : ''} onClick={() => setAcid(i)}>
          <span className="nm">{x.name}</span><span className="bar" style={{ width: `${Math.min(100, x.pka / 16 * 100)}%` }} /><b>{x.pka}{x.book ? '' : '*'}</b></button>)}</div>
        <p className="muted">Values without * are from the textbook; * are standard data values, listed in the textbook order. pKₐ: HCl −7, CF₃COOH 0.23 (strongest carboxylic acid), benzoic 4.19, acetic 4.76, phenol ≈ 10, ethanol ≈ 16. Strong &lt; 1, moderately strong 1–5, weak 5–15, extremely weak &gt; 15.</p>
        <p className="muted">Order of effect: Ph &lt; I &lt; Br &lt; Cl &lt; F &lt; CN &lt; NO₂ &lt; CF₃.</p>
        <div className="row gap wrap"><button onClick={() => go('acidity', 'carboxylate')}>Why acids beat phenols: resonance</button>{viewToggles}</div>
      </>
    } else {
      const r = data.resonance[sub0]
      const glow: Record<number, number> = form < 0 ? Object.fromEntries(Object.entries(r.hybrid).map(([k, v]) => [+k, v]))
        : Object.fromEntries(r.forms[form].map(i => [i, (r.hybrid[String(i)] ?? -1) < 0 ? -1 : 1]))
      scene = <SingleMol m={r} showH={showH} style="ballstick" glow={glow} />
      panel = <>
        <div className="chips">{Object.entries(data.resonance).map(([k, v]) => <button key={k} className={`chip ${k === sub0 ? 'sel' : ''}`} onClick={() => go('acidity', k)}>{v.title.split(':')[0]}</button>)}</div>
        <div className="seg inline">{r.forms.map((_, i) => <button key={i} className={form === i ? 'on' : ''} onClick={() => setForm(i)}>Structure {'I II III IV V'.split(' ')[i]}</button>)}
          <button className={form < 0 ? 'on' : ''} onClick={() => setForm(-1)}>Resonance hybrid</button></div>
        <p className="muted">Red glow = negative charge, blue = positive. In the hybrid the glow size shows how the charge is shared.</p>
        <button onClick={() => go('acidity', 'series')}>Compare pKₐ values</button>
      </>
    }
  }

  return <div className="explore-grid phys">
    <div className="canvas-wrap">
      <Canvas key={kind + sub0} camera={{ position: [0, 1.5, 12], fov: 45 }} dpr={[1, 2]} onCreated={({ gl }) => { gl.toneMapping = THREE.ACESFilmicToneMapping }}>
        <color attach="background" args={['#05070d']} />
        <ambientLight intensity={0.55} /><directionalLight position={[5, 8, 6]} intensity={1.6} /><directionalLight position={[-6, -3, -4]} intensity={0.5} />
        <OrbitControls makeDefault minDistance={2} maxDistance={120} />
        {scene}
      </Canvas>
    </div>
    <aside className="card info physics">
      <small className="muted">NCERT Chemistry XII · Unit 8 Aldehydes, Ketones and Carboxylic Acids · {fig}</small>
      <h3>🧪 {title}</h3>
      {intro && <p>{intro}</p>}
      {panel}
      {quiz(title)}
    </aside>
  </div>
}

export const CARBONYL_SCENES = ['orbital', 'mechanism-nucleophilic', 'mechanism-acetal', 'mechanism-aldol', 'mechanism-cannizzaro', 'mechanism-esterification',
  ...Object.keys(MOL_SETS).map(k => 'molecules-' + k), 'tests-tollens', 'tests-fehling', 'tests-iodoform', 'tests-dnp', 'tests-bicarb',
  'hbond-dimer', 'hbond-acid-water', 'hbond-carbonyl-water', 'acidity-series', 'acidity-carboxylate', 'acidity-phenoxide', 'acidity-carboxyl', 'acidity-enolate', 'acidity-benzaldehyde']
