'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useRef, useTransition } from 'react'
import { searchHref, type ProductFilters } from '../lib/filters'

type FilterChanges =
  | Partial<ProductFilters>
  | ((current: ProductFilters) => Partial<ProductFilters>)

// Changing a filter only changes the URL. Next.js then renders the search
// page again on the server with the new filters and sends the result over.
//
// startTransition keeps the current results on screen until the new ones
// arrive, and isPending tells the page to dim them in the meantime.
export function useFilterNavigation(filters: ProductFilters) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()

  // The newest filters, including a change whose page hasn't arrived yet.
  // Without it, two quick clicks would both start from the same old filters
  // and the second one would undo the first.
  const latestFilters = useRef(filters)
  useEffect(() => {
    latestFilters.current = filters
  }, [filters])

  const updateFilters = (changes: FilterChanges) => {
    const current = latestFilters.current
    const resolved = typeof changes === 'function' ? changes(current) : changes
    // A new filter or sort order gives a different list, so start again from
    // page 1. Page 5 of the old list may not even exist in the new one.
    const next = { ...current, page: 1, ...resolved }

    latestFilters.current = next
    startTransition(() => {
      // scroll: false keeps the filters where the user is looking
      router.push(searchHref(next), { scroll: false })
    })
  }

  // Keeps the search phrase and sorting, removes everything else
  const clearFilters = () => {
    updateFilters(({ q, sort }) => ({
      q,
      sort,
      category: undefined,
      brand: [],
      minPrice: undefined,
      maxPrice: undefined,
    }))
  }

  return { updateFilters, clearFilters, isPending }
}
