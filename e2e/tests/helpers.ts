import type { Page } from '@playwright/test'

// Next.js keeps up to 3 recently visited pages in the document, hidden with
// display: none, so going back is instant and form drafts survive. People and
// screen readers don't see them, but a plain getByLabel() still finds their
// fields. These helpers only look at what's visible on the current page.
// (getByRole() already skips hidden elements.)

export function field(page: Page, label: string) {
  return page.getByLabel(label).filter({ visible: true })
}

// Next.js also adds an empty role="alert" element that announces page changes
// to screen readers, so look for the alert with the message
export function alertWith(page: Page, text: string) {
  return page.getByRole('alert').filter({ hasText: text })
}

export function visibleText(page: Page, text: string, options?: { exact?: boolean }) {
  return page.getByText(text, options).filter({ visible: true })
}
