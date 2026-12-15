import { useEffect, useMemo, useRef } from 'react'
import { useSearchParams, type To } from 'react-router'
import {
  PRODUCT_CATEGORIES,
  PRODUCT_SORTS,
  type ProductCategory,
  type ProductSort,
  type ProductsQuery,
} from '../types'

// Filters as they live in the URL, e.g.
// /search?q=watch&category=smartwatches&brand=Voltix&brand=Aurel&minPrice=1000&sort=price_asc&page=2
// Prices are in whole PLN, because people read and share these links.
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

function parseFilters(searchParams: URLSearchParams): ProductFilters {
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

function toSearchParams(filters: ProductFilters): URLSearchParams {
  const searchParams = new URLSearchParams()

  if (filters.q) searchParams.set('q', filters.q)
  if (filters.category) searchParams.set('category', filters.category)
  for (const brand of filters.brand) searchParams.append('brand', brand)
  if (filters.minPrice !== undefined) searchParams.set('minPrice', String(filters.minPrice))
  if (filters.maxPrice !== undefined) searchParams.set('maxPrice', String(filters.maxPrice))
  if (filters.sort) searchParams.set('sort', filters.sort)
  // Page 1 is the default, so its links stay short: /search?q=watch
  if (filters.page > 1) searchParams.set('page', String(filters.page))

  return searchParams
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

const toGrosze =(pln: number | undefined) =>
  pln === undefined ? undefined : Math.round(pln * 100)

// Converts URL filters into API params (the API expects prices in grosze)
export function toProductsQuery(filters: ProductFilters): ProductsQuery {
  return {
    ...filters,
    minPrice: toGrosze(filters.minPrice),
    maxPrice: toGrosze(filters.maxPrice),
    // Left out for page 1, so /search and /search?page=1 share one cache entry
    page: filters.page > 1 ? filters.page : undefined,
  }
}

// The URL is the single source of truth for filters: changing a filter
// changes the URL, and the page reads filters back from it. Thanks to that,
// links can be shared and the back button undoes the last change.
export function useProductFilters() {
  const [searchParams, setSearchParams] = useSearchParams()
  const filters = useMemo(() => parseFilters(searchParams), [searchParams])

  // The newest filters, including a change that the router hasn't rendered yet.
  // Without it, two quick clicks would both start from the same old URL and
  // the second one would undo the first.
  const latestFilters = useRef(filters)
  useEffect(() => {
    latestFilters.current = filters
  }, [filters])

  // Changes can be an object, or a function of the current filters
  const updateFilters = (
    changes: Partial<ProductFilters> | ((current: ProductFilters) => Partial<ProductFilters>),
  ) => {
    const current = latestFilters.current
    const resolved = typeof changes === 'function' ? changes(current) : changes
    // A new filter or sort order gives a different list, so start again from
    // page 1. Page 5 of the old list may not even exist in the new one.
    const next = { ...current, page: 1, ...resolved }

    latestFilters.current = next
    setSearchParams(toSearchParams(next))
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

  // The address of another page of the same results, for the page links.
  // Links (not buttons) can be opened in a new tab, and the back button works.
  // { search } without a pathname stays on the current page (/search).
  const pageLink = (page: number): To => {
    const search = toSearchParams({ ...filters, page }).toString()
    return { search: search ? `?${search}` : '' }
  }

  return { filters, updateFilters, clearFilters, pageLink }
}
