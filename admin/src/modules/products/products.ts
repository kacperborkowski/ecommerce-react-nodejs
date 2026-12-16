import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { apiGet, apiPatch, apiPost } from '@/shared/api/client'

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

export type NewProduct = Pick<
  Product,
  'name' | 'brand' | 'category' | 'description' | 'price' | 'stock'
>

// The same list as in the shop and the backend
export const PRODUCT_CATEGORIES = ['smartphones', 'laptops', 'headphones', 'smartwatches'] as const

// Checked again by the server, which also looks at the file's content
export const IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp']
export const MAX_IMAGE_SIZE = 2 * 1024 * 1024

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

export function useProduct(id: number) {
  return useQuery({
    queryKey: ['adminProduct', id],
    queryFn: () => apiGet<Product>(`/admin/products/${id}`),
  })
}

// After any change, the server answers with the whole product: show it in the
// edit form straight away, and reload the lists in the background
function useSaveProduct() {
  const queryClient = useQueryClient()
  return (product: Product) => {
    queryClient.setQueryData(['adminProduct', product.id], product)
    void queryClient.invalidateQueries({ queryKey: [PRODUCTS_KEY] })
  }
}

export function useCreateProduct() {
  const saveProduct = useSaveProduct()
  return useMutation({
    mutationFn: (product: NewProduct) => apiPost<Product>('/admin/products', product),
    onSuccess: saveProduct,
  })
}

export function useEditProduct() {
  const saveProduct = useSaveProduct()
  return useMutation({
    mutationFn: ({ id, changes }: { id: number; changes: ProductChanges }) =>
      apiPatch<Product>(`/admin/products/${id}`, changes),
    onSuccess: saveProduct,
  })
}

export function useUploadImage() {
  const saveProduct = useSaveProduct()
  return useMutation({
    mutationFn: ({ id, file }: { id: number; file: File }) => {
      // The same as a <form> with <input type="file" name="image">
      const form = new FormData()
      form.append('image', file)
      return apiPost<Product>(`/admin/products/${id}/image`, form)
    },
    onSuccess: saveProduct,
  })
}
