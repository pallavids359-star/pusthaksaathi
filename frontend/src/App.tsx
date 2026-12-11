import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { api, Doc } from './api'
import Library from './pages/Library'
import Scan from './pages/Scan'
import Explore from './pages/Explore'
import Quiz from './pages/Quiz'
import ProgressPage from './pages/Progress'

export type Tab = 'library' | 'scan' | 'explore' | 'quiz' | 'progress'
export type Nav = {
  back: Tab
  go: (t: Tab, opts?: { topic?: string; focus?: string; page?: number; part?: string; model?: string }) => void
  doc: Doc | null
  setDoc: (d: Doc | null) => void
  topic: string
}

const TABS: { id: Tab; icon: string; label: string; step: string }[] = [
  { id: 'library', icon: '📘', label: 'Textbook', step: 'Upload, understand & ask' },
  { id: 'scan', icon: '🔍', label: 'Scan an image', step: 'Describe' },
  { id: 'explore', icon: '🧬', label: 'Explore in 3D', step: 'Visualise' },
  { id: 'quiz', icon: '✍️', label: 'Practise', step: 'Check understanding' },
  { id: 'progress', icon: '📈', label: 'My progress', step: 'Improve' },
]

export default function App() {
  const [tab, setTab] = useState<Tab>('library')
  const [doc, setDoc] = useState<Doc | null>(null)
  const [topic, setTopic] = useState('Human heart')
  const [focus, setFocus] = useState('')
  const [page, setPage] = useState<number | undefined>()
  const [part, setPart] = useState<string | undefined>()
  const [model, setModel] = useState<string | undefined>()
  const [gemini, setGemini] = useState<boolean | null>(null)
  const [back, setBack] = useState<Tab>('library')
  // each tab keeps its own scroll position (the 3D view always opens at the top)
  const scrolls = useRef<Record<string, number>>({})
  const prevTab = useRef<Tab>(tab)
  useLayoutEffect(() => {
    if (prevTab.current === tab) return
    window.scrollTo(0, tab === 'explore' ? 0 : scrolls.current[tab] ?? 0)
    prevTab.current = tab
  }, [tab])
  useEffect(() => {
    const onScroll = () => { scrolls.current[prevTab.current] = window.scrollY }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  // developer / demo shortcut: #3d=model:part opens a 3D model directly (e.g. #3d=excretory:nephron)
  useEffect(() => {
    const m = location.hash.match(/#3d=([\w-]+)(?::([\w-]+))?/)
    if (m) { setModel(m[1]); setPart(m[2]); setTab('explore') }
  }, [])
  useEffect(() => { api.health().then(h => setGemini(h.gemini)).catch(() => setGemini(null)) }, [])

  const nav: Nav = {
    doc, setDoc, topic, back,
    go: (t, o = {}) => {
      if (t === 'explore' && tab !== 'explore') setBack(tab)
      if (o.topic) setTopic(o.topic)
      setFocus(o.focus ?? '')
      setPage(o.page)
      setPart(o.part)
      setModel(o.model)
      setTab(t)
    },
  }

  return (
    <div className="app">
      <aside>
        <div className="brand"><span>📖</span><div><b>Pustak Sathi</b><small>Textbook → Experience</small><small className="build">Build 11 Dec · Bio 16 · Chem XI-2 · Chem XII-8 · Phy XII-3 · Phy XI-6 · Phy XII-5 · Maths XI-2, 3</small></div></div>
        <nav>
          {TABS.map((t, i) => (
            <button key={t.id} className={tab === t.id ? 'active' : ''} onClick={() => { if (t.id === 'explore' && tab !== 'explore') setBack(tab); setTab(t.id) }}>
              <span className="ico">{t.icon}</span>
              <span><b>{t.label}</b><small>{i + 1}. {t.step}</small></span>
            </button>
          ))}
        </nav>
        <div className="side-foot">
          <div className="pill">{doc ? `📘 ${doc.name}` : 'No textbook selected'}</div>
          <div className={`pill ${gemini ? 'ok' : 'warn'}`}>
            {gemini === null ? '⚠ Backend offline' : gemini ? '● Gemini connected' : '● Offline demo mode'}
          </div>
        </div>
      </aside>
      <main>
        <div style={{ display: tab === 'library' ? 'block' : 'none' }}><Library nav={nav} initialPage={page} /></div>
        <div style={{ display: tab === 'scan' ? 'block' : 'none' }}><Scan nav={nav} /></div>
        {tab === 'explore' && <Explore nav={nav} initialPart={part} initialModel={model} key={model ?? 'explore'} />}
        {tab === 'quiz' && <Quiz nav={nav} focus={focus} key={topic + focus} />}
        {tab === 'progress' && <ProgressPage nav={nav} />}
      </main>
    </div>
  )
}
