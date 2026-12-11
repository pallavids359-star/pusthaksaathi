import { useEffect, useMemo, useState } from 'react'
import { Canvas } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import * as THREE from 'three'
import { CathodeTube, CrtMode, E_CHARGE, E_OVER_M, Millikan, OIL, RutherfordAtoms, RutherfordSetup, ThomsonAtom, crtDeflection, dropMass, dropVelocity } from '../components/atom/Experiments'
import { BALMER, BlackBody, BohrAtom, C, EMWave, EV, H, NA, Photoelectric, RH_CM, Spectra, bohrE, nmColor, planck, region, tempColor, transition } from '../components/atom/Light'
import { AufbauView, ORBITALS, ORDER, OrbitalView, SYMBOLS, boxes, cap, configOf, configString, unpaired } from '../components/atom/Orbitals'
import type { Nav } from '../App'
import Practice, { PracticeQ, rnd, pick, f2 } from '../components/Practice'

type Scene = { id: string; title: string; fig: string; camera: [number, number, number]; intro: string }
export const ATOM_SCENES: Scene[] = [
  { id: 'cathode', title: 'Cathode rays and e/mₑ', fig: 'Fig. 2.1, 2.2 · §2.1.1–2.1.2', camera: [0.5, 2.2, 11.5],
    intro: 'A high voltage across a gas at very low pressure sends a stream of particles from the cathode (−) to the anode (+): cathode rays. They are negatively charged electrons. Thomson balanced electric and magnetic fields to measure e/mₑ.' },
  { id: 'millikan', title: "Millikan's oil drop experiment", fig: 'Fig. 2.3 · §2.1.3', camera: [3.2, 1.4, 6.5],
    intro: 'Charged oil drops fall between two plates. By adjusting the voltage a drop can be held still; then its charge q = mg/E. Millikan found every charge is a whole-number multiple of e = 1.6 × 10⁻¹⁹ C.' },
  { id: 'thomson', title: 'Thomson model of atom', fig: 'Fig. 2.4 · §2.2.1', camera: [0, 0.6, 6.5],
    intro: 'J. J. Thomson (1898): a sphere of uniformly distributed positive charge (radius ≈ 10⁻¹⁰ m) with electrons embedded in it — the plum pudding (or watermelon) model. Mass is spread evenly over the atom.' },
  { id: 'rutherford', title: "Rutherford's α-scattering experiment", fig: 'Fig. 2.5 · §2.2.2', camera: [2.5, 4.5, 8],
    intro: 'Fast α-particles were fired at a ~100 nm gold foil inside a circular ZnS screen. Most passed straight through, a few were deflected and about 1 in 20,000 bounced back — the positive charge and mass sit in a tiny nucleus.' },
  { id: 'emwave', title: 'Electromagnetic radiation', fig: 'Fig. 2.6, 2.7 · §2.3.1', camera: [1.5, 2.2, 8.5],
    intro: 'Oscillating electric and magnetic fields, perpendicular to each other and to the direction of travel. All EM waves move at c = 3.0 × 10⁸ m s⁻¹ in vacuum and differ only in wavelength (frequency): c = νλ.' },
  { id: 'blackbody', title: 'Black body radiation', fig: 'Fig. 2.8 · §2.3.2', camera: [0, 0.5, 7],
    intro: 'A black body absorbs and emits all frequencies. As it heats, it glows dull red → red → white → blue, and the intensity peak moves to shorter wavelengths. Planck explained it with quanta: E = hν.' },
  { id: 'photoelectric', title: 'Photoelectric effect', fig: 'Fig. 2.9 · §2.3.2', camera: [0, 1.0, 7],
    intro: 'Light ejects electrons from a metal only if its frequency is above a threshold ν₀, with no time lag. Brighter light ejects more electrons, but their kinetic energy depends only on frequency: ½mₑv² = h(ν − ν₀).' },
  { id: 'spectrum', title: 'Emission and absorption spectra', fig: 'Fig. 2.10 · §2.3.3', camera: [1.2, 1.4, 9.5],
    intro: 'Excited atoms emit light only at certain wavelengths (a line spectrum); the same atoms absorb exactly those wavelengths from white light. Each element has a unique line spectrum, like a fingerprint.' },
  { id: 'bohr', title: "Bohr's model and hydrogen spectrum", fig: 'Fig. 2.11 · §2.4', camera: [0, 0, 15],
    intro: 'The electron moves only in fixed orbits (rₙ = 52.9 n² pm) with energy Eₙ = −2.18 × 10⁻¹⁸ (1/n²) J. Jumping between orbits absorbs or emits a photon with ΔE = hν, giving the Lyman, Balmer, Paschen… series.' },
  { id: 'orbitals', title: 'Shapes of atomic orbitals', fig: 'Fig. 2.12–2.15 · §2.6.2', camera: [3.5, 2.5, 6.5],
    intro: 'Computed from the hydrogen wave functions ψ. The surface encloses 90% of the probability |ψ|² (boundary surface diagram); colours show the sign of ψ. s orbitals are spherical, p orbitals have two lobes, d orbitals four (d_z² is different).' },
  { id: 'aufbau', title: 'Filling orbitals: electronic configuration', fig: 'Fig. 2.16–2.18 · Tables 2.5, 2.6 · §2.6.3–2.6.6', camera: [0.5, 1.5, 9.5],
    intro: 'Electrons fill orbitals in order of increasing energy (aufbau, (n + l) rule), at most two per orbital with opposite spins (Pauli), and singly before pairing in degenerate orbitals (Hund). Half-filled and full subshells are extra stable (Cr, Cu).' },
]

const fmt = (x: number, d = 3) => { if (!isFinite(x)) return '∞'; if (x === 0) return '0'; const e = Math.floor(Math.log10(Math.abs(x))); return Math.abs(e) <= 3 ? x.toPrecision(d) : `${(x / 10 ** e).toPrecision(d)} × 10${String(e).replace('-', '⁻').split('').map(c => '⁰¹²³⁴⁵⁶⁷⁸⁹'['0123456789'.indexOf(c)] ?? c).join('')}` }
const METALS: [string, number][] = [['Li', 2.42], ['Na', 2.3], ['K', 2.25], ['Mg', 3.7], ['Cu', 4.8], ['Ag', 4.3], ['K (text: ν₀ = 5.0×10¹⁴ Hz)', H * 5.0e14 / EV], ['Problem 2.9 metal (ν₀ = 7.0×10¹⁴ Hz)', H * 7.0e14 / EV]]

function Slider({ label, value, min, max, step, onChange, show, log }: { label: string; value: number; min: number; max: number; step: number; onChange: (v: number) => void; show: string; log?: boolean }) {
  return <label className="param"><span>{label}</span>
    <input type="range" min={log ? Math.log10(min) : min} max={log ? Math.log10(max) : max} step={log ? 0.01 : step} value={log ? Math.log10(value) : value}
      onChange={e => onChange(log ? 10 ** +e.target.value : +e.target.value)} /><b>{show}</b></label>
}
function Facts({ rows }: { rows: [string, React.ReactNode][] }) {
  return <table className="facts"><tbody>{rows.map(([k, v]) => <tr key={k}><td>{k}</td><td><b>{v}</b></td></tr>)}</tbody></table>
}
function MiniPlot({ series, xLabel, yLabel, mark, xr }: { series: { pts: [number, number][]; color: string; label?: string }[]; xLabel: string; yLabel: string; mark?: [number, number]; xr?: [number, number] }) {
  const all = series.flatMap(s => s.pts)
  const x0 = xr?.[0] ?? Math.min(...all.map(p => p[0])), x1 = xr?.[1] ?? Math.max(...all.map(p => p[0]))
  const y0 = Math.min(0, ...all.map(p => p[1])), y1 = Math.max(...all.map(p => p[1])) * 1.08 || 1
  const W = 300, Ht = 160, L = 30, B = 24
  const sx = (x: number) => L + (x - x0) / (x1 - x0) * (W - L - 6), sy = (y: number) => Ht - B - (y - y0) / (y1 - y0) * (Ht - B - 6)
  return <svg viewBox={`0 0 ${W} ${Ht}`} className="plot">
    <rect x={L} y={6} width={W - L - 6} height={Ht - B - 6} fill="none" stroke="var(--line)" />
    {y0 < 0 && <line x1={L} x2={W - 6} y1={sy(0)} y2={sy(0)} stroke="#475569" strokeDasharray="3 3" />}
    {series.map((s, i) => <g key={i}><path d={s.pts.map((p, j) => `${j ? 'L' : 'M'}${sx(p[0]).toFixed(1)},${sy(p[1]).toFixed(1)}`).join(' ')} fill="none" stroke={s.color} strokeWidth={2} />
      {s.label && <text x={sx(s.pts[Math.floor(s.pts.length * 0.3)][0]) + 4} y={sy(Math.max(...s.pts.map(p => p[1]))) + 12} fill={s.color} fontSize={10}>{s.label}</text>}</g>)}
    {mark && <circle cx={sx(mark[0])} cy={sy(mark[1])} r={4.5} fill="#22d3ee" stroke="#fff" />}
    <text x={(W + L) / 2} y={Ht - 5} textAnchor="middle" className="ax">{xLabel}</text>
    <text x={10} y={Ht / 2} textAnchor="middle" className="ax" transform={`rotate(-90 10 ${Ht / 2})`}>{yLabel}</text>
  </svg>
}

export default function AtomLab({ nav, initialScene }: { nav: Nav; initialScene?: string }) {
  // scene ids can carry a variant: cathode-em, orbitals-2p, aufbau-24 …
  const [baseId, sub] = (initialScene ?? '').split(/-(.+)/)
  const scene = ATOM_SCENES.find(s => s.id === baseId) ?? ATOM_SCENES[0]
  // cathode / e/m
  const [crt, setCrt] = useState<CrtMode>(sub === 'em' ? 'em' : 'b')
  const [V, setV] = useState(2000), [Ef, setEf] = useState(10000), [Bf, setBf] = useState(0)
  // millikan
  const [mV, setMV] = useState(0), [mn, setMn] = useState(3), [xray, setXray] = useState(true)
  // rutherford
  const [rMode, setRMode] = useState<'A' | 'B'>('A'), [run, setRun] = useState(true), [counts, setCounts] = useState({ straight: 0, small: 0, back: 0 })
  // light
  const [lam, setLam] = useState(5.8e-7)
  const [T, setT] = useState(4000)
  const [metal, setMetal] = useState(2), [nu, setNu] = useState(6.5e14), [inten, setInten] = useState(5)
  const [spec, setSpec] = useState<'emission' | 'absorption'>('emission')
  const [ni, setNi] = useState(5), [nf, setNf] = useState(2), [play, setPlay] = useState(0)
  // orbitals / aufbau
  const [orb, setOrb] = useState(({ '1s': '1s', '2s': '2s', '2p': '2pz', '3d': '3dxy' } as Record<string, string>)[sub ?? ''] ?? '2pz'), [orbMode, setOrbMode] = useState<'surface' | 'cloud'>('surface'), [nodes, setNodes] = useState(false)
  const z0 = scene.id === 'aufbau' && sub && +sub ? +sub : 24
  const [Z, setZ] = useState(z0), [shown, setShown] = useState(z0), [filling, setFilling] = useState(false)

  useEffect(() => {
    if (!filling) return
    setShown(0)
    let k = 0
    const id = setInterval(() => { k++; setShown(k); if (k >= Z) { clearInterval(id); setFilling(false) } }, Z > 40 ? 90 : 220)
    return () => clearInterval(id)
  }, [filling, Z])

  const crtRes = crtDeflection(V, crt === 'em' ? Ef : 0, crt === 'em' ? Bf : 0)
  const balanced = crt === 'em' && Ef > 0 && Bf > 0 && Math.abs(Ef - crtRes.v * Bf) / Ef < 0.02
  const W0 = METALS[metal][1], nu0 = W0 * EV / H, KE = H * (nu - nu0)
  const tr = transition(ni, nf)
  const kind = scene.id
  const practice = useMemo((): (() => PracticeQ) | null => {    if (kind === 'bohr' || kind === 'spectrum') return () => {
      const lo = pick([1, 2, 2, 3]), hi = lo + rnd(1, 3), askL = Math.random() < 0.5
      const dE = 13.6 * (1 / lo ** 2 - 1 / hi ** 2), lam = 1 / (1.097e7 * (1 / lo ** 2 - 1 / hi ** 2))
      return { text: `An electron in a hydrogen atom drops from n = ${hi} to n = ${lo}. Find ${askL ? 'the wavelength of the light emitted (nm)' : 'the energy of the photon (eV)'}.`,
        answer: askL ? lam * 1e9 : dE, unit: askL ? 'nm' : 'eV', tol: 0.02, apply: kind === 'bohr' ? () => { setNi(hi); setNf(lo); setPlay(p => p + 1) } : undefined,
        steps: askL ? [`1/λ = R_H (1/n₁² − 1/n₂²), R_H = 1.097 × 10⁷ m⁻¹`, `= 1.097×10⁷ × (1/${lo * lo} − 1/${hi * hi})`, `λ = ${f2(lam * 1e9, 1)} nm (${lo === 1 ? 'Lyman, UV' : lo === 2 ? 'Balmer, visible' : 'Paschen, IR'})`]
          : [`Eₙ = −13.6/n² eV`, `ΔE = 13.6 (1/${lo * lo} − 1/${hi * hi})`, `= ${f2(dE, 3)} eV`] }
    }
    if (kind === 'photoelectric') return () => {
      const i = rnd(0, 5), W = METALS[i][1], nuv = rnd(Math.ceil((W * EV / H) / 1e13) + 5, 200, 5) * 1e13, KEv = H * nuv / EV - W
      return { text: `Light of frequency ${f2(nuv / 1e14, 2)} × 10¹⁴ Hz falls on ${METALS[i][0]} (work function ${f2(W)} eV). Find the maximum kinetic energy of the electrons (eV). (h = 6.626 × 10⁻³⁴ J s)`,
        answer: KEv, unit: 'eV', tol: 0.03, apply: () => { setMetal(i); setNu(nuv) },
        steps: [`Photon energy hν = 6.626×10⁻³⁴ × ${f2(nuv / 1e14, 2)}×10¹⁴ J = ${f2(H * nuv / EV, 3)} eV`, `KE = hν − W₀ = ${f2(H * nuv / EV, 3)} − ${f2(W)}`, `= ${f2(KEv, 3)} eV`] }
    }
    if (kind === 'emwave') return () => {
      const lamv = rnd(300, 800, 10)
      return { text: `Find the frequency of light of wavelength ${lamv} nm (c = 3 × 10⁸ m/s), in units of 10¹⁴ Hz.`, answer: 3e8 / (lamv * 1e-9) / 1e14, unit: '× 10¹⁴ Hz', apply: () => setLam(lamv * 1e-9),
        steps: [`ν = c/λ = 3×10⁸ / (${lamv}×10⁻⁹)`, `= ${f2(3e8 / (lamv * 1e-9) / 1e14, 3)} × 10¹⁴ Hz`] }
    }
    return null
  }, [kind])
  const cfg = configOf(Z)
  const halfFull = Object.entries(cfg).filter(([s, e]) => s[1] !== 's' && (e === cap(s) / 2 || e === cap(s)))
  const exchanges = (() => { // Fig 2.18: exchanges among parallel-spin electrons of the outermost d (or p) subshell
    const d = Object.keys(cfg).filter(s => s[1] === 'd' || s[1] === 'p').sort((a, b) => ORDER.indexOf(b) - ORDER.indexOf(a))[0]
    if (!d) return null
    const up = boxes(d, cfg[d]).filter(([u]) => u).length
    return { sub: d, up, n: up * (up - 1) / 2 }
  })()

  const panel = (() => {
    switch (scene.id) {
      case 'cathode': return <>
        <div className="seg inline">{([['a', 'Fig. 2.1(a)'], ['b', 'Fig. 2.1(b) perforated anode'], ['em', 'Fig. 2.2 e/mₑ']] as [CrtMode, string][]).map(([m, l]) =>
          <button key={m} className={crt === m ? 'on' : ''} onClick={() => setCrt(m)}>{l}</button>)}</div>
        <div className="params">
          <Slider label="Voltage" value={V} min={500} max={10000} step={100} onChange={setV} show={`${(V / 1000).toFixed(1)} kV`} />
          {crt === 'em' && <>
            <Slider label="Electric field E" value={Ef} min={0} max={30000} step={100} onChange={setEf} show={`${fmt(Ef, 3)} V/m`} />
            <Slider label="Magnetic field B" value={Bf} min={0} max={0.004} step={0.00001} onChange={setBf} show={`${(Bf * 1000).toFixed(2)} mT`} />
          </>}
        </div>
        {crt === 'em' && <div className="row gap wrap"><button onClick={() => setBf(Ef / crtRes.v)}>⚖️ Balance the fields</button><button onClick={() => setBf(0)}>Electric only (→ A)</button><button onClick={() => { setEf(0); setBf(0.002) }}>Magnetic only (→ C)</button></div>}
        <Facts rows={[['Electron speed after anode', `${fmt(crtRes.v)} m/s`],
          ...(crt === 'em' ? [['Spot on screen', Math.abs(crtRes.y) < 0.002 ? 'B (undeflected)' : crtRes.y > 0 ? 'towards A (up, + plate)' : 'towards C (down)'] as [string, string]] : []),
          ...(balanced ? [['Balanced: v = E/B', `${fmt(Ef / Bf)} m/s`], ['e/mₑ = v²/2V', `${fmt((Ef / Bf) ** 2 / (2 * V), 4)} C/kg`]] as [string, string][] : [])]} />
        {balanced && <div className="note">✓ Thomson's value: e/mₑ = 1.758820 × 10¹¹ C kg⁻¹ (Eq. 2.1)</div>}
        <ul className="keypoints">
          <li>Cathode rays travel from cathode to anode in straight lines when there is no field.</li>
          <li>They bend like negative particles in electric and magnetic fields → electrons.</li>
          <li>Their properties do not depend on the electrode material or the gas → electrons are in all atoms.</li>
          <li>Deflection is larger for more charge, less mass and stronger fields.</li>
        </ul>
      </>
      case 'millikan': {
        const v = dropVelocity(mn, mV), still = Math.abs(v) < 2e-6
        return <>
          <div className="params">
            <Slider label="Plate voltage" value={mV} min={0} max={2500} step={1} onChange={setMV} show={`${mV.toFixed(0)} V`} />
          </div>
          <div className="row gap wrap">
            <button onClick={() => { setMn(1 + Math.floor(Math.random() * 6)); setMV(0) }}>🎲 New oil drop</button>
            <button className={xray ? 'on' : ''} onClick={() => setXray(x => !x)}>X-rays {xray ? 'on' : 'off'}</button>
          </div>
          <Facts rows={[['Drop radius / mass', `${OIL.r * 1e6} µm · ${fmt(dropMass())} kg`], ['Weight mg', `${fmt(dropMass() * 9.81)} N`],
            ['Electric field E = V/d', `${fmt(mV / OIL.d)} V/m`], ['Watched drop moves', still ? 'stays still ✓' : `${v > 0 ? 'down' : 'up'} ${(Math.abs(v) * 1000).toFixed(3)} mm/s`],
            ...(still && mV > 0 ? [['Charge q = mg/E', `${fmt(dropMass() * 9.81 / (mV / OIL.d))} C`], ['q / e', `${(dropMass() * 9.81 / (mV / OIL.d) / E_CHARGE).toFixed(2)} → n = ${mn}`]] as [string, string][] : [])]} />
          <p className="muted">Move the voltage until the green drop stops. Then q = n·e, always a whole number of electron charges.</p>
        </>
      }
      case 'thomson': return <ul className="keypoints">
        <li>Explains the overall neutrality of the atom.</li><li>Mass assumed to be spread uniformly over the atom.</li>
        <li>Not consistent with later experiments (Rutherford's α-scattering).</li><li>Thomson got the 1906 Nobel Prize in Physics for conduction of electricity by gases.</li></ul>
      case 'rutherford': return <>
        <div className="seg inline"><button className={rMode === 'A' ? 'on' : ''} onClick={() => setRMode('A')}>A. The experiment</button><button className={rMode === 'B' ? 'on' : ''} onClick={() => setRMode('B')}>B. Molecular view of the foil</button></div>
        {rMode === 'A' && <><div className="row gap"><button onClick={() => setRun(r => !r)}>{run ? '⏸ Pause' : '▶ Fire α-particles'}</button></div>
          <Facts rows={[['Passed straight (< 5°)', counts.straight], ['Small deflection', counts.small], ['Bounced back (> 90°)', counts.back]]} />
          <p className="muted">The bounce-back rate is exaggerated so you can see it; in the real experiment it was about 1 in 20,000.</p></>}
        <ul className="keypoints"><li>Most of the atom is empty space.</li><li>Positive charge and most mass are in a tiny nucleus (radius ≈ 10⁻¹⁵ m vs atom ≈ 10⁻¹⁰ m: a cricket-ball nucleus → a 5 km atom).</li>
          <li>Electrons orbit the nucleus like planets, held by electrostatic attraction.</li><li>Drawback: an orbiting (accelerating) electron should radiate and spiral into the nucleus in 10⁻⁸ s.</li></ul>
      </>
      case 'emwave': {
        const nuW = C / lam, Eph = H * nuW, nm = lam * 1e9
        return <>
          <div className="params"><Slider label="Wavelength λ" value={lam} min={1e-12} max={1e4} step={0.01} onChange={setLam} show={nm < 1e3 ? `${nm.toPrecision(3)} nm` : `${fmt(lam)} m`} log /></div>
          <div className="spectrum-bar">
            {['γ', 'X', 'UV', 'Vis', 'IR', 'Micro', 'Radio'].map(r => <span key={r}>{r}</span>)}
            <i style={{ left: `${Math.min(100, Math.max(0, (Math.log10(lam) + 12) / 16 * 100))}%` }} />
          </div>
          <Facts rows={[['Region', region(lam)], ['Frequency ν = c/λ', `${fmt(nuW)} Hz`], ['Wavenumber 1/λ', `${fmt(1 / lam)} m⁻¹`], ['Photon energy E = hν', `${fmt(Eph)} J (${fmt(Eph / EV)} eV)`]]} />
          {nm >= 380 && nm <= 750 && <div className="swatch" style={{ background: `#${nmColor(nm).getHexString()}` }}>visible colour</div>}
          <div className="row gap wrap">
            <button onClick={() => setLam(C / 1368e3)}>Problem 2.3: 1368 kHz radio</button>
            <button onClick={() => setLam(400e-9)}>Violet 400 nm</button><button onClick={() => setLam(750e-9)}>Red 750 nm</button>
            <button onClick={() => setLam(5800e-10)}>Problem 2.5: 5800 Å</button>
          </div>
        </>
      }
      case 'blackbody': {
        const xs = Array.from({ length: 120 }, (_, i) => 100 + i * 25)
        const T2 = Math.round(T * 0.75)
        return <>
          <div className="params"><Slider label="Temperature T₂" value={T} min={1000} max={7000} step={50} onChange={setT} show={`${T} K`} /></div>
          <MiniPlot xLabel="wavelength λ (nm)" yLabel="intensity" series={[{ pts: xs.map(x => [x, planck(x * 1e-9, T)]), color: '#f87171', label: `T₂ = ${T} K` }, { pts: xs.map(x => [x, planck(x * 1e-9, T2)]), color: '#60a5fa', label: `T₁ = ${T2} K` }]} />
          <Facts rows={[['Peak wavelength at T₂', `${(2.898e-3 / T * 1e9).toFixed(0)} nm`], ['Peak at T₁', `${(2.898e-3 / T2 * 1e9).toFixed(0)} nm`], ['Colour', <span key="c" className="swatch inline" style={{ background: `#${tempColor(T).getHexString()}` }} />]]} />
          <p className="muted">T₂ &gt; T₁: hotter means more intensity and a peak at a shorter wavelength (Fig. 2.8). Classical wave theory could not explain this shape; Planck's E = hν (h = 6.626 × 10⁻³⁴ J s) could.</p>
        </>
      }
      case 'photoelectric': return <>
        <div className="chips">{METALS.map(([m], i) => <button key={m} className={`chip ${metal === i ? 'sel' : ''}`} onClick={() => setMetal(i)}>{m}</button>)}</div>
        <div className="params">
          <Slider label="Frequency ν" value={nu} min={3e14} max={2e15} step={1e12} onChange={setNu} show={`${(nu / 1e14).toFixed(2)}×10¹⁴ Hz`} />
          <Slider label="Intensity" value={inten} min={1} max={10} step={1} onChange={setInten} show={`${inten}`} />
        </div>
        <Facts rows={[['Photon energy hν', `${fmt(H * nu)} J = ${(H * nu / EV).toFixed(2)} eV`], ['Work function W₀ = hν₀', `${W0.toFixed(2)} eV (ν₀ = ${fmt(nu0)} Hz)`],
          ['Kinetic energy ½mₑv²', KE > 0 ? `${fmt(KE)} J = ${(KE / EV).toFixed(2)} eV` : 'none: no electrons'], ...(KE > 0 ? [['Electron speed', `${fmt(Math.sqrt(2 * KE / 9.109e-31))} m/s`]] as [string, string][] : [])]} />
        <MiniPlot xLabel="frequency ν (×10¹⁴ Hz)" yLabel="KE (eV)" xr={[3, 20]} series={[{ pts: Array.from({ length: 50 }, (_, i) => { const f = 3 + i * 17 / 49; return [f, Math.max(0, H * f * 1e14 / EV - W0)] }), color: '#fbbf24' }]} mark={[nu / 1e14, Math.max(0, KE / EV)]} />
        <div className="row gap wrap"><button onClick={() => { setMetal(6); setNu(4.5e14) }}>Red light on K</button><button onClick={() => { setMetal(6); setNu(5.15e14) }}>Yellow light on K</button><button onClick={() => { setMetal(7); setNu(1.0e15) }}>Problem 2.9</button></div>
      </>
      case 'spectrum': return <>
        <div className="seg inline"><button className={spec === 'emission' ? 'on' : ''} onClick={() => setSpec('emission')}>(a) Atomic emission</button><button className={spec === 'absorption' ? 'on' : ''} onClick={() => setSpec('absorption')}>(b) Atomic absorption</button></div>
        <h4>Balmer lines of hydrogen (visible)</h4>
        <Facts rows={BALMER.map(b => [`n = ${b.n} → 2`, <span key={b.n}><span className="swatch inline" style={{ background: `#${nmColor(b.nm).getHexString()}` }} /> {b.nm.toFixed(1)} nm</span>] as [string, React.ReactNode])} />
        <p className="muted">Rydberg: ν̄ = 109,677 (1/n₁² − 1/n₂²) cm⁻¹. Lyman (n₁ = 1) UV · Balmer (2) visible · Paschen (3), Brackett (4), Pfund (5) infrared (Table 2.3).</p>
      </>
      case 'bohr': return <>
        <div className="row gap wrap">
          <label className="pick">From n = <select value={ni} onChange={e => setNi(+e.target.value)}>{[1, 2, 3, 4, 5, 6].map(n => <option key={n}>{n}</option>)}</select></label>
          <label className="pick">to n = <select value={nf} onChange={e => setNf(+e.target.value)}>{[1, 2, 3, 4, 5, 6].map(n => <option key={n}>{n}</option>)}</select></label>
          <button onClick={() => setPlay(p => p + 1)}>↺ Replay</button>
        </div>
        {ni === nf ? <p className="muted">Choose two different levels.</p> : <Facts rows={[['Type', ni > nf ? 'Emission (photon given out)' : 'Absorption (photon taken in)'], ['ΔE = E_f − E_i', `${fmt(tr.dE)} J`],
          ['Frequency ν = |ΔE|/h', `${fmt(tr.nu)} Hz`], ['Wavelength λ', `${(tr.lambda * 1e9).toFixed(1)} nm`], ['Wavenumber ν̄', `${fmt(tr.wn)} cm⁻¹`], ['Series / region', `${tr.series} · ${tr.region}`]]} />}
        <EnergyLevels ni={ni} nf={nf} />
        <div className="row gap wrap"><button onClick={() => { setNi(5); setNf(2) }}>Problem 2.10: 5 → 2</button><button onClick={() => { setNi(2); setNf(1) }}>Lyman α</button><button onClick={() => { setNi(3); setNf(2) }}>Balmer red line</button><button onClick={() => { setNi(4); setNf(3) }}>Paschen</button></div>
        <p className="muted">rₙ = 52.9 n² pm (r₁ = 52.9 pm, the Bohr orbit). Limitations: cannot explain multi-electron spectra, fine doublets, Zeeman/Stark effects or chemical bonding.</p>
      </>
      case 'orbitals': {
        const o = ORBITALS[orb]
        return <>
          <div className="chips">{Object.entries(ORBITALS).map(([k, v]) => <button key={k} className={`chip ${orb === k ? 'sel' : ''}`} onClick={() => setOrb(k)}>{v.name}</button>)}</div>
          <div className="seg inline"><button className={orbMode === 'surface' ? 'on' : ''} onClick={() => setOrbMode('surface')}>Boundary surface (90%)</button><button className={orbMode === 'cloud' ? 'on' : ''} onClick={() => setOrbMode('cloud')}>Probability density (dots)</button>
            {o.l > 0 && <button className={nodes ? 'on' : ''} onClick={() => setNodes(n => !n)}>Nodal planes</button>}</div>
          <Facts rows={[['Quantum numbers', `n = ${o.n}, l = ${o.l} (${'spdf'[o.l]} subshell)`], ['Possible mₗ', Array.from({ length: 2 * o.l + 1 }, (_, i) => i - o.l).join(', ')],
            ['Radial nodes (n − l − 1)', o.n - o.l - 1], ['Angular nodes (l)', o.l], ['Total nodes (n − 1)', o.n - 1]]} />
          {o.l === 0 && <RadialPlots n={o.n} />}
          <p className="muted">Pink = ψ positive, blue = ψ negative. The orbital ψ itself has no physical meaning; |ψ|² is the probability density.</p>
        </>
      }
      case 'aufbau': return <>
        <div className="params"><Slider label="Atomic number Z" value={Z} min={1} max={86} step={1} onChange={z => { setZ(z); setShown(z); setFilling(false) }} show={`${Z} · ${SYMBOLS[Z]}`} /></div>
        <div className="row gap wrap">
          <button className="primary" onClick={() => setFilling(true)}>▶ Fill electron by electron</button>
          {[['H', 1], ['C', 6], ['N', 7], ['O', 8], ['K', 19], ['Cr', 24], ['Fe', 26], ['Cu', 29]].map(([s, z]) => <button key={s as string} onClick={() => { setZ(z as number); setShown(z as number); setFilling(false) }}>{s}</button>)}
        </div>
        <Facts rows={[['Configuration', configString(Z)], ['Short form', configString(Z, true)], ['Unpaired electrons', unpaired(Z)],
          ...(halfFull.length ? [['Half/fully filled p, d, f', halfFull.map(([s, e]) => `${s}${e}`).join(', ')]] as [string, string][] : []),
          ...(exchanges && exchanges.up > 1 ? [[`Exchanges in ${exchanges.sub} (Fig. 2.18)`, `${exchanges.up} parallel spins → ${exchanges.n} exchanges`]] as [string, string][] : [])]} />
        {[24, 29, 41, 42, 44, 45, 46, 47, 57, 58, 64, 78, 79].includes(Z) && <div className="note">⭐ Exception in Table 2.6: {configString(Z, true)}. {Z === 24 || Z === 29 ? 'A 4s electron moves to 3d to make a half-filled (d⁵) or full (d¹⁰) subshell: symmetry and larger exchange energy give extra stability.' : 'The (n + l) order is only a guide; nearby subshells can swap.'}</div>}
        <h4>Order of filling (Fig. 2.17, (n + l) rule)</h4>
        <div className="order">{ORDER.map(s => <span key={s} className={cfg[s] ? 'on' : ''}>{s}<small>{+s[0] + 'spdf'.indexOf(s[1])}</small></span>)}</div>
        <p className="muted">Lower n + l fills first; for equal n + l, the lower n fills first. Max electrons: 2 per orbital, 2n² per shell.</p>
      </>
    }
  })()

  return <div className="explore-grid phys">
    <div className="canvas-wrap">
      <Canvas key={scene.id + (scene.id === 'rutherford' ? rMode : '')} camera={{ position: rMode === 'B' && scene.id === 'rutherford' ? [0, 0, 8] : scene.camera, fov: 45 }} dpr={[1, 2]}
        onCreated={({ gl }) => { gl.toneMapping = THREE.ACESFilmicToneMapping }}>
        <color attach="background" args={['#05070d']} />
        <OrbitControls makeDefault minDistance={2} maxDistance={30} />
        {scene.id === 'cathode' && <CathodeTube s={{ mode: crt, V, E: Ef, B: Bf }} />}
        {scene.id === 'millikan' && <Millikan V={mV} n={mn} xray={xray} />}
        {scene.id === 'thomson' && <ThomsonAtom />}
        {scene.id === 'rutherford' && (rMode === 'A' ? <RutherfordSetup running={run} onCount={setCounts} /> : <RutherfordAtoms />)}
        {scene.id === 'emwave' && <EMWave lambda={lam} />}
        {scene.id === 'blackbody' && <BlackBody T={T} />}
        {scene.id === 'photoelectric' && <Photoelectric nu={nu} W0={W0} intensity={inten} />}
        {scene.id === 'spectrum' && <Spectra mode={spec} />}
        {scene.id === 'bohr' && ni !== nf && <BohrAtom ni={ni} nf={nf} play={play} />}
        {scene.id === 'orbitals' && <OrbitalView keyName={orb} mode={orbMode} cut={nodes} />}
        {scene.id === 'aufbau' && <AufbauView Z={Z} shown={shown} />}
      </Canvas>
    </div>
    <aside className="card info physics">
      <small className="muted">NCERT Chemistry XI · Unit 2 Structure of Atom · {scene.fig}</small>
      <h3>⚛️ {scene.title}</h3>
      <p>{scene.intro}</p>
      {panel}
      {practice && <Practice key={kind} make={practice} />}
      <div className="row gap wrap" style={{ marginTop: 10 }}>
        <button className="primary" onClick={() => nav.go('quiz', { topic: 'Structure of atom', focus: scene.title })}>✍️ Quiz me on this</button>
      </div>
    </aside>
  </div>
}

function EnergyLevels({ ni, nf }: { ni: number; nf: number }) {
  // Fig. 2.11-style energy level diagram (energy ∝ −1/n²)
  const W = 300, Ht = 190, y = (n: number) => 12 + (1 + bohrE(n) / 2.18e-18) * (Ht - 30)
  const arrows: [number, number, string][] = [[2, 1, '#a78bfa'], [3, 1, '#a78bfa'], [4, 1, '#a78bfa'], [3, 2, '#ef4444'], [4, 2, '#22d3ee'], [5, 2, '#3b82f6'], [6, 2, '#8b5cf6'], [4, 3, '#f87171'], [5, 3, '#f87171']]
  const xOf = (a: number, b: number) => 40 + (Math.min(a, b) - 1) * 85 + (Math.max(a, b) - Math.min(a, b)) * 12
  return <svg viewBox={`0 0 ${W} ${Ht}`} className="plot">
    {[1, 2, 3, 4, 5, 6].map(n => <g key={n}><line x1={30} x2={W - 6} y1={y(n)} y2={y(n)} stroke={n === ni || n === nf ? '#e2e8f0' : '#475569'} />
      <text x={6} y={y(n) + 3} fill="#94a3b8" fontSize={9}>n={n}</text></g>)}
    <line x1={30} x2={W - 6} y1={12} y2={12} stroke="#475569" strokeDasharray="3 3" /><text x={W - 30} y={9} fill="#94a3b8" fontSize={9}>n=∞</text>
    {arrows.map(([a, b, c], i) => <line key={i} x1={xOf(a, b)} x2={xOf(a, b)} y1={y(a)} y2={y(b)} stroke={c} strokeWidth={1.2} opacity={0.4} markerEnd="url(#ah)" />)}
    {ni !== nf && <line x1={xOf(ni, nf) + 5} x2={xOf(ni, nf) + 5} y1={y(ni)} y2={y(nf)} stroke="#fbbf24" strokeWidth={3} markerEnd="url(#ah)" />}
    <defs><marker id="ah" viewBox="0 0 10 10" refX="5" refY="9" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0,0 L10,0 L5,10 z" fill="#fbbf24" /></marker></defs>
    <text x={45} y={Ht - 6} fill="#a78bfa" fontSize={9}>Lyman (UV)</text><text x={130} y={Ht - 6} fill="#22d3ee" fontSize={9}>Balmer (visible)</text><text x={215} y={Ht - 6} fill="#f87171" fontSize={9}>Paschen (IR)</text>
  </svg>
}

function RadialPlots({ n }: { n: number }) {
  // Fig. 2.12: ψ(r) and ψ²(r) along a radius for the chosen s orbital (and 1s for comparison)
  const R = n === 1 ? 5 : n === 2 ? 14 : 22
  const f = useMemo(() => (k: string, r: number) => ORBITALS[k].psi(r, 0, 0), [])
  const keys = n === 1 ? ['1s'] : n === 2 ? ['1s', '2s'] : ['2s', '3s']
  const cols = ['#f472b6', '#60a5fa']
  const norm = (k: string) => Math.max(...Array.from({ length: 200 }, (_, i) => Math.abs(f(k, i * R / 200))))
  return <>
    <h4>Fig. 2.12: ψ(r) and ψ²(r)</h4>
    <MiniPlot xLabel="r (a₀)" yLabel="ψ" series={keys.map((k, i) => ({ pts: Array.from({ length: 120 }, (_, j) => { const r = j * R / 119; return [r, f(k, r) / norm(k)] as [number, number] }), color: cols[i], label: k }))} />
    <MiniPlot xLabel="r (a₀)" yLabel="ψ²" series={keys.map((k, i) => ({ pts: Array.from({ length: 120 }, (_, j) => { const r = j * R / 119; return [r, (f(k, r) / norm(k)) ** 2] as [number, number] }), color: cols[i], label: k }))} />
    <p className="muted">1s: highest at the nucleus, then falls. 2s: falls to zero (a node) and rises again. ns has n − 1 radial nodes.</p>
  </>
}

export { NA, RH_CM, E_OVER_M }
