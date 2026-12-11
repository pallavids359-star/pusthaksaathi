import { useState } from 'react'
import { Canvas } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import * as THREE from 'three'
import { CorpuscleView, KidneySectionView, NephronView } from '../components/ExcretoryViews'
import type { Nav } from '../App'

// All text below follows NCERT Biology XI, Ch. 16 (Excretory Products and their Elimination).
type Scene = { id: string; title: string; fig: string; intro: string; points: string[]; camera: [number, number, number]; target: [number, number, number] }
export const EXCRETORY_SCENES: Scene[] = [
  { id: 'kidney-ls', title: 'Longitudinal section of the kidney', fig: 'Figure 16.2', camera: [1.2, 0.3, 7.2], target: [0.4, -0.3, 0],
    intro: 'Kidneys are reddish-brown, bean-shaped organs between the last thoracic and third lumbar vertebrae. Each is 10–12 cm long, 5–7 cm wide, 2–3 cm thick and weighs 120–170 g.',
    points: ['Outer tough capsule; inside, an outer cortex and an inner medulla.', 'Medulla is divided into conical medullary pyramids projecting into the calyces.',
      'Cortex extends between the pyramids as renal columns (Columns of Bertini).', 'Hilum: notch on the inner concave side where the ureter, blood vessels and nerves enter.',
      'Renal pelvis: broad funnel-shaped space inner to the hilum, with projections called calyces.'] },
  { id: 'nephron', title: 'Nephron with blood vessels', fig: 'Figure 16.3', camera: [0.8, 0.2, 16.5], target: [-0.6, -0.3, 0],
    intro: 'Each kidney has nearly one million nephrons, the functional units. A nephron has two parts: the glomerulus and the renal tubule.',
    points: ['Glomerulus: tuft of capillaries formed by the afferent arteriole; blood leaves by the efferent arteriole.', "Renal tubule: Bowman's capsule → PCT → Henle's loop (descending and ascending limbs) → DCT → collecting duct.",
      'Malpighian corpuscle, PCT and DCT lie in the cortex; the loop of Henle dips into the medulla.', 'Efferent arteriole forms the peritubular capillaries; a U-shaped vasa recta runs parallel to the loop.',
      'This model is a juxta medullary nephron (long loop). Cortical nephrons have a short loop and little or no vasa recta.'] },
  { id: 'corpuscle', title: 'Malpighian body (renal corpuscle)', fig: 'Figure 16.4', camera: [1.6, 1.2, 11], target: [0, -0.4, 0],
    intro: "Glomerulus together with Bowman's capsule is the Malpighian body. Glomerular filtration (the first step of urine formation) happens here.",
    points: ['Blood is filtered through 3 layers: glomerular endothelium, basement membrane and the epithelium of Bowman’s capsule.',
      'Podocytes leave filtration slits (slit pores); everything in plasma except proteins passes → ultrafiltration.',
      '1100–1200 ml of blood is filtered per minute (about 1/5 of the blood pumped by each ventricle).', 'GFR ≈ 125 ml/minute, i.e. 180 litres per day.'] },
  { id: 'reabsorb', title: 'Reabsorption and secretion', fig: 'Figure 16.5', camera: [0.8, 0.2, 16.5], target: [-0.6, -0.3, 0],
    intro: 'About 99% of the 180 L/day filtrate is reabsorbed (only ~1.5 L of urine). Green arrows = reabsorption (out of the tubule); orange = secretion (into the tubule).',
    points: ['PCT: nearly all nutrients and 70–80% of electrolytes and water reabsorbed; H⁺ and NH₃ secreted, HCO₃⁻ absorbed.',
      'Descending limb: permeable to water, almost impermeable to electrolytes → filtrate concentrates.', 'Ascending limb: impermeable to water; electrolytes leave → filtrate dilutes.',
      'DCT: conditional reabsorption of Na⁺ and water; HCO₃⁻ reabsorbed; H⁺, K⁺ and NH₃ secreted.', 'Collecting duct: large amounts of water reabsorbed; some urea enters the medulla; H⁺ and K⁺ secreted.'] },
  { id: 'counter', title: 'Counter-current mechanism', fig: 'Figure 16.6', camera: [0.4, 0.0, 17.5], target: [-0.9, -0.5, 0],
    intro: "Filtrate flows in opposite directions in the two limbs of Henle's loop, and blood does the same in the vasa recta. This keeps the medulla increasingly concentrated: 300 → 1200 mOsmol L⁻¹. Red = dilute, blue = concentrated.",
    points: ['The gradient is mainly due to NaCl and urea.', 'NaCl from the ascending limb is exchanged with the descending vasa recta and returned by the ascending vasa recta.',
      'Small amounts of urea enter the thin ascending limb and are returned to the interstitium by the collecting tubule.',
      'Water leaves the collecting duct easily into this gradient → urine about four times more concentrated than the filtrate.'] },
]

export const PART_INFO: Record<string, [string, string]> = {
  glomerulus: ['Glomerulus', 'A tuft of capillaries formed by the afferent arteriole, a fine branch of the renal artery. Glomerular capillary blood pressure filters the blood here.'],
  bowman: ["Bowman's capsule", 'Double-walled cup that encloses the glomerulus and begins the renal tubule. Its epithelial cells (podocytes) leave filtration slits. With the glomerulus it forms the Malpighian body.'],
  afferent: ['Afferent arteriole', 'Fine branch of the renal artery that brings blood into the glomerulus. At the JGA it touches the DCT.'],
  efferent: ['Efferent arteriole', 'Carries blood away from the glomerulus and forms the peritubular capillaries and vasa recta.'],
  pct: ['Proximal convoluted tubule (PCT)', 'Lined by simple cuboidal brush-border epithelium (more surface area). Reabsorbs nearly all essential nutrients and 70–80% of electrolytes and water; secretes H⁺ and ammonia and absorbs HCO₃⁻ to keep pH and ionic balance.'],
  desc: ["Descending limb of Henle's loop", 'Permeable to water but almost impermeable to electrolytes, so the filtrate becomes concentrated as it moves down.'],
  asc: ["Ascending limb of Henle's loop", 'Impermeable to water; electrolytes move out actively or passively, so the filtrate becomes diluted as it moves up. Reabsorption is minimum here, but it keeps the medullary interstitium highly concentrated.'],
  dct: ['Distal convoluted tubule (DCT)', 'Conditional reabsorption of Na⁺ and water; reabsorbs HCO₃⁻ and secretes H⁺, K⁺ and NH₃ to keep blood pH and Na–K balance. DCTs of many nephrons open into a collecting duct.'],
  cd: ['Collecting duct', 'Long duct from the cortex to the inner medulla. Reabsorbs large amounts of water to make concentrated urine, lets a little urea into the medulla, and secretes H⁺ and K⁺. Opens into the renal pelvis through the medullary pyramids.'],
  peri: ['Peritubular capillaries', 'Fine capillary network around the renal tubule, formed by the efferent arteriole.'],
  vasa: ['Vasa recta', "A minute U-shaped vessel running parallel to Henle's loop. Its counter-current blood flow helps keep the medullary gradient. Absent or highly reduced in cortical nephrons."],
  jga: ['Juxtaglomerular apparatus (JGA)', 'Special region where the DCT and the afferent arteriole touch. A fall in GFR makes the JG cells release renin, which brings glomerular blood flow and GFR back to normal (renin–angiotensin mechanism).'],
  capsule: ['Renal capsule', 'The tough outer layer of the kidney.'],
  cortex: ['Cortex', 'Outer zone of the kidney. Holds the Malpighian corpuscles, PCTs and DCTs, and extends between the pyramids as renal columns.'],
  pyramid: ['Medullary pyramids', 'The medulla is divided into a few conical masses, the medullary pyramids, which project into the calyces. Collecting ducts run through them.'],
  column: ['Columns of Bertini', 'Renal columns: the cortex extending in between the medullary pyramids.'],
  calyx: ['Calyces', 'Cup-like projections of the renal pelvis that receive urine from the pyramids (singular: calyx).'],
  pelvis: ['Renal pelvis', 'Broad funnel-shaped space inner to the hilum; urine collects here and passes into the ureter.'],
  hilum: ['Hilum', 'Notch at the centre of the inner concave surface; the ureter, blood vessels and nerves enter here.'],
  ureter: ['Ureter', 'Carries urine from the renal pelvis to the urinary bladder.'],
  artery: ['Renal artery', 'Brings blood to the kidney; its fine branches form the afferent arterioles.'],
  vein: ['Renal vein', 'Carries filtered blood away from the kidney.'],
}

export default function ExcretoryLab({ nav, initialScene }: { nav: Nav; initialScene?: string }) {
  const scene = EXCRETORY_SCENES.find(s => s.id === initialScene) ?? EXCRETORY_SCENES[1]
  const [sel, setSel] = useState<string | null>(null)
  const [labels, setLabels] = useState(true)
  const [flow, setFlow] = useState(true)
  const pick = (id: string) => setSel(s => (s === id ? null : id))
  const info = sel ? PART_INFO[sel] : null
  const nephronMode = scene.id === 'reabsorb' ? 'reabsorb' : scene.id === 'counter' ? 'counter' : 'structure'

  return <div className="explore-grid phys">
    <div className="canvas-wrap">
      <div className="viewbar">
        <div className="seg">
          <button className={labels ? 'on' : ''} onClick={() => setLabels(l => !l)}>Labels</button>
          {scene.id !== 'kidney-ls' && <button className={flow ? 'on' : ''} onClick={() => setFlow(f => !f)}>{scene.id === 'corpuscle' ? 'Filtration' : 'Flow'} animation</button>}
        </div>
      </div>
      <Canvas key={scene.id} camera={{ position: scene.camera, fov: 45 }} dpr={[1, 2]} onCreated={({ gl }) => { gl.toneMapping = THREE.ACESFilmicToneMapping }}
        onPointerMissed={() => setSel(null)}>
        <color attach="background" args={['#05070d']} />
        <ambientLight intensity={0.65} />
        <directionalLight position={[4, 6, 8]} intensity={1.3} />
        <directionalLight position={[-5, -2, 4]} intensity={0.5} color="#a5c8ff" />
        <OrbitControls makeDefault target={scene.target} minDistance={2} maxDistance={30} />
        {scene.id === 'kidney-ls' && <KidneySectionView sel={sel} onPick={pick} labels={labels} />}
        {scene.id === 'corpuscle' && <CorpuscleView sel={sel} onPick={pick} labels={labels} flow={flow} />}
        {['nephron', 'reabsorb', 'counter'].includes(scene.id) && <NephronView mode={nephronMode} sel={sel} onPick={pick} labels={labels} flow={flow} />}
      </Canvas>
      {scene.id === 'reabsorb' && <div className="legend3d"><span style={{ background: '#22c55e' }} />reabsorption (out of tubule)<span style={{ background: '#fb923c' }} />secretion (into tubule)</div>}
      {scene.id === 'counter' && <div className="legend3d"><span style={{ background: '#e11d48' }} />300 mOsmol L⁻¹<span style={{ background: '#7dd3fc' }} />1200 mOsmol L⁻¹</div>}
    </div>
    <aside className="card info physics">
      <small className="muted">NCERT Biology XI · Ch. 16 Excretory Products and their Elimination · {scene.fig}</small>
      <h3>🫘 {scene.title}</h3>
      {info ? <div className="selbox">
        <h4>{info[0]}</h4>
        <p>{info[1]}</p>
        <button onClick={() => setSel(null)}>← Back to overview</button>
      </div> : <>
        <p>{scene.intro}</p>
        <ul className="keypoints">{scene.points.map((p, i) => <li key={i}>{p}</li>)}</ul>
        <p className="muted">Drag to rotate · scroll to zoom · click any part or label.</p>
      </>}
      <div className="row gap wrap" style={{ marginTop: 10 }}>
        <button className="primary" onClick={() => nav.go('quiz', { topic: 'Excretory products and their elimination', focus: info ? info[0] : scene.title })}>✍️ Quiz me on this</button>
      </div>
    </aside>
  </div>
}
