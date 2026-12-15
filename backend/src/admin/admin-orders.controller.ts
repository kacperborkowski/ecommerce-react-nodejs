import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Query,
  UseGuards,
} from '@nestjs/common';
import { AdminGuard } from '../auth/auth.guard.js';
import type { Order } from '../orders/order.interface.js';
import { OrdersService } from '../orders/orders.service.js';
import { AdminOrderPage } from './admin.interface.js';
import { AdminOrdersService } from './admin-orders.service.js';
import { ListOrdersDto } from './dto/list-orders.dto.js';
import { UpdateOrderStatusDto } from './dto/update-order-status.dto.js';

// @UseGuards on the class protects every endpoint below: admins only
@Controller('admin/orders')
@UseGuards(AdminGuard)
export class AdminOrdersController {
  constructor(
    private readonly adminOrders: AdminOrdersService,
    private readonly ordersService: OrdersService,
  ) {}

  // GET /api/admin/orders?status=placed&page=1
  @Get()
  list(@Query() query: ListOrdersDto): Promise<AdminOrderPage> {
    return this.adminOrders.list(query);
  }

  // GET /api/admin/orders/:id: the whole order, with items and address
  @Get(':id')
  getOrder(@Param('id', ParseUUIDPipe) id: string): Promise<Order> {
    return this.ordersService.getOrder(id);
  }

  // PATCH /api/admin/orders/:id  { "status": "shipped" }
  @Patch(':id')
  changeStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: UpdateOrderStatusDto,
  ): Promise<Order> {
    return this.adminOrders.changeStatus(id, body.status);
  }
}
