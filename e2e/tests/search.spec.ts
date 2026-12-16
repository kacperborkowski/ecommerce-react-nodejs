import { expect, test } from '@playwright/test'
import { field, visibleText } from './helpers'

// Elements are found by role and accessible name (like a screen reader does),
// so the test also checks that buttons, links and fields are labelled
test('search, filter by brand and sort the results', async ({ page }) => {
  await page.goto('/')

  await page.getByRole('searchbox', { name: 'Search products' }).fill('watch')
  await page.getByRole('button', { name: 'Search' }).click()

  await expect(page).toHaveURL(/\/search\?q=watch/)
  await expect(page.getByRole('heading', { name: 'Search results for “watch”' })).toBeVisible()
  await expect(visibleText(page, '3 products')).toBeVisible()

  // Facet counts: Voltix has 2 watches
  const voltix = page.getByRole('checkbox', { name: /Voltix/ })
  await expect(voltix).toHaveAccessibleName('Voltix (2)')
  // Not voltix.check(): it expects the box to be checked right after the
  // click, but here the click changes the URL and the box follows a few
  // milliseconds later. toBeChecked() waits for that.
  await voltix.click()
  await expect(voltix).toBeChecked()

  await expect(page).toHaveURL(/brand=Voltix/)
  await expect(visibleText(page, '2 products')).toBeVisible()

  const productNames = page.getByRole('heading', { level: 3 })
  await expect(productNames).toHaveText(['Voltix Watch 5', 'Voltix Watch 5 Classic'])

  await field(page, 'Sort by').selectOption({ label: 'Price: high to low' })
  await expect(productNames).toHaveText(['Voltix Watch 5 Classic', 'Voltix Watch 5'])

  // The back button undoes the last change, because filters live in the URL
  await page.goBack()
  await expect(productNames).toHaveText(['Voltix Watch 5', 'Voltix Watch 5 Classic'])
})

test('browse all products page by page', async ({ page }) => {
  await page.goto('/search')
  await expect(visibleText(page, '20 products')).toBeVisible()

  const productNames = page.getByRole('heading', { level: 3 })
  const pages = page.getByRole('navigation', { name: 'Pages' })
  await expect(productNames).toHaveCount(12)
  await expect(pages.getByRole('link', { name: 'Page 1' })).toHaveAttribute('aria-current', 'page')

  // Page 2 has the remaining 8, and its address can be shared
  await pages.getByRole('link', { name: /Next/ }).click()
  await expect(page).toHaveURL('/search?page=2')
  await expect(productNames).toHaveCount(8)
  await expect(pages.getByRole('link', { name: 'Page 2' })).toHaveAttribute('aria-current', 'page')
  await expect(visibleText(page, '20 products')).toBeVisible()

  // A new filter gives a new list, so it starts again from page 1
  await page.getByRole('radio', { name: /laptops/i }).click()
  await expect(page).toHaveURL('/search?category=laptops')
  await expect(productNames).toHaveCount(5)
  // Everything fits on one page, so there are no page links
  await expect(pages).toBeHidden()

  // The back button returns to page 2 of all products
  await page.goBack()
  await expect(page).toHaveURL('/search?page=2')
  await expect(productNames).toHaveCount(8)
})
