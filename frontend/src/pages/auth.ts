// Simple offline accounts for the demo: stored in this browser (localStorage), passwords hashed with SHA-256.
export type User = { name: string; email: string; grade: string; joined: string }
type Stored = User & { hash: string }

const USERS = 'ps_users', SESSION = 'ps_session'
const DEMO_EMAIL = 'demo@pusthaksaathi.in', DEMO_PASS = 'demo123'
const OLD_DEMO = 'demo@pustaksathi.in'   // earlier spelling still accepted

const read = (): Record<string, Stored> => { try { return JSON.parse(localStorage.getItem(USERS) || '{}') } catch { return {} } }
const write = (u: Record<string, Stored>) => { try { localStorage.setItem(USERS, JSON.stringify(u)) } catch { /* private mode */ } }

async function hash(s: string) {
  try {
    const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('pustak:' + s))
    return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('')
  } catch { // crypto.subtle is missing on plain-http LAN addresses
    let h = 5381; for (const c of 'pustak:' + s) h = (h * 33 + c.charCodeAt(0)) >>> 0; return 'd' + h.toString(16)
  }
}
const pub = ({ hash: _h, ...u }: Stored): User => u

export function currentUser(): User | null {
  try { const e = localStorage.getItem(SESSION); const u = e ? read()[e] : null; return u ? pub(u) : null } catch { return null }
}

export async function signUp(name: string, email: string, password: string, grade: string): Promise<User> {
  email = email.trim().toLowerCase()
  if (name.trim().length < 2) throw new Error('Please enter your name.')
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new Error('Please enter a valid email address.')
  if (password.length < 6) throw new Error('Password must be at least 6 characters.')
  const users = read()
  if (users[email]) throw new Error('An account with this email already exists. Please log in.')
  users[email] = { name: name.trim(), email, grade, joined: new Date().toISOString(), hash: await hash(password) }
  write(users); localStorage.setItem(SESSION, email)
  return pub(users[email])
}

export async function logIn(email: string, password: string): Promise<User> {
  email = email.trim().toLowerCase()
  if ((email === DEMO_EMAIL || email === OLD_DEMO) && password === DEMO_PASS) return demoLogin()   // demo works in any browser
  const u = read()[email]
  if (!u) throw new Error('No account found for this email. Create one first.')
  if (u.hash !== await hash(password)) throw new Error('Wrong password. Please try again.')
  localStorage.setItem(SESSION, email)
  return pub(u)
}

export async function demoLogin(): Promise<User> {
  const users = read(), email = DEMO_EMAIL
  if (!users[email]) { users[email] = { name: 'Demo Student', email, grade: 'Class 11', joined: new Date().toISOString(), hash: await hash(DEMO_PASS) }; write(users) }
  localStorage.setItem(SESSION, email)
  return pub(users[email])
}

export function logOut() { try { localStorage.removeItem(SESSION) } catch { /* ignore */ } }
