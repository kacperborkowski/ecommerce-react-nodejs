import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { CartModule } from '../cart/cart.module.js';
import { CheckoutController } from './checkout.controller.js';
import { OrdersController } from './orders.controller.js';
import { OrdersService } from './orders.service.js';

@Module({
  // AuthModule: who is signed in (order history).
  // CartModule: which cart becomes the order.
  imports: [AuthModule, CartModule],
  controllers: [CheckoutController, OrdersController],
  providers: [OrdersService],
  // The admin panel shows orders the same way as the shop
  exports: [OrdersService],
})
export class OrdersModule {}
