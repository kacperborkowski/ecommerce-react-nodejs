'use client'

import Link from 'next/link'
import { useState } from 'react'
import { pluralize } from '@/shared/lib/pluralize'
import { Pagination } from '@/shared/ui/Pagination'
import { useFilterNavigation } from '../hooks/useFilterNavigation'
import { hasActiveFilters, searchHref, type ProductFilters } from '../lib/filters'
import type { ProductFacets, ProductPage } from '../types'
import { FiltersPanel } from './FiltersPanel'
import { ProductGrid } from './ProductGrid'
import { SortSelect } from './SortSelect'
import styles from './SearchView.module.css'

type SearchViewProps = {
  filters: ProductFilters
  // Loaded on the server. null when the backend couldn't be reached.
  products: ProductPage | null
  // Without counts, the filters panel still works (null on error)
  facets: ProductFacets | null
}

// The search page with everything the user can click. The data comes ready
// from the server; this component only changes the URL (filters, sorting),
// and the server sends back the new results.
export function SearchView({ filters, products, facets }: SearchViewProps) {
  const { updateFilters, clearFilters, isPending } = useFilterNavigation(filters)
  // On small screens the filters are hidden behind a button
  const [filtersOpen, setFiltersOpen] = useState(false)
  const filtersActive = hasActiveFilters(filters)
  const { q: query, page } = filters

  return (
    <>
      <header className={styles.header}>
        <div className={styles.heading}>
          <h1 className={styles.title}>
            {query ? `Search results for “${query}”` : 'All products'}
          </h1>
          {products && (
            // All matching products, not only the ones on this page
            <p className={styles.count}>{pluralize(products.total, 'product', 'products')}</p>
          )}
        </div>
        <SortSelect value={filters.sort} onChange={(sort) => updateFilters({ sort })} />
      </header>

      <div className={styles.layout}>
        <aside className={styles.sidebar} aria-label="Filters">
          <button
            className={styles.filtersToggle}
            type="button"
            aria-expanded={filtersOpen}
            aria-controls="filters-panel"
            onClick={() => setFiltersOpen((open) => !open)}
          >
            {filtersOpen ? 'Hide filters' : 'Show filters'}
            {filtersActive && ' •'}
          </button>
          <div
            id="filters-panel"
            className={`${styles.filters} ${filtersOpen ? styles.filtersOpen : ''}`}
          >
            <FiltersPanel
              filters={filters}
              facets={facets ?? undefined}
              onChange={updateFilters}
              onClear={clearFilters}
            />
          </div>
        </aside>

        <section
          className={styles.results}
          aria-label="Products"
          // While the next results load, the old ones are dimmed
          aria-busy={isPending}
          style={{ opacity: isPending ? 0.6 : 1 }}
        >
          {!products && (
            <p className={styles.status} role="alert">
              Could not load search results. Please try again later.
            </p>
          )}

          {/* A page past the end, e.g. an old link: products exist, just not here */}
          {products && products.items.length === 0 && products.total > 0 && (
            <p className={styles.status}>
              This page doesn&apos;t exist.{' '}
              <Link href={searchHref({ ...filters, page: 1 })}>Go to the first page</Link>
            </p>
          )}

          {products?.total === 0 && (
            <div className={styles.empty}>
              <p className={styles.status}>
                {filtersActive
                  ? 'No products match the selected filters.'
                  : `No products found for “${query}”. Check the spelling or try a different phrase.`}
              </p>
              {filtersActive && (
                <button className={styles.clearButton} type="button" onClick={clearFilters}>
                  Clear filters
                </button>
              )}
            </div>
          )}

          {products && products.items.length > 0 && (
            <>
              <ProductGrid products={products.items} />
              <Pagination
                page={page}
                totalPages={products.totalPages}
                linkTo={(target) => searchHref({ ...filters, page: target })}
              />
            </>
          )}
        </section>
      </div>
    </>
  )
}
