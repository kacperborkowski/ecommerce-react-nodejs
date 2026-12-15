import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { apiGet, apiPatch } from '@/shared/api/client'

// Mirrors the backend (backend/src/admin/admin.interface.ts)

export const ORDER_STATUSES = ['placed', 'paid', 'shipped', 'cancelled'] as const

export type OrderStatus = (typeof ORDER_STATUSES)[number]

export const STATUS_LABELS: Record<OrderStatus, string> = {
  placed: 'Placed',
  paid: 'Paid',
  shipped: 'Shipped',
  cancelled: 'Cancelled',
}

// The same rules as on the server: placed → paid → shipped, cancel until
// shipped. Used to show only the buttons that make sense; the server still
// checks every change.
export const NEXT_STATUSES: Record<OrderStatus, readonly OrderStatus[]> = {
  placed: ['paid', 'cancelled'],
  paid: ['shipped', 'cancelled'],
  shipped: [],
  cancelled: [],
}

export type AdminOrderSummary = {
  id: string
  status: OrderStatus
  createdAt: string
  email: string
  customerName: string
  userId: number | null
  total: number
  totalQuantity: number
}

export type AdminOrderPage = {
  items: AdminOrderSummary[]
  total: number
  page: number
  pageSize: number
  totalPages: number
}

export type Order = {
  id: string
  status: OrderStatus
  createdAt: string
  customer: { email: string; firstName: string; lastName: string; phone: string }
  address: { street: string; postalCode: string; city: string }
  deliveryMethod: string
  paymentMethod: string
  items: { productId: number; name: string; unitPrice: number; quantity: number; lineTotal: number }[]
  itemsTotal: number
  deliveryPrice: number
  total: number
}

export type OrdersQuery = { status?: OrderStatus; page?: number }

// A short, readable order number from the UUID, the same as in the shop
export function formatOrderNumber(id: string): string {
  return id.slice(0, 8).toUpperCase()
}

const ORDERS_KEY = 'adminOrders'

export function useOrders(query: OrdersQuery) {
  return useQuery({
    queryKey: [ORDERS_KEY, query],
    queryFn: () => apiGet<AdminOrderPage>('/admin/orders', query),
    // Keep the old page on screen while the next one loads
    placeholderData: keepPreviousData,
  })
}

export function useOrder(id: string) {
  return useQuery({
    queryKey: ['adminOrder', id],
    queryFn: () => apiGet<Order>(`/admin/orders/${encodeURIComponent(id)}`),
  })
}

type CheckoutOptions = {
  deliveryMethods: { id: string; label: string }[]
  paymentMethods: { id: string; label: string }[]
}

// Readable names like "Parcel locker", from the same list the shop's checkout
// uses. Falls back to the id (e.g. "parcel_locker") if it can't be loaded.
export function useMethodLabels() {
  const { data } = useQuery({
    queryKey: ['checkoutOptions'],
    queryFn: () => apiGet<CheckoutOptions>('/checkout/options'),
    staleTime: Infinity,
  })

  const labelOf = (list: { id: string; label: string }[] | undefined, id: string) =>
    list?.find((item) => item.id === id)?.label ?? id

  return {
    delivery: (id: string) => labelOf(data?.deliveryMethods, id),
    payment: (id: string) => labelOf(data?.paymentMethods, id),
  }
}

export function useChangeOrderStatus() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: OrderStatus }) =>
      apiPatch<Order>(`/admin/orders/${encodeURIComponent(id)}`, { status }),
    onSuccess: (order) => {
      // The server answers with the updated order: show it without reloading
      queryClient.setQueryData(['adminOrder', order.id], order)
      // Lists filtered by status are out of date now
      void queryClient.invalidateQueries({ queryKey: [ORDERS_KEY] })
      // Cancelling puts pieces back in stock
      if (order.status === 'cancelled') {
        void queryClient.invalidateQueries({ queryKey: ['adminProducts'] })
      }
    },
  })
}
