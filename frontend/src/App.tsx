import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { api, Doc, LibItem } from './api'
import Dashboard from './pages/Dashboard'
import Icon from './components/Icon'
import Library from './pages/Library'
import Scan from './pages/Scan'
import Explore from './pages/Explore'
import Quiz from './pages/Quiz'
import ProgressPage from './pages/Progress'
import Home, { Splash } from './pages/Home'
import { User, currentUser, logOut } from './pages/auth'

export type Tab = 'home' | 'library' | 'scan' | 'explore' | 'quiz' | 'progress'
export type Nav = {
  back: Tab
  go: (t: Tab, opts?: { topic?: string; focus?: string; page?: number; part?: string; model?: string }) => void
  doc: Doc | null
  setDoc: (d: Doc | null) => void
  topic: string
}

const TABS: { id: Tab; icon: string; label: string; step: string }[] = [
  { id: 'home', icon: 'home', label: 'Home', step: 'Your dashboard' },
  { id: 'library', icon: 'book', label: 'Textbook', step: 'Upload, understand & ask' },
  { id: 'scan', icon: 'scan', label: 'Scan an image', step: 'Explain every diagram' },
  { id: 'explore', icon: 'cube', label: 'Explore in 3D', step: 'Play with the science' },
  { id: 'quiz', icon: 'pen', label: 'Practise', step: 'Questions by subject' },
  { id: 'progress', icon: 'chart', label: 'My progress', step: 'See what to revise' },
]

export default function App() {
  const [user, setUser] = useState<User | null>(() => currentUser())
  const [splash, setSplash] = useState(true)          // the logo loader plays every time the website opens
  return <>
    {splash && <Splash onDone={() => setSplash(false)} />}
    {!user ? <Home onLogin={u => { setUser(u); window.scrollTo(0, 0) }} />
      : <Workspace user={user} onLogout={() => { logOut(); setUser(null); window.scrollTo(0, 0) }} />}
  </>
}

function Workspace({ user, onLogout }: { user: User; onLogout: () => void }) {
  const [tab, setTab] = useState<Tab>('home')
  const [openItem, setOpenItem] = useState<(LibItem & { n: number }) | undefined>()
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
  useEffect(() => {                                   // keep checking: a sleeping Render server takes ~50 s to wake
    let stop = false, t: ReturnType<typeof setTimeout>
    const check = () => api.health().then(h => { if (!stop) setGemini(h.gemini) })
      .catch(() => { if (!stop) { setGemini(null); t = setTimeout(check, 5000) } })
    check()
    return () => { stop = true; clearTimeout(t) }
  }, [])

  const nav: Nav = {
    doc, setDoc, topic, back,
    go: (t, o = {}) => {
      if (t === 'explore' && tab !== 'explore') setBack(tab)
      if (o.topic !== undefined) setTopic(o.topic)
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
        <div className="brand" onClick={() => setTab('home')}><img src="/logo-mark.jpg" alt="" /><div><b>Pusthak<em>Saathi</em></b><small>Read · Visualize · Learn</small></div></div>
        <nav>
          {TABS.map(t => (
            <button key={t.id} className={tab === t.id ? 'active' : ''} onClick={() => { if (t.id === 'explore' && tab !== 'explore') setBack(tab); if (t.id === 'quiz') { setTopic(''); setFocus('') } setTab(t.id) }}>
              <span className="ico"><Icon name={t.icon} /></span>
              <span><b>{t.label}</b><small>{t.step}</small></span>
            </button>
          ))}
        </nav>
        <div className="side-foot">
          <div className="me"><span className="av">{user.name.split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase()}</span>
            <div><b>{user.name}</b><small>{user.grade}</small></div>
            <button className="logout" title="Log out" onClick={onLogout}><Icon name="logout" size={14} /> Log out</button></div>
          {gemini === null && <div className="pill red">⚠ Connecting to server… (waking up, up to 1 min)</div>}
        </div>
      </aside>
      <main>
        {tab === 'home' && <Dashboard nav={nav} user={user} openUpload={it => { setOpenItem({ ...it, n: Date.now() }); setTab('library') }} />}
        <div style={{ display: tab === 'library' ? 'block' : 'none' }}><Library nav={nav} initialPage={page} openItem={openItem} /></div>
        <div style={{ display: tab === 'scan' ? 'block' : 'none' }}><Scan nav={nav} /></div>
        {tab === 'explore' && <Explore nav={nav} initialPart={part} initialModel={model} key={model ?? 'explore'} />}
        {tab === 'quiz' && <Quiz nav={nav} focus={focus} key={topic + focus} />}
        {tab === 'progress' && <ProgressPage nav={nav} />}
      </main>
    </div>
  )
}
