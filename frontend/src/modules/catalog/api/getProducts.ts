import { apiGet } from '@/shared/api/client'
import type { ProductPage, ProductsQuery } from '../types'

export function getProducts(query: ProductsQuery = {}): Promise<ProductPage> {
  return apiGet<ProductPage>('/products', query)
}
