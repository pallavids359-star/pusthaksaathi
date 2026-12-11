import { useEffect, useState } from 'react'
import { api, Progress } from '../api'
import type { Nav } from '../App'

export default function ProgressPage({ nav }: { nav: Nav }) {
  const [p, setP] = useState<Progress | null>(null)
  useEffect(() => { api.progress().then(setP).catch(() => {}) }, [])
  const weakest = p?.concepts.find(c => c.mastery < 70)

  return (
    <div className="page">
      <header><h1>My learning</h1><p>Mastery is measured from your answers, not guessed.</p></header>
      {!p || !p.total_attempts ? <div className="card muted">No attempts yet. Take a quiz to see your progress.</div> : <>
        {p.recommendation && <section className="card rec">
          <h3>🎯 Recommended next</h3><p>{p.recommendation}</p>
          {weakest && <button className="primary" onClick={() => nav.go('quiz', { topic: weakest.topic, focus: weakest.concept })}>Practise “{weakest.concept}”</button>}
        </section>}
        <section className="card">
          <h3>Concept mastery · {p.total_attempts} answers</h3>
          {p.concepts.map(c => (
            <div key={c.concept} className="mastery">
              <div className="row between"><b>{c.concept}</b><small>{c.correct}/{c.attempts} correct · {c.mastery}%</small></div>
              <div className="bar"><div className={c.mastery < 50 ? 'low' : c.mastery < 70 ? 'mid' : ''} style={{ width: `${Math.max(4, c.mastery)}%` }} /></div>
              {c.last_gap && c.mastery < 70 && <small className="muted">Gap: {c.last_gap}</small>}
            </div>
          ))}
        </section>
      </>}
    </div>
  )
}
