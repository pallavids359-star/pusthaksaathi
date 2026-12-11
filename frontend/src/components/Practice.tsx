// "Predict, then check" practice for the 3D labs: a random problem built from the scene's own quantities,
// the student types an answer, gets it marked with the working, and can load the same values into the 3D scene.
import { useEffect, useState } from 'react'

export type PracticeQ = {
  text: string
  answer: number
  unit?: string
  /** allowed relative error (default 2%) */
  tol?: number
  steps: string[]
  /** put the question's values into the 3D scene */
  apply?: () => void
}

const near = (a: number, b: number, tol: number) => Math.abs(a - b) <= Math.max(tol * Math.abs(b), 0.011)
const show = (v: number) => Math.abs(v) >= 1e4 || (Math.abs(v) < 0.01 && v !== 0) ? v.toExponential(3) : String(+v.toFixed(3))

export default function Practice({ make, title = 'Practice: predict, then check' }: { make: () => PracticeQ; title?: string }) {
  const [q, setQ] = useState<PracticeQ>(() => make())
  const [ans, setAns] = useState('')
  const [res, setRes] = useState<null | boolean>(null)
  const [score, setScore] = useState({ right: 0, tries: 0 })
  useEffect(() => { setQ(make()); setAns(''); setRes(null) }, [make])
  const next = () => { setQ(make()); setAns(''); setRes(null) }
  const check = () => {
    const v = parseFloat(ans.replace(/[^\d.eE+-]/g, ''))
    if (!isFinite(v)) return
    const ok = near(v, q.answer, q.tol ?? 0.02)
    setRes(ok); setScore(s => ({ right: s.right + (ok ? 1 : 0), tries: s.tries + 1 }))
  }
  return <div className="practice">
    <div className="row between"><b>🎯 {title}</b>{score.tries > 0 && <small className="muted">Score {score.right}/{score.tries}</small>}</div>
    <p className="pq">{q.text}</p>
    <div className="row gap">
      <input value={ans} onChange={e => { setAns(e.target.value); setRes(null) }} onKeyDown={e => e.key === 'Enter' && check()} placeholder="Your answer" inputMode="decimal" />
      {q.unit && <span className="muted unit">{q.unit}</span>}
      <button className="primary" onClick={check} disabled={!ans.trim()}>Check</button>
    </div>
    {res !== null && <div className={`pres ${res ? 'ok' : 'bad'}`}>
      {res ? '✓ Correct!' : '✗ Not quite.'} Answer: <b>{show(q.answer)} {q.unit}</b>
      <ol>{q.steps.map((s, i) => <li key={i}>{s}</li>)}</ol>
    </div>}
    <div className="row gap wrap">
      {q.apply && <button onClick={q.apply}>🧊 Show these values in 3D</button>}
      <button onClick={next}>↻ New question</button>
    </div>
  </div>
}

/** random helpers for the generators */
export const rnd = (min: number, max: number, step = 1) => min + step * Math.floor(Math.random() * (Math.round((max - min) / step) + 1))
export const pick = <T,>(xs: T[]) => xs[Math.floor(Math.random() * xs.length)]
export const f2 = (v: number, d = 2) => String(+v.toFixed(d))
