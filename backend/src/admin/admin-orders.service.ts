import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DatabaseService } from '../database/database.service.js';
import type { Order } from '../orders/order.interface.js';
import { OrdersService } from '../orders/orders.service.js';
import {
  AdminOrderPage,
  AdminOrderSummary,
  NEXT_STATUSES,
  OrderStatus,
} from './admin.interface.js';
import { ListOrdersDto } from './dto/list-orders.dto.js';

const DEFAULT_PAGE_SIZE = 20;

@Injectable()
export class AdminOrdersService {
  constructor(
    private readonly db: DatabaseService,
    private readonly ordersService: OrdersService,
  ) {}

  // All orders (of guests and of accounts), newest first
  async list({
    status,
    page = 1,
    pageSize = DEFAULT_PAGE_SIZE,
  }: ListOrdersDto): Promise<AdminOrderPage> {
    const where = status ? 'WHERE o.status = $1' : '';
    const params: unknown[] = status ? [status] : [];

    const [rows, [{ total }]] = await Promise.all([
      this.db.query<Omit<AdminOrderSummary, 'createdAt'> & { createdAt: Date }>(
        `SELECT o.id, o.status, o.created_at AS "createdAt", o.email,
                o.first_name || ' ' || o.last_name AS "customerName",
                o.user_id AS "userId", o.total,
                (SELECT sum(quantity)::int FROM order_items WHERE order_id = o.id)
                  AS "totalQuantity"
         FROM orders o
         ${where}
         ORDER BY o.created_at DESC, o.id
         LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
        [...params, pageSize, (page - 1) * pageSize],
      ),
      this.db.query<{ total: number }>(
        `SELECT count(*)::int AS total FROM orders o ${where}`,
        params,
      ),
    ]);

    return {
      items: rows.map((row) => ({
        ...row,
        createdAt: row.createdAt.toISOString(),
      })),
      total,
      page,
      pageSize,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    };
  }

  // Moves an order to the next status. Cancelling puts the ordered pieces
  // back in stock. Returns the whole updated order.
  async changeStatus(orderId: string, status: OrderStatus): Promise<Order> {
    await this.db.transaction(async (tx) => {
      // FOR UPDATE: two admins clicking at the same moment are handled one
      // after the other, so an order can't be cancelled twice (and its stock
      // returned twice)
      const [order] = await tx.query<{ status: OrderStatus }>(
        'SELECT status FROM orders WHERE id = $1 FOR UPDATE',
        [orderId],
      );
      if (!order) {
        throw new NotFoundException(`Order ${orderId} not found`);
      }

      // Setting the status it already has changes nothing, so a repeated
      // click (or a retried request) is not an error
      if (order.status === status) {
        return;
      }

      if (!NEXT_STATUSES[order.status].includes(status)) {
        throw new ConflictException(
          `A ${order.status} order can't be changed to ${status}`,
        );
      }

      if (status === 'cancelled') {
        // order_items has one row per product, so each product gets its
        // pieces back exactly once
        await tx.query(
          `UPDATE products p
           SET stock = p.stock + oi.quantity, updated_at = now()
           FROM order_items oi
           WHERE oi.order_id = $1 AND oi.product_id = p.id`,
          [orderId],
        );
      }

      await tx.query(
        'UPDATE orders SET status = $2, updated_at = now() WHERE id = $1',
        [orderId, status],
      );
    });

    return this.ordersService.getOrder(orderId);
  }
}
