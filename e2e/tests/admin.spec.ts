import { randomUUID } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { expect, test, type APIRequestContext } from '@playwright/test'
import pg from 'pg'
import { TEST_ACCOUNT_DOMAIN, TEST_EMAIL, TEST_PRODUCT_PREFIX } from './test-data'
import { deleteTestProducts } from './test-products'

const ADMIN_URL = 'http://localhost:5180'
const PASSWORD = 'correct horse battery'

// Products added here are deleted before the next test file starts, so the
// shop tests see the usual catalog (e.g. "20 products")
test.afterAll(deleteTestProducts)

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

// The smallest valid PNG: a 1×1 pixel
const PNG_1X1 = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
)

test('an admin adds a product with an image, and the shop sells it', async ({ page }) => {
  const email = `admin-${randomUUID()}${TEST_ACCOUNT_DOMAIN}`
  await register(page.request, email)
  await grantAdmin(email)

  await page.goto(`${ADMIN_URL}/products`)
  await page.getByRole('link', { name: 'Add product' }).click()

  // Mistakes show next to the fields before anything is sent
  await page.getByRole('button', { name: 'Add product' }).click()
  await expect(page.getByText('Enter a name')).toBeVisible()

  const name = `${TEST_PRODUCT_PREFIX} ${randomUUID().slice(0, 8)} Słuchawki`
  await page.getByLabel('Name').fill(name)
  await page.getByLabel('Brand').fill('Pixon')
  await page.getByLabel('Category').selectOption('headphones')
  // A comma works too, as Polish keyboards write it
  await page.getByLabel('Price (PLN)').fill('249,9')
  await page.getByLabel('Stock').fill('7')
  await page.getByLabel('Description').fill('Added by a Playwright test.')
  await page.getByRole('button', { name: 'Add product' }).click()

  // The product's own page, where the image is added
  await expect(page.getByRole('heading', { level: 1, name })).toBeVisible()
  await expect(page.getByLabel('Price (PLN)')).toHaveValue('249.90')

  await page.getByLabel('Choose an image').setInputFiles({
    name: 'photo.png',
    mimeType: 'image/png',
    buffer: PNG_1X1,
  })
  await expect(page.getByRole('img', { name: /Preview of the new image/ })).toBeVisible()
  await page.getByRole('button', { name: 'Upload image' }).click()
  await expect(page.getByText('Image uploaded')).toBeVisible()

  // The shop sells it, with the image, at an address made from the name
  const shopLink = page.getByRole('link', { name: /View in the shop/ })
  const productUrl = await shopLink.getAttribute('href')
  expect(productUrl).toMatch(/\/product\/playwright-[0-9a-f]{8}-sluchawki$/)

  await page.goto(productUrl!)
  await expect(page.getByRole('heading', { level: 1, name })).toBeVisible()
  await expect(page.getByText('PLN 249.90')).toBeVisible()
  await expect(page.getByRole('img', { name })).toHaveAttribute(
    'src',
    /^\/images\/uploads\/playwright-.+\.png$/,
  )
})

test("a product the admin hides stays in a customer's cart, but can't be ordered", async ({
  page,
  browser,
}) => {
  // A customer (in a browser of their own) has Nordia X5 in the cart
  const customer = await browser.newContext({ baseURL: 'http://localhost:5173' })
  const customerPage = await customer.newPage()
  await customerPage.request.post('/api/cart/items', { data: { productId: 3 } })

  const email = `admin-${randomUUID()}${TEST_ACCOUNT_DOMAIN}`
  await register(page.request, email)
  await grantAdmin(email)

  // The admin hides it
  await page.goto(`${ADMIN_URL}/products/3`)
  const visible = page.getByRole('switch', { name: 'Visible in the shop' })
  await expect(visible).toBeChecked()
  await visible.click()
  await expect(visible).not.toBeChecked()
  await expect(page.getByText('Hidden in the shop')).toBeVisible()

  // The customer sees why it can't be bought, and can't go to checkout
  await customerPage.goto('/cart')
  await expect(customerPage.getByText('No longer available. Remove it to continue.')).toBeVisible()
  await expect(customerPage.getByRole('link', { name: 'Proceed to checkout' })).toBeHidden()
  await customerPage.goto('/product/nordia-x5')
  await expect(customerPage.getByRole('heading', { name: 'Product not found' })).toBeVisible()

  // Shown again: the cart works as before
  await visible.click()
  await expect(visible).toBeChecked()
  await customerPage.goto('/cart')
  await expect(customerPage.getByRole('link', { name: 'Proceed to checkout' })).toBeVisible()
  await customer.close()
})
