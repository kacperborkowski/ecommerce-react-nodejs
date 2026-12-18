import { useId } from 'react'
import { useEditProduct, type Product } from './products'
import styles from './VisibilitySwitch.module.css'

// Shows or hides the product in the shop. Saved right away: hiding is easy to
// undo, so there's no confirmation. Products are hidden, not deleted, because
// orders point to the products that were bought.
export function VisibilitySwitch({ product }: { product: Product }) {
  const id = useId()
  const edit = useEditProduct()
  // While saving, show the state that was just chosen
  const visible = edit.isPending ? Boolean(edit.variables?.changes.isActive) : product.isActive

  return (
    <section className={styles.section} aria-labelledby={`${id}-label`}>
      <label className={styles.switch} id={`${id}-label`}>
        <input
          type="checkbox"
          // role="switch": screen readers say "on" / "off" instead of "checked"
          role="switch"
          checked={visible}
          disabled={edit.isPending}
          aria-describedby={`${id}-note`}
          onChange={(event) =>
            edit.mutate({ id: product.id, changes: { isActive: event.target.checked } })
          }
        />
        <span className={styles.track} aria-hidden="true" />
        Visible in the shop
      </label>
      <p id={`${id}-note`} className={styles.note}>
        {visible
          ? 'Customers can find and buy this product.'
          : "Hidden: it's not in the shop and can't be ordered. Carts that already have it show it as no longer available."}
      </p>
      {edit.error && (
        <p className="error" role="alert">
          {edit.error.message}
        </p>
      )}
    </section>
  )
}
