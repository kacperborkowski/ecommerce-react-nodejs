import { cache } from 'react'
import { ApiError } from '@/shared/api/client'
import { serverGet } from '@/shared/api/server'
import type { Product, ProductFacets, ProductPage, ProductsQuery } from '../types'

// Product data for Server Components. Public data, the same for everyone.

export function getProducts(query: ProductsQuery): Promise<ProductPage> {
  return serverGet<ProductPage>('/products', query)
}

// Sorting and paging don't change the counts, so they're left out
export function getFacets({
  sort: _sort,
  page: _page,
  pageSize: _pageSize,
  ...filters
}: ProductsQuery): Promise<ProductFacets> {
  return serverGet<ProductFacets>('/products/facets', filters)
}

// The product, or null if there's no product with this slug.
//
// React's cache(): the product page calls this twice for one request (for the
// page title in generateMetadata and for the page itself), but the backend is
// asked only once. The memory is per request, so nothing is shared between users.
export const getProduct = cache(async (slug: string): Promise<Product | null> => {
  try {
    return await serverGet<Product>(`/products/${encodeURIComponent(slug)}`)
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) {
      return null
    }
    throw error
  }
})
