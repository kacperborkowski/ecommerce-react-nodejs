import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DatabaseService } from '../database/database.service.js';
import type { Product } from '../products/product.interface.js';
import { PRODUCT_COLUMNS } from '../products/products.service.js';
import { UpdateProductDto } from './dto/update-product.dto.js';

// Fields an admin may change, and their columns. Column names can't be
// $1 parameters, so only names from this list ever go into the SQL text.
const EDITABLE_COLUMNS = {
  name: 'name',
  description: 'description',
  price: 'price',
  stock: 'stock',
} as const satisfies Record<keyof UpdateProductDto, string>;

@Injectable()
export class AdminProductsService {
  constructor(private readonly db: DatabaseService) {}

  async update(productId: number, changes: UpdateProductDto): Promise<Product> {
    // e.g. { price: 99900, stock: 5 } → "price = $2, stock = $3"
    const params: unknown[] = [productId];
    const assignments: string[] = [];

    for (const [field, column] of Object.entries(EDITABLE_COLUMNS)) {
      const value = changes[field as keyof UpdateProductDto];
      if (value !== undefined) {
        params.push(value);
        assignments.push(`${column} = $${params.length}`);
      }
    }

    if (assignments.length === 0) {
      throw new BadRequestException(
        'Send at least one of: name, description, price, stock',
      );
    }

    // The shop reads prices and stock straight from this table, so the change
    // shows up for customers right away. Orders already placed keep their own
    // copy of the price (order_items), so they don't change.
    const [product] = await this.db.query<Product>(
      `UPDATE products
       SET ${assignments.join(', ')}, updated_at = now()
       WHERE id = $1
       RETURNING ${PRODUCT_COLUMNS}`,
      params,
    );

    if (!product) {
      throw new NotFoundException(`Product ${productId} not found`);
    }
    return product;
  }
}
