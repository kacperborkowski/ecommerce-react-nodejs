import type { Metadata } from 'next'
import { Suspense } from 'react'
import { getFacets, getProducts } from '@/modules/catalog/api/catalog.server'
import { SearchView } from '@/modules/catalog/components/SearchView'
import { parseFilters, toProductsQuery, toURLSearchParams } from '@/modules/catalog/lib/filters'
import styles from './page.module.css'

// The tab title follows the search phrase: "Search results for “watch” – Shop"
export async function generateMetadata({ searchParams }: PageProps<'/search'>): Promise<Metadata> {
  const { q } = parseFilters(toURLSearchParams(await searchParams))
  return { title: q ? `Search results for “${q}”` : 'All products' }
}

export default function SearchPage({ searchParams }: PageProps<'/search'>) {
  return (
    <div className={`container ${styles.page}`}>
      {/* The results depend on the URL, so they're loaded per request and
          stream in behind this fallback */}
      <Suspense fallback={<p className={styles.status}>Searching…</p>}>
        <SearchResults searchParams={searchParams} />
      </Suspense>
    </div>
  )
}

async function SearchResults({ searchParams }: Pick<PageProps<'/search'>, 'searchParams'>) {
  const filters = parseFilters(toURLSearchParams(await searchParams))
  const query = toProductsQuery(filters)

  // Both requests at the same time. A failure doesn't break the page: the
  // view shows an error for the results, and the panel works without counts.
  const [products, facets] = await Promise.all([
    getProducts(query).catch(() => null),
    getFacets(query).catch(() => null),
  ])

  return <SearchView filters={filters} products={products} facets={facets} />
}
