// Public website: landing page + login / sign-up. Shown before the app.
import { useEffect, useRef, useState } from 'react'
import { User, signUp, logIn, demoLogin } from './auth'

function AuthCard({ mode, setMode, onLogin }: { mode: 'login' | 'signup'; setMode: (m: 'login' | 'signup') => void; onLogin: (u: User) => void }) {
  const [name, setName] = useState(''), [email, setEmail] = useState(''), [pw, setPw] = useState(''), [grade, setGrade] = useState('Class 11')
  const [show, setShow] = useState(false), [err, setErr] = useState(''), [busy, setBusy] = useState(false)
  const run = async (f: () => Promise<User>) => { setErr(''); setBusy(true); try { onLogin(await f()) } catch (e) { setErr((e as Error).message) } finally { setBusy(false) } }
  const submit = (e: React.FormEvent) => { e.preventDefault(); run(() => mode === 'login' ? logIn(email, pw) : signUp(name, email, pw, grade)) }
  return (
    <div className="authcard">
      <div className="authtabs">
        <button className={mode === 'login' ? 'on' : ''} onClick={() => { setMode('login'); setErr('') }}>Log in</button>
        <button className={mode === 'signup' ? 'on' : ''} onClick={() => { setMode('signup'); setErr('') }}>Create account</button>
      </div>
      <h2>{mode === 'login' ? 'Welcome back 👋' : 'Start learning in 3D'}</h2>
      <p className="muted">{mode === 'login' ? 'Log in to continue with your textbooks and progress.' : 'Free for every student. Takes 20 seconds.'}</p>
      <form onSubmit={submit}>
        {mode === 'signup' && <label>Full name<input value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Ananya Rao" autoComplete="name" /></label>}
        <label>Email<input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" autoComplete="email" /></label>
        <label>Password
          <div className="pwbox"><input type={show ? 'text' : 'password'} value={pw} onChange={e => setPw(e.target.value)} placeholder={mode === 'signup' ? 'At least 6 characters' : 'Your password'} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} />
            <button type="button" className="eye" onClick={() => setShow(!show)}>{show ? 'Hide' : 'Show'}</button></div>
        </label>
        {mode === 'signup' && <label>Class
          <div className="gradepick">{['Class 11', 'Class 12', 'Other'].map(g => <button type="button" key={g} className={grade === g ? 'on' : ''} onClick={() => setGrade(g)}>{g}</button>)}</div>
        </label>}
        {err && <div className="autherr">{err}</div>}
        <button className="primary big" disabled={busy}>{busy ? 'Please wait…' : mode === 'login' ? 'Log in' : 'Create account'}</button>
      </form>
      <div className="or"><span>or</span></div>
      <button className="big ghost" disabled={busy} onClick={() => run(demoLogin)}>🎓 Continue with demo account</button>
      <p className="muted small center">{mode === 'login' ? <>New here? <a onClick={() => setMode('signup')}>Create an account</a></> : <>Already have an account? <a onClick={() => setMode('login')}>Log in</a></>}</p>
    </div>
  )
}

function Splash({ onDone }: { onDone: () => void }) {
  const v = useRef<HTMLVideoElement>(null)
  const [fade, setFade] = useState(false)
  const finish = () => { if (fade) return; setFade(true); setTimeout(onDone, 600) }
  useEffect(() => {
    const t = setTimeout(finish, 9000)                       // safety: never get stuck on the splash
    v.current?.play().catch(() => finish())                   // autoplay blocked → go straight to login
    return () => clearTimeout(t)
  }, [])
  return (
    <div className={`splash ${fade ? 'out' : ''}`}>
      <video ref={v} src="/splash.mp4" poster="/splash-end.jpg" muted autoPlay playsInline onEnded={finish} onError={finish} />
      <button className="skip" onClick={finish}>Skip ›</button>
    </div>
  )
}

export default function Home({ onLogin }: { onLogin: (u: User) => void }) {
  const [splash, setSplash] = useState(() => { try { return !sessionStorage.getItem('ps_splash') } catch { return true } })
  const [mode, setMode] = useState<'login' | 'signup'>('login')
  const done = () => { try { sessionStorage.setItem('ps_splash', '1') } catch { /* ignore */ } setSplash(false) }
  return (
    <div className="welcome">
      {splash && <Splash onDone={done} />}
      <div className={`welcome-col ${splash ? '' : 'in'}`}>
        <h1 className="welcome-name">Pustak <em>Sathi</em></h1>
        <AuthCard mode={mode} setMode={setMode} onLogin={onLogin} />
        <p className="welcome-foot">AI textbook companion for Class 11 &amp; 12 · Made by Joel Joyson N</p>
      </div>
    </div>
  )
}
