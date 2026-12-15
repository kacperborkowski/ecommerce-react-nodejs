import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, Max, Min } from 'class-validator';
import { ORDER_STATUSES } from '../admin.interface.js';
import type { OrderStatus } from '../admin.interface.js';

// Query string of GET /api/admin/orders, e.g. ?status=placed&page=2
export class ListOrdersDto {
  // Only orders with this status; all orders without it
  @IsOptional()
  @IsIn(ORDER_STATUSES)
  status?: OrderStatus;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(10000)
  page?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  pageSize?: number;
}
