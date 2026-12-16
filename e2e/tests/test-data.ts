// Orders placed by the tests use this email, so global-teardown.ts can find
// and undo them
export const TEST_EMAIL = 'playwright@example.com'

// Accounts created by the tests use emails in this domain, so
// global-teardown.ts can delete them
export const TEST_ACCOUNT_DOMAIN = '@playwright-accounts.example'

// Products added in the admin panel by the tests have names starting with
// this, so their addresses (slugs) start with "playwright-" and
// global-teardown.ts can delete them and their uploaded images
export const TEST_PRODUCT_PREFIX = 'Playwright'
