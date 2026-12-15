import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { apiGet, apiPatch } from '@/shared/api/client'

export type Product = {
  id: number
  slug: string
  name: string
  brand: string
  category: string
  description: string
  // In grosze
  price: number
  stock: number
  imageUrl: string | null
}

type ProductPage = {
  items: Product[]
  total: number
  page: number
  pageSize: number
  totalPages: number
}

export type ProductChanges = Partial<Pick<Product, 'name' | 'description' | 'price' | 'stock'>>

const PRODUCTS_KEY = 'adminProducts'

// The shop's own endpoint, which already has search and pages. 48 per page is
// its maximum: the whole demo catalog fits on one page.
export function useProducts(q: string, page: number) {
  return useQuery({
    queryKey: [PRODUCTS_KEY, { q, page }],
    queryFn: () => apiGet<ProductPage>('/products', { q, page, pageSize: 48 }),
    placeholderData: keepPreviousData,
  })
}

export function useUpdateProduct() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, changes }: { id: number; changes: ProductChanges }) =>
      apiPatch<Product>(`/admin/products/${id}`, changes),
    onSuccess: (updated) => {
      // Put the saved product into every cached list right away, so the row
      // doesn't flash its old values while the list reloads
      queryClient.setQueriesData<ProductPage>({ queryKey: [PRODUCTS_KEY] }, (page) =>
        page && {
          ...page,
          items: page.items.map((item) => (item.id === updated.id ? updated : item)),
        },
      )
      void queryClient.invalidateQueries({ queryKey: [PRODUCTS_KEY] })
    },
  })
}
