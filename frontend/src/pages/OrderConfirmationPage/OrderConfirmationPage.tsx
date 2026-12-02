import { Link, useLocation, useParams } from 'react-router'
import {
  ORDER_STATUS_LABELS,
  OrderTotals,
  formatOrderDate,
  formatOrderNumber,
  useCheckoutOptions,
  useOrder,
} from '@/modules/checkout'
import { ApiError } from '@/shared/api/client'
import styles from './OrderConfirmationPage.module.css'

export function OrderConfirmationPage() {
  const { id = '' } = useParams()
  // Set by the checkout page right after a purchase. Opened later (e.g. from
  // the order history), the page shows the order without the thank-you.
  const location = useLocation()
  const state: unknown = location.state
  const justPlaced =
    typeof state === 'object' && state !== null && 'justPlaced' in state && state.justPlaced === true
  const { data: order, isPending, error } = useOrder(id)
  // Only for readable names like "Parcel locker"; ids are shown if it fails
  const { data: options } = useCheckoutOptions()

  if (isPending) {
    return <p className={`container ${styles.page} ${styles.status}`}>Loading your order…</p>
  }

  if (error) {
    const notFound = error instanceof ApiError && [400, 404].includes(error.status)
    return (
      <div className={`container ${styles.page}`}>
        <h1 className={styles.title}>{notFound ? 'Order not found' : 'Something went wrong'}</h1>
        <p className={styles.status} role="alert">
          {notFound
            ? 'Check the link to your order.'
            : 'Could not load the order. Please try again later.'}{' '}
          <Link to="/">Go to the home page</Link>
        </p>
      </div>
    )
  }

  const deliveryLabel =
    options?.deliveryMethods.find((method) => method.id === order.deliveryMethod)?.label ??
    order.deliveryMethod
  const paymentLabel =
    options?.paymentMethods.find((method) => method.id === order.paymentMethod)?.label ??
    order.paymentMethod
  const orderNumber = formatOrderNumber(order.id)

  return (
    <div className={`container ${styles.page}`}>
      <title>{`Order ${orderNumber} – Shop`}</title>

      {justPlaced ? (
        <header className={styles.header}>
          <span className={styles.badge}>Order placed</span>
          <h1 className={styles.title}>Thank you, {order.customer.firstName}!</h1>
          <p className={styles.lead}>
            Your order number is <strong>{orderNumber}</strong>. Keep this page's link to check
            your order later.
          </p>
        </header>
      ) : (
        <header className={styles.header}>
          <span className={`${styles.badge} ${styles.neutral}`}>
            {ORDER_STATUS_LABELS[order.status]}
          </span>
          <h1 className={styles.title}>Order {orderNumber}</h1>
          <p className={styles.lead}>
            Placed on <time dateTime={order.createdAt}>{formatOrderDate(order.createdAt)}</time>
          </p>
        </header>
      )}

      <div className={styles.layout}>
        <dl className={styles.details}>
          <div>
            <dt>Delivery</dt>
            <dd>
              {deliveryLabel}
              <br />
              {order.customer.firstName} {order.customer.lastName}
              <br />
              {order.address.street}
              <br />
              {order.address.postalCode} {order.address.city}
            </dd>
          </div>
          <div>
            <dt>Contact</dt>
            <dd>
              {order.customer.email}
              <br />
              {order.customer.phone}
            </dd>
          </div>
          <div>
            <dt>Payment</dt>
            <dd>{paymentLabel}</dd>
          </div>
        </dl>

        <OrderTotals
          title="Order summary"
          items={order.items}
          itemsTotal={order.itemsTotal}
          deliveryPrice={order.deliveryPrice}
          total={order.total}
        />
      </div>

      <Link to="/" className={styles.continue}>
        Continue shopping
      </Link>
    </div>
  )
}
