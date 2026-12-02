import type { OrderStatus } from '../types'

// How orders are shown to customers: on the order page and in the history

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  placed: 'Placed',
  paid: 'Paid',
  shipped: 'Shipped',
  cancelled: 'Cancelled',
}

// A short, readable order number from the UUID, e.g. "3625C1BA"
export function formatOrderNumber(orderId: string): string {
  return orderId.slice(0, 8).toUpperCase()
}

const dateFormatter = new Intl.DateTimeFormat('en-GB', { dateStyle: 'long' })

// "1 December 2026"
export function formatOrderDate(isoDate: string): string {
  return dateFormatter.format(new Date(isoDate))
}
