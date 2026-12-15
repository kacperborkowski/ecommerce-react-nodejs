import { Link, useSearchParams } from 'react-router'
import {
  ORDER_STATUSES,
  STATUS_LABELS,
  formatOrderNumber,
  useOrders,
  type OrderStatus,
} from '@/modules/orders/orders'
import { StatusBadge } from '@/modules/orders/StatusBadge'
import { formatPrice } from '@/shared/lib/formatPrice'
import styles from './Table.module.css'

const dateFormatter = new Intl.DateTimeFormat('en-GB', {
  dateStyle: 'medium',
  timeStyle: 'short',
})

export function OrdersPage() {
  // Filter and page in the URL, like in the shop: refresh and back button work
  const [searchParams, setSearchParams] = useSearchParams()
  const status = ORDER_STATUSES.find((s) => s === searchParams.get('status'))
  const page = Math.max(1, Number(searchParams.get('page')) || 1)
  const { data, isPending, isError, isPlaceholderData } = useOrders({ status, page })

  const showStatus = (next: OrderStatus | '') => {
    // A new filter starts from page 1
    setSearchParams(next ? { status: next } : {})
  }

  const goToPage = (next: number) => {
    const params = new URLSearchParams(searchParams)
    params.set('page', String(next))
    setSearchParams(params)
  }

  return (
    <>
      <title>Orders – Shop Admin</title>
      <header className={styles.header}>
        <h1 className={styles.title}>Orders</h1>
        <label className={styles.filter}>
          Status
          <select
            value={status ?? ''}
            onChange={(event) => showStatus(event.target.value as OrderStatus | '')}
          >
            <option value="">All</option>
            {ORDER_STATUSES.map((s) => (
              <option key={s} value={s}>
                {STATUS_LABELS[s]}
              </option>
            ))}
          </select>
        </label>
      </header>

      {isPending && <p className={styles.status}>Loading orders…</p>}
      {isError && (
        <p className="error" role="alert">
          Could not load orders.
        </p>
      )}
      {data?.items.length === 0 && <p className={styles.status}>No orders here.</p>}

      {data && data.items.length > 0 && (
        // Dimmed while the next page loads
        <div className={styles.card} style={{ opacity: isPlaceholderData ? 0.6 : 1 }}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th scope="col">Order</th>
                <th scope="col">Date</th>
                <th scope="col">Customer</th>
                <th scope="col" className={styles.number}>
                  Items
                </th>
                <th scope="col" className={styles.number}>
                  Total
                </th>
                <th scope="col">Status</th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((order) => (
                <tr key={order.id}>
                  <td>
                    <Link to={`/orders/${order.id}`} className={styles.link}>
                      {formatOrderNumber(order.id)}
                    </Link>
                  </td>
                  <td>{dateFormatter.format(new Date(order.createdAt))}</td>
                  <td>
                    {order.customerName}
                    <span className={styles.secondary}>
                      {order.email}
                      {order.userId === null && ' · guest'}
                    </span>
                  </td>
                  <td className={styles.number}>{order.totalQuantity}</td>
                  <td className={styles.number}>{formatPrice(order.total)}</td>
                  <td>
                    <StatusBadge status={order.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {data && data.totalPages > 1 && (
        <nav className={styles.pages} aria-label="Pages">
          <button
            className="button"
            type="button"
            disabled={page <= 1}
            onClick={() => goToPage(page - 1)}
          >
            ‹ Previous
          </button>
          <span>
            Page {page} of {data.totalPages} · {data.total} orders
          </span>
          <button
            className="button"
            type="button"
            disabled={page >= data.totalPages}
            onClick={() => goToPage(page + 1)}
          >
            Next ›
          </button>
        </nav>
      )}
    </>
  )
}
