import type { Metadata } from 'next'
import { Suspense } from 'react'
import { OrderConfirmation } from '@/modules/checkout/components/OrderConfirmation'
import { formatOrderNumber } from '@/modules/checkout/lib/orderDisplay'

// "Order 3625C1BA – Shop", from the id in the address, without loading the order
export async function generateMetadata({ params }: PageProps<'/order/[id]'>): Promise<Metadata> {
  const { id } = await params
  return { title: `Order ${formatOrderNumber(id)}`, robots: { index: false } }
}

export default function OrderPage({ params, searchParams }: PageProps<'/order/[id]'>) {
  return (
    <Suspense>
      <OrderFromUrl params={params} searchParams={searchParams} />
    </Suspense>
  )
}

// Reads the address (runtime data, so inside <Suspense>) and hands it over
async function OrderFromUrl({ params, searchParams }: PageProps<'/order/[id]'>) {
  const [{ id }, { placed }] = await Promise.all([params, searchParams])
  return <OrderConfirmation id={id} justPlaced={placed === '1'} />
}
