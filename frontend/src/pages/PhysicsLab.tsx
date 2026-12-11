import { useEffect, useMemo, useState } from 'react'
import Practice, { PracticeQ, rnd, pick, f2 } from '../components/Practice'
import { Canvas } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import * as THREE from 'three'
import CircuitView, { Carrier, Sel } from '../components/CircuitView'
import DriftView, { DriftStats } from '../components/DriftView'
import SlabView, { Arrangement, MATERIALS, rhoAt, slabR } from '../components/SlabView'
import { DeviceKind, RhoChart, VIChart, deviceI } from '../components/PhysicsCharts'
import { SCENES, Scene, defaults, ohmCircuit, refsOf, sceneFor } from '../physics/scenes'
import { Circuit, Solution, elemValue, fmt, fraction, junction, solve, walkLoop } from '../physics/circuit'
import type { Nav } from '../App'

const DEVICES: { id: DeviceKind; label: string; note: string }[] = [
  { id: 'resistor', label: 'Resistor (10 Ω)', note: 'Ohmic: the graph is a straight line through the origin, and reversing V just reverses I (Fig. 3.5, dashed line).' },
  { id: 'diode', label: 'Diode', note: 'Not ohmic: current flows easily one way only. Reverse the battery and almost no current flows (Fig. 3.6).' },
  { id: 'gaas', label: 'GaAs-like', note: 'Not ohmic: the current rises, falls, then rises again, so one current can occur at more than one voltage (Fig. 3.7).' },
]

function Slider({ label, value, min, max, step, unit, log, onChange, highlight }: {
  label: string; value: number; min: number; max: number; step: number; unit: string; log?: boolean; onChange: (v: number) => void; highlight?: boolean
}) {
  const toU = (v: number) => log ? Math.log(v / min) / Math.log(max / min) : v
  const fromU = (u: number) => {
    if (!log) return u
    const v = min * Math.pow(max / min, u), p = Math.pow(10, Math.floor(Math.log10(v)) - 1)
    return Math.round(v / p) * p
  }
  return <label className={`param ${highlight ? 'hl' : ''}`}>
    <span>{label}</span>
    <input type="range" min={log ? 0 : min} max={log ? 1 : max} step={log ? 0.001 : step} value={toU(value)} onChange={e => onChange(fromU(+e.target.value))} />
    <b>{unit === 'V' || unit === 'Ω' || unit === 'A' ? fmt(value, unit) : `${+value.toPrecision(4)} ${unit}`}</b>
  </label>
}


// ------------------------------------------------ practice problems (predict, then check)
type PCtx = { setVariant: (v: string) => void; setParams: (p: Record<string, number>) => void; setRealI: (v: number) => void; setRealA: (v: number) => void }
const PRACTICE: Record<string, (c: PCtx) => PracticeQ> = {
  cells: c => {
    const v = pick(['series', 'opposing', 'parallel']), r1 = rnd(0.5, 3, 0.5), r2 = rnd(0.5, 3, 0.5), R = rnd(2, 12, 1)
    let e1 = rnd(2, 12, 1), e2 = rnd(1, 9, 1)
    if (v === 'opposing' && e2 >= e1) [e1, e2] = [Math.max(e1, e2) + 1, Math.min(e1, e2)]
    const go = () => { c.setVariant(v); c.setParams({ e1, r1, e2, r2, R }) }
    const askV = Math.random() < 0.35
    if (v === 'parallel') {
      const req = r1 * r2 / (r1 + r2), eeq = (e1 * r2 + e2 * r1) / (r1 + r2), I = eeq / (R + req)
      return { text: `Two cells in PARALLEL: ε₁ = ${e1} V (r₁ = ${r1} Ω), ε₂ = ${e2} V (r₂ = ${r2} Ω), external R = ${R} Ω. Find the ${askV ? 'voltage across R' : 'current through R'}.`,
        answer: askV ? I * R : I, unit: askV ? 'V' : 'A', apply: go,
        steps: [`r_eq = r₁r₂/(r₁ + r₂) = ${f2(req, 3)} Ω`, `ε_eq = (ε₁r₂ + ε₂r₁)/(r₁ + r₂) = ${f2(eeq, 3)} V`, `I = ε_eq/(R + r_eq) = ${f2(I, 3)} A`, ...(askV ? [`V = IR = ${f2(I * R, 3)} V`] : [])] }
    }
    const eeq = v === 'series' ? e1 + e2 : e1 - e2, I = eeq / (R + r1 + r2)
    return { text: `Two cells in SERIES${v === 'opposing' ? ' with ε₂ REVERSED' : ''}: ε₁ = ${e1} V (r₁ = ${r1} Ω), ε₂ = ${e2} V (r₂ = ${r2} Ω), external R = ${R} Ω. Find the ${askV ? 'voltage across R' : 'current'}.`,
      answer: askV ? I * R : I, unit: askV ? 'V' : 'A', apply: go,
      steps: [`ε_eq = ε₁ ${v === 'series' ? '+' : '−'} ε₂ = ${eeq} V`, `r_eq = r₁ + r₂ = ${r1 + r2} Ω`, `I = ε_eq/(R + r_eq) = ${eeq}/${R + r1 + r2} = ${f2(I, 3)} A`, ...(askV ? [`V = IR = ${f2(I * R, 3)} V`] : [])] }
  },
  cell: c => {
    const emf = rnd(2, 24, 1), r = rnd(0.5, 5, 0.5), R = rnd(2, 30, 1), I = emf / (R + r), askV = Math.random() < 0.5
    return { text: `A cell of emf ${emf} V and internal resistance ${r} Ω is connected to R = ${R} Ω. Find the ${askV ? 'terminal voltage V' : 'current I'}.`,
      answer: askV ? emf - I * r : I, unit: askV ? 'V' : 'A', apply: () => c.setParams({ emf, r, R }),
      steps: [`I = ε/(R + r) = ${emf}/${R + r} = ${f2(I, 3)} A`, ...(askV ? [`V = ε − Ir = ${emf} − ${f2(I, 3)} × ${r} = ${f2(emf - I * r, 3)} V`] : [])] }
  },
  drift: c => {
    const I = rnd(0.5, 10, 0.5), A = rnd(0.1, 4, 0.1), n = 8.5e28, vd = I / (n * 1.6e-19 * A * 1e-6)
    return { text: `A copper wire (n = 8.5 × 10²⁸ m⁻³) of cross-section ${f2(A)} mm² carries ${I} A. Find the drift speed in mm/s.`,
      answer: vd * 1000, unit: 'mm/s', tol: 0.03, apply: () => { c.setRealI(I); c.setRealA(+A.toFixed(2)) },
      steps: [`v_d = I/(n e A)`, `= ${I}/(8.5×10²⁸ × 1.6×10⁻¹⁹ × ${f2(A)}×10⁻⁶)`, `= ${(vd).toExponential(3)} m/s = ${f2(vd * 1000, 3)} mm/s`] }
  },
}
PRACTICE.ohm = PRACTICE.cell; PRACTICE.slab = PRACTICE.cell

export default function PhysicsLab({ nav, initialScene }: { nav: Nav; initialScene?: string }) {
  const first = (initialScene && SCENES.some(s => s.id === initialScene) ? initialScene : null) ?? sceneFor(nav.topic) ?? 'drift'
  const [sid, setSid] = useState(first)
  const scene = SCENES.find(s => s.id === sid)!
  const [variant, setVariant] = useState(scene.variants?.[0].id ?? '')
  const [params, setParams] = useState<Record<string, number>>(defaults(scene, scene.variants?.[0].id))
  const [carrier, setCarrier] = useState<Carrier>('conventional')
  const [landscape, setLandscape] = useState(false)
  const [labels, setLabels] = useState(true)
  const [reveal, setReveal] = useState(false)
  const [sel, setSel] = useState<Sel>(null)
  const [loopName, setLoopName] = useState<string | null>(null)
  const [showSecret, setShowSecret] = useState(false)
  // drift
  const [E, setE] = useState(0.5)
  const [Tk, setTk] = useState(300)
  const [mat, setMat] = useState<'metal' | 'semi'>('metal')
  const [source, setSource] = useState<'battery' | 'discs'>('battery')
  const [trace, setTrace] = useState(true)
  const [resetKey, setResetKey] = useState(0)
  const [stats, setStats] = useState<DriftStats | null>(null)
  const [realI, setRealI] = useState(1.5), [realA, setRealA] = useState(0.1), [realL, setRealL] = useState(3)
  // slab
  const [smat, setSmat] = useState('copper')
  const [len, setLen] = useState(2), [area, setArea] = useState(1), [Tc, setTc] = useState(20), [arr, setArr] = useState<Arrangement>('one'), [Vs, setVs] = useState(1)
  // ohm
  const [dev, setDev] = useState<DeviceKind>('resistor')
  const [Vo, setVo] = useState(1)

  function choose(id: string) {
    const sc = SCENES.find(s => s.id === id)!
    const v = sc.variants?.[0].id ?? ''
    setSid(id); setVariant(v); setParams(defaults(sc, v)); setSel(null); setLoopName(null); setReveal(false); setShowSecret(false)
    setLandscape(false)
  }
  function chooseVariant(v: string) {
    setVariant(v); setParams(defaults(scene, v)); setSel(null); setLoopName(null); setShowSecret(false)
  }
  useEffect(() => { if (initialScene) choose(initialScene) }, [initialScene])

  const set = (k: string, v: number) => setParams(p => ({ ...p, [k]: v }))
  const practice = useMemo(() => PRACTICE[sid] ? () => PRACTICE[sid]({ setVariant, setParams, setRealI, setRealA }) : null, [sid])
  const showValues = !scene.hideValues || reveal

  // ------------------------------------------------ circuit model
  const circuit: Circuit | null = useMemo(() => {
    if (scene.kind === 'ohm') {
      const c = ohmCircuit(DEVICES.find(d => d.id === dev)!.label)
      c.elems[0].emf = Vo
      return c
    }
    return scene.build ? scene.build(params, variant) : null
  }, [scene, params, variant, dev, Vo])
  const sol: Solution | null = useMemo(() => {
    if (!circuit) return null
    if (scene.kind === 'ohm') { const I = deviceI(dev, Vo); return { ok: true, V: { N: 0, P: Vo, M: 0 }, I: { bat: I, dev: I, amm: I } } }
    return solve(circuit)
  }, [circuit, scene, dev, Vo])
  const refs = useMemo(() => scene.kind === 'ohm' ? { I: 0.3, P: 1 } : refsOf(scene, variant), [scene, variant])
  const loop = circuit?.loops?.find(l => l.name === loopName) ?? null
  const steps = loop && sol ? walkLoop(circuit!, sol, loop) : []
  const rows = circuit && sol && scene.rows ? scene.rows(sol, params, variant, circuit) : []
  const checks = circuit && sol && scene.checks ? scene.checks(sol, params, variant, circuit) : []
  const secret = scene.secret && scene.secret.variant === variant ? scene.secret : null

  const selElem = sel?.kind === 'elem' ? circuit?.elems.find(e => e.id === sel.id) : null
  const selParam = selElem?.param ? scene.params?.find(p => p.id === selElem.param) : null
  const jn = sel?.kind === 'node' && circuit && sol ? junction(circuit, sol, sel.id) : null
  const nodeLabel = (id: string) => circuit?.nodes.find(n => n.id === id)?.label ?? id

  const camera: [number, number, number] = scene.kind === 'drift' ? [0.6, 3.4, 13.2] : scene.kind === 'slab' ? [2.2, 2.6, 6.4] : circuit?.camera ?? [0, 6.4, 6.9]
  const cur = (i: number) => showValues ? (fraction(Math.abs(i)) && Math.abs(i) > 1e-9 ? `${fraction(i)} A (${fmt(i, 'A')})` : fmt(i, 'A')) : '?'

  return <>
    {/* other scenes stay hidden: only the one opened from the page is shown */}
    <div className="explore-grid phys">
      <div className="canvas-wrap">
        <div className="viewbar">
          {(scene.kind === 'circuit' || scene.kind === 'ohm') && <div className="seg">
            <span>Show</span>
            <button className={carrier === 'conventional' ? 'on' : ''} onClick={() => setCarrier('conventional')}>Current (+ → −)</button>
            <button className={carrier === 'electrons' ? 'on' : ''} onClick={() => setCarrier('electrons')}>Electrons</button>
          </div>}
          {(scene.kind === 'circuit' || scene.kind === 'ohm') && <div className="seg">
            <button className={landscape ? 'on' : ''} onClick={() => setLandscape(l => !l)}>⛰ Potential landscape</button>
            <button className={labels ? 'on' : ''} onClick={() => setLabels(l => !l)}>Labels</button>
            {scene.hideValues && <button className={reveal ? 'on' : ''} onClick={() => setReveal(r => !r)}>{reveal ? 'Hide currents' : 'Show currents'}</button>}
          </div>}
          {scene.kind === 'drift' && <>
            <div className="seg">
              <span>Ends</span>
              <button className={source === 'battery' ? 'on' : ''} onClick={() => setSource('battery')}>Battery (steady)</button>
              <button className={source === 'discs' ? 'on' : ''} onClick={() => setSource('discs')}>Charged discs (Fig. 3.1)</button>
            </div>
            <div className="seg">
              <button className={trace ? 'on' : ''} onClick={() => setTrace(t => !t)}>Trace one electron</button>
              <button onClick={() => setResetKey(k => k + 1)}>↺ Restart</button>
            </div>
          </>}
          {scene.kind === 'slab' && <div className="seg">
            {([['one', 'One slab'], ['series', 'Two end to end (Fig. 3.2b)'], ['split', 'Cut lengthwise (Fig. 3.2c)']] as [Arrangement, string][]).map(([a, l]) =>
              <button key={a} className={arr === a ? 'on' : ''} onClick={() => setArr(a)}>{l}</button>)}
          </div>}
        </div>
        <Canvas key={sid} camera={{ position: camera, fov: 45 }} dpr={[1, 2]} onCreated={({ gl }) => { gl.toneMapping = THREE.ACESFilmicToneMapping }}
          onPointerMissed={() => setSel(null)}>
          <color attach="background" args={['#05070d']} />
          <OrbitControls makeDefault target={[0, scene.kind === 'circuit' && landscape ? 1 : 0, 0]} minDistance={3} maxDistance={30} />
          {scene.kind === 'drift' && <DriftView p={{ E, T: Tk, material: mat, source, trace, resetKey }} onStats={setStats} />}
          {scene.kind === 'slab' && <SlabView material={smat} l={len} A={area} T={Tc} arr={arr} V={Vs} />}
          {circuit && sol && <CircuitView c={circuit} s={sol} refs={refs} carrier={carrier} landscape={landscape} labels={labels}
            showValues={showValues} sel={sel} onSelect={setSel} loop={loop} />}
        </Canvas>
        {circuit?.loops && <div className="controls">
          <span className="ctl-label">Loop rule:</span>
          {circuit.loops.map(l => <button key={l.name} className={loopName === l.name ? 'primary' : ''} onClick={() => { setLoopName(n => n === l.name ? null : l.name); setLandscape(true) }}>
            {loopName === l.name ? '⏸' : '▶'} Walk loop {l.name}</button>)}
        </div>}
        {scene.kind === 'circuit' && <div className="legend3d">
          {carrier === 'conventional' ? <><span style={{ background: '#fbbf24' }} />conventional current</> : <><span style={{ background: '#60a5fa' }} />electrons (move − → +)</>}
          <span style={{ background: '#ff4d00' }} />heating (I²R)
        </div>}
      </div>

      <aside className="card info physics">
        <small className="muted">NCERT Physics XII · Ch. 3 Current Electricity · {scene.ref}</small>
        <h3>{scene.icon} {scene.title}</h3>
        <p>{scene.intro}</p>
        {scene.formula && <div className="formula">{scene.formula}</div>}

        {scene.variants && <div className="seg inline">
          {scene.variants.map(v => <button key={v.id} className={variant === v.id ? 'on' : ''} onClick={() => chooseVariant(v.id)}>{v.label}</button>)}
        </div>}

        {scene.params && <div className="params">
          {scene.params.filter(p => !(secret && p.id === secret.param)).map(p =>
            <Slider key={p.id} {...p} value={params[p.id]} onChange={v => set(p.id, v)} highlight={selParam?.id === p.id} />)}
        </div>}
        {practice && <Practice key={sid} make={practice} />}
        {secret && <div className="row gap wrap">
          <button onClick={() => { set(secret.param, Math.round(secret.min + Math.random() * (secret.max - secret.min))); setShowSecret(false) }}>🎲 New unknown R₄</button>
          <button onClick={() => setShowSecret(s => !s)}>{showSecret ? `R₄ = ${fmt(params[secret.param], 'Ω')}` : 'Reveal R₄'}</button>
        </div>}

        {/* ---------- drift */}
        {scene.kind === 'drift' && <>
          <div className="params">
            <Slider label="Electric field E" value={E} min={0} max={1} step={0.01} unit="(sim)" onChange={setE} />
            <Slider label="Temperature" value={Tk} min={120} max={700} step={10} unit="K" onChange={setTk} />
          </div>
          <div className="seg inline">
            <button className={mat === 'metal' ? 'on' : ''} onClick={() => setMat('metal')}>Metal</button>
            <button className={mat === 'semi' ? 'on' : ''} onClick={() => setMat('semi')}>Semiconductor</button>
          </div>
          {stats && <table className="facts"><tbody>
            <tr><td>Free electrons shown</td><td>{stats.n}{mat === 'semi' ? ' (more are freed as it heats up)' : ''}</td></tr>
            <tr><td>Mean time between collisions τ</td><td>{stats.tau.toFixed(2)} s (sim)</td></tr>
            <tr><td>Thermal speed</td><td>{stats.vth.toFixed(2)} (sim units)</td></tr>
            <tr><td>Drift velocity, measured</td><td>{stats.vd.toFixed(2)}</td></tr>
            <tr><td>Drift velocity, −eEτ/m</td><td>{stats.vdTheory.toFixed(2)}</td></tr>
            <tr><td>Net electrons through A per s</td><td>{stats.current.toFixed(1)} (←)</td></tr>
            <tr><td>Conductivity σ ∝ nτ</td><td>{(stats.n * stats.tau / (340 * 0.32)).toFixed(2)} × room-temp metal</td></tr>
          </tbody></table>}
          <p className="muted">Negative drift = electrons move left, against E. Conventional current flows to the right, along E. Measured and predicted drift agree on average (the measured value is noisy because there are few electrons).</p>
          <h4>Real copper wire (Example 3.1)</h4>
          <div className="params">
            <Slider label="Current I" value={realI} min={0.1} max={10} step={0.1} unit="A" onChange={setRealI} />
            <Slider label="Area A" value={realA} min={0.05} max={4} step={0.05} unit="mm²" onChange={setRealA} />
            <Slider label="Wire length" value={realL} min={0.5} max={10} step={0.5} unit="m" onChange={setRealL} />
          </div>
          {(() => {
            const n = 8.5e28, vd = realI / (n * 1.6e-19 * realA * 1e-6), t = realL / vd
            return <table className="facts"><tbody>
              <tr><td>Drift speed v_d = I/(neA)</td><td><b>{fmt(vd, 'm/s')}</b></td></tr>
              <tr><td>Time to drift {realL} m</td><td><b>{t > 3600 ? `${(t / 3600).toFixed(1)} hours` : `${t.toFixed(0)} s`}</b> ({t.toExponential(2)} s)</td></tr>
              <tr><td>Thermal speed of Cu atoms</td><td>≈ 2 × 10² m/s</td></tr>
              <tr><td>Speed of the field (signal)</td><td>3 × 10⁸ m/s, so a bulb lights at once (Ex. 3.2a)</td></tr>
            </tbody></table>
          })()}
          <div className="row gap wrap">
            <button onClick={() => { setRealI(1.5); setRealA(0.1); setRealL(3) }}>Example 3.1 (1.1 mm/s)</button>
            <button onClick={() => { setRealI(3); setRealA(2); setRealL(3) }}>Exercise 3.9</button>
          </div>
        </>}

        {/* ---------- slab */}
        {scene.kind === 'slab' && <>
          <div className="chips">
            {Object.entries(MATERIALS).map(([k, m]) => <button key={k} className={`chip ${smat === k ? 'sel' : ''}`} onClick={() => setSmat(k)} title={m.note}>
              <span className="dot" style={{ background: m.color }} />{m.name}</button>)}
          </div>
          <div className="params">
            <Slider label="Length l" value={len} min={0.5} max={10} step={0.5} unit="m" onChange={setLen} />
            <Slider label="Area A" value={area} min={0.1} max={4} step={0.1} unit="mm²" onChange={setArea} />
            <Slider label="Temperature" value={Tc} min={-200} max={1000} step={5} unit="°C" onChange={setTc} />
            <Slider label="Battery V" value={Vs} min={0.1} max={12} step={0.1} unit="V" onChange={setVs} />
          </div>
          {(() => {
            const rho = rhoAt(smat, Tc), R1 = slabR(smat, Tc, len, area)
            const Rt = arr === 'series' ? 2 * R1 : R1
            return <table className="facts"><tbody>
              <tr><td>Resistivity ρ at {Tc} °C</td><td>{rho.toExponential(2)} Ω m</td></tr>
              <tr><td>{arr === 'split' ? 'Each half (area A/2)' : 'One slab R = ρl/A'}</td><td>{fmt(arr === 'split' ? 2 * R1 : R1, 'Ω')}</td></tr>
              <tr><td>Whole conductor</td><td><b>{fmt(Rt, 'Ω')}</b>{arr === 'series' ? ' = 2R' : arr === 'split' ? ' (two 2R pieces side by side = R)' : ''}</td></tr>
              <tr><td>Current I = V/R</td><td>{fmt(Vs / Rt, 'A')}</td></tr>
              <tr><td>Current density j = I/A</td><td>{fmt(Vs / Rt / (area * 1e-6), 'A/m²')}</td></tr>
              <tr><td>Heat produced I²R</td><td>{fmt(Vs * Vs / Rt, 'W')}</td></tr>
            </tbody></table>
          })()}
          <h4>Resistivity vs temperature ({MATERIALS[smat].name})</h4>
          <RhoChart f={T => rhoAt(smat, T)} T={Tc} semi={!!MATERIALS[smat].semi} />
          <p className="muted">{MATERIALS[smat].semi ? 'Semiconductor: ρ falls as it heats, because many more charge carriers are freed (Fig. 3.10).'
            : smat === 'nichrome' || smat === 'manganin' ? 'Alloys like nichrome and manganin barely change with temperature (Fig. 3.9), which is why they are used in standard resistors and heaters.'
              : 'Metal: ρ rises almost linearly as it heats, because collisions become more frequent; at very low temperatures it levels off (Fig. 3.8).'} Above about 500 °C the slab glows red-hot.</p>
          {smat === 'nichrome' && <table className="facts checks"><tbody>
            <tr><td colSpan={3}><b>Textbook check: Example 3.3 (toaster)</b></td></tr>
            <tr><td>R at 847 °C, from 75.3 Ω at 27 °C</td><td>book 85.8 Ω</td><td>sim {fmt(75.3 * rhoAt('nichrome', 847) / rhoAt('nichrome', 27), 'Ω')} ✓</td></tr>
          </tbody></table>}
          <button onClick={() => { setSmat('nichrome'); setTc(847); setLen(3); setArea(0.3); setVs(12) }}>🔥 Toaster element at 847 °C</button>
        </>}

        {/* ---------- ohm */}
        {scene.kind === 'ohm' && <>
          <div className="chips">
            {DEVICES.map(d => <button key={d.id} className={`chip ${dev === d.id ? 'sel' : ''}`} onClick={() => setDev(d.id)}>{d.label}</button>)}
          </div>
          <div className="params">
            <Slider label="Battery voltage V" value={Vo} min={-3} max={3} step={0.05} unit="V" onChange={setVo} />
          </div>
          <VIChart kind={dev} V={Vo} />
          <table className="facts"><tbody>
            <tr><td>Voltage V</td><td>{fmt(Vo, 'V')}{Vo < 0 ? ' (battery reversed)' : ''}</td></tr>
            <tr><td>Current I</td><td>{fmt(deviceI(dev, Vo), 'A')}</td></tr>
            <tr><td>V / I</td><td>{Math.abs(deviceI(dev, Vo)) > 1e-9 ? fmt(Vo / deviceI(dev, Vo), 'Ω') : '∞'}{dev !== 'resistor' ? ' (changes with V!)' : ' (constant)'}</td></tr>
          </tbody></table>
          <p>{DEVICES.find(d => d.id === dev)!.note}</p>
          <p className="muted">Dashed line: an ohmic 10 Ω resistor for comparison. V = RI defines R for any device; Ohm’s law says R does not depend on V.</p>
        </>}

        {/* ---------- circuit selection */}
        {selElem && sol && <div className="selbox">
          <h4>{selElem.name ?? selElem.id} <small className="muted">{selElem.kind === 'cell' ? 'cell' : selElem.kind === 'galv' ? 'galvanometer' : selElem.kind === 'R' ? 'resistor' : ''}</small></h4>
          <table className="facts"><tbody>
            <tr><td>Value</td><td>{selElem.hidden && !showSecret ? '? (find it!)' : elemValue(selElem)}</td></tr>
            <tr><td>Current {nodeLabel(selElem.a)} → {nodeLabel(selElem.b)}</td><td>{cur(sol.I[selElem.id] ?? 0)}</td></tr>
            <tr><td>Potential difference</td><td>{showValues ? fmt(sol.V[selElem.a] - sol.V[selElem.b], 'V') : '?'}</td></tr>
            {selElem.kind !== 'cell' && selElem.kind !== 'wire' && <tr><td>Power (heat) I²R</td><td>{showValues ? fmt((sol.I[selElem.id] ?? 0) ** 2 * (selElem.R ?? 0), 'W') : '?'}</td></tr>}
            {selElem.kind === 'cell' && <tr><td>Terminal voltage</td><td>{fmt(sol.V[selElem.b] - sol.V[selElem.a], 'V')}</td></tr>}
            {selElem.kind === 'cell' && <tr><td>Power supplied εI</td><td>{showValues ? fmt((selElem.emf ?? 0) * (sol.I[selElem.id] ?? 0), 'W') : '?'}</td></tr>}
          </tbody></table>
          {selParam && !(secret && selParam.id === secret.param) && <Slider {...selParam} value={params[selParam.id]} onChange={v => set(selParam.id, v)} highlight />}
        </div>}
        {jn && <div className="selbox">
          <h4>Junction {nodeLabel(sel!.id)}: Kirchhoff’s first rule</h4>
          <table className="facts"><tbody>
            {jn.map(({ e, into }) => <tr key={e.id}><td>{e.name ?? e.id}{(() => { const o = circuit!.nodes.find(n => n.id === (e.a === sel!.id ? e.b : e.a)); return o?.label ? ` (to ${o.label})` : '' })()}</td>
              <td>{showValues ? (Math.abs(into) < 1e-9 ? '0 A' : `${into > 0 ? 'in' : 'out'} ${fmt(Math.abs(into), 'A')}`) : '?'}</td></tr>)}
            <tr><td><b>Total in − total out</b></td><td><b>{showValues ? fmt(jn.reduce((a, x) => a + x.into, 0), 'A') : '?'}</b> ✓</td></tr>
          </tbody></table>
          {showValues && <p className="muted">Potential here: {fmt(sol!.V[sel!.id] - Math.min(...Object.values(sol!.V)), 'V')} above the lowest point.</p>}
        </div>}

        {loop && <div className="selbox">
          <h4>Loop {loop.name}: Kirchhoff’s second rule</h4>
          <ol className="steps">
            {steps.map((st, i) => <li key={i}><span>{nodeLabel(st.from)} → {nodeLabel(st.to)}: {st.text}</span><b>{showValues ? `${st.dV >= 0 ? '+' : ''}${fmt(st.dV, 'V')}` : '?'}</b></li>)}
          </ol>
          <p><b>Sum of changes = {showValues ? fmt(steps.reduce((a, s) => a + s.dV, 0), 'V') : '?'}</b>. You come back to the same height, so the total is always zero.</p>
        </div>}

        {rows.length > 0 && showValues && <table className="facts"><tbody>{rows.map(([k, v]) => <tr key={k}><td>{k}</td><td><b>{v}</b></td></tr>)}</tbody></table>}
        {rows.length > 0 && !showValues && <p className="muted">Currents are hidden. Solve it in your notebook, then press <b>Show currents</b>.</p>}
        {checks.length > 0 && <table className="facts checks"><tbody>
          <tr><td colSpan={3}><b>Textbook vs simulator</b></td></tr>
          {checks.map(c => <tr key={c.label}><td>{c.label}</td><td>book {c.book}</td><td>sim {c.sim} {c.ok === false ? '✗' : c.ok ? '✓' : ''}</td></tr>)}
        </tbody></table>}

        {scene.kind === 'circuit' && !sel && !loop && <p className="muted">Tip: click any resistor or cell to change it, click a blue junction for the junction rule, and turn on <b>Potential landscape</b> to see voltage as height.</p>}
        <div className="row gap wrap">
          <button className="primary" onClick={() => nav.go('quiz', { topic: 'Current Electricity', focus: scene.title })}>✍️ Quiz me on this</button>
          {nav.doc && <button onClick={() => nav.go('library')}>📘 Ask the textbook</button>}
        </div>
      </aside>
    </div>
  </>
}

export { SCENES }
export type { Scene }
