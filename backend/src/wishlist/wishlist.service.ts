import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DatabaseService } from '../database/database.service.js';
import type { Product } from '../products/product.interface.js';
import { PRODUCT_COLUMNS } from '../products/products.service.js';
import { WishlistItem } from './wishlist.interface.js';

// Plenty for saving things for later; stops a script from adding the whole
// catalog thousands of times over
export const MAX_WISHLIST_SIZE = 100;

@Injectable()
export class WishlistService {
  constructor(private readonly db: DatabaseService) {}

  // The user's wishlist, the most recently added first
  async list(userId: number): Promise<WishlistItem[]> {
    const rows = await this.db.query<Product & { addedAt: Date }>(
      `SELECT ${PRODUCT_COLUMNS}, w.added_at AS "addedAt"
       FROM wishlist_items w
       JOIN products ON products.id = w.product_id
       WHERE w.user_id = $1
       ORDER BY w.added_at DESC, w.product_id`,
      [userId],
    );

    return rows.map(({ addedAt, ...product }) => ({
      product,
      addedAt: addedAt.toISOString(),
    }));
  }

  // Adding a product that's already there changes nothing (and isn't an
  // error), so a double click or a retried request is harmless
  async add(userId: number, productId: number): Promise<WishlistItem[]> {
    // Like the cart: hidden products can't be added, as if they didn't exist
    const [product] = await this.db.query(
      'SELECT 1 FROM products WHERE id = $1 AND is_active',
      [productId],
    );
    if (!product) {
      throw new NotFoundException(`Product ${productId} not found`);
    }

    // Only inserted while the list has room. Two requests at the very same
    // moment could both see 99 and go one over the limit; for a wishlist that
    // doesn't matter (unlike the sign-in limit, which locks for this reason).
    const inserted = await this.db.query(
      `INSERT INTO wishlist_items (user_id, product_id)
       SELECT $1, $2
       WHERE (SELECT count(*) FROM wishlist_items WHERE user_id = $1) < $3
       ON CONFLICT (user_id, product_id) DO NOTHING
       RETURNING product_id`,
      [userId, productId, MAX_WISHLIST_SIZE],
    );

    if (inserted.length === 0 && !(await this.has(userId, productId))) {
      throw new ConflictException(
        `Your wishlist is full (${MAX_WISHLIST_SIZE} products). Remove some to add more.`,
      );
    }

    return this.list(userId);
  }

  // Removing a product that isn't there changes nothing either
  async remove(userId: number, productId: number): Promise<WishlistItem[]> {
    await this.db.query(
      'DELETE FROM wishlist_items WHERE user_id = $1 AND product_id = $2',
      [userId, productId],
    );
    return this.list(userId);
  }

  private async has(userId: number, productId: number): Promise<boolean> {
    const rows = await this.db.query(
      'SELECT 1 FROM wishlist_items WHERE user_id = $1 AND product_id = $2',
      [userId, productId],
    );
    return rows.length > 0;
  }
}
