import type { Metadata } from 'next'
import { Suspense } from 'react'
import { LoginView } from '@/modules/auth/components/AuthView'

export const metadata: Metadata = { title: 'Sign in' }

export default function LoginPage() {
  // LoginView reads ?next= from the URL, which needs a <Suspense> boundary
  return (
    <Suspense>
      <LoginView />
    </Suspense>
  )
}
