'use client'

import Link from 'next/link'
import { useCart } from '../hooks/useCart'
import { CartItemRow } from './CartItemRow'
import { CartSummary } from './CartSummary'
import styles from './CartView.module.css'

// The cart belongs to this browser (cookie) or to the signed-in account, so
// it's loaded in the browser, not on the server
export function CartView() {
  const { data: cart, isPending, isError } = useCart()

  return (
    <div className={`container ${styles.page}`}>
      <h1 className={styles.title}>Your cart</h1>

      {isPending && <p className={styles.status}>Loading your cart…</p>}
      {isError && (
        <p className={styles.status} role="alert">
          Could not load your cart. Please try again later.
        </p>
      )}

      {cart?.items.length === 0 && (
        <p className={styles.status}>
          Your cart is empty. <Link href="/search">Browse products</Link>
        </p>
      )}

      {cart && cart.items.length > 0 && (
        <div className={styles.layout}>
          <ul className={styles.items} aria-label="Products in your cart">
            {cart.items.map((item) => (
              <CartItemRow key={item.productId} item={item} />
            ))}
          </ul>
          <CartSummary cart={cart}>
            {cart.items.every((item) => item.available) ? (
              <Link href="/checkout" className={styles.checkoutLink}>
                Proceed to checkout
              </Link>
            ) : (
              // The server would refuse the order anyway; say why up front
              <p className={styles.blocked} role="status">
                Remove the products that are no longer available to continue.
              </p>
            )}
          </CartSummary>
        </div>
      )}
    </div>
  )
}
