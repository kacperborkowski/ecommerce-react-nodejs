'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, type ReactNode } from 'react'
import { useCurrentUser } from '@/modules/auth/hooks/useAuth'
import { useMyOrders } from '../hooks/useCheckout'
import { OrderHistory } from './OrderHistory'
import styles from './OrdersView.module.css'

export function OrdersView() {
  const router = useRouter()
  const { data: user, isPending: userPending } = useCurrentUser()
  const { data: orders, isPending: ordersPending, isError } = useMyOrders(user?.id ?? null)
  const isGuest = !userPending && !user

  // Guests sign in first, then come back here
  useEffect(() => {
    if (isGuest) {
      router.replace('/login?next=/account/orders')
    }
  }, [isGuest, router])

  const page = (content: ReactNode) => (
    <div className={`container ${styles.page}`}>
      <h1 className={styles.title}>Your orders</h1>
      {content}
    </div>
  )

  if (userPending || isGuest) {
    return page(<p className={styles.status}>Loading…</p>)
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
        You haven’t placed any orders yet. <Link href="/search">Browse products</Link>
      </p>,
    )
  }

  return page(<OrderHistory orders={orders} />)
}
