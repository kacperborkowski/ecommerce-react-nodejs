import { readdir, rm } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import pg from 'pg'

const UPLOADS_DIR = fileURLToPath(
  new URL('../../backend/public/images/uploads/', import.meta.url),
)

// Puts the catalog back as the tests found it: deletes the products they
// added in the admin panel (their addresses start with "playwright-", see
// TEST_PRODUCT_PREFIX) with their uploaded images, and shows again any product
// a test hid. Called right after the admin tests, so the other tests see the
// usual 20 products, and once more in global-teardown.ts, just in case.
export async function deleteTestProducts() {
  process.loadEnvFile(fileURLToPath(new URL('../../backend/.env', import.meta.url)))
  const client = new pg.Client({ connectionString: process.env.DATABASE_URL })
  await client.connect()
  try {
    // Nobody ordered them, so nothing else points to them
    await client.query("DELETE FROM products WHERE slug LIKE 'playwright-%'")
    await client.query('UPDATE products SET is_active = true WHERE NOT is_active')
  } finally {
    await client.end()
  }

  const files = await readdir(UPLOADS_DIR).catch(() => [])
  for (const file of files.filter((name) => name.startsWith('playwright-'))) {
    await rm(`${UPLOADS_DIR}${file}`)
  }
}
