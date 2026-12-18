import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { OrdersModule } from '../orders/orders.module.js';
import { ProductsModule } from '../products/products.module.js';
import { AdminOrdersController } from './admin-orders.controller.js';
import { AdminOrdersService } from './admin-orders.service.js';
import { AdminProductsController } from './admin-products.controller.js';
import { AdminProductsService } from './admin-products.service.js';

// Endpoints of the admin panel, all under /api/admin and all for admins only
@Module({
  // AuthModule: AdminGuard. OrdersModule: the full order, like in the shop.
  imports: [AuthModule, OrdersModule, ProductsModule],
  controllers: [AdminOrdersController, AdminProductsController],
  providers: [AdminOrdersService, AdminProductsService],
})
export class AdminModule {}
