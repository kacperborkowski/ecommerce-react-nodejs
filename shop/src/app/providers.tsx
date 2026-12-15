'use client'

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useState, type ReactNode } from 'react'

// TanStack Query keeps working for what the browser loads itself: the cart,
// the signed-in user, forms. Public data (products) comes from the server.
export function Providers({ children }: { children: ReactNode }) {
  // One QueryClient per browser tab. Created in state (not at module level),
  // so on the server each request gets its own and users never share a cache.
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: { staleTime: 60_000, retry: 1 },
        },
      }),
  )

  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
}
