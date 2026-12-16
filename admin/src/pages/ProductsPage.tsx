import { Link, useSearchParams } from 'react-router'
import { ProductRow } from '@/modules/products/ProductRow'
import { useProducts } from '@/modules/products/products'
import styles from './Table.module.css'

export function ProductsPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const q = searchParams.get('q') ?? ''
  const page = Math.max(1, Number(searchParams.get('page')) || 1)
  const { data, isPending, isError } = useProducts(q, page)

  return (
    <>
      <title>Products – Shop Admin</title>
      <header className={styles.header}>
        <h1 className={styles.title}>Products</h1>
        <Link to="/products/new" className="button button-primary">
          Add product
        </Link>
        <label className={styles.filter}>
          Search
          <input
            type="search"
            defaultValue={q}
            placeholder="Product name"
            // Search as you type, a new phrase starts from page 1
            onChange={(event) => {
              const value = event.target.value.trim()
              setSearchParams(value ? { q: value } : {}, { replace: true })
            }}
          />
        </label>
      </header>

      {isPending && <p className={styles.status}>Loading products…</p>}
      {isError && (
        <p className="error" role="alert">
          Could not load products.
        </p>
      )}
      {data?.items.length === 0 && <p className={styles.status}>No products found.</p>}

      {data && data.items.length > 0 && (
        <div className={styles.card}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th scope="col">Product</th>
                <th scope="col">Price</th>
                <th scope="col">Stock</th>
                <th scope="col">
                  <span className="visually-hidden">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((product) => (
                <ProductRow key={product.id} product={product} />
              ))}
            </tbody>
          </table>
        </div>
      )}

      {data && data.totalPages > 1 && (
        <p className={styles.status}>
          Showing {data.items.length} of {data.total}. Search to find the others.
        </p>
      )}
    </>
  )
}
