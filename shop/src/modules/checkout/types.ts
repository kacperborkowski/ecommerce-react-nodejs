import type { Schemas } from '@/shared/api/types'

// Types from the API (backend/openapi.json). Prices are in grosze.
export type CheckoutOptions = Schemas['CheckoutOptions']
export type DeliveryMethod = Schemas['DeliveryOption']['id']
export type PaymentMethod = Schemas['PaymentOption']['id']

export type Customer = Schemas['OrderCustomer']
export type Address = Schemas['OrderAddress']
// Body of POST /api/orders. No products and no prices: the server takes
// them from the cart and the database.
export type PlaceOrderRequest = Schemas['PlaceOrderDto']

export type Order = Schemas['Order']
export type OrderStatus = Order['status']
// One order in GET /api/orders (the user's history)
export type OrderSummary = Schemas['OrderSummary']
