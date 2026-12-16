import type { Metadata } from 'next'
import { CheckoutView } from '@/modules/checkout/components/CheckoutView'

export const metadata: Metadata = { title: 'Checkout' }

export default function CheckoutPage() {
  return <CheckoutView />
}
