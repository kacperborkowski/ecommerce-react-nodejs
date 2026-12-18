import { randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import { readdir, rm } from 'node:fs/promises';
import path from 'node:path';
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from './../src/app.module.js';
import { setupApp } from './../src/app.setup.js';
import { UPLOADS_DIR } from './../src/app.paths.js';
import { DatabaseService } from './../src/database/database.service.js';

// Product ids from the seed (db/seeds/products.sql)
const NORDIA_X5 = 3;
const VOLTIX_BEAT_GO = 13;

// Accounts and orders made here, deleted in afterAll
const TEST_ACCOUNT_DOMAIN = '@admin-test.example';
const ORDER_EMAIL = 'e2e-admin@example.com';
const PASSWORD = 'correct horse battery';
// Products created here have names starting with this, so their addresses
// (slugs) start with "e2e-admin-" and afterAll can find them
const TEST_PRODUCT_PREFIX = 'E2E Admin';

// The smallest valid PNG (1×1 pixel), and the same picture as JPEG and WebP
// starts: enough for the server to recognise the format
const PNG_1X1 = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
);
const JPEG_START = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0x10, 0x4a, 0x46]);

type Agent = ReturnType<typeof request.agent>;

// Runs against the database from .env (needs migrations and seed applied)
describe('Admin API (e2e)', () => {
  let app: INestApplication<App>;
  let db: DatabaseService;
  let savedProducts: Record<string, unknown>[];
  let admin: Agent;
  let customer: Agent;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    setupApp(app);
    await app.init();

    db = app.get(DatabaseService);
    savedProducts = await db.query(
      'SELECT id, name, description, price, stock FROM products WHERE id = ANY($1)',
      [[NORDIA_X5, VOLTIX_BEAT_GO]],
    );

    customer = await signUp();
    admin = await signUp();
    // The same as `npm run admin:grant`: only the database can make an admin
    const me = await admin.get('/api/auth/me');
    await db.query("UPDATE users SET role = 'admin' WHERE id = $1", [
      me.body.user.id,
    ]);
  });

  afterAll(async () => {
    for (const p of savedProducts) {
      await db.query(
        `UPDATE products SET name = $2, description = $3, price = $4, stock = $5
         WHERE id = $1`,
        [p.id, p.name, p.description, p.price, p.stock],
      );
    }
    await db.query('DELETE FROM orders WHERE email = $1', [ORDER_EMAIL]);
    await db.query("DELETE FROM products WHERE slug LIKE 'e2e-admin-%'");
    // Images uploaded for those products
    if (existsSync(UPLOADS_DIR)) {
      for (const file of await readdir(UPLOADS_DIR)) {
        if (file.startsWith('e2e-admin-')) {
          await rm(path.join(UPLOADS_DIR, file));
        }
      }
    }
    await db.query('DELETE FROM users WHERE email LIKE $1', [
      `%${TEST_ACCOUNT_DOMAIN}`,
    ]);
    await app.close();
  });

  async function signUp(): Promise<Agent> {
    const browser = request.agent(app.getHttpServer());
    await browser
      .post('/api/auth/register')
      .send({
        email: `user-${randomUUID()}${TEST_ACCOUNT_DOMAIN}`,
        password: PASSWORD,
        firstName: 'Jan',
        lastName: 'Kowalski',
      })
      .expect(201);
    return browser;
  }

  // A customer's order of `quantity` Voltix Beat Go; returns its id
  async function placeOrder(quantity = 1): Promise<string> {
    await customer
      .post('/api/cart/items')
      .send({ productId: VOLTIX_BEAT_GO, quantity })
      .expect(201);
    const response = await customer
      .post('/api/orders')
      .send({
        idempotencyKey: randomUUID(),
        customer: {
          email: ORDER_EMAIL,
          firstName: 'Jan',
          lastName: 'Kowalski',
          phone: '+48 600 100 200',
        },
        address: { street: 'Prosta 1', postalCode: '00-950', city: 'Warszawa' },
        deliveryMethod: 'pickup',
        paymentMethod: 'card',
      })
      .expect(201);
    return response.body.id as string;
  }

  const stockOf = async (productId: number) => {
    const [row] = await db.query<{ stock: number }>(
      'SELECT stock FROM products WHERE id = $1',
      [productId],
    );
    return row.stock;
  };

  describe('access', () => {
    it('returns the role with the signed-in user', async () => {
      expect((await customer.get('/api/auth/me')).body.user.role).toBe(
        'customer',
      );
      expect((await admin.get('/api/auth/me')).body.user.role).toBe('admin');
    });

    it('asks guests to sign in (401)', async () => {
      const server = request(app.getHttpServer());
      await server.get('/api/admin/orders').expect(401);
      await server
        .patch(`/api/admin/products/${NORDIA_X5}`)
        .send({ stock: 1 })
        .expect(401);
    });

    it('refuses customers (403)', async () => {
      const response = await customer.get('/api/admin/orders').expect(403);
      expect(response.body.message).toBe('Admins only');
      await customer
        .patch(`/api/admin/products/${NORDIA_X5}`)
        .send({ stock: 1 })
        .expect(403);
    });

    it('does not let anyone become an admin through registration', async () => {
      await request(app.getHttpServer())
        .post('/api/auth/register')
        .send({
          email: `sneaky-${randomUUID()}${TEST_ACCOUNT_DOMAIN}`,
          password: PASSWORD,
          firstName: 'Jan',
          lastName: 'Kowalski',
          role: 'admin',
        })
        .expect(400);
    });
  });

  describe('orders', () => {
    it('lists all orders, newest first, with a status filter', async () => {
      const older = await placeOrder();
      const newer = await placeOrder(2);

      const response = await admin
        .get('/api/admin/orders?status=placed&pageSize=100')
        .expect(200);
      const ids = (response.body.items as { id: string }[]).map((o) => o.id);

      expect(ids.indexOf(newer)).toBeLessThan(ids.indexOf(older));
      expect(response.body.items[ids.indexOf(newer)]).toMatchObject({
        id: newer,
        status: 'placed',
        email: ORDER_EMAIL,
        customerName: 'Jan Kowalski',
        userId: expect.any(Number),
        totalQuantity: 2,
      });
      expect(response.body).toMatchObject({ page: 1, pageSize: 100 });
    });

    it('moves an order through paid and shipped', async () => {
      const id = await placeOrder();

      const paid = await admin
        .patch(`/api/admin/orders/${id}`)
        .send({ status: 'paid' })
        .expect(200);
      expect(paid.body).toMatchObject({ id, status: 'paid' });

      await admin
        .patch(`/api/admin/orders/${id}`)
        .send({ status: 'shipped' })
        .expect(200);

      // The customer sees the new status in their history
      const history = await customer.get('/api/orders').expect(200);
      expect(
        history.body.find((o: { id: string }) => o.id === id),
      ).toMatchObject({ status: 'shipped' });
    });

    it('refuses changes that skip or undo a step', async () => {
      const id = await placeOrder();

      const skip = await admin
        .patch(`/api/admin/orders/${id}`)
        .send({ status: 'shipped' })
        .expect(409);
      expect(skip.body.message).toBe(
        "A placed order can't be changed to shipped",
      );

      await admin
        .patch(`/api/admin/orders/${id}`)
        .send({ status: 'cancelled' })
        .expect(200);
      await admin
        .patch(`/api/admin/orders/${id}`)
        .send({ status: 'placed' })
        .expect(409);
    });

    it('accepts the status the order already has, changing nothing', async () => {
      const id = await placeOrder();
      await admin
        .patch(`/api/admin/orders/${id}`)
        .send({ status: 'placed' })
        .expect(200);
    });

    it('puts the pieces back in stock when an order is cancelled, once', async () => {
      const stockBefore = await stockOf(VOLTIX_BEAT_GO);
      const id = await placeOrder(3);
      expect(await stockOf(VOLTIX_BEAT_GO)).toBe(stockBefore - 3);

      await admin
        .patch(`/api/admin/orders/${id}`)
        .send({ status: 'cancelled' })
        .expect(200);
      // Cancelling again changes nothing, so the stock comes back only once
      await admin
        .patch(`/api/admin/orders/${id}`)
        .send({ status: 'cancelled' })
        .expect(200);

      expect(await stockOf(VOLTIX_BEAT_GO)).toBe(stockBefore);
    });

    it('returns 404 for an unknown order and 400 for invalid input', async () => {
      await admin
        .patch(`/api/admin/orders/${randomUUID()}`)
        .send({ status: 'paid' })
        .expect(404);
      await admin.get(`/api/admin/orders/${randomUUID()}`).expect(404);
      await admin
        .patch(`/api/admin/orders/${randomUUID()}`)
        .send({ status: 'lost' })
        .expect(400);
      await admin.get('/api/admin/orders?status=lost').expect(400);
    });
  });

  describe('products', () => {
    it('changes price and stock, and the shop shows them right away', async () => {
      const response = await admin
        .patch(`/api/admin/products/${NORDIA_X5}`)
        .send({ price: 179900, stock: 7 })
        .expect(200);
      expect(response.body).toMatchObject({
        id: NORDIA_X5,
        price: 179900,
        stock: 7,
      });

      const shop = await request(app.getHttpServer())
        .get('/api/products/nordia-x5')
        .expect(200);
      expect(shop.body).toMatchObject({ price: 179900, stock: 7 });
    });

    it('changes only the fields that were sent, trimming texts', async () => {
      const response = await admin
        .patch(`/api/admin/products/${NORDIA_X5}`)
        .send({ name: '  Nordia X5 (2026)  ' })
        .expect(200);

      expect(response.body).toMatchObject({
        name: 'Nordia X5 (2026)',
        slug: 'nordia-x5',
        brand: 'Nordia',
      });
    });

    it('rejects invalid changes', async () => {
      for (const body of [
        {},
        { price: -1 },
        { price: 10.5 },
        { stock: '5' },
        { name: '   ' },
        { slug: 'new-slug' },
      ]) {
        await admin
          .patch(`/api/admin/products/${NORDIA_X5}`)
          .send(body)
          .expect(400);
      }
    });

    it('returns 404 for an unknown product', async () => {
      await admin
        .patch('/api/admin/products/99999')
        .send({ stock: 1 })
        .expect(404);
    });
  });
  describe('creating products and images', () => {
    const newProduct = (overrides: Record<string, unknown> = {}) => ({
      name: `${TEST_PRODUCT_PREFIX} ${randomUUID().slice(0, 8)} Żółty`,
      brand: 'Voltix',
      category: 'headphones',
      description: 'Made in a test.',
      price: 19900,
      stock: 5,
      ...overrides,
    });

    it('creates a product with an address made from its name', async () => {
      const body = newProduct();
      const response = await admin
        .post('/api/admin/products')
        .send(body)
        .expect(201);

      expect(response.body).toMatchObject({
        id: expect.any(Number),
        name: body.name,
        slug: expect.stringMatching(/^e2e-admin-[0-9a-f]{8}-zolty$/),
        price: 19900,
        stock: 5,
        imageUrl: null,
      });

      // The shop sells it right away
      await request(app.getHttpServer())
        .get(`/api/products/${response.body.slug}`)
        .expect(200);
    });

    it('refuses a second product with the same address', async () => {
      const body = newProduct();
      await admin.post('/api/admin/products').send(body).expect(201);

      const response = await admin
        .post('/api/admin/products')
        .send({ ...body, name: body.name.toUpperCase() })
        .expect(409);
      expect(response.body.message).toContain('already exists');
    });

    it('validates the new product', async () => {
      for (const body of [
        newProduct({ category: 'fridges' }),
        newProduct({ price: -1 }),
        newProduct({ name: '   ' }),
        newProduct({ name: '!!!' }),
        newProduct({ slug: 'my-own-slug' }),
        { name: 'Only a name' },
      ]) {
        await admin.post('/api/admin/products').send(body).expect(400);
      }
    });

    it('returns one product for editing', async () => {
      const response = await admin
        .get(`/api/admin/products/${NORDIA_X5}`)
        .expect(200);
      expect(response.body).toMatchObject({ id: NORDIA_X5, slug: 'nordia-x5' });

      await admin.get('/api/admin/products/99999').expect(404);
      await customer.get(`/api/admin/products/${NORDIA_X5}`).expect(403);
    });

    it('uploads an image, serves it, and replaces it with the next one', async () => {
      const created = await admin
        .post('/api/admin/products')
        .send(newProduct())
        .expect(201);
      const id = created.body.id as number;

      const first = await admin
        .post(`/api/admin/products/${id}/image`)
        // The file name says .gif: the server goes by the content, a PNG
        .attach('image', PNG_1X1, 'photo.gif')
        .expect(201);
      expect(first.body.imageUrl).toMatch(
        new RegExp(`^/images/uploads/${created.body.slug}-[0-9a-f]{12}\\.png$`),
      );

      const served = await request(app.getHttpServer())
        .get(first.body.imageUrl)
        .expect(200);
      expect(served.headers['content-type']).toBe('image/png');
      expect(served.headers['x-content-type-options']).toBe('nosniff');

      // A new image takes its place, and the old file is deleted
      const second = await admin
        .post(`/api/admin/products/${id}/image`)
        .attach('image', JPEG_START, 'photo.jpg')
        .expect(201);
      expect(second.body.imageUrl).toMatch(/\.jpg$/);
      expect(
        existsSync(path.join(UPLOADS_DIR, path.basename(first.body.imageUrl))),
      ).toBe(false);
      await request(app.getHttpServer()).get(first.body.imageUrl).expect(404);
    });

    it('refuses files that are not PNG, JPEG or WebP, including SVG', async () => {
      const svg = Buffer.from(
        '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>',
      );
      const response = await admin
        .post(`/api/admin/products/${NORDIA_X5}/image`)
        .attach('image', svg, {
          filename: 'image.png',
          contentType: 'image/png',
        })
        .expect(400);
      expect(response.body.message).toBe('Upload a PNG, JPEG or WebP image');

      // Nothing changed for the product
      const product = await admin.get(`/api/admin/products/${NORDIA_X5}`);
      expect(product.body.imageUrl).toBe('/images/products/nordia-x5.svg');
    });

    it('refuses images over 2 MB, a missing file, and customers', async () => {
      const big = Buffer.concat([PNG_1X1, Buffer.alloc(2 * 1024 * 1024)]);
      await admin
        .post(`/api/admin/products/${NORDIA_X5}/image`)
        .attach('image', big, 'big.png')
        .expect(413);

      await admin.post(`/api/admin/products/${NORDIA_X5}/image`).expect(400);

      await customer
        .post(`/api/admin/products/${NORDIA_X5}/image`)
        .attach('image', PNG_1X1, 'photo.png')
        .expect(403);
    });
  });
  describe('hiding products', () => {
    const shop = () => request(app.getHttpServer());
    const hide = (productId: number, isActive = false) =>
      admin
        .patch(`/api/admin/products/${productId}`)
        .send({ isActive })
        .expect(200);

    // Every test starts with all products visible again
    afterEach(async () => {
      await db.query('UPDATE products SET is_active = true');
    });

    it('removes a hidden product from the shop, but not from the admin panel', async () => {
      // Earlier tests in this file add products, so compare with "before"
      const totalBefore = (await shop().get('/api/products')).body.total;
      const facetsBefore = await shop().get('/api/products/facets?q=nordia');
      const nordiaBefore = facetsBefore.body.brands.find(
        (brand: { value: string }) => brand.value === 'Nordia',
      ).count;

      const hidden = await hide(NORDIA_X5);
      expect(hidden.body).toMatchObject({ id: NORDIA_X5, isActive: false });

      await shop().get('/api/products/nordia-x5').expect(404);
      const list = await shop().get('/api/products?pageSize=48').expect(200);
      expect(list.body.total).toBe(totalBefore - 1);
      expect(
        list.body.items.some((p: { id: number }) => p.id === NORDIA_X5),
      ).toBe(false);

      const facets = await shop().get('/api/products/facets?q=nordia');
      const nordia = facets.body.brands.find(
        (brand: { value: string }) => brand.value === 'Nordia',
      ).count;
      expect(nordia).toBe(nordiaBefore - 1);

      // The admin panel still lists it, marked as hidden
      const adminList = await admin
        .get('/api/admin/products?q=nordia x5')
        .expect(200);
      expect(adminList.body.items).toMatchObject([
        { id: NORDIA_X5, isActive: false },
      ]);
      await customer.get('/api/admin/products').expect(403);
    });

    it('shows it again when switched back on', async () => {
      await hide(NORDIA_X5);
      await hide(NORDIA_X5, true);

      const product = await shop().get('/api/products/nordia-x5').expect(200);
      expect(product.body.isActive).toBe(true);
    });

    it("can't be added to a cart", async () => {
      await hide(NORDIA_X5);
      await request
        .agent(app.getHttpServer())
        .post('/api/cart/items')
        .send({ productId: NORDIA_X5 })
        .expect(404);
    });

    it('stays in a cart it was already in, but blocks the order until removed', async () => {
      const shopper = request.agent(app.getHttpServer());
      await shopper
        .post('/api/cart/items')
        .send({ productId: NORDIA_X5 })
        .expect(201);
      await shopper
        .post('/api/cart/items')
        .send({ productId: VOLTIX_BEAT_GO })
        .expect(201);
      await hide(NORDIA_X5);

      // Still listed, marked unavailable, and left out of the totals
      const cart = await shopper.get('/api/cart').expect(200);
      expect(cart.body.items).toMatchObject([
        { productId: NORDIA_X5, available: false },
        { productId: VOLTIX_BEAT_GO, available: true },
      ]);
      expect(cart.body.totalQuantity).toBe(1);
      expect(cart.body.subtotal).toBe(cart.body.items[1].lineTotal);

      await shopper
        .patch(`/api/cart/items/${NORDIA_X5}`)
        .send({ quantity: 2 })
        .expect(409);

      const order = await shopper
        .post('/api/orders')
        .send({
          idempotencyKey: randomUUID(),
          customer: {
            email: ORDER_EMAIL,
            firstName: 'Jan',
            lastName: 'Kowalski',
            phone: '+48 600 100 200',
          },
          address: {
            street: 'Prosta 1',
            postalCode: '00-950',
            city: 'Warszawa',
          },
          deliveryMethod: 'pickup',
          paymentMethod: 'card',
        })
        .expect(409);
      // (an earlier test renamed it to "Nordia X5 (2026)")
      expect(order.body.message).toMatch(
        /^No longer available: Nordia X5.*\. Please remove it from your cart\.$/,
      );

      // Removing it is always possible
      await shopper.delete(`/api/cart/items/${NORDIA_X5}`).expect(200);
    });

    it('accepts only true or false', async () => {
      await admin
        .patch(`/api/admin/products/${NORDIA_X5}`)
        .send({ isActive: 'no' })
        .expect(400);
    });
  });
});
