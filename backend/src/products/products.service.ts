import { Injectable, NotFoundException } from '@nestjs/common';
import { DatabaseService } from '../database/database.service.js';
import { SearchProductsDto } from './dto/search-products.dto.js';
import {
  DEFAULT_PAGE_SIZE,
  FacetValue,
  Product,
  ProductFacets,
  ProductPage,
  ProductSort,
} from './product.interface.js';

// Columns returned to the API. Shared by all queries, so every endpoint
// returns products in the same shape.
// image_url AS "imageUrl": the column is snake_case in SQL, the API uses camelCase
export const PRODUCT_COLUMNS =
  'id, slug, name, brand, category, description, price, stock, image_url AS "imageUrl", is_active AS "isActive"';

// The filtering part of the query string as a plain object type (the DTO is a
// class used for validation). Plain objects are safe to copy with { ...filters }.
type ProductFilters = Pick<
  SearchProductsDto,
  'q' | 'category' | 'brand' | 'minPrice' | 'maxPrice'
>;

// The shop shows only visible products; the admin panel lists all of them.
// A separate argument, not a query parameter: only our own code can set it.
type Visibility = { includeHidden?: boolean };

// ORDER BY can't use $1 parameters (they only work for values, not column
// names), so each allowed sort maps to a fixed piece of SQL written by us.
// `id` at the end keeps the order stable when two products have equal prices.
const ORDER_BY: Record<ProductSort | 'default', string> = {
  default: 'id',
  price_asc: 'price ASC, id',
  price_desc: 'price DESC, id',
  name_asc: 'name ASC, id',
};

@Injectable()
export class ProductsService {
  constructor(private readonly db: DatabaseService) {}

  async findAll(
    filters: SearchProductsDto = {},
    visibility: Visibility = {},
  ): Promise<ProductPage> {
    const { where, params } = this.buildWhere(filters, visibility);
    const orderBy = ORDER_BY[filters.sort ?? 'default'];
    const page = filters.page ?? 1;
    const pageSize = filters.pageSize ?? DEFAULT_PAGE_SIZE;

    // LIMIT: at most this many rows. OFFSET: skip this many first, e.g. page 3
    // with 12 per page skips 24. The ORDER BY must be stable (it ends with
    // id), otherwise a product could show up on two pages or on none.
    const limit = `$${params.length + 1}`;
    const offset = `$${params.length + 2}`;

    // Two queries in parallel: one page of products, and how many products
    // match in total (for "Page 2 of 5")
    const [items, [{ total }]] = await Promise.all([
      this.db.query<Product>(
        `SELECT ${PRODUCT_COLUMNS}
         FROM products
         ${where}
         ORDER BY ${orderBy}
         LIMIT ${limit} OFFSET ${offset}`,
        [...params, pageSize, (page - 1) * pageSize],
      ),
      this.db.query<{ total: number }>(
        `SELECT count(*)::int AS total FROM products ${where}`,
        params,
      ),
    ]);

    return {
      items,
      total,
      page,
      pageSize,
      // At least 1, so "Page 1 of 1" also works with no results
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    };
  }

  // Facets tell the filters panel which options exist and how many products
  // each one has, e.g. "Voltix (6)".
  //
  // Each facet ignores its own filter: brand counts use every filter except
  // brand. Otherwise, after checking "Voltix", every other brand would show 0
  // and you couldn't add a second brand. Shops call this "disjunctive facets".
  async getFacets(filters: ProductFilters = {}): Promise<ProductFacets> {
    // The three queries don't depend on each other, so they run in parallel
    const [categories, brands, [price]] = await Promise.all([
      this.countBy('category', { ...filters, category: undefined }),
      this.countBy('brand', { ...filters, brand: undefined }),
      this.priceRange({ ...filters, minPrice: undefined, maxPrice: undefined }),
    ]);

    return { categories, brands, price };
  }

  // GROUP BY puts rows with the same value into one group, and count(*)
  // counts the rows in each group. count(*) is a bigint, which pg returns as
  // a string, so ::int turns it into a normal number.
  private countBy(
    column: 'category' | 'brand',
    filters: ProductFilters,
  ): Promise<FacetValue[]> {
    const { where, params } = this.buildWhere(filters);

    return this.db.query<FacetValue>(
      `SELECT ${column} AS value, count(*)::int AS count
       FROM products
       ${where}
       GROUP BY ${column}
       ORDER BY ${column}`,
      params,
    );
  }

  // min() and max() return null when no product matches
  private priceRange(filters: ProductFilters) {
    const { where, params } = this.buildWhere(filters);

    return this.db.query<ProductFacets['price']>(
      `SELECT min(price) AS min, max(price) AS max
       FROM products
       ${where}`,
      params,
    );
  }

  private buildWhere(
    filters: ProductFilters,
    { includeHidden = false }: Visibility = {},
  ): {
    where: string;
    params: unknown[];
  } {
    const { conditions, params } = this.buildFilters(filters);
    // Hidden products (switched off in the admin panel) aren't in the shop
    if (!includeHidden) {
      conditions.unshift('is_active');
    }
    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

    return { where, params };
  }

  // Turns the filters into SQL conditions joined with AND. User input never
  // goes into the SQL text: each value is added to `params` and referenced
  // by its number ($1, $2, ...).
  private buildFilters({
    q,
    category,
    brand,
    minPrice,
    maxPrice,
  }: ProductFilters): { conditions: string[]; params: unknown[] } {
    const conditions: string[] = [];
    const params: unknown[] = [];

    // Adds the value to params and returns its placeholder, e.g. "$3"
    const param = (value: unknown): string => {
      params.push(value);
      return `$${params.length}`;
    };

    // One condition per word, so "nova pro" matches "Voltix Nova 12 Pro"
    for (const word of this.toSearchWords(q)) {
      const pattern = `%${this.escapeLikePattern(word)}%`;
      conditions.push(`name ILIKE ${param(pattern)}`);
    }

    if (category) {
      conditions.push(`category = ${param(category)}`);
    }

    // brand = ANY($1) checks if the brand is one of the values in the array,
    // like brand IN ('Voltix', 'Aurel')
    if (brand?.length) {
      conditions.push(`brand = ANY(${param(brand)})`);
    }

    if (minPrice !== undefined) {
      conditions.push(`price >= ${param(minPrice)}`);
    }

    if (maxPrice !== undefined) {
      conditions.push(`price <= ${param(maxPrice)}`);
    }

    return { conditions, params };
  }

  async findBySlug(slug: string): Promise<Product> {
    const [product] = await this.db.query<Product>(
      `SELECT ${PRODUCT_COLUMNS}
       FROM products
       WHERE slug = $1 AND is_active`,
      [slug],
    );

    // Nest turns this exception into a 404 Not Found response. A hidden
    // product looks the same as one that doesn't exist.
    if (!product) {
      throw new NotFoundException(`Product "${slug}" not found`);
    }

    return product;
  }

  private toSearchWords(query = ''): string[] {
    return query.trim().split(/\s+/).filter(Boolean);
  }

  // In LIKE patterns % and _ are wildcards. Escape them, so searching for "100%"
  // looks for the "%" character instead of matching every product.
  private escapeLikePattern(value: string): string {
    return value.replace(/[\\%_]/g, '\\$&');
  }
}
