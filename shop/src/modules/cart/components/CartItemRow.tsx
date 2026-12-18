'use client'

import Link from 'next/link'
import { formatPrice } from '@/shared/lib/formatPrice'
import { ProductImage } from '@/shared/ui/ProductImage'
import { useRemoveCartItem, useUpdateCartItem } from '../hooks/useCart'
import type { CartItem } from '../types'
import styles from './CartItemRow.module.css'

const MAX_QUANTITY = 99

type CartItemRowProps = {
  item: CartItem
}

export function CartItemRow({ item }: CartItemRowProps) {
  const updateItem = useUpdateCartItem()
  const removeItem = useRemoveCartItem()
  const error = updateItem.error ?? removeItem.error

  // Options from 1 up to the stock. If the stock dropped below the quantity
  // already in the cart, keep the current quantity selectable too.
  const maxQuantity = Math.max(Math.min(item.stock, MAX_QUANTITY), item.quantity)
  const quantities = Array.from({ length: maxQuantity }, (_, index) => index + 1)
  // Hidden in the admin panel after it was added: it can only be removed
  const unavailable = !item.available

  return (
    <li className={`${styles.row} ${unavailable ? styles.unavailable : ''}`}>
      <div className={styles.image}>
        <ProductImage src={item.imageUrl} alt="" />
      </div>

      <div className={styles.info}>
        <p className={styles.brand}>{item.brand}</p>
        {unavailable ? (
          // Its page is gone too, so no link
          <span className={styles.name}>{item.name}</span>
        ) : (
          <Link href={`/product/${item.slug}`} className={styles.name}>
            {item.name}
          </Link>
        )}
        {unavailable ? (
          <p className={styles.notAvailable}>No longer available. Remove it to continue.</p>
        ) : (
          <p className={styles.unitPrice}>{formatPrice(item.price)} each</p>
        )}
        {error && (
          <p className={styles.error} role="alert">
            {error.message}
          </p>
        )}
      </div>

      <div className={styles.controls}>
        <label className={styles.quantity}>
          <span className={styles.visuallyHidden}>Quantity of {item.name}</span>
          <select
            value={item.quantity}
            disabled={unavailable}
            onChange={(event) =>
              updateItem.mutate({ productId: item.productId, quantity: Number(event.target.value) })
            }
          >
            {quantities.map((quantity) => (
              <option key={quantity} value={quantity}>
                {quantity}
              </option>
            ))}
          </select>
        </label>
        <button
          className={styles.remove}
          type="button"
          onClick={() => removeItem.mutate(item.productId)}
        >
          Remove<span className={styles.visuallyHidden}> {item.name}</span>
        </button>
      </div>

      <p className={styles.lineTotal}>
        {unavailable ? (
          // Not counted in the subtotal (the server leaves it out too)
          <span aria-label="Not counted">—</span>
        ) : (
          formatPrice(item.lineTotal)
        )}
      </p>
    </li>
  )
}
