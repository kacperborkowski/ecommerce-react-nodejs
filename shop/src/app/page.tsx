import { Suspense } from 'react'
import { ProductCarousel } from '@/modules/catalog/components/ProductCarousel'
import type { ProductPage } from '@/modules/catalog/types'
import { serverGet } from '@/shared/api/server'
import styles from './page.module.css'

const FEATURED_PRODUCTS_COUNT = 10

// The home page. The hero is static, so it's prerendered once at build time.
// The products are loaded on the server for each request and stream into the
// same HTML response: search engines and users without JavaScript see them too.
export default function HomePage() {
  return (
    <div className={`container ${styles.page}`}>
      <section className={styles.hero} aria-label="Shop logo">
        <span className={styles.heroLogo}>Shop</span>
      </section>

      <Suspense fallback={<p className={styles.status}>Loading products…</p>}>
        <FeaturedProducts />
      </Suspense>
    </div>
  )
}

// An async Server Component: it awaits the data and renders the result.
// No useEffect, no loading state in the browser, no client-side fetch.
async function FeaturedProducts() {
  const products = await serverGet<ProductPage>('/products', {
    pageSize: FEATURED_PRODUCTS_COUNT,
  }).catch(() => null)

  if (!products) {
    return (
      <p className={styles.status} role="alert">
        Could not load products. Please try again later.
      </p>
    )
  }

  return <ProductCarousel title="Featured products" products={products.items} />
}
