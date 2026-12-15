import { randomUUID } from 'node:crypto';
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from './../src/app.module.js';
import { setupApp } from './../src/app.setup.js';
import { DatabaseService } from './../src/database/database.service.js';

// Product ids from the seed (db/seeds/products.sql)
const NORDIA_X5 = 3;
const VOLTIX_BEAT_GO = 13;

// Accounts and orders made here, deleted in afterAll
const TEST_ACCOUNT_DOMAIN = '@admin-test.example';
const ORDER_EMAIL = 'e2e-admin@example.com';
const PASSWORD = 'correct horse battery';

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
});
