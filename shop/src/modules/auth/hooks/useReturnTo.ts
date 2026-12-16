'use client'

import { useSearchParams } from 'next/navigation'

// Any made-up origin works: we only check that the address stays on it
const SHOP = 'https://shop.invalid'

// A path inside the shop, or null for anything else
export function safeReturnPath(value: string | null): string | null {
  if (!value || !value.startsWith('/')) return null

  try {
    // Resolving against our own origin is how the browser would read the link.
    // "//evil.example" and "/\evil.example" both leave the origin, so they're
    // caught here even though they start with "/".
    const url = new URL(value, SHOP)
    if (url.origin !== SHOP) return null

    // Coming back to the login or register page after signing in makes no sense
    if (url.pathname === '/login' || url.pathname === '/register') return null

    return url.pathname + url.search + url.hash
  } catch {
    return null
  }
}

// Where to go after signing in: ?next=... from the "Sign in" link, or the home
// page. The address comes from the URL, which anyone can put in a link, so
// only paths inside the shop are accepted. Otherwise a link like
// /login?next=https://fake-shop.example could send the user to another site
// right after they typed their password here (an "open redirect").
export function useReturnTo(): string {
  return safeReturnPath(useSearchParams().get('next')) ?? '/'
}
