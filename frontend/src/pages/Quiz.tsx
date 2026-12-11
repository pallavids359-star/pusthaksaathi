import Icon from '../components/Icon'
import { SCENES } from '../physics/scenes'
import { useEffect, useState } from 'react'
import { api, Evaluation, Question, LibraryBySubject, LibItem } from '../api'
import type { Nav } from '../App'

const SCENE_OF: Record<string, string> = Object.fromEntries(SCENES.map(s => [s.title, s.id]))

/** The 3D model for a quiz topic (the 3D view only shows a model that belongs to what the student is studying). */
function modelFor(topic: string, focus: string): { model?: string; part?: string } {
  const t = topic.toLowerCase()
  // a page quiz carries its chapter name: trust that before guessing from keywords
  const CH: [RegExp, string][] = [[/relations and functions|trigonometric functions/, 'maths'], [/magnetism and matter/, 'magnetism'], [/systems of particles|rotational motion/, 'rotation'],
    [/aldehydes|ketones and carboxylic/, 'carbonyl'], [/structure of atom/, 'atom'], [/current electricity/, 'physics'], [/excretory products/, 'excretory']]
  const chap = CH.find(([re]) => re.test(t))?.[1]
  const is = (m: string, re: RegExp) => chap ? chap === m : re.test(t)
  if (is('physics', /electric|current|ohm|resist|kirchhoff|wheatstone/) && !/counter/.test(t)) return { model: 'physics', part: SCENE_OF[focus] }
  if (is('maths', /trigonometr|radian|sin x|cos x|unit circle|relation|function|cartesian|ordered pair|domain|codomain|identity/))
    return { model: 'maths', part: /radian/.test(t) ? 'radian-arc' : /angle/.test(t) ? 'angle-positive' : /graph|sine|cosine|tan/.test(t) ? 'trig-sin' : /identit|sum|cos\(x/.test(t) ? 'identity' : /trigonometr|unit circle|sin|cos/.test(t) ? 'unit-circle' : /cartesian|ordered pair|product/.test(t) ? 'cart-colours' : /relation|arrow|domain|codomain/.test(t) ? 'arrow-names' : 'fn-square' }
  if (is('magnetism', /magnetis|magnetic|bar magnet|diamagnet|paramagnet|ferromagnet|susceptib|permeab|field lines|gauss|domain|meissner|superconduct/))
    return { model: 'magnetism', part: /gauss|flux/.test(t) ? 'gauss' : /dia|para|ferro|susceptib|permeab/.test(t) ? 'materials' : /domain/.test(t) ? 'domains' : /torque|energy|needle|uniform/.test(t) ? 'needle' : /magnetisation|intensity/.test(t) ? 'magnetisation' : 'lines-magnet' }
  if (is('rotation', /rotation|rotational|torque|moment of inertia|centre of mass|center of mass|angular momentum|rigid body|couple|lever|precession|radius of gyration/))
    return { model: 'rotation', part: /centre of mass|center of mass/.test(t) ? 'com-triangle' : /torque|couple/.test(t) ? 'torque' : /inertia|gyration/.test(t) ? 'inertia-table' : /angular momentum|conservation/.test(t) ? 'skater' : /lever|equilibrium/.test(t) ? 'lever-seesaw' : 'motion-roll' }
  if (is('carbonyl', /aldehyde|ketone|carboxylic|carbonyl|aldol|cannizzaro|tollens|fehling|iodoform|haloform|esterif|cyanohydrin|acetal|clemmensen|wolff|rosenmund|stephen|etard|gatterman|friedel|hell-volhard|decarboxyl|pka|acidity/))
    return { model: 'carbonyl', part: /aldol/.test(t) ? 'mechanism-aldol' : /cannizzaro/.test(t) ? 'mechanism-cannizzaro' : /esterif/.test(t) ? 'mechanism-esterification' : /tollens|fehling|iodoform|test/.test(t) ? 'tests-tollens' : /acid|pka/.test(t) && /strength|acidity|pka|stronger/.test(t) ? 'acidity-series' : /nucleophil|cyanohydrin|addition/.test(t) ? 'mechanism-nucleophilic' : 'orbital' }
  if (is('atom', /structure of atom|atomic|orbital|quantum|bohr|photoelectric|isotope|rutherford|thomson|cathode|millikan|spectr|aufbau|hund|pauli|configuration|broglie|heisenberg|black body|planck/))
    return { model: 'atom', part: /orbital|node|shape/.test(t) ? 'orbitals-2p' : /bohr|hydrogen|spectr/.test(t) ? 'bohr' : /photoelectric|planck/.test(t) ? 'photoelectric' : /rutherford/.test(t) ? 'rutherford' : /configuration|aufbau|hund|pauli|filling/.test(t) ? 'aufbau-24' : 'cathode' }
  if (is('excretory', /excret|nephron|glomerul|henle|bowman|malpighian|counter|urine|uri[ce]|ammon/)) return { model: 'excretory', part: /counter/.test(t + focus.toLowerCase()) ? 'counter' : 'nephron' }
  const m = [['heart', /heart|cardiac|circulat/], ['lungs', /lung|respirat/], ['digestive', /digest|stomach|intestin/], ['kidneys', /kidney|excret|nephron/],
    ['brain', /brain|nervous|neuron/], ['eye', /\beye|retina|vision/], ['skeleton', /skeleton|bone/], ['molecules', /molecule|compound|carbon/]] as const
  const hit = m.find(([, re]) => re.test(t))
  return hit ? { model: hit[0] } : {}
}

export const SUBJ: { id: keyof LibraryBySubject; label: string; icon: string; color: string }[] = [
  { id: 'Physics', label: 'Physics', icon: 'bolt', color: '#c2a15a' }, { id: 'Chemistry', label: 'Chemistry', icon: 'flask', color: '#c2a15a' },
  { id: 'Mathematics', label: 'Mathematics', icon: 'ruler', color: '#c2a15a' }, { id: 'Biology', label: 'Biology', icon: 'leaf', color: '#c2a15a' }]

/** Practise: pick a subject → your uploads in it → practice questions on that upload. */
function PracticeHome({ nav }: { nav: Nav }) {
  const [lib, setLib] = useState<LibraryBySubject | null>(null)
  const [subj, setSubj] = useState<keyof LibraryBySubject | null>(null)
  useEffect(() => { api.library().then(setLib).catch(() => setLib(null)) }, [])
  const items: LibItem[] = subj && lib ? lib[subj] : []
  return <div className="page">
    <header><h1>Practise</h1><p>Choose a subject, then one of your uploaded PDFs or page photos — you get practice questions on exactly that.</p></header>
    <div className="subjgrid">
      {SUBJ.map(s => <button key={s.id} className={`subjtile ${subj === s.id ? 'on' : ''}`} style={{ ['--c' as any]: s.color }} onClick={() => setSubj(s.id)}>
        <span className="si"><Icon name={s.icon} size={26} /></span><b>{s.label}</b><small>{lib ? `${lib[s.id].length} upload${lib[s.id].length === 1 ? '' : 's'}` : '…'}</small>
      </button>)}
    </div>
    {subj && <section className="card">
      <h3>{subj}: your uploads</h3>
      {!items.length ? <p className="muted">Nothing uploaded in {subj} yet. Upload a PDF or a page photo in Textbook or Scan first.</p>
        : <ul className="uplist">{items.map(it => <li key={it.kind + it.id}>
          <span className="ukind">{it.kind === 'pdf' ? '📕 PDF' : '🖼️ Page'}</span>
          <div className="uinfo"><b>{it.title}</b><small className="muted">{it.kind === 'pdf' ? `${it.name} · ${it.pages} pages` : it.chapter || it.name}</small></div>
          <button className="primary" onClick={() => nav.go('quiz', { topic: it.topic })}>✍️ Practise</button>
        </li>)}</ul>}
    </section>}
  </div>
}

export default function Quiz({ nav, focus }: { nav: Nav; focus: string }) {
  if (!nav.topic) return <PracticeHome nav={nav} />
  return <QuizRun nav={nav} focus={focus} />
}

function QuizRun({ nav, focus }: { nav: Nav; focus: string }) {
  const [qs, setQs] = useState<Question[]>([])
  const [i, setI] = useState(0)
  const [answer, setAnswer] = useState('')
  const [reason, setReason] = useState('')
  const [ev, setEv] = useState<Evaluation | null>(null)
  const [score, setScore] = useState(0)
  const [busy, setBusy] = useState(true)
  const [err, setErr] = useState('')

  async function load() {
    setBusy(true); setErr(''); setI(0); setScore(0); setEv(null); setAnswer(''); setReason('')
    try { setQs((await api.quiz(nav.topic, nav.doc?.id ?? '', focus)).questions) } catch (e: any) { setErr(e.message) } finally { setBusy(false) }
  }
  useEffect(() => { load() }, [])

  const q = qs[i]
  async function submit() {
    if (!q || !answer.trim()) return
    setBusy(true)
    try { const r = await api.evaluate(nav.topic, q, answer, reason); setEv(r); if (r.correct) setScore(s => s + 1) }
    catch (e: any) { setErr(e.message) } finally { setBusy(false) }
  }
  function next() { setEv(null); setAnswer(''); setReason(''); setI(i + 1) }
  function doNextStep() {
    if (!ev) return
    const s = ev.next_step
    if (s.action === 'replay_model') nav.go('explore', modelFor(nav.topic, focus))
    else if (s.action === 'revisit_page' && s.page) nav.go('library', { page: s.page })
    else { setEv(null); setAnswer('') }
  }

  return (
    <div className="page">
      <header><h1>Check your understanding</h1><p>Topic: <b>{nav.topic}</b>{focus && <> · focusing on <b>{focus}</b></>}</p>
        <button onClick={() => nav.go('quiz', { topic: '' })}>← All subjects</button></header>
      {err && <div className="error">{err}</div>}
      {busy && !qs.length && <div className="card muted">Generating questions from your textbook…</div>}

      {q && <section className="card quiz">
        <div className="row between"><small className="muted">Question {i + 1} of {qs.length} · {q.type === 'why' ? 'Reasoning' : q.type.toUpperCase()}</small><small className="pill">{q.concept}</small></div>
        <div className="bar"><div style={{ width: `${(i / qs.length) * 100}%` }} /></div>
        <h2>{q.question}</h2>

        {q.type === 'mcq' && q.options ? <div className="options">
          {q.options.map(o => (
            <button key={o} disabled={!!ev}
              className={`opt ${answer === o ? 'sel' : ''} ${ev && o === q.answer ? 'right' : ''} ${ev && answer === o && !ev.correct ? 'wrong' : ''}`}
              onClick={() => setAnswer(o)}>{o}</button>
          ))}
        </div> : <textarea disabled={!!ev} value={answer} onChange={e => setAnswer(e.target.value)} placeholder="Type your answer…" rows={3} />}

        {!ev && <input value={reason} onChange={e => setReason(e.target.value)} placeholder="Optional: why do you think so?" />}

        {!ev ? <button className="primary" onClick={submit} disabled={busy || !answer.trim()}>{busy ? 'Checking…' : 'Check answer'}</button> :
          <div className={`feedback ${ev.correct ? 'ok' : 'bad'}`}>
            <h3>{ev.correct ? '✅ Correct!' : '🤔 Not quite'}</h3>
            <p>{ev.feedback}</p>
            {ev.gap && <p><b>Learning gap:</b> {ev.gap}</p>}
            <div className="row gap">
              {!ev.correct && <button className="primary" onClick={doNextStep}>{ev.next_step.label || 'Revise'}</button>}
              {i + 1 < qs.length ? <button onClick={next}>Next question →</button> : <button className="primary" onClick={() => setI(qs.length)}>Finish</button>}
            </div>
          </div>}
      </section>}

      {qs.length > 0 && i >= qs.length && <section className="card done">
        <h2>🎉 You scored {score} / {qs.length}</h2>
        <div className="row gap">
          <button className="primary" onClick={() => nav.go('progress')}>See my progress</button>
          <button onClick={load}>Try a new set</button>
        </div>
      </section>}
    </div>
  )
}
