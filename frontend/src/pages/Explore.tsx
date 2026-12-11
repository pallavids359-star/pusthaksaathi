import { Suspense, useEffect, useRef, useState } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Html, OrbitControls } from '@react-three/drei'
import * as THREE from 'three'
import HeartModel, { PARTS, PartId } from '../components/HeartModel'
import OrganModel from '../components/OrganModel'
import MoleculeExplorer from './MoleculeExplorer'
import PhysicsLab from './PhysicsLab'
import ExcretoryLab from './ExcretoryLab'
import AtomLab from './AtomLab'
import CarbonylLab from './CarbonylLab'
import RotationLab from './RotationLab'
import MagnetLab from './MagnetLab'
import MathLab from './MathLab'
import { ORGANS, TOPICS } from '../data/organs'
import type { Nav } from '../App'

// Heart guided tour: the path of one drop of blood
const HEART_TOUR: PartId[] = ['vc', 'ra', 'rv', 'pa', 'lungs', 'pv', 'la', 'lv', 'aorta']

type Orient = 'front' | 'left' | 'back' | 'top'
const ORIENT: Record<Orient, { label: string; pos: [number, number, number] }> = {
  front: { label: 'Front', pos: [0, 0.5, 8.6] },
  left: { label: 'Left side', pos: [8.4, 0.5, 1.6] },
  back: { label: 'Back', pos: [0, 0.5, -8.6] },
  top: { label: 'Top', pos: [0, 8.6, 0.8] },
}

/** Smoothly moves the camera to a preset view ("Orient to" in echo simulators). */
function CameraRig({ orient, nonce, scale }: { orient: Orient; nonce: number; scale: number }) {
  const { camera } = useThree()
  const controls = useThree(s => s.controls) as unknown as { target: THREE.Vector3; update: () => void } | null
  const goal = useRef<THREE.Vector3 | null>(null)
  useEffect(() => { goal.current = new THREE.Vector3(...ORIENT[orient].pos).multiplyScalar(scale) }, [orient, nonce, scale])
  useFrame(() => {
    if (!goal.current) return
    // move around the model, not through it: interpolate direction and distance separately
    const dist = THREE.MathUtils.lerp(camera.position.length(), goal.current.length(), 0.08)
    const dir = camera.position.clone().normalize().lerp(goal.current.clone().normalize(), 0.08)
    if (dir.lengthSq() < 1e-4) dir.set(1, 0, 0)
    camera.position.copy(dir.normalize().multiplyScalar(dist))
    controls?.target.lerp(new THREE.Vector3(0, 0.15, 0), 0.08)
    controls?.update()
    if (camera.position.distanceTo(goal.current) < 0.05) goal.current = null
  })
  return null
}

function Loading() {
  return <Html center><div className="tag">Loading 3D model…</div></Html>
}

export default function Explore({ nav, initialPart, initialModel }: { nav: Nav; initialPart?: string; initialModel?: string }) {
  const valid = !!initialModel && (initialModel === 'heart' || initialModel === 'molecules' || initialModel === 'physics' || initialModel === 'excretory' || initialModel === 'atom' || initialModel === 'carbonyl' || initialModel === 'rotation' || initialModel === 'magnetism' || initialModel === 'maths' || !!ORGANS[initialModel])
  const [topic, setTopic] = useState<string>(valid ? initialModel! : 'heart')
  const [sel, setSel] = useState<string | null>(initialPart ?? null)
  const [view, setView] = useState<'outside' | 'slice'>('outside')
  const [xray, setXray] = useState(false)
  const [labels, setLabels] = useState(true)
  const [flow, setFlow] = useState(true)
  const [speed, setSpeed] = useState(1)
  const [touring, setTouring] = useState(false)
  const [orient, setOrient] = useState<Orient>('front')
  const [nonce, setNonce] = useState(0)

  const isHeart = topic === 'heart'
  const meta = isHeart ? null : ORGANS[topic]
  const isMol = topic === 'molecules'
  const tour: string[] = isHeart ? HEART_TOUR : meta?.tour ?? []
  const topicCfg = TOPICS.find(t => t.id === topic)
  const camScale = topicCfg?.camera ?? 1
  const sliceAxis = topicCfg?.slice ?? 'z'
  const hasXray = !!meta?.parts.some(p => p.xray < 1)

  const switchTopic = (id: string) => {
    setTouring(false); setSel(null); setView('outside'); setXray(false); setOrient('front'); setNonce(n => n + 1); setTopic(id)
  }

  useEffect(() => {
    if (!touring) return
    let i = 0
    if (isHeart) setView('slice')
    setOrient('front'); setNonce(n => n + 1); setSel(tour[0])
    const id = setInterval(() => {
      i++
      if (i >= tour.length) { setTouring(false); clearInterval(id); return }
      setSel(tour[i])
    }, isHeart ? 2600 : 3200)
    return () => clearInterval(id)
  }, [touring, topic])

  // what is shown in the side panel
  const heartPart = isHeart && sel ? PARTS[sel as PartId] : null
  const organPart = meta && sel ? meta.parts.find(p => p.id === sel) : null
  const partName = heartPart?.name ?? organPart?.name
  const partInfo = heartPart?.info ?? organPart?.info
  const step = sel ? tour.indexOf(sel) : -1
  const nextName = step >= 0 && step < tour.length - 1
    ? (isHeart ? PARTS[tour[step + 1] as PartId]?.name : meta?.parts.find(p => p.id === tour[step + 1])?.name) : null
  const quizTopic = isHeart ? 'Human heart' : meta?.title ?? ''
  const orientTo = (o: Orient) => { setOrient(o); setNonce(n => n + 1) }

  // The full catalogue (TOPICS) stays internal: the page only shows the model opened from an uploaded page.
  void switchTopic
  const topicBar = <div className="row gap wrap backbar">
    <button onClick={() => nav.go(nav.back === 'explore' ? 'library' : nav.back)}>← Back to {nav.back === 'scan' ? 'the scanned image' : nav.back === 'quiz' ? 'the quiz' : 'the page'}</button>
    {topicCfg && <span className="pill on">{topicCfg.icon} {topicCfg.label}</span>}
  </div>

  if (!valid) return (
    <div className="page explore">
      <header><h1>Explore in 3D</h1><p>3D models open from your pages.</p></header>
      <div className="card empty3d">
        <div className="big">🧊</div>
        <h3>No 3D model opened yet</h3>
        <p>Upload a page in <b>📘 Textbook</b> or an image in <b>🔍 Scan an image</b>, then press <b>View diagram in 3D</b>. The matching model opens here.</p>
        <div className="row gap wrap" style={{ justifyContent: 'center' }}>
          <button className="primary" onClick={() => nav.go('library')}>📘 Upload a textbook page</button>
          <button onClick={() => nav.go('scan')}>🔍 Scan an image</button>
        </div>
      </div>
    </div>
  )

  if (topic === 'maths') return (
    <div className="page explore">
      <header><h1>Mathematics in 3D</h1><p>Relations, functions and trigonometry from the textbook: drag to rotate and use the controls on the right.</p></header>
      {topicBar}
      <MathLab nav={nav} initialScene={initialPart} />
    </div>
  )

  if (topic === 'magnetism') return (
    <div className="page explore">
      <header><h1>Magnetism and Matter in 3D</h1><p>Live 3D models of Chapter 5 with field lines computed from real fields: drag to rotate and use the controls on the right.</p></header>
      {topicBar}
      <MagnetLab nav={nav} initialScene={initialPart} />
    </div>
  )

  if (topic === 'rotation') return (
    <div className="page explore">
      <header><h1>Rotational Motion in 3D</h1><p>Live 3D models of Chapter 6: drag to rotate and use the controls on the right.</p></header>
      {topicBar}
      <RotationLab nav={nav} initialScene={initialPart} />
    </div>
  )

  if (topic === 'carbonyl') return (
    <div className="page explore">
      <header><h1>Aldehydes, Ketones and Carboxylic Acids in 3D</h1><p>Real 3D molecules, reactions and mechanisms from the textbook: drag to rotate and use the controls on the right.</p></header>
      {topicBar}
      <CarbonylLab nav={nav} initialScene={initialPart} />
    </div>
  )

  if (topic === 'atom') return (
    <div className="page explore">
      <header><h1>Structure of Atom in 3D</h1><p>Built from the textbook figures with real constants: drag to rotate and use the controls on the right.</p></header>
      {topicBar}
      <AtomLab nav={nav} initialScene={initialPart} />
    </div>
  )

  if (topic === 'excretory') return (
    <div className="page explore">
      <header><h1>Excretory system in 3D</h1><p>Built from the textbook figures: drag to rotate, click any part to read about it.</p></header>
      {topicBar}
      <ExcretoryLab nav={nav} initialScene={initialPart} />
    </div>
  )

  if (topic === 'physics') return (
    <div className="page explore">
      <header><h1>Current Electricity in 3D</h1><p>Runs on a real circuit solver: drag to rotate, click parts to change them, and compare with the textbook’s answers.</p></header>
      {topicBar}
      <PhysicsLab nav={nav} initialScene={initialModel === 'physics' ? initialPart : undefined} />
    </div>
  )

  if (isMol) return (
    <div className="page explore">
      <header><h1>Molecules in 3D</h1><p>Real 3D structures from SDF files (e.g. PubChem). Click atoms and bonds, compare conformers, find functional groups.</p></header>
      {topicBar}
      <MoleculeExplorer nav={nav} />
    </div>
  )

  return (
    <div className="page explore">
      <header>
        <h1>{isHeart ? 'Explore the human heart' : meta!.title}</h1>
        <p>{isHeart ? 'Drag to rotate · scroll to zoom · click a blue marker or any part. Use View slice to look inside.' : `${meta!.chapter} · drag to rotate, click any part.`}</p>
      </header>

      {topicBar}

      <div className="explore-grid">
        <div className="canvas-wrap">
          <div className="viewbar">
            <div className="seg">
              <button className={view === 'outside' ? 'on' : ''} onClick={() => { setTouring(false); setView('outside') }}>Outside</button>
              <button className={view === 'slice' ? 'on' : ''} onClick={() => { setView('slice'); if (sliceAxis === 'x') { setOrient('left'); setNonce(n => n + 1) } }}>View slice</button>
              {hasXray && <button className={xray ? 'on' : ''} onClick={() => setXray(x => !x)}>X-ray</button>}
              <button className={labels ? 'on' : ''} onClick={() => setLabels(l => !l)}>Labels</button>
            </div>
            <div className="seg">
              <span>Orient to</span>
              {(Object.keys(ORIENT) as Orient[]).map(o => <button key={o} className={orient === o ? 'on' : ''} onClick={() => orientTo(o)}>{ORIENT[o].label}</button>)}
            </div>
          </div>
          <Canvas camera={{ position: [0, 0.5, 8.6], fov: 50 }} dpr={[1, 2]}
            onCreated={({ gl }) => { gl.localClippingEnabled = true; gl.toneMapping = THREE.ACESFilmicToneMapping }}
            onPointerMissed={() => !touring && setSel(null)}>
            <color attach="background" args={['#05070d']} />
            {isHeart
              ? <HeartModel view={view} selected={sel as PartId | null} onSelect={p => { setTouring(false); setSel(p) }} flow={flow} speed={speed} />
              : <Suspense fallback={<Loading />}>
                  <OrganModel key={topic} meta={meta!} slice={view === 'slice'} sliceAxis={sliceAxis} sliceThrough={topicCfg?.sliceThrough} xray={xray} labels={labels} selected={sel}
                    onSelect={p => { setTouring(false); setSel(p) }} />
                </Suspense>}
            <OrbitControls makeDefault target={[0, 0.15, 0]} enablePan={false} minDistance={2.5} maxDistance={16} />
            <CameraRig orient={orient} nonce={nonce} scale={camScale} />
          </Canvas>
          <div className="controls">
            <button className={touring ? 'primary' : ''} onClick={() => setTouring(t => !t)}>
              {touring ? '⏸ Stop tour' : isHeart ? '▶ Follow a drop of blood' : '▶ Guided tour'}
            </button>
            {isHeart && view === 'slice' && <>
              <button onClick={() => setFlow(f => !f)}>{flow ? 'Hide' : 'Show'} blood flow</button>
              <label>Speed <input type="range" min={0.3} max={3} step={0.1} value={speed} onChange={e => setSpeed(+e.target.value)} /></label>
            </>}
          </div>
        </div>

        <aside className="card info">
          {!partName ? <>
            {isHeart ? <>
              <h3>{view === 'outside' ? 'Outside of the heart' : 'Inside: double circulation'}</h3>
              {view === 'outside' ? <>
                <p>This is a real human heart, built from MRI data. On its surface you can see the <b>coronary arteries</b> (red) that feed the heart muscle and the <b>cardiac veins</b> (blue) that drain it.</p>
                <p>The big vessels on top are the <b>aorta</b>, the <b>pulmonary artery</b> and the <b>vena cava</b>.</p>
              </> : <>
                <p>Blood passes through the heart <b>twice</b> in one full cycle:</p>
                <ol>
                  <li><b>Pulmonary circuit:</b> right side → lungs → left side</li>
                  <li><b>Systemic circuit:</b> left side → body → right side</li>
                </ol>
                <p>Blue = deoxygenated, red = oxygenated.</p>
              </>}
            </> : <>
              <h3>{meta!.title}</h3>
              <p>{meta!.intro}</p>
              <p className="muted">Parts in this model:</p>
              <div className="chips">
                {meta!.parts.map(p => <button key={p.id} className="chip" onClick={() => setSel(p.id)}>
                  <span className="dot" style={{ background: p.color }} />{p.name}</button>)}
              </div>
            </>}
            <p className="muted">Click a part, or press “{isHeart ? 'Follow a drop of blood' : 'Guided tour'}”.</p>
            <p className="credit">3D anatomy: BodyParts3D © The Database Center for Life Science, CC BY 4.0 (real MRI-based human model)</p>
          </> : <>
            {step >= 0 && touring && <small className="muted">Step {step + 1} of {tour.length}</small>}
            <h2>{partName}</h2>
            {heartPart && <div className={`pill ${heartPart.oxygen === 'high' ? 'red' : heartPart.oxygen === 'low' ? 'blue' : ''}`}>
              {heartPart.oxygen === 'high' ? 'Oxygenated blood' : heartPart.oxygen === 'low' ? 'Deoxygenated blood' : 'Gas exchange'}
            </div>}
            <p>{partInfo}</p>
            {nextName && <p className="muted">Next → <b>{nextName}</b></p>}
            <div className="row gap wrap">
              <button className="primary" onClick={() => nav.go('quiz', { topic: quizTopic, focus: partName })}>✍️ Quiz me on this</button>
              {view === 'outside' && sel !== 'coronary' && <button onClick={() => { setView('slice'); if (sliceAxis === 'x') { setOrient('left'); setNonce(n => n + 1) } }}>🔪 See it inside</button>}
              {nav.doc && <button onClick={() => nav.go('library')}>📘 Ask the textbook</button>}
            </div>
          </>}
        </aside>
      </div>
    </div>
  )
}
