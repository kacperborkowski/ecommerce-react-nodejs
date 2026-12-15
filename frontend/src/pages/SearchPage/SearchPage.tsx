import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import {
  FiltersPanel,
  hasActiveFilters,
  ProductGrid,
  SortSelect,
  toProductsQuery,
  useProductFacets,
  useProductFilters,
  useProducts,
} from '@/modules/catalog'
import { pluralize } from '@/shared/lib/pluralize'
import { Pagination } from '@/shared/ui/Pagination'
import styles from './SearchPage.module.css'

export function SearchPage() {
  const { filters, updateFilters, clearFilters, pageLink } = useProductFilters()
  const { q: query, page } = filters
  const productsQuery = toProductsQuery(filters)
  const { data, isPending, isError } = useProducts(productsQuery)
  const products = data?.items
  // Counts for the filters panel. If they fail to load, the panel still works without them.
  const { data: facets } = useProductFacets(productsQuery)
  // On small screens the filters are hidden behind a button
  const [filtersOpen, setFiltersOpen] = useState(false)
  const filtersActive = hasActiveFilters(filters)

  // After moving to another page, go back to the top, where the heading,
  // the number of products and the new list start. Skipped on the first
  // render, so opening the page doesn't jump.
  const previousPage = useRef(page)
  useEffect(() => {
    if (previousPage.current !== page) {
      window.scrollTo({ top: 0 })
      previousPage.current = page
    }
  }, [page])

  return (
    <div className={`container ${styles.page}`}>
      <header className={styles.header}>
        <div className={styles.heading}>
          <h1 className={styles.title}>
            {query ? `Search results for “${query}”` : 'All products'}
          </h1>
          {data && (
            // All matching products, not only the ones on this page
            <p className={styles.count}>{pluralize(data.total, 'product', 'products')}</p>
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
              facets={facets}
              onChange={updateFilters}
              onClear={clearFilters}
            />
          </div>
        </aside>

        <section className={styles.results} aria-label="Products">
          {isPending && <p className={styles.status}>Searching…</p>}
          {isError && (
            <p className={styles.status} role="alert">
              Could not load search results. Please try again later.
            </p>
          )}
          {/* A page past the end, e.g. an old link: products exist, just not here */}
          {data && data.items.length === 0 && data.total > 0 && (
            <p className={styles.status}>
              This page doesn't exist. <Link to={pageLink(1)}>Go to the first page</Link>
            </p>
          )}
          {data?.total === 0 && (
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
          {products && products.length > 0 && (
            <>
              <ProductGrid products={products} />
              <Pagination page={page} totalPages={data.totalPages} linkTo={pageLink} />
            </>
          )}
        </section>
      </div>
    </div>
  )
}
