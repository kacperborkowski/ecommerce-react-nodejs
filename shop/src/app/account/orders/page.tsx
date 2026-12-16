import type { Metadata } from 'next'
import { OrdersView } from '@/modules/checkout/components/OrdersView'

export const metadata: Metadata = { title: 'Your orders' }

export default function OrdersPage() {
  return <OrdersView />
}
