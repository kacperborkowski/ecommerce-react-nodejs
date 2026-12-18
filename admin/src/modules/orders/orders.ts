import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { apiGet, apiPatch } from '@/shared/api/client'
import { allValues, type QueryOf, type Schemas } from '@/shared/api/types'

// Types from the API (backend/openapi.json). Amounts are in grosze.

export type Order = Schemas['Order']
export type OrderStatus = Order['status']
export type AdminOrderSummary = Schemas['AdminOrderSummary']
export type AdminOrderPage = Schemas['AdminOrderPage']
// Query string of GET /api/admin/orders
export type OrdersQuery = QueryOf<'AdminOrders_list'>

// The statuses as a list, for the filter menu
export const ORDER_STATUSES = allValues<OrderStatus>()(['placed', 'paid', 'shipped', 'cancelled'])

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

type CheckoutOptions = Schemas['CheckoutOptions']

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
