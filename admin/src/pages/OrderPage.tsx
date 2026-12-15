import { Link, useParams } from 'react-router'
import {
  NEXT_STATUSES,
  STATUS_LABELS,
  formatOrderNumber,
  useChangeOrderStatus,
  useMethodLabels,
  useOrder,
  type OrderStatus,
} from '@/modules/orders/orders'
import { StatusBadge } from '@/modules/orders/StatusBadge'
import { ApiError } from '@/shared/api/client'
import { formatPrice } from '@/shared/lib/formatPrice'
import styles from './OrderPage.module.css'

// What each status button says
const ACTION_LABELS: Record<OrderStatus, string> = {
  placed: 'Mark as placed',
  paid: 'Mark as paid',
  shipped: 'Mark as shipped',
  cancelled: 'Cancel order',
}

const dateFormatter = new Intl.DateTimeFormat('en-GB', { dateStyle: 'long', timeStyle: 'short' })

export function OrderPage() {
  const { id = '' } = useParams()
  const { data: order, isPending, error } = useOrder(id)
  const changeStatus = useChangeOrderStatus()
  const labels = useMethodLabels()

  if (isPending) {
    return <p className={styles.muted}>Loading order…</p>
  }

  if (error) {
    const notFound = error instanceof ApiError && [400, 404].includes(error.status)
    return (
      <p className="error" role="alert">
        {notFound ? 'Order not found.' : 'Could not load the order.'}{' '}
        <Link to="/orders">Back to orders</Link>
      </p>
    )
  }

  const handleChange = (status: OrderStatus) => {
    // Cancelling can't be undone, so ask first
    if (
      status === 'cancelled' &&
      !window.confirm('Cancel this order? The products go back in stock. This cannot be undone.')
    ) {
      return
    }
    changeStatus.mutate({ id: order.id, status })
  }

  const nextStatuses = NEXT_STATUSES[order.status]
  const number = formatOrderNumber(order.id)

  return (
    <>
      <title>{`Order ${number} – Shop Admin`}</title>
      <Link to="/orders" className={styles.back}>
        ‹ All orders
      </Link>

      <header className={styles.header}>
        <div>
          <h1 className={styles.title}>Order {number}</h1>
          <p className={styles.muted}>
            {dateFormatter.format(new Date(order.createdAt))} · {order.id}
          </p>
        </div>
        <StatusBadge status={order.status} />
      </header>

      <section className={styles.actions} aria-label="Change status">
        {nextStatuses.length === 0 ? (
          <p className={styles.muted}>
            {STATUS_LABELS[order.status]} orders can't be changed anymore.
          </p>
        ) : (
          nextStatuses.map((status) => (
            <button
              key={status}
              type="button"
              className={`button ${status === 'cancelled' ? 'button-danger' : 'button-primary'}`}
              disabled={changeStatus.isPending}
              onClick={() => handleChange(status)}
            >
              {ACTION_LABELS[status]}
            </button>
          ))
        )}
        {changeStatus.error && (
          <p className="error" role="alert">
            {changeStatus.error.message}
          </p>
        )}
      </section>

      <div className={styles.grid}>
        <section className={styles.card}>
          <h2 className={styles.cardTitle}>Products</h2>
          <table className={styles.items}>
            <thead>
              <tr>
                <th scope="col">Product</th>
                <th scope="col">Price</th>
                <th scope="col">Qty</th>
                <th scope="col">Total</th>
              </tr>
            </thead>
            <tbody>
              {order.items.map((item) => (
                <tr key={item.productId}>
                  <td>{item.name}</td>
                  <td>{formatPrice(item.unitPrice)}</td>
                  <td>{item.quantity}</td>
                  <td>{formatPrice(item.lineTotal)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <dl className={styles.totals}>
            <div>
              <dt>Products</dt>
              <dd>{formatPrice(order.itemsTotal)}</dd>
            </div>
            <div>
              <dt>Delivery</dt>
              <dd>{formatPrice(order.deliveryPrice)}</dd>
            </div>
            <div className={styles.grandTotal}>
              <dt>Total</dt>
              <dd>{formatPrice(order.total)}</dd>
            </div>
          </dl>
        </section>

        <section className={styles.card}>
          <h2 className={styles.cardTitle}>Customer</h2>
          <p>
            {order.customer.firstName} {order.customer.lastName}
            <br />
            <a href={`mailto:${order.customer.email}`}>{order.customer.email}</a>
            <br />
            {order.customer.phone}
          </p>
          <h2 className={styles.cardTitle}>Delivery</h2>
          <p>
            {labels.delivery(order.deliveryMethod)}
            <br />
            {order.address.street}
            <br />
            {order.address.postalCode} {order.address.city}
          </p>
          <h2 className={styles.cardTitle}>Payment</h2>
          <p>{labels.payment(order.paymentMethod)}</p>
        </section>
      </div>
    </>
  )
}
