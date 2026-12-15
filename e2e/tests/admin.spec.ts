import { randomUUID } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { expect, test, type APIRequestContext } from '@playwright/test'
import pg from 'pg'
import { TEST_ACCOUNT_DOMAIN, TEST_EMAIL } from './test-data'

const ADMIN_URL = 'http://localhost:5180'
const PASSWORD = 'correct horse battery'

// Only the database can make an admin (like `npm run admin:grant`)
async function grantAdmin(email: string) {
  process.loadEnvFile(fileURLToPath(new URL('../../backend/.env', import.meta.url)))
  const client = new pg.Client({ connectionString: process.env.DATABASE_URL })
  await client.connect()
  try {
    await client.query("UPDATE users SET role = 'admin' WHERE email = $1", [email])
  } finally {
    await client.end()
  }
}

async function register(request: APIRequestContext, email: string) {
  const response = await request.post('/api/auth/register', {
    data: { email, password: PASSWORD, firstName: 'Ola', lastName: 'Admin' },
  })
  expect(response.ok()).toBe(true)
}

// A customer (in a browser context of its own) places an order; returns its number
async function placeOrderAsCustomer(request: APIRequestContext): Promise<string> {
  await register(request, `buyer-${randomUUID()}${TEST_ACCOUNT_DOMAIN}`)
  await request.post('/api/cart/items', { data: { productId: 13, quantity: 2 } })
  const response = await request.post('/api/orders', {
    data: {
      idempotencyKey: randomUUID(),
      // TEST_EMAIL: the teardown deletes the order and gives its stock back
      customer: { email: TEST_EMAIL, firstName: 'Jan', lastName: 'Kowalski', phone: '600100200' },
      address: { street: 'Prosta 1', postalCode: '00-950', city: 'Warszawa' },
      deliveryMethod: 'courier',
      paymentMethod: 'card',
    },
  })
  expect(response.status()).toBe(201)
  const { id } = (await response.json()) as { id: string }
  return id.slice(0, 8).toUpperCase()
}

test('an admin signs in and moves an order to paid and shipped', async ({ page, browser }) => {
  const customer = await browser.newContext({ baseURL: 'http://localhost:5173' })
  const orderNumber = await placeOrderAsCustomer(customer.request)

  // The admin account: signed up like everyone, then granted the role
  const email = `admin-${randomUUID()}${TEST_ACCOUNT_DOMAIN}`
  await register(page.request, email)
  await page.request.post('/api/auth/logout')
  await grantAdmin(email)

  // Without signing in, the panel sends you to the sign-in form
  await page.goto(`${ADMIN_URL}/orders`)
  await expect(page).toHaveURL(`${ADMIN_URL}/login`)
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password').fill(PASSWORD)
  await page.getByRole('button', { name: 'Sign in' }).click()

  // The newest order is at the top of the list
  await expect(page.getByRole('heading', { name: 'Orders' })).toBeVisible()
  await page.getByLabel('Status').selectOption('Placed')
  await page.getByRole('link', { name: orderNumber }).click()

  await expect(page.getByRole('heading', { name: `Order ${orderNumber}` })).toBeVisible()
  await expect(page.getByText('Voltix Beat Go')).toBeVisible()

  await page.getByRole('button', { name: 'Mark as paid' }).click()
  await page.getByRole('button', { name: 'Mark as shipped' }).click()
  await expect(page.getByText("Shipped orders can't be changed anymore.")).toBeVisible()

  // The customer sees the new status in their order history
  const history = await customer.request.get('/api/orders')
  const orders = (await history.json()) as { status: string }[]
  expect(orders[0].status).toBe('shipped')
  await customer.close()
})

test('an admin changes stock, and a customer is not let in', async ({ page, browser }) => {
  const email = `admin-${randomUUID()}${TEST_ACCOUNT_DOMAIN}`
  await register(page.request, email)
  await grantAdmin(email)

  // Aurel Fold 2 is out of stock in the seed
  await page.goto(`${ADMIN_URL}/products?q=fold`)
  await expect(page.getByText('Out of stock')).toBeVisible()

  const stock = page.getByLabel('Stock of Aurel Fold 2')
  await stock.fill('3')
  await page.getByRole('button', { name: 'Save Aurel Fold 2' }).click()
  await expect(page.getByRole('status')).toHaveText('Saved')
  await expect(page.getByText('Out of stock')).toBeHidden()

  // The shop sells it again
  const product = await page.request.get('/api/products/aurel-fold-2')
  expect(((await product.json()) as { stock: number }).stock).toBe(3)

  // Put the seed value back
  await stock.fill('0')
  await page.getByRole('button', { name: 'Save Aurel Fold 2' }).click()
  await expect(page.getByText('Out of stock')).toBeVisible()

  // A customer signed in to the shop gets no access
  const customer = await browser.newContext()
  const customerPage = await customer.newPage()
  await register(customerPage.request, `buyer-${randomUUID()}${TEST_ACCOUNT_DOMAIN}`)
  await customerPage.goto(`${ADMIN_URL}/orders`)
  await expect(customerPage.getByRole('heading', { name: 'Admins only' })).toBeVisible()
  await customer.close()
})
