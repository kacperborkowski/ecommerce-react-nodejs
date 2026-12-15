import { ProductCarousel, useProducts } from '@/modules/catalog'
import styles from './HomePage.module.css'

const FEATURED_PRODUCTS_COUNT = 10

export function HomePage() {
  // Only as many products as the carousel shows
  const { data, isPending, isError } = useProducts({ pageSize: FEATURED_PRODUCTS_COUNT })

  return (
    <div className={`container ${styles.page}`}>
      <section className={styles.hero} aria-label="Shop logo">
        <span className={styles.heroLogo}>Shop</span>
      </section>

      {isPending && <p className={styles.status}>Loading products…</p>}
      {isError && (
        <p className={styles.status} role="alert">
          Could not load products. Please try again later.
        </p>
      )}
      {data && <ProductCarousel title="Featured products" products={data.items} />}
    </div>
  )
}
