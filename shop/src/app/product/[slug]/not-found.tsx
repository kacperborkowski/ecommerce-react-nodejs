import Link from 'next/link'
import styles from './page.module.css'

// Shown when the product page calls notFound(), e.g. /product/does-not-exist
export default function ProductNotFound() {
  return (
    <>
      <h1 className={styles.title}>Product not found</h1>
      <p className={styles.message}>
        This product doesn’t exist or is no longer available.{' '}
        <Link href="/">Go to the home page</Link>
      </p>
    </>
  )
}
