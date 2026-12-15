import { IsIn } from 'class-validator';
import { ORDER_STATUSES } from '../admin.interface.js';
import type { OrderStatus } from '../admin.interface.js';

// Body of PATCH /api/admin/orders/:id  { "status": "shipped" }
export class UpdateOrderStatusDto {
  @IsIn(ORDER_STATUSES)
  status!: OrderStatus;
}
