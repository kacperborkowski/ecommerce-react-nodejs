import {
  PRODUCT_CATEGORIES,
  PRODUCT_SORTS,
  type ProductCategory,
  type ProductSort,
  type ProductsQuery,
} from '../types'

// Search filters as they live in the URL, e.g.
// /search?q=watch&category=smartwatches&brand=Voltix&brand=Aurel&minPrice=1000&sort=price_asc&page=2
// Prices are in whole PLN, because people read and share these links.
//
// Plain functions without hooks, so the server (to load the results) and the
// browser (to change the URL) use exactly the same rules.
export type ProductFilters = {
  q: string
  category?: ProductCategory
  brand: string[]
  minPrice?: number
  maxPrice?: number
  sort?: ProductSort
  // The page of results, from 1. Not in the URL for page 1.
  page: number
}

// The URL can be edited by hand, so unknown values are ignored instead of
// being sent to the API (which would answer with 400)
function oneOf<T extends string>(allowed: readonly T[], value: string | null): T | undefined {
  return allowed.find((item) => item === value)
}

function parsePrice(value: string | null): number | undefined {
  if (!value) return undefined
  const price = Number(value)
  return Number.isFinite(price) && price >= 0 ? price : undefined
}

// A whole number from 1, anything else means the first page
function parsePage(value: string | null): number {
  const page = Number(value)
  return Number.isInteger(page) && page >= 1 ? page : 1
}

export function parseFilters(searchParams: URLSearchParams): ProductFilters {
  return {
    q: searchParams.get('q')?.trim() ?? '',
    category: oneOf(PRODUCT_CATEGORIES, searchParams.get('category')),
    brand: searchParams.getAll('brand'),
    minPrice: parsePrice(searchParams.get('minPrice')),
    maxPrice: parsePrice(searchParams.get('maxPrice')),
    sort: oneOf(PRODUCT_SORTS, searchParams.get('sort')),
    page: parsePage(searchParams.get('page')),
  }
}

// What a page gets as `searchParams` ({ brand: ['A', 'B'], q: 'watch' })
// turned into URLSearchParams, so parseFilters can read it
export function toURLSearchParams(
  params: Record<string, string | string[] | undefined>,
): URLSearchParams {
  const searchParams = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    for (const item of Array.isArray(value) ? value : [value]) {
      if (item !== undefined) searchParams.append(key, item)
    }
  }
  return searchParams
}

// The address of the search page for these filters, e.g. "/search?q=watch&page=2"
export function searchHref(filters: ProductFilters): string {
  const searchParams = new URLSearchParams()

  if (filters.q) searchParams.set('q', filters.q)
  if (filters.category) searchParams.set('category', filters.category)
  for (const brand of filters.brand) searchParams.append('brand', brand)
  if (filters.minPrice !== undefined) searchParams.set('minPrice', String(filters.minPrice))
  if (filters.maxPrice !== undefined) searchParams.set('maxPrice', String(filters.maxPrice))
  if (filters.sort) searchParams.set('sort', filters.sort)
  // Page 1 is the default, so its links stay short: /search?q=watch
  if (filters.page > 1) searchParams.set('page', String(filters.page))

  const search = searchParams.toString()
  return search ? `/search?${search}` : '/search'
}

// True when any filter is set (the search phrase and sorting don't count)
export function hasActiveFilters(filters: ProductFilters): boolean {
  return Boolean(
    filters.category ||
      filters.brand.length ||
      filters.minPrice !== undefined ||
      filters.maxPrice !== undefined,
  )
}

const toGrosze = (pln: number | undefined) =>
  pln === undefined ? undefined : Math.round(pln * 100)

// Converts URL filters into API params (the API expects prices in grosze)
export function toProductsQuery(filters: ProductFilters): ProductsQuery {
  return {
    ...filters,
    minPrice: toGrosze(filters.minPrice),
    maxPrice: toGrosze(filters.maxPrice),
    page: filters.page > 1 ? filters.page : undefined,
  }
}
