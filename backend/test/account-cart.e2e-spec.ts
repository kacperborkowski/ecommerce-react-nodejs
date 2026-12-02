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
const AUREL_WATCH_ULTRA = 18; // stock 4

// Accounts and orders made here, deleted in afterAll
const TEST_ACCOUNT_DOMAIN = '@cart-test.example';
const ORDER_EMAIL = 'e2e-account-cart@example.com';
const PASSWORD = 'correct horse battery';

type Agent = ReturnType<typeof request.agent>;

// Runs against the database from .env (needs migrations and seed applied)
describe('Cart of a signed-in user (e2e)', () => {
  let app: INestApplication<App>;
  let db: DatabaseService;
  let savedStock: { id: number; stock: number }[];

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    setupApp(app);
    await app.init();

    db = app.get(DatabaseService);
    savedStock = await db.query(
      'SELECT id, stock FROM products WHERE id = ANY($1)',
      [[NORDIA_X5, VOLTIX_BEAT_GO, AUREL_WATCH_ULTRA]],
    );
  });

  afterAll(async () => {
    for (const { id, stock } of savedStock) {
      await db.query('UPDATE products SET stock = $2 WHERE id = $1', [
        id,
        stock,
      ]);
    }
    await db.query('DELETE FROM orders WHERE email = $1', [ORDER_EMAIL]);
    // Their carts and sessions go with them (ON DELETE CASCADE)
    await db.query('DELETE FROM users WHERE email LIKE $1', [
      `%${TEST_ACCOUNT_DOMAIN}`,
    ]);
    await app.close();
  });

  // An agent keeps cookies between requests, like a browser
  const newBrowser = () => request.agent(app.getHttpServer());
  const newEmail = () => `user-${randomUUID()}${TEST_ACCOUNT_DOMAIN}`;

  const register = (browser: Agent, email = newEmail()) =>
    browser
      .post('/api/auth/register')
      .send({
        email,
        password: PASSWORD,
        firstName: 'Jan',
        lastName: 'Kowalski',
      })
      .expect(201);

  const login = (browser: Agent, email: string) =>
    browser
      .post('/api/auth/login')
      .send({ email, password: PASSWORD })
      .expect(200);

  const add = (browser: Agent, productId: number, quantity = 1) =>
    browser.post('/api/cart/items').send({ productId, quantity }).expect(201);

  // { productId: quantity } of the browser's current cart
  const cartOf = async (browser: Agent) => {
    const response = await browser.get('/api/cart').expect(200);
    const items = response.body.items as {
      productId: number;
      quantity: number;
    }[];
    return Object.fromEntries(
      items.map((item) => [item.productId, item.quantity]),
    );
  };

  it("keeps a signed-in user's cart in the account, not in a cookie", async () => {
    const email = newEmail();
    const laptop = newBrowser();
    await register(laptop, email);

    const response = await add(laptop, NORDIA_X5, 2);
    expect(response.headers['set-cookie']).toBeUndefined();

    // The same account on another device sees the same cart
    const phone = newBrowser();
    await login(phone, email);
    expect(await cartOf(phone)).toEqual({ [NORDIA_X5]: 2 });
  });

  it('moves the guest cart into the account after signing up', async () => {
    const browser = newBrowser();
    await add(browser, VOLTIX_BEAT_GO, 2);
    await register(browser);

    // The first cart request merges the carts and drops the guest cookie
    const response = await browser.get('/api/cart').expect(200);
    expect(response.body).toMatchObject({
      items: [{ productId: VOLTIX_BEAT_GO, quantity: 2 }],
      totalQuantity: 2,
    });
    expect(String(response.headers['set-cookie'])).toMatch(/^cartId=;/);
  });

  it("merges the guest cart with the account's cart, within the stock", async () => {
    const email = newEmail();
    const firstDevice = newBrowser();
    await register(firstDevice, email);
    await add(firstDevice, NORDIA_X5);
    await add(firstDevice, AUREL_WATCH_ULTRA, 3);

    // A guest on another device, then signing in there
    const secondDevice = newBrowser();
    await add(secondDevice, AUREL_WATCH_ULTRA, 3);
    await add(secondDevice, VOLTIX_BEAT_GO);
    await login(secondDevice, email);

    expect(await cartOf(secondDevice)).toEqual({
      [NORDIA_X5]: 1,
      // 3 + 3, but only 4 in stock
      [AUREL_WATCH_ULTRA]: 4,
      [VOLTIX_BEAT_GO]: 1,
    });
    // The guest cart is gone: one cart left, the account's
    expect(await cartOf(firstDevice)).toEqual(await cartOf(secondDevice));
  });

  it("hides the account's cart after logging out", async () => {
    const browser = newBrowser();
    await register(browser);
    await add(browser, NORDIA_X5);
    const [cart] = await db.query<{ id: string }>(
      `SELECT c.id FROM carts c JOIN cart_items ci ON ci.cart_id = c.id
       WHERE c.user_id IS NOT NULL
       ORDER BY c.created_at DESC LIMIT 1`,
    );

    await browser.post('/api/auth/logout').expect(204);
    expect(await cartOf(browser)).toEqual({});

    // Even a cookie with the account cart's id doesn't open it for a guest
    await request(app.getHttpServer())
      .get('/api/cart')
      .set('Cookie', `cartId=${cart.id}`)
      .expect(200)
      .expect({ items: [], totalQuantity: 0, subtotal: 0 });
  });

  it("turns the account's cart into the order", async () => {
    const browser = newBrowser();
    await register(browser);
    await add(browser, VOLTIX_BEAT_GO, 2);

    const response = await browser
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

    expect(response.body.items).toMatchObject([
      { productId: VOLTIX_BEAT_GO, quantity: 2 },
    ]);
    expect(await cartOf(browser)).toEqual({});
  });
});
