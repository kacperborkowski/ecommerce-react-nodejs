import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { CartOwnerResolver } from './cart-owner.js';
import { CartController } from './cart.controller.js';
import { CartService } from './cart.service.js';

@Module({
  // Who is signed in decides which cart is used
  imports: [AuthModule],
  controllers: [CartController],
  providers: [CartService, CartOwnerResolver],
  // Orders turn the same cart into an order
  exports: [CartService, CartOwnerResolver],
})
export class CartModule {}
