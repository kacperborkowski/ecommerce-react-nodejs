'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect } from 'react'
import { useCurrentUser, useLogin, useRegister } from '../hooks/useAuth'
import { useReturnTo } from '../hooks/useReturnTo'
import { authErrorMessage } from '../lib/authErrorMessage'
import { LoginForm } from './LoginForm'
import { RegisterForm } from './RegisterForm'
import styles from './AuthView.module.css'

// The return address goes along when switching between the two forms
const withNext = (path: string, returnTo: string) =>
  returnTo === '/' ? path : `${path}?next=${encodeURIComponent(returnTo)}`

// Already signed in (e.g. /login opened from a bookmark): go on right away
function useLeaveWhenSignedIn(returnTo: string) {
  const router = useRouter()
  const { data: user } = useCurrentUser()

  useEffect(() => {
    if (user) router.replace(returnTo)
  }, [user, returnTo, router])
}

export function LoginView() {
  const router = useRouter()
  const returnTo = useReturnTo()
  const login = useLogin()
  useLeaveWhenSignedIn(returnTo)

  return (
    <div className={`container ${styles.page}`}>
      <div className={styles.card}>
        <h1 className={styles.title}>Sign in</h1>
        <LoginForm
          onSubmit={(values) =>
            // replace: the back button won't return to the login form
            login.mutate(values, { onSuccess: () => router.replace(returnTo) })
          }
          isSubmitting={login.isPending}
          serverError={authErrorMessage(login.error)}
        />
        <p className={styles.switch}>
          New here?{' '}
          <Link href={withNext('/register', returnTo)} replace>
            Create an account
          </Link>
        </p>
      </div>
    </div>
  )
}

export function RegisterView() {
  const router = useRouter()
  const returnTo = useReturnTo()
  const registerUser = useRegister()
  useLeaveWhenSignedIn(returnTo)

  return (
    <div className={`container ${styles.page}`}>
      <div className={styles.card}>
        <h1 className={styles.title}>Create an account</h1>
        <RegisterForm
          onSubmit={(values) =>
            // The server signs the new user in straight away
            registerUser.mutate(values, { onSuccess: () => router.replace(returnTo) })
          }
          isSubmitting={registerUser.isPending}
          serverError={authErrorMessage(registerUser.error)}
        />
        <p className={styles.switch}>
          Already have an account?{' '}
          <Link href={withNext('/login', returnTo)} replace>
            Sign in
          </Link>
        </p>
      </div>
    </div>
  )
}
