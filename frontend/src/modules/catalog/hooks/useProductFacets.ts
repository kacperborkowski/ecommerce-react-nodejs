import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { getProductFacets } from '../api/getProductFacets'
import type { ProductsQuery } from '../types'

export function useProductFacets({
  sort: _sort,
  page: _page,
  pageSize: _pageSize,
  ...filters
}: ProductsQuery = {}) {
  return useQuery({
    // Sorting and paging don't change the counts, so they're left out of the
    // key and the request: moving to page 2 doesn't reload the filters panel
    queryKey: ['productFacets', filters],
    queryFn: () => getProductFacets(filters),
    // Keep the old counts on screen while new ones load, so the panel doesn't jump
    placeholderData: keepPreviousData,
  })
}
