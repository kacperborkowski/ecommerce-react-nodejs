import { NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { DatabaseService } from '../database/database.service.js';
import { ProductsService } from './products.service.js';

// Unit tests check the SQL the service builds, using a fake DatabaseService.
// The real search results are tested against the database in test/app.e2e-spec.ts.
describe('ProductsService', () => {
  let service: ProductsService;
  const query = vi.fn();

  beforeEach(async () => {
    // findAll also asks for the total count, so that query needs a row
    query
      .mockReset()
      .mockImplementation((sql: string) =>
        Promise.resolve(sql.includes('count(*)') ? [{ total: 0 }] : []),
      );

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ProductsService,
        { provide: DatabaseService, useValue: { query } },
      ],
    }).compile();

    service = module.get<ProductsService>(ProductsService);
  });

  const lastCall = () => {
    const [sql, params] = query.mock.lastCall as [string, unknown[]];
    return { sql: sql.replace(/\s+/g, ' '), params };
  };

  // findAll sends 2 queries in parallel; find one by a piece of its SQL
  const callFor = (fragment: string) => {
    const calls = query.mock.calls as [string, unknown[]][];
    const call = calls.find(([sql]) => sql.includes(fragment));
    if (!call) throw new Error(`No query containing "${fragment}"`);
    return { sql: call[0].replace(/\s+/g, ' '), params: call[1] };
  };
  const productsQuery = () => callFor('LIMIT');
  const countQuery = () => callFor('count(*)');

  it('returns one page of rows with the totals', async () => {
    const rows = [{ id: 1, name: 'Voltix Nova 12' }];
    query.mockImplementation((sql: string) =>
      Promise.resolve(sql.includes('count(*)') ? [{ total: 25 }] : rows),
    );

    await expect(service.findAll()).resolves.toEqual({
      items: rows,
      total: 25,
      page: 1,
      pageSize: 12,
      totalPages: 3,
    });
  });

  describe('pagination', () => {
    it('shows the first 12 products by default', async () => {
      await service.findAll();

      expect(productsQuery().sql).toContain('LIMIT $1 OFFSET $2');
      expect(productsQuery().params).toEqual([12, 0]);
    });

    it('skips the products of the earlier pages', async () => {
      await service.findAll({ page: 3, pageSize: 5 });

      expect(productsQuery().params).toEqual([5, 10]);
    });

    it('numbers LIMIT and OFFSET after the filter parameters', async () => {
      await service.findAll({ category: 'laptops', page: 2 });

      expect(productsQuery().sql).toContain(
        'WHERE is_active AND category = $1 ORDER BY id LIMIT $2 OFFSET $3',
      );
      expect(productsQuery().params).toEqual(['laptops', 12, 12]);
    });

    it('counts all matching products with the same filters, without paging', async () => {
      await service.findAll({ category: 'laptops', page: 2 });

      expect(countQuery().sql).toContain('WHERE is_active AND category = $1');
      expect(countQuery().sql).not.toContain('LIMIT');
      expect(countQuery().params).toEqual(['laptops']);
    });

    it('reports one page when nothing matches', async () => {
      await expect(service.findAll({ q: 'nothing' })).resolves.toMatchObject({
        items: [],
        total: 0,
        totalPages: 1,
      });
    });
  });

  it('selects only visible products for an empty query', async () => {
    await service.findAll({ q: '   ' });

    expect(productsQuery().sql).toContain('WHERE is_active ORDER BY');
    expect(countQuery().params).toEqual([]);
  });

  it('adds one ILIKE condition per word', async () => {
    await service.findAll({ q: ' nova  pro ' });

    expect(productsQuery().sql).toContain(
      'WHERE is_active AND name ILIKE $1 AND name ILIKE $2',
    );
    expect(countQuery().params).toEqual(['%nova%', '%pro%']);
  });

  it('passes user input only as parameters, never inside the SQL', async () => {
    await service.findAll({ q: "'; DROP TABLE products; --" });

    expect(productsQuery().sql).not.toContain('DROP TABLE');
    expect(countQuery().params).toEqual([
      "%';%",
      '%DROP%',
      '%TABLE%',
      '%products;%',
      '%--%',
    ]);
  });

  it('escapes LIKE wildcards in the search phrase', async () => {
    await service.findAll({ q: '100%_off' });

    expect(countQuery().params).toEqual(['%100\\%\\_off%']);
  });

  it('combines all filters with AND, numbering parameters in order', async () => {
    await service.findAll({
      q: 'watch',
      category: 'smartwatches',
      brand: ['Voltix', 'Aurel'],
      minPrice: 100000,
      maxPrice: 200000,
    });

    expect(productsQuery().sql).toContain(
      'WHERE is_active AND name ILIKE $1 AND category = $2 AND brand = ANY($3)' +
        ' AND price >= $4 AND price <= $5',
    );
    expect(countQuery().params).toEqual([
      '%watch%',
      'smartwatches',
      ['Voltix', 'Aurel'],
      100000,
      200000,
    ]);
  });

  it('accepts a price limit of 0', async () => {
    await service.findAll({ maxPrice: 0 });

    expect(productsQuery().sql).toContain('WHERE is_active AND price <= $1');
    expect(countQuery().params).toEqual([0]);
  });

  describe('hidden products', () => {
    it('are left out of the shop, including the facet counts', async () => {
      await service.getFacets({ brand: ['Voltix'] });

      for (const fragment of [
        'GROUP BY brand',
        'GROUP BY category',
        'min(price)',
      ]) {
        expect(callFor(fragment).sql).toContain('WHERE is_active');
      }
    });

    it('are listed for the admin panel', async () => {
      await service.findAll({ category: 'laptops' }, { includeHidden: true });

      expect(productsQuery().sql).toContain(
        'WHERE category = $1 ORDER BY id LIMIT $2 OFFSET $3',
      );
      // is_active is still selected (as isActive), just not a condition
      expect(productsQuery().sql).not.toMatch(/WHERE.*is_active/);
    });
  });

  describe('sorting', () => {
    it('uses the default catalog order without sort', async () => {
      await service.findAll();

      expect(productsQuery().sql).toContain('ORDER BY id LIMIT');
    });

    it.each([
      ['price_asc', 'ORDER BY price ASC, id'],
      ['price_desc', 'ORDER BY price DESC, id'],
      ['name_asc', 'ORDER BY name ASC, id'],
    ] as const)('maps sort=%s to %s', async (sort, orderBy) => {
      await service.findAll({ sort });

      expect(productsQuery().sql).toContain(`${orderBy} LIMIT`);
    });
  });

  describe('getFacets', () => {
    // getFacets sends 3 queries; callFor finds the one by a piece of its SQL
    beforeEach(() => {
      query.mockImplementation((sql: string) =>
        Promise.resolve(sql.includes('min(price)') ? [{ min: 1, max: 2 }] : []),
      );
    });

    it('ignores the brand filter when counting brands', async () => {
      await service.getFacets({ category: 'smartwatches', brand: ['Voltix'] });

      const brands = callFor('GROUP BY brand');
      expect(brands.sql).toContain(
        'WHERE is_active AND category = $1 GROUP BY brand',
      );
      expect(brands.params).toEqual(['smartwatches']);
    });

    it('ignores the category filter when counting categories', async () => {
      await service.getFacets({ category: 'smartwatches', brand: ['Voltix'] });

      const categories = callFor('GROUP BY category');
      expect(categories.sql).toContain(
        'WHERE is_active AND brand = ANY($1) GROUP BY category',
      );
      expect(categories.params).toEqual([['Voltix']]);
    });

    it('ignores the price filters when computing the price range', async () => {
      const facets = await service.getFacets({ q: 'nova', minPrice: 100 });

      const price = callFor('min(price)');
      expect(price.sql).toContain('WHERE is_active AND name ILIKE $1');
      expect(price.params).toEqual(['%nova%']);
      expect(facets.price).toEqual({ min: 1, max: 2 });
    });
  });

  describe('findBySlug', () => {
    it('looks the product up by slug passed as a parameter', async () => {
      const product = { id: 1, slug: 'voltix-nova-12' };
      query.mockResolvedValue([product]);

      await expect(service.findBySlug('voltix-nova-12')).resolves.toBe(product);
      expect(lastCall().sql).toContain('WHERE slug = $1 AND is_active');
      expect(lastCall().params).toEqual(['voltix-nova-12']);
    });

    it('throws NotFoundException when no product matches', async () => {
      await expect(service.findBySlug('missing')).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });
});
