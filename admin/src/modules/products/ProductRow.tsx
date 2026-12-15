import { useState, type SubmitEvent } from 'react'
import { useUpdateProduct, type Product, type ProductChanges } from './products'
import styles from './ProductRow.module.css'

// Grosze ↔ the "1499.00" an admin types. Prices are entered in PLN, because
// nobody thinks in grosze, but the API takes grosze.
const toPlnText = (grosze: number) => (grosze / 100).toFixed(2)

function parsePln(text: string): number | undefined {
  // Accept a comma too: Polish keyboards and habits write 1499,99
  const normalized = text.trim().replace(',', '.')
  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) return undefined
  return Math.round(Number(normalized) * 100)
}

function parseStock(text: string): number | undefined {
  return /^\d+$/.test(text.trim()) ? Number(text) : undefined
}

// One product with its price and stock as editable fields. Each row is its
// own small form, with its own Save button and messages.
export function ProductRow({ product }: { product: Product }) {
  // null = not being edited: the field shows the current value from the
  // server. So a stock change made elsewhere (e.g. a cancelled order) shows
  // up here, unless the admin is in the middle of typing.
  const [editedPrice, setEditedPrice] = useState<string | null>(null)
  const [editedStock, setEditedStock] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)
  const update = useUpdateProduct()

  const priceText = editedPrice ?? toPlnText(product.price)
  const stockText = editedStock ?? String(product.stock)

  const price = parsePln(priceText)
  const stock = parseStock(stockText)
  const invalid = price === undefined || stock === undefined

  // Only what really changed is sent
  const changes: ProductChanges = {}
  if (price !== undefined && price !== product.price) changes.price = price
  if (stock !== undefined && stock !== product.stock) changes.stock = stock
  const dirty = Object.keys(changes).length > 0

  const handleSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (invalid || !dirty) return
    setSaved(false)
    update.mutate(
      { id: product.id, changes },
      {
        onSuccess: () => {
          // Back to the values from the server, e.g. "1499,9" shows as "1499.90"
          setEditedPrice(null)
          setEditedStock(null)
          setSaved(true)
        },
      },
    )
  }

  // The <form> attribute links inputs in different table cells to one form,
  // because a <form> can't wrap a table row
  const formId = `product-${product.id}`

  return (
    <tr>
      <td>
        <div className={styles.product}>
          {product.imageUrl ? (
            <img className={styles.image} src={product.imageUrl} alt="" width={48} height={48} />
          ) : (
            <span className={styles.image} />
          )}
          <span>
            {product.name}
            <span className={styles.secondary}>
              {product.brand} · {product.category}
            </span>
          </span>
        </div>
      </td>
      <td>
        <label className={styles.field}>
          <span className="visually-hidden">Price of {product.name} in PLN</span>
          <input
            form={formId}
            inputMode="decimal"
            value={priceText}
            aria-invalid={price === undefined || undefined}
            onChange={(event) => {
              setEditedPrice(event.target.value)
              setSaved(false)
            }}
          />
          <span className={styles.unit}>PLN</span>
        </label>
      </td>
      <td>
        <label className={styles.field}>
          <span className="visually-hidden">Stock of {product.name}</span>
          <input
            form={formId}
            inputMode="numeric"
            className={styles.stock}
            value={stockText}
            aria-invalid={stock === undefined || undefined}
            onChange={(event) => {
              setEditedStock(event.target.value)
              setSaved(false)
            }}
          />
        </label>
        {product.stock === 0 && <span className={styles.out}>Out of stock</span>}
      </td>
      <td>
        <form id={formId} className={styles.actions} onSubmit={handleSubmit}>
          <button
            className="button button-primary"
            type="submit"
            disabled={invalid || !dirty || update.isPending}
          >
            {update.isPending ? 'Saving…' : 'Save'}
            <span className="visually-hidden"> {product.name}</span>
          </button>
          {/* role="status": screen readers announce the result without moving focus */}
          <span role="status" className={styles.message}>
            {invalid && <span className="error">Check the values</span>}
            {update.error && <span className="error">{update.error.message}</span>}
            {saved && !dirty && 'Saved'}
          </span>
        </form>
      </td>
    </tr>
  )
}
