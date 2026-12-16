import type { Metadata } from 'next'
import { CartView } from '@/modules/cart/components/CartView'

export const metadata: Metadata = { title: 'Cart' }

export default function CartPage() {
  return <CartView />
}
