import { randomUUID } from 'node:crypto';
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from './../src/app.module.js';
import { setupApp } from './../src/app.setup.js';
import { DatabaseService } from './../src/database/database.service.js';
import { MAX_WISHLIST_SIZE } from './../src/wishlist/wishlist.service.js';

// Product ids from the seed (db/seeds/products.sql)
const NORDIA_X5 = 3;
const VOLTIX_BEAT_GO = 13;

// Accounts made here (their wishlists go with them), deleted in afterAll
const TEST_ACCOUNT_DOMAIN = '@wishlist-test.example';

type Agent = ReturnType<typeof request.agent>;

// Runs against the database from .env (needs migrations and seed applied)
describe('Wishlist API (e2e)', () => {
  let app: INestApplication<App>;
  let db: DatabaseService;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    setupApp(app);
    await app.init();
    db = app.get(DatabaseService);
  });

  afterEach(async () => {
    await db.query('UPDATE products SET is_active = true WHERE NOT is_active');
  });

  afterAll(async () => {
    // Wishlist rows go with their users (ON DELETE CASCADE)
    await db.query('DELETE FROM users WHERE email LIKE $1', [
      `%${TEST_ACCOUNT_DOMAIN}`,
    ]);
    await app.close();
  });

  async function signedIn(): Promise<Agent> {
    const browser = request.agent(app.getHttpServer());
    await browser
      .post('/api/auth/register')
      .send({
        email: `user-${randomUUID()}${TEST_ACCOUNT_DOMAIN}`,
        password: 'correct horse battery',
        firstName: 'Jan',
        lastName: 'Kowalski',
      })
      .expect(201);
    return browser;
  }

  const ids = (body: { product: { id: number } }[]) =>
    body.map((item) => item.product.id);

  it('starts empty and is only for signed-in users', async () => {
    const user = await signedIn();
    await user.get('/api/wishlist').expect(200).expect([]);

    const guest = request(app.getHttpServer());
    await guest.get('/api/wishlist').expect(401);
    await guest.put(`/api/wishlist/${NORDIA_X5}`).expect(401);
  });

  it('adds products, newest first, with the whole product', async () => {
    const user = await signedIn();
    await user.put(`/api/wishlist/${NORDIA_X5}`).expect(200);
    const response = await user
      .put(`/api/wishlist/${VOLTIX_BEAT_GO}`)
      .expect(200);

    expect(ids(response.body)).toEqual([VOLTIX_BEAT_GO, NORDIA_X5]);
    expect(response.body[1]).toMatchObject({
      product: { id: NORDIA_X5, slug: 'nordia-x5', isActive: true },
      addedAt: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T/),
    });
  });

  it('keeps a product once, however many times it is added', async () => {
    const user = await signedIn();
    await user.put(`/api/wishlist/${NORDIA_X5}`).expect(200);
    const response = await user.put(`/api/wishlist/${NORDIA_X5}`).expect(200);

    expect(ids(response.body)).toEqual([NORDIA_X5]);
  });

  it('removes products, and removing twice is fine', async () => {
    const user = await signedIn();
    await user.put(`/api/wishlist/${NORDIA_X5}`).expect(200);

    await user.delete(`/api/wishlist/${NORDIA_X5}`).expect(200).expect([]);
    await user.delete(`/api/wishlist/${NORDIA_X5}`).expect(200).expect([]);
  });

  it("keeps each user's list separate", async () => {
    const first = await signedIn();
    const second = await signedIn();
    await first.put(`/api/wishlist/${NORDIA_X5}`).expect(200);

    await second.get('/api/wishlist').expect(200).expect([]);
  });

  it('refuses unknown and hidden products, but keeps one hidden later', async () => {
    const user = await signedIn();
    await user.put('/api/wishlist/99999').expect(404);
    await user.put('/api/wishlist/abc').expect(400);

    await user.put(`/api/wishlist/${NORDIA_X5}`).expect(200);
    await db.query('UPDATE products SET is_active = false WHERE id = $1', [
      NORDIA_X5,
    ]);

    // Already on the list: stays there, marked as hidden
    const list = await user.get('/api/wishlist').expect(200);
    expect(list.body[0].product).toMatchObject({
      id: NORDIA_X5,
      isActive: false,
    });
    // Not on the list yet: can't be added
    const other = await signedIn();
    await other.put(`/api/wishlist/${NORDIA_X5}`).expect(404);
  });

  it(`holds at most ${MAX_WISHLIST_SIZE} products`, async () => {
    const user = await signedIn();
    const me = await user.get('/api/auth/me');
    const userId = me.body.user.id as number;

    // The seed has only 20 products, so make 100 temporary ones and put them
    // straight on the list
    const filler = await db.query<{ id: number }>(
      `INSERT INTO products (slug, name, brand, category, price, stock)
       SELECT 'e2e-wishlist-' || n, 'Filler ' || n, 'Test', 'headphones', 100, 1
       FROM generate_series(1, $1) AS n
       RETURNING id`,
      [MAX_WISHLIST_SIZE],
    );
    try {
      await db.query(
        `INSERT INTO wishlist_items (user_id, product_id)
         SELECT $1, unnest($2::int[])`,
        [userId, filler.map((product) => product.id)],
      );

      const full = await user.put(`/api/wishlist/${NORDIA_X5}`).expect(409);
      expect(full.body.message).toBe(
        `Your wishlist is full (${MAX_WISHLIST_SIZE} products). Remove some to add more.`,
      );

      // A product already on the full list can still be "added" (no change)
      await user.put(`/api/wishlist/${filler[0].id}`).expect(200);

      // After removing one there's room again
      await user.delete(`/api/wishlist/${filler[0].id}`).expect(200);
      await user.put(`/api/wishlist/${NORDIA_X5}`).expect(200);
    } finally {
      await db.query('DELETE FROM wishlist_items WHERE user_id = $1', [userId]);
      await db.query("DELETE FROM products WHERE slug LIKE 'e2e-wishlist-%'");
    }
  });
});
