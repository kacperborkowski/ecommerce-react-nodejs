import type { Metadata } from 'next'
import { Suspense } from 'react'
import { AccountMenu } from '@/modules/auth/components/AccountMenu'
import { CartLink } from '@/modules/cart/components/CartLink'
import { Header } from '@/modules/layout/components/Header'
import { Providers } from './providers'
import './globals.css'

export const metadata: Metadata = {
  // "Voltix Nova 12 – Shop" on product pages, just "Shop" where no title is set
  title: { template: '%s – Shop', default: 'Shop' },
  description: 'Smartphones, laptops, headphones and smartwatches.',
}

// Wraps every page: replaces index.html, main.tsx and RootLayout of the Vite app
export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="en">
      <body>
        <Providers>
          <Header
            actions={
              <>
                {/* AccountMenu reads the URL for the "Sign in" link */}
                <Suspense fallback={null}>
                  <AccountMenu />
                </Suspense>
                <CartLink />
              </>
            }
          />
          <main>{children}</main>
        </Providers>
      </body>
    </html>
  )
}
