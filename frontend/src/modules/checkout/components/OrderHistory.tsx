import { Link } from 'react-router'
import { formatPrice } from '@/shared/lib/formatPrice'
import { pluralize } from '@/shared/lib/pluralize'
import type { OrderStatus, OrderSummary } from '../types'
import styles from './OrderHistory.module.css'

const STATUS_LABELS: Record<OrderStatus, string> = {
  placed: 'Placed',
  paid: 'Paid',
  shipped: 'Shipped',
  cancelled: 'Cancelled',
}

const dateFormatter = new Intl.DateTimeFormat('en-GB', { dateStyle: 'long' })

type OrderHistoryProps = {
  orders: OrderSummary[]
}

export function OrderHistory({ orders }: OrderHistoryProps) {
  return (
    <ul className={styles.list}>
      {orders.map((order) => {
        // The same short number as on the confirmation page
        const orderNumber = order.id.slice(0, 8).toUpperCase()

        return (
          <li key={order.id} className={styles.order}>
            <div className={styles.header}>
              <h2 className={styles.number}>Order {orderNumber}</h2>
              <span className={`${styles.status} ${styles[order.status]}`}>
                {STATUS_LABELS[order.status]}
              </span>
            </div>

            <p className={styles.meta}>
              {/* <time> lets browsers and screen readers understand the date */}
              <time dateTime={order.createdAt}>
                {dateFormatter.format(new Date(order.createdAt))}
              </time>
              {' · '}
              {pluralize(order.totalQuantity, 'item', 'items')}
            </p>

            <ul className={styles.items}>
              {order.items.map((item) => (
                <li key={item.productId}>
                  {item.name}
                  {item.quantity > 1 && ` × ${item.quantity}`}
                </li>
              ))}
            </ul>

            <div className={styles.footer}>
              <p className={styles.total}>{formatPrice(order.total)}</p>
              <Link to={`/order/${order.id}`} className={styles.details}>
                View order<span className={styles.visuallyHidden}> {orderNumber}</span>
              </Link>
            </div>
          </li>
        )
      })}
    </ul>
  )
}
