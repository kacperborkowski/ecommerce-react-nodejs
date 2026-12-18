import type { DeliveryMethod, PaymentMethod } from './checkout-options.js';

export class OrderItem {
  productId!: number;
  // Name and price as they were when the order was placed
  name!: string;
  unitPrice!: number;
  quantity!: number;
  lineTotal!: number;
}

export class OrderCustomer {
  email!: string;
  firstName!: string;
  lastName!: string;
  phone!: string;
}

export class OrderAddress {
  street!: string;
  postalCode!: string;
  city!: string;
}

// Response of POST /api/orders and GET /api/orders/:id. Amounts in grosze.
export class Order {
  id!: string;
  status!: 'placed' | 'paid' | 'shipped' | 'cancelled';
  createdAt!: string;
  customer!: OrderCustomer;
  address!: OrderAddress;
  deliveryMethod!: DeliveryMethod;
  paymentMethod!: PaymentMethod;
  items!: OrderItem[];
  itemsTotal!: number;
  deliveryPrice!: number;
  total!: number;
}

// A product in an order summary: what and how many
export class OrderSummaryItem {
  productId!: number;
  name!: string;
  quantity!: number;
}

// One order in the user's history (GET /api/orders): enough for a list, the
// details come from GET /api/orders/:id
export class OrderSummary {
  id!: string;
  status!: Order['status'];
  createdAt!: string;
  total!: number;
  totalQuantity!: number;
  items!: OrderSummaryItem[];
}

export class DeliveryOption {
  id!: DeliveryMethod;
  label!: string;
  // In grosze; 0 means free
  price!: number;
}

export class PaymentOption {
  id!: PaymentMethod;
  label!: string;
}

// Response of GET /api/checkout/options
export class CheckoutOptions {
  deliveryMethods!: DeliveryOption[];
  paymentMethods!: PaymentOption[];
}
