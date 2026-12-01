import {
  Body,
  Controller,
  Get,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { AuthGuard, CurrentUser } from '../auth/auth.guard.js';
import { AuthService } from '../auth/auth.service.js';
import { readSessionToken } from '../auth/session-cookie.js';
import type { User } from '../auth/user.interface.js';
import { clearCartCookie, readCartId } from '../cart/cart-cookie.js';
import { PlaceOrderDto } from './dto/place-order.dto.js';
import { Order, OrderSummary } from './order.interface.js';
import { OrdersService } from './orders.service.js';

@Controller('orders')
export class OrdersController {
  constructor(
    private readonly ordersService: OrdersService,
    private readonly authService: AuthService,
  ) {}

  // POST /api/orders: turns the cart from the cookie into an order.
  // Works for guests too; a logged-in user's order is linked to the account.
  @Post()
  async placeOrder(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
    @Body() body: PlaceOrderDto,
  ): Promise<Order> {
    const user = await this.authService.getUserBySession(readSessionToken(req));
    const { order, created } = await this.ordersService.placeOrder(
      readCartId(req),
      body,
      user?.id ?? null,
    );

    // 201 Created for a new order, 200 OK when the same request is repeated
    res.status(created ? HttpStatus.CREATED : HttpStatus.OK);
    // The cart was turned into the order, so the browser can forget it
    clearCartCookie(res);
    return order;
  }

  // GET /api/orders: the logged-in user's orders, newest first; 401 for guests
  @Get()
  @UseGuards(AuthGuard)
  getMyOrders(@CurrentUser() user: User): Promise<OrderSummary[]> {
    return this.ordersService.getOrdersForUser(user.id);
  }

  // GET /api/orders/:id, for the order confirmation page.
  // The id is a random UUID, so it works like a private link.
  // ParseUUIDPipe answers 400 for anything that isn't a UUID.
  @Get(':id')
  getOrder(@Param('id', ParseUUIDPipe) id: string): Promise<Order> {
    return this.ordersService.getOrder(id);
  }
}
