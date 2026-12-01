import type { ReactNode } from 'react'
import { Link, Navigate, useLocation } from 'react-router'
import { useCurrentUser } from '@/modules/auth'
import { OrderHistory, useMyOrders } from '@/modules/checkout'
import styles from './OrdersPage.module.css'

export function OrdersPage() {
  const location = useLocation()
  const { data: user, isPending: userPending } = useCurrentUser()
  const { data: orders, isPending: ordersPending, isError } = useMyOrders(user?.id ?? null)

  const page = (content: ReactNode) => (
    <div className={`container ${styles.page}`}>
      <title>Your orders – Shop</title>
      <h1 className={styles.title}>Your orders</h1>
      {content}
    </div>
  )

  if (userPending) {
    return page(<p className={styles.status}>Loading…</p>)
  }

  // Guests sign in first, then come back here
  if (!user) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />
  }

  if (ordersPending) {
    return page(<p className={styles.status}>Loading your orders…</p>)
  }

  if (isError) {
    return page(
      <p className={styles.status} role="alert">
        Could not load your orders. Please try again later.
      </p>,
    )
  }

  if (orders.length === 0) {
    return page(
      <p className={styles.status}>
        You haven’t placed any orders yet. <Link to="/search">Browse products</Link>
      </p>,
    )
  }

  return page(<OrderHistory orders={orders} />)
}
