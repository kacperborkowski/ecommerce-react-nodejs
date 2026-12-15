import Link from 'next/link'
import { Suspense, type ReactNode } from 'react'
import { SearchBar, SearchForm } from '@/modules/search/components/SearchBar'
import styles from './Header.module.css'

type HeaderProps = {
  // Extra elements on the right, e.g. the cart link. Passed in by the app,
  // so the layout module doesn't need to know about the cart module.
  actions?: ReactNode
}

// A Server Component: its HTML is ready on the server. Only the interactive
// parts inside (search, account, cart) are Client Components.
export function Header({ actions }: HeaderProps) {
  return (
    <header className={styles.header}>
      <div className={`container ${styles.inner}`}>
        <Link href="/" className={styles.logo}>
          Shop
        </Link>
        <div className={styles.search}>
          <Suspense fallback={<SearchForm />}>
            <SearchBar />
          </Suspense>
        </div>
        {actions && <div className={styles.actions}>{actions}</div>}
      </div>
    </header>
  )
}
