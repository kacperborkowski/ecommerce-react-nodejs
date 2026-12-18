import type { Order } from '../orders/order.interface.js';

export type OrderStatus = Order['status'];

export const ORDER_STATUSES = [
  'placed',
  'paid',
  'shipped',
  'cancelled',
] as const satisfies readonly OrderStatus[];

// Which status an order can move to from each status. An order goes
// placed → paid → shipped, and can be cancelled until it's shipped.
// Shipped and cancelled orders are final.
export const NEXT_STATUSES: Record<OrderStatus, readonly OrderStatus[]> = {
  placed: ['paid', 'cancelled'],
  paid: ['shipped', 'cancelled'],
  shipped: [],
  cancelled: [],
};

// One row of the admin orders list
export class AdminOrderSummary {
  id!: string;
  status!: OrderStatus;
  createdAt!: string;
  email!: string;
  customerName!: string;
  // The account that placed it, or null for a guest order
  userId!: number | null;
  total!: number;
  totalQuantity!: number;
}

// GET /api/admin/orders: one page of orders, newest first
export class AdminOrderPage {
  items!: AdminOrderSummary[];
  total!: number;
  page!: number;
  pageSize!: number;
  totalPages!: number;
}
