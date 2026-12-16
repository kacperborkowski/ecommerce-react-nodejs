import { randomUUID } from 'node:crypto'
import { expect, test } from '@playwright/test'
import { TEST_ACCOUNT_DOMAIN } from './test-data'
import { alertWith, field, visibleText } from './helpers'

const PASSWORD = 'correct horse battery'

test('user registers, logs out and signs in again, returning to the same page', async ({
  page,
}) => {
  const email = `anna-${randomUUID()}${TEST_ACCOUNT_DOMAIN}`

  // Start on a search page, so we can check the return after signing in
  await page.goto('/search?q=watch')
  await page.getByRole('link', { name: 'Sign in' }).click()
  // The sign-in link carries the way back: /login?next=/search?q=watch
  await expect(page).toHaveURL(/\/login\?next=/)
  expect(new URL(page.url()).searchParams.get('next')).toBe('/search?q=watch')
  await page.getByRole('link', { name: 'Create an account' }).click()

  // Mistakes are shown next to the fields before anything is sent
  await page.getByRole('button', { name: 'Create account' }).click()
  await expect(visibleText(page, 'Enter your first name')).toBeVisible()
  await expect(visibleText(page, 'Enter a valid email address')).toBeVisible()

  await field(page, 'First name').fill('Anna')
  await field(page, 'Last name').fill('Nowak')
  await field(page, 'Email').fill(email)
  await field(page, 'Password').fill(PASSWORD)
  await page.getByRole('button', { name: 'Create account' }).click()

  // Registered and logged in, back on the search page
  await expect(page).toHaveURL('/search?q=watch')
  await expect(visibleText(page, 'Anna', { exact: true })).toBeVisible()

  // The session survives a page reload (it's in a cookie)
  await page.reload()
  await page.getByRole('button', { name: 'Log out' }).click()
  await expect(page.getByRole('link', { name: 'Sign in' })).toBeVisible()

  // A wrong password shows the server's message
  await page.getByRole('link', { name: 'Sign in' }).click()
  await field(page, 'Email').fill(email.toUpperCase())
  await field(page, 'Password').fill('wrong password')
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(alertWith(page, 'Invalid email or password')).toBeVisible()

  // The right password (email in any letter case)
  await field(page, 'Password').fill(PASSWORD)
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page).toHaveURL('/search?q=watch')
  await expect(page.getByRole('button', { name: 'Log out' })).toBeVisible()
})

test('registering with a taken email shows an error', async ({ page, request }) => {
  const email = `taken-${randomUUID()}${TEST_ACCOUNT_DOMAIN}`
  // Create the account through the API, faster than through the form
  await request.post('/api/auth/register', {
    data: { email, password: PASSWORD, firstName: 'Jan', lastName: 'Kowalski' },
  })

  await page.goto('/register')
  await field(page, 'First name').fill('Jan')
  await field(page, 'Last name').fill('Kowalski')
  await field(page, 'Email').fill(email)
  await field(page, 'Password').fill(PASSWORD)
  await page.getByRole('button', { name: 'Create account' }).click()

  await expect(alertWith(page, 'An account with this email already exists')).toBeVisible()
  await expect(page).toHaveURL('/register')
})

test('the cart moves to the account on sign-in and stays with it after logout', async ({
  page,
}) => {
  const email = `cart-${randomUUID()}${TEST_ACCOUNT_DOMAIN}`
  // The account exists, but this browser is a guest
  await page.request.post('/api/auth/register', {
    data: { email, password: PASSWORD, firstName: 'Anna', lastName: 'Nowak' },
  })
  await page.request.post('/api/auth/logout')

  // As a guest, add a product
  await page.goto('/product/voltix-beat-go')
  await page.getByRole('button', { name: 'Add to cart' }).click()
  await expect(page.getByRole('link', { name: 'Cart, 1 item' })).toBeVisible()

  // Sign in: the product is still in the cart, now the account's
  await page.getByRole('link', { name: 'Sign in' }).click()
  await field(page, 'Email').fill(email)
  await field(page, 'Password').fill(PASSWORD)
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page).toHaveURL('/product/voltix-beat-go')
  await expect(page.getByRole('link', { name: 'Cart, 1 item' })).toBeVisible()

  // Log out: the next person using this browser doesn't see the cart
  await page.getByRole('button', { name: 'Log out' }).click()
  await expect(page.getByRole('link', { name: 'Cart, 0 items' })).toBeVisible()

  // Sign in again: the cart is back
  await page.getByRole('link', { name: 'Sign in' }).click()
  await field(page, 'Email').fill(email)
  await field(page, 'Password').fill(PASSWORD)
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page.getByRole('link', { name: 'Cart, 1 item' })).toBeVisible()
})

test('after signing in, only addresses inside the shop are followed', async ({ page }) => {
  const email = `redirect-${randomUUID()}${TEST_ACCOUNT_DOMAIN}`
  await page.request.post('/api/auth/register', {
    data: { email, password: PASSWORD, firstName: 'Anna', lastName: 'Nowak' },
  })

  // Signed in, the login page sends you on to ?next= right away. A link like
  // this could come from anyone, so other sites are replaced with the home page.
  for (const next of ['//evil.example/x', '/\\evil.example', 'https://evil.example']) {
    await page.goto(`/login?next=${encodeURIComponent(next)}`)
    await expect(page).toHaveURL('/')
  }

  await page.goto(`/login?next=${encodeURIComponent('/search?q=watch')}`)
  await expect(page).toHaveURL('/search?q=watch')
})
