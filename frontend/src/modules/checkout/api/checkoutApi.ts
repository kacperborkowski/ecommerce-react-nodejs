import { apiGet, apiPost } from '@/shared/api/client'
import type { CheckoutOptions, Order, OrderSummary, PlaceOrderRequest } from '../types'

export function getCheckoutOptions(): Promise<CheckoutOptions> {
  return apiGet<CheckoutOptions>('/checkout/options')
}

export function placeOrder(request: PlaceOrderRequest): Promise<Order> {
  return apiPost<Order>('/orders', request)
}

export function getOrder(id: string): Promise<Order> {
  return apiGet<Order>(`/orders/${encodeURIComponent(id)}`)
}

// The logged-in user's orders, newest first (401 for guests)
export function getMyOrders(): Promise<OrderSummary[]> {
  return apiGet<OrderSummary[]>('/orders')
}
