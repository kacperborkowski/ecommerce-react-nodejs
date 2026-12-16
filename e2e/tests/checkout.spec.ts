import { randomUUID } from 'node:crypto'
import { expect, test, type Page } from '@playwright/test'
import { TEST_ACCOUNT_DOMAIN, TEST_EMAIL } from './test-data'
import { field, visibleText } from './helpers'

// Every test starts in a fresh browser context: new cookies, so a new empty cart

test('guest finds a product, adds it to the cart and places an order', async ({ page }) => {
  // Search and open the product page
  await page.goto('/')
  await page.getByRole('searchbox', { name: 'Search products' }).fill('beat go')
  await page.getByRole('button', { name: 'Search' }).click()
  await page.getByRole('link', { name: /Voltix Beat Go/ }).click()

  await expect(page.getByRole('heading', { level: 1, name: 'Voltix Beat Go' })).toBeVisible()

  // Add to cart: the header badge follows
  await page.getByRole('button', { name: 'Add to cart' }).click()
  await expect(visibleText(page, '1 in your cart')).toBeVisible()
  await page.getByRole('link', { name: 'Cart, 1 item' }).click()

  // Change the quantity in the cart
  await expect(page).toHaveURL('/cart')
  await field(page, 'Quantity of Voltix Beat Go').selectOption('2')
  await expect(page.getByRole('link', { name: 'Cart, 2 items' })).toBeVisible()
  await expect(page.getByRole('region', { name: 'Order summary' })).toContainText('PLN 598.00')

  // Checkout
  await page.getByRole('link', { name: 'Proceed to checkout' }).click()
  await fillCheckoutForm(page)
  await page.getByRole('radio', { name: /Parcel locker/ }).check()
  await page.getByRole('radio', { name: 'BLIK' }).check()

  // 2 × 299.00 + 9.99 delivery
  await expect(page.getByRole('region', { name: 'Your order' })).toContainText('PLN 607.99')

  await page.getByRole('button', { name: 'Place order' }).click()

  // Confirmation. ?placed=1 marks a fresh purchase, so the page says "Thank you"
  await expect(page).toHaveURL(/\/order\/[0-9a-f-]{36}\?placed=1$/)
  await expect(page.getByRole('heading', { name: 'Thank you, Jan!' })).toBeVisible()
  await expect(page.getByRole('region', { name: 'Order summary' })).toContainText('PLN 607.99')
  await expect(visibleText(page, 'Parcel locker')).toBeVisible()
  await expect(page.getByRole('link', { name: 'Cart, 0 items' })).toBeVisible()

  // The confirmation survives a page reload, because it comes from the API
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Thank you, Jan!' })).toBeVisible()
})

test('checkout shows validation errors and sends nothing', async ({ page }) => {
  // Fill the cart through the API. page.request shares cookies with the page.
  await page.request.post('/api/cart/items', { data: { productId: 13 } })

  let orderRequests = 0
  page.on('request', (request) => {
    if (request.url().includes('/api/orders')) orderRequests++
  })

  await page.goto('/checkout')
  await page.getByRole('button', { name: 'Place order' }).click()

  await expect(visibleText(page, 'Enter a valid email address')).toBeVisible()
  await expect(visibleText(page, 'Enter your first name')).toBeVisible()
  await expect(visibleText(page, 'Use the format 00-000')).toBeVisible()
  // The first invalid field gets focus, so keyboard users land on it
  await expect(field(page, 'Email')).toBeFocused()

  // Fixing a field removes its message right away
  await field(page, 'Email').fill(TEST_EMAIL)
  await expect(page.getByText('Enter a valid email address')).toBeHidden()

  expect(orderRequests).toBe(0)
})

test('signed-in user finds the order in their order history', async ({ page }) => {
  // Sign up and fill the cart through the API (page.request shares cookies
  // with the page), so the test focuses on the history
  await page.request.post('/api/auth/register', {
    data: {
      email: `buyer-${randomUUID()}${TEST_ACCOUNT_DOMAIN}`,
      password: 'correct horse battery',
      firstName: 'Jan',
      lastName: 'Kowalski',
    },
  })
  await page.request.post('/api/cart/items', { data: { productId: 13, quantity: 2 } })

  // No orders yet
  await page.goto('/')
  await page.getByRole('link', { name: 'Jan, your orders' }).click()
  await expect(page).toHaveURL('/account/orders')
  await expect(visibleText(page, 'You haven’t placed any orders yet.')).toBeVisible()

  // The form starts with the account's name and email
  await page.goto('/checkout')
  await expect(field(page, 'Email')).toHaveValue(/^buyer-.+@/)
  await expect(field(page, 'First name')).toHaveValue('Jan')
  await expect(field(page, 'Last name')).toHaveValue('Kowalski')

  // fillCheckoutForm also sets the test email, so the teardown finds the order
  await fillCheckoutForm(page)
  await page.getByRole('button', { name: 'Place order' }).click()
  await expect(page.getByRole('heading', { name: 'Thank you, Jan!' })).toBeVisible()

  // The history shows the new order without a page reload
  await page.getByRole('link', { name: 'Jan, your orders' }).click()
  const order = page.getByRole('listitem').filter({ hasText: /^Order / })
  await expect(order).toHaveCount(1)
  await expect(order).toContainText('Voltix Beat Go × 2')
  await expect(order).toContainText('Placed')

  // And links back to the order's page, now without the thank-you
  await order.getByRole('link', { name: /View order/ }).click()
  await expect(page).toHaveURL(/\/order\/[0-9a-f-]{36}$/)
  await expect(page.getByRole('heading', { level: 1, name: /^Order [0-9A-F]{8}$/ })).toBeVisible()
  await expect(page.getByText('Thank you')).toBeHidden()
})

async function fillCheckoutForm(page: Page) {
  await field(page, 'Email').fill(TEST_EMAIL)
  await field(page, 'First name').fill('Jan')
  await field(page, 'Last name').fill('Kowalski')
  await field(page, 'Phone').fill('+48 600 100 200')
  await field(page, 'Street and number').fill('Prosta 1')
  await field(page, 'Postal code').fill('00-950')
  await field(page, 'City').fill('Warszawa')
}
