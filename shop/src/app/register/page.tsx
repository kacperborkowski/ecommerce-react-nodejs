import type { Metadata } from 'next'
import { Suspense } from 'react'
import { RegisterView } from '@/modules/auth/components/AuthView'

export const metadata: Metadata = { title: 'Create an account' }

export default function RegisterPage() {
  // RegisterView reads ?next= from the URL, which needs a <Suspense> boundary
  return (
    <Suspense>
      <RegisterView />
    </Suspense>
  )
}
