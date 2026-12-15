'use client'

import Form from 'next/form'
import { useSearchParams } from 'next/navigation'
import styles from './SearchBar.module.css'

// The search form. <Form action="/search"> from Next.js sends the phrase as
// /search?q=... and navigates there like a link (without a full page reload).
// It works even before the JavaScript has loaded, like a plain HTML form.
export function SearchForm({ defaultValue = '' }: { defaultValue?: string }) {
  return (
    <Form action="/search" className={styles.form} role="search">
      <input
        className={styles.input}
        type="search"
        name="q"
        placeholder="What are you looking for?"
        aria-label="Search products"
        defaultValue={defaultValue}
        maxLength={100}
        // An empty search doesn't go anywhere
        required
      />
      <button className={styles.button} type="submit">
        Search
      </button>
    </Form>
  )
}

// The form with the phrase from the URL filled in (e.g. on /search?q=watch).
// Reading the URL in a Client Component needs a <Suspense> boundary around it
// (see Header): until the URL is known, the empty form is shown.
export function SearchBar() {
  const query = useSearchParams().get('q') ?? ''

  // key: a new phrase in the URL (e.g. after the back button) resets the field
  return <SearchForm key={query} defaultValue={query} />
}
