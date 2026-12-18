// Single source of truth: used for the type and for validating ?category=
export const PRODUCT_CATEGORIES = [
  'smartphones',
  'laptops',
  'headphones',
  'smartwatches',
] as const;

export type ProductCategory = (typeof PRODUCT_CATEGORIES)[number];

// Allowed values of ?sort=
export const PRODUCT_SORTS = ['price_asc', 'price_desc', 'name_asc'] as const;

export type ProductSort = (typeof PRODUCT_SORTS)[number];

export class Product {
  id!: number;
  slug!: string;
  name!: string;
  brand!: string;
  category!: ProductCategory;
  description!: string;
  // Price in grosze (1 PLN = 100 grosze) to avoid floating point rounding errors
  price!: number;
  stock!: number;
  // e.g. /images/products/voltix-nova-12.svg, or null when there's no image
  imageUrl!: string | null;
  // false when hidden in the admin panel; the shop only gets visible products
  isActive!: boolean;
}

// One option in the filters panel, e.g. { value: 'Voltix', count: 6 }
export class FacetValue {
  value!: string;
  count!: number;
}

// Cheapest and most expensive matching product, null when nothing matches
export class PriceRange {
  min!: number | null;
  max!: number | null;
}

// Response of GET /api/products/facets
export class ProductFacets {
  categories!: FacetValue[];
  brands!: FacetValue[];
  price!: PriceRange;
}

export const DEFAULT_PAGE_SIZE = 12;
export const MAX_PAGE_SIZE = 48;

// Response of GET /api/products: one page of products, plus what the page
// numbers need. total counts every product matching the filters.
export class ProductPage {
  items!: Product[];
  total!: number;
  page!: number;
  pageSize!: number;
  totalPages!: number;
}
