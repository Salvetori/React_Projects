import { useState, type FormEvent } from 'react'
import { ArrowRight, BookOpen, ShieldCheck } from 'lucide-react'
import { apiErrorMessage, libraryApi, useLoginMutation, type Session } from './libraryApi'
import { useAppDispatch, type AppDispatch } from './store'
import './LoginPage.scss'

const DEMO_ACCOUNTS = [
  { label: 'User', username: 'client', password: 'ClientDemo123!', icon: BookOpen },
  { label: 'Admin', username: 'admin', password: 'AdminDemo123!', icon: ShieldCheck },
] as const

export function LoginPage({ demoEnabled }: { demoEnabled: boolean }) {
  const dispatch: AppDispatch = useAppDispatch()
  const [username, setUsername] = useState<string>('')
  const [password, setPassword] = useState<string>('')
  const [message, setMessage] = useState<string>('')
  const [login, { isLoading: isSigningIn }] = useLoginMutation()

  async function handleLogin(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    setMessage('')

    try {
      const session: Session = await login({ username: username.trim(), password }).unwrap()
      dispatch(libraryApi.util.updateQueryData('getSession', undefined, () => session))
    } catch (error: unknown) {
      setMessage(apiErrorMessage(error, 'We could not sign you in. Check your credentials and try again.'))
    }
  }

  return (
    <div className={demoEnabled ? 'login-view login-view--demo' : 'login-view'}>
      <div className="login-layout">
        <div className="login-art" aria-hidden="true" />
        <section className="login-panel" aria-labelledby="login-heading">
          <h1 id="login-heading">Sign in</h1>
          <p className="login-intro">Use your library account to continue.</p>

          <form className="login-form" onSubmit={handleLogin}>
            <label htmlFor="login-username">Username</label>
            <input id="login-username" autoComplete="username" autoCapitalize="none" value={username}
              onChange={(event) => setUsername(event.target.value)} required />
            <label htmlFor="login-password">Password</label>
            <input id="login-password" type="password" autoComplete="current-password" value={password}
              onChange={(event) => setPassword(event.target.value)} required />
            {message && <p className="form-error" role="alert">{message}</p>}
            <button type="submit" className="action-link" disabled={isSigningIn}>
              {isSigningIn ? 'Signing in…' : 'Sign in'} <ArrowRight size={17} aria-hidden="true" />
            </button>
          </form>
        </section>
      </div>

      {demoEnabled && (
        <aside className="demo-logins" aria-labelledby="demo-heading">
          <h2 id="demo-heading">Demo logins</h2>
          {DEMO_ACCOUNTS.map(({ label, username: demoUser, password: demoPassword, icon: Icon }) => (
            <div className="demo-login" key={demoUser}>
              <Icon size={19} aria-hidden="true" />
              <div>
                <strong>{label}</strong>
                <div className="demo-login__credentials"><code>{demoUser}</code><code>{demoPassword}</code></div>
              </div>
              <button type="button" aria-label={`Use ${label.toLowerCase()} login`} disabled={isSigningIn}
                onClick={() => {
                  setUsername(demoUser)
                  setPassword(demoPassword)
                  setMessage('')
                }}>Use login</button>
            </div>
          ))}
        </aside>
      )}
    </div>
  )
}
