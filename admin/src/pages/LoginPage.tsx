import { useState, type SubmitEvent } from 'react'
import { Navigate, useLocation } from 'react-router'
import { useCurrentUser, useLogin } from '@/modules/auth/auth'
import { ApiError } from '@/shared/api/client'
import styles from './LoginPage.module.css'

// Where to go after signing in: the page the gate sent us from, or the orders
function useReturnTo(): string {
  const state: unknown = useLocation().state
  const from = state && typeof state === 'object' && 'from' in state ? state.from : undefined
  return typeof from === 'string' && from.startsWith('/') && !from.startsWith('//')
    ? from
    : '/orders'
}

export function LoginPage() {
  const returnTo = useReturnTo()
  const { data: user } = useCurrentUser()
  const login = useLogin()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')

  // Already signed in (also when the gate shows "Admins only" for customers)
  if (user) {
    return <Navigate to={returnTo} replace />
  }

  const handleSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault()
    login.mutate({ email, password })
  }

  const error =
    login.error instanceof ApiError && login.error.status < 500
      ? login.error.message
      : login.error && 'Something went wrong. Please try again.'

  return (
    <main className={styles.page}>
      <title>Sign in – Shop Admin</title>
      {/* Browser validation (required, type="email") is enough for two fields */}
      <form className={styles.card} onSubmit={handleSubmit}>
        <h1 className={styles.title}>Shop Admin</h1>
        <label className={styles.field}>
          Email
          <input
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        </label>
        <label className={styles.field}>
          Password
          <input
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
        </label>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <button className="button button-primary" type="submit" disabled={login.isPending}>
          {login.isPending ? 'Signing in…' : 'Sign in'}
        </button>
      </form>
    </main>
  )
}
