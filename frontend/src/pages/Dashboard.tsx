// Home: cinematic hero (logo video loop) with quick actions, then the four subjects.
import type { LibItem } from '../api'
import type { Nav } from '../App'
import type { User } from './auth'
import Icon from '../components/Icon'

const ACTIONS = [
  { tab: 'library', ico: 'upload', t: 'Upload textbook' },
  { tab: 'scan', ico: 'scan', t: 'Scan a diagram' },
  { tab: 'explore', ico: 'cube', t: 'Explore in 3D' },
  { tab: 'quiz', ico: 'pen', t: 'Practise' },
] as const

const SUBJECTS = [
  { k: 'Physics', ico: 'bolt', line: 'Circuits, magnets and rotation you can spin', ch: ['Current Electricity', 'Rotational Motion', 'Magnetism and Matter'] },
  { k: 'Chemistry', ico: 'flask', line: 'Atoms, orbitals and reactions in 3D', ch: ['Structure of Atom', 'Aldehydes, Ketones & Acids'] },
  { k: 'Mathematics', ico: 'ruler', line: 'Graphs and the unit circle that move', ch: ['Relations and Functions', 'Trigonometric Functions'] },
  { k: 'Biology', ico: 'leaf', line: 'Walk through the kidney and nephron', ch: ['Excretory Products'] },
]

function greet() { const h = new Date().getHours(); return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening' }

export default function Dashboard({ nav, user }: { nav: Nav; user: User; openUpload?: (it: LibItem) => void }) {
  return (
    <div className="page dash">
      <section className="dash-hero">
        <video className="hero-video" src="/splash.mp4" poster="/splash-end.jpg" autoPlay muted loop playsInline />
        <div className="hero-shade" />
        <div className="hero-content">
          <span className="eyebrow">{new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}</span>
          <h1>{greet()}, <em>{user.name.split(' ')[0]}</em></h1>
          <p>Open a chapter, and every diagram in it becomes a 3D model you can play with.</p>
          <div className="hero-actions">
            {ACTIONS.map((a, i) => (
              <button key={a.tab} className={i === 0 ? 'primary' : 'glass'} onClick={() => nav.go(a.tab, a.tab === 'quiz' ? { topic: '' } : {})}>
                <Icon name={a.ico} size={18} />{a.t}
              </button>
            ))}
          </div>
        </div>
      </section>

      <div className="dash-bottom">
        <h2 className="dash-h">Choose a subject</h2>
        <div className="subjects">
          {SUBJECTS.map(s => (
            <button key={s.k} className="subject" onClick={() => nav.go('library')}>
              <div className="subject-top"><span className="sico"><Icon name={s.ico} size={24} /></span><i><Icon name="arrow" size={18} /></i></div>
              <b>{s.k}</b>
              <small>{s.line}</small>
              <div className="subject-ch">{s.ch.map(c => <span key={c}>{c}</span>)}</div>
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
