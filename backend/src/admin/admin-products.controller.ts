import {
  Body,
  Controller,
  Param,
  ParseIntPipe,
  Patch,
  UseGuards,
} from '@nestjs/common';
import { AdminGuard } from '../auth/auth.guard.js';
import type { Product } from '../products/product.interface.js';
import { AdminProductsService } from './admin-products.service.js';
import { UpdateProductDto } from './dto/update-product.dto.js';

// The admin panel lists products with the shop's GET /api/products (with
// search and pages), so only changing them needs an admin endpoint
@Controller('admin/products')
@UseGuards(AdminGuard)
export class AdminProductsController {
  constructor(private readonly adminProducts: AdminProductsService) {}

  // PATCH /api/admin/products/3  { "price": 179900, "stock": 10 }
  @Patch(':id')
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: UpdateProductDto,
  ): Promise<Product> {
    return this.adminProducts.update(id, body);
  }
}
