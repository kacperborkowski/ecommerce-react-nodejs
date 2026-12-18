import { allValues, type QueryOf, type Schemas } from '@/shared/api/types'

// Types from the API (backend/openapi.json). Prices are in grosze.
export type Product = Schemas['Product']
export type ProductPage = Schemas['ProductPage']
// One option in the filters panel, e.g. { value: 'Voltix', count: 6 }
export type FacetValue = Schemas['FacetValue']
export type ProductFacets = Schemas['ProductFacets']
// Query string parameters of GET /api/products
export type ProductsQuery = QueryOf<'Products_findAll'>

export type ProductCategory = Product['category']
export type ProductSort = NonNullable<ProductsQuery['sort']>

// The same values as lists, for the filters and the sort menu
export const PRODUCT_CATEGORIES = allValues<ProductCategory>()([
  'smartphones',
  'laptops',
  'headphones',
  'smartwatches',
])
export const PRODUCT_SORTS = allValues<ProductSort>()(['price_asc', 'price_desc', 'name_asc'])
