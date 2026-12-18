'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useRef, type ReactNode } from 'react'
import { useCurrentUser } from '@/modules/auth/hooks/useAuth'
import { useCart } from '@/modules/cart/hooks/useCart'
import { ApiError } from '@/shared/api/client'
import { useCheckoutOptions, usePlaceOrder } from '../hooks/useCheckout'
import type { CheckoutFormValues } from '../schema'
import { CheckoutForm } from './CheckoutForm'
import { OrderTotals } from './OrderTotals'
import styles from './CheckoutView.module.css'

export function CheckoutView() {
  const router = useRouter()
  const { data: cart, isPending: cartPending, isError: cartError } = useCart()
  const { data: options, isPending: optionsPending, isError: optionsError } =
    useCheckoutOptions()
  // A signed-in user gets their name and email filled in
  const { data: user, isPending: userPending } = useCurrentUser()
  const placeOrder = usePlaceOrder()

  // One key for this checkout. If "Place order" is clicked twice, or sent
  // again after a network error, the server returns the same order.
  // Created at the first click, in the browser: a random value made while
  // rendering would differ between the server render and the browser.
  const idempotencyKey = useRef<string | null>(null)

  const handleSubmit = (values: CheckoutFormValues) => {
    idempotencyKey.current ??= crypto.randomUUID()
    placeOrder.mutate(
      { idempotencyKey: idempotencyKey.current, ...values },
      {
        // replace: the back button won't return to a checkout that's done.
        // ?placed=1: the order page says "Thank you" only after a purchase,
        // not when the order is opened later from the order history.
        onSuccess: (order) => router.replace(`/order/${order.id}?placed=1`),
      },
    )
  }

  const page = (content: ReactNode) => (
    <div className={`container ${styles.page}`}>
      <h1 className={styles.title}>Checkout</h1>
      {content}
    </div>
  )

  // Wait for the user too: the form reads its starting values only once
  if (cartPending || optionsPending || userPending) {
    return page(<p className={styles.status}>Loading…</p>)
  }

  if (cartError || optionsError) {
    return page(
      <p className={styles.status} role="alert">
        Could not load the checkout. Please try again later.
      </p>,
    )
  }

  // A product was hidden in the admin panel while it was in the cart: the
  // order would be refused, so send the customer to the cart first
  if (cart.items.some((item) => !item.available) && !placeOrder.isSuccess) {
    return page(
      <p className={styles.status} role="alert">
        Some products in your cart are no longer available.{' '}
        <Link href="/cart">Go to your cart</Link> to remove them.
      </p>,
    )
  }

  // Hide the form only when no order is being placed: right after a success
  // the cart is empty, but the page is about to switch to the confirmation
  if (cart.items.length === 0 && !placeOrder.isPending && !placeOrder.isSuccess) {
    return page(
      <p className={styles.status}>
        Your cart is empty. <Link href="/search">Browse products</Link>
      </p>,
    )
  }

  return page(
    <CheckoutForm
      options={options}
      onSubmit={handleSubmit}
      isSubmitting={placeOrder.isPending}
      serverError={placeOrder.error && <ServerError error={placeOrder.error} />}
      initialCustomer={
        user ? { email: user.email, firstName: user.firstName, lastName: user.lastName } : undefined
      }
      renderSummary={(deliveryPrice) => (
        <OrderTotals
          title="Your order"
          items={cart.items}
          itemsTotal={cart.subtotal}
          deliveryPrice={deliveryPrice}
          total={cart.subtotal + deliveryPrice}
          note="Final amounts are calculated by the shop when you place the order."
        />
      )}
    />,
  )
}

function ServerError({ error }: { error: Error }) {
  // 409: stock changed since the products were added to the cart
  if (error instanceof ApiError && error.status === 409) {
    return (
      <>
        {error.message} <Link href="/cart">Go to cart</Link>
      </>
    )
  }

  if (error instanceof ApiError && error.status < 500) {
    return <>{error.message}</>
  }

  return <>Could not place the order. Please try again.</>
}
