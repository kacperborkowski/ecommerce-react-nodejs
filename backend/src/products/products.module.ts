import { Module } from '@nestjs/common';
import { ProductsController } from './products.controller.js';
import { ProductsService } from './products.service.js';

@Module({
  controllers: [ProductsController],
  providers: [ProductsService],
  // The admin panel returns edited products in the same shape as the shop
  exports: [ProductsService],
})
export class ProductsModule {}
