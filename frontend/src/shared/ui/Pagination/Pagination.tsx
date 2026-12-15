import { Link, type To } from 'react-router'
import styles from './Pagination.module.css'

type PaginationProps = {
  page: number
  totalPages: number
  // Where the link to a page goes. The page decides how pages live in the URL.
  linkTo: (page: number) => To
}

type PageItem = number | 'gap'

// Which page numbers to show: always the first and the last, the current one
// and its neighbours, and "…" for the rest, e.g. 1 … 4 5 6 … 10
function pageItems(page: number, totalPages: number): PageItem[] {
  const pages = new Set([1, totalPages, page - 1, page, page + 1])
  const sorted = [...pages].filter((p) => p >= 1 && p <= totalPages).sort((a, b) => a - b)

  const items: PageItem[] = []
  for (const p of sorted) {
    const previous = items.at(-1)
    if (typeof previous === 'number' && p - previous === 2) {
      // Only one page missing: show it instead of "…", which would be as wide
      items.push(previous + 1)
    } else if (typeof previous === 'number' && p - previous > 2) {
      items.push('gap')
    }
    items.push(p)
  }
  return items
}

// Page links under a list. Renders nothing when everything fits on one page.
export function Pagination({ page, totalPages, linkTo }: PaginationProps) {
  if (totalPages <= 1) {
    return null
  }

  return (
    <nav className={styles.pagination} aria-label="Pages">
      {page > 1 ? (
        <Link to={linkTo(page - 1)} className={styles.step} rel="prev">
          ‹ Previous
        </Link>
      ) : (
        // Not a link on the first page, but kept in place so the layout doesn't jump
        <span className={`${styles.step} ${styles.disabled}`} aria-hidden="true">
          ‹ Previous
        </span>
      )}

      <ul className={styles.pages}>
        {pageItems(page, totalPages).map((item, index) =>
          item === 'gap' ? (
            <li key={`gap-${index}`} className={styles.gap} aria-hidden="true">
              …
            </li>
          ) : (
            <li key={item}>
              <Link
                to={linkTo(item)}
                className={styles.page}
                // Screen readers say "Page 3, current page"
                aria-label={`Page ${item}`}
                aria-current={item === page ? 'page' : undefined}
              >
                {item}
              </Link>
            </li>
          ),
        )}
      </ul>

      {page < totalPages ? (
        <Link to={linkTo(page + 1)} className={styles.step} rel="next">
          Next ›
        </Link>
      ) : (
        <span className={`${styles.step} ${styles.disabled}`} aria-hidden="true">
          Next ›
        </span>
      )}
    </nav>
  )
}
