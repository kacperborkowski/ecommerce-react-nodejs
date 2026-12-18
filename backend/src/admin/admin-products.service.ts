import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import pg from 'pg';
import { UPLOADS_DIR, UPLOADS_URL } from '../app.paths.js';
import { DatabaseService } from '../database/database.service.js';
import type { Product } from '../products/product.interface.js';
import { PRODUCT_COLUMNS } from '../products/products.service.js';
import { CreateProductDto } from './dto/create-product.dto.js';
import { UpdateProductDto } from './dto/update-product.dto.js';
import { detectImageType } from './image-type.js';
import { slugify } from './slug.js';

// Fields an admin may change, and their columns. Column names can't be
// $1 parameters, so only names from this list ever go into the SQL text.
const EDITABLE_COLUMNS = {
  name: 'name',
  description: 'description',
  price: 'price',
  stock: 'stock',
  isActive: 'is_active',
} as const satisfies Record<keyof UpdateProductDto, string>;

@Injectable()
export class AdminProductsService {
  constructor(private readonly db: DatabaseService) {}

  async findOne(productId: number): Promise<Product> {
    const [product] = await this.db.query<Product>(
      `SELECT ${PRODUCT_COLUMNS} FROM products WHERE id = $1`,
      [productId],
    );
    if (!product) {
      throw new NotFoundException(`Product ${productId} not found`);
    }
    return product;
  }

  // A new product. Its page address (slug) is made from the name once and
  // then never changes, so links to the product keep working after renames.
  async create(dto: CreateProductDto): Promise<Product> {
    const slug = slugify(dto.name);
    if (!slug) {
      throw new BadRequestException(
        'The name needs at least one letter or digit',
      );
    }

    try {
      const [product] = await this.db.query<Product>(
        `INSERT INTO products (slug, name, brand, category, description, price, stock)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         RETURNING ${PRODUCT_COLUMNS}`,
        [
          slug,
          dto.name,
          dto.brand,
          dto.category,
          dto.description ?? '',
          dto.price,
          dto.stock,
        ],
      );
      return product;
    } catch (error) {
      // 23505: unique constraint violated. Two names can give the same
      // address, e.g. "Nova 13" and "nova-13", so the check is on the slug.
      if (error instanceof pg.DatabaseError && error.code === '23505') {
        throw new ConflictException(
          `A product with the address /product/${slug} already exists. Choose a different name.`,
        );
      }
      throw error;
    }
  }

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
        'Send at least one of: name, description, price, stock, isActive',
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

  // Saves an uploaded image and makes it the product's image
  async setImage(productId: number, file: Buffer): Promise<Product> {
    const product = await this.findOne(productId);

    const type = detectImageType(file);
    if (!type) {
      throw new BadRequestException('Upload a PNG, JPEG or WebP image');
    }

    // The server picks the name, never the uploader: no "../" tricks and no
    // overwriting other files. The random part also gives each upload a new
    // address, so browsers don't keep showing the old image from their cache.
    const fileName = `${product.slug}-${randomBytes(6).toString('hex')}.${type.extension}`;
    await mkdir(UPLOADS_DIR, { recursive: true });
    await writeFile(path.join(UPLOADS_DIR, fileName), file);

    let updated: Product;
    try {
      [updated] = await this.db.query<Product>(
        `UPDATE products SET image_url = $2, updated_at = now()
         WHERE id = $1
         RETURNING ${PRODUCT_COLUMNS}`,
        [productId, `${UPLOADS_URL}/${fileName}`],
      );
    } catch (error) {
      // The database didn't take it, so the file would be left unused
      await rm(path.join(UPLOADS_DIR, fileName), { force: true });
      throw error;
    }

    await this.removeUploadedImage(product.imageUrl);
    return updated;
  }

  // Deletes a previous upload. Only files in the uploads folder: the demo
  // illustrations (/images/products/...) are part of the project.
  private async removeUploadedImage(imageUrl: string | null): Promise<void> {
    if (!imageUrl?.startsWith(`${UPLOADS_URL}/`)) {
      return;
    }
    // basename: only the file name, so a strange value in the database can't
    // point outside the uploads folder
    const fileName = path.basename(imageUrl);
    await rm(path.join(UPLOADS_DIR, fileName), { force: true });
  }
}
