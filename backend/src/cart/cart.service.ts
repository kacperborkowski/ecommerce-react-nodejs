import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { isUUID } from 'class-validator';
import { DatabaseService } from '../database/database.service.js';
import type { CartOwner } from './cart-owner.js';
import { Cart, CartItem } from './cart.interface.js';

const MAX_QUANTITY = 99;

type CartItemRow = Omit<CartItem, 'lineTotal'>;

@Injectable()
export class CartService {
  constructor(private readonly db: DatabaseService) {}

  // No cart yet simply means an empty cart. Viewing the cart doesn't create
  // one, so visitors who never add anything leave no rows.
  async getCart(owner: CartOwner): Promise<Cart> {
    const cartId = await this.findCartId(owner);
    return cartId ? this.getCartById(cartId) : this.toCart([]);
  }

  // The id of the owner's cart, or undefined if they have none yet
  async findCartId(owner: CartOwner): Promise<string | undefined> {
    if (owner.userId !== null) {
      const [cart] = await this.db.query<{ id: string }>(
        'SELECT id FROM carts WHERE user_id = $1',
        [owner.userId],
      );
      return cart?.id;
    }

    if (!this.isValidId(owner.guestCartId)) {
      return undefined;
    }

    // Only a cart without an account. Otherwise someone who copied the cookie
    // of a signed-in user (or the same browser after logging out) could see
    // and change that user's cart.
    const [cart] = await this.db.query<{ id: string }>(
      'SELECT id FROM carts WHERE id = $1 AND user_id IS NULL',
      [owner.guestCartId],
    );
    return cart?.id;
  }

  private async getCartById(cartId: string): Promise<Cart> {
    // JOIN takes the current name and price from products for every item
    const rows = await this.db.query<CartItemRow>(
      `SELECT p.id AS "productId", p.slug, p.name, p.brand,
              p.image_url AS "imageUrl", p.price, p.stock, ci.quantity,
              p.is_active AS "available"
       FROM cart_items ci
       JOIN products p ON p.id = ci.product_id
       WHERE ci.cart_id = $1
       ORDER BY ci.created_at, p.id`,
      [cartId],
    );

    return this.toCart(rows);
  }

  // Adds a product, or increases its quantity if it's already in the cart.
  // Returns the cart id too, because a new guest cart needs a cookie.
  async addItem(
    owner: CartOwner,
    productId: number,
    quantity = 1,
  ): Promise<{ cartId: string; cart: Cart }> {
    // A hidden product can't be added, like one that doesn't exist
    const [product] = await this.db.query<{ stock: number }>(
      'SELECT stock FROM products WHERE id = $1 AND is_active',
      [productId],
    );
    if (!product) {
      throw new NotFoundException(`Product ${productId} not found`);
    }

    const limit = Math.min(product.stock, MAX_QUANTITY);
    // Fail before creating a cart, so an impossible request leaves no empty cart
    if (quantity > limit) {
      throw this.stockLimitError(limit);
    }

    const id = await this.findOrCreateCart(owner);

    // ON CONFLICT: the product is already in this cart (same primary key), so
    // add to its quantity instead of inserting a second row.
    // The WHERE checks the limit in the same statement, so two quick clicks
    // can't push the quantity above the stock. If the limit would be exceeded,
    // nothing changes and RETURNING gives no rows.
    // ::uuid and ::int tell Postgres the parameter types, which it can't
    // guess inside a SELECT.
    const [item] = await this.db.query<{ quantity: number }>(
      `INSERT INTO cart_items (cart_id, product_id, quantity)
       SELECT $1::uuid, $2::int, $3::int
       WHERE $3::int <= $4::int
       ON CONFLICT (cart_id, product_id) DO UPDATE
         SET quantity = cart_items.quantity + EXCLUDED.quantity,
             updated_at = now()
         WHERE cart_items.quantity + EXCLUDED.quantity <= $4::int
       RETURNING quantity`,
      [id, productId, quantity, limit],
    );
    if (!item) {
      throw this.stockLimitError(limit);
    }

    await this.touchCart(id);
    return { cartId: id, cart: await this.getCartById(id) };
  }

  // Sets the quantity of a product that is already in the cart
  async updateItem(
    owner: CartOwner,
    productId: number,
    quantity: number,
  ): Promise<Cart> {
    const id = await this.requireCartId(owner, productId);

    const [item] = await this.db.query<{
      stock: number;
      name: string;
      isActive: boolean;
    }>(
      `SELECT p.stock, p.name, p.is_active AS "isActive"
       FROM cart_items ci
       JOIN products p ON p.id = ci.product_id
       WHERE ci.cart_id = $1 AND ci.product_id = $2`,
      [id, productId],
    );
    if (!item) {
      throw this.itemNotFoundError(productId);
    }
    // Hidden after it was added: it can only be removed now
    if (!item.isActive) {
      throw new ConflictException(
        `${item.name} is no longer available. Remove it from your cart.`,
      );
    }

    const limit = Math.min(item.stock, MAX_QUANTITY);
    if (quantity > limit) {
      throw this.stockLimitError(limit);
    }

    await this.db.query(
      `UPDATE cart_items
       SET quantity = $3, updated_at = now()
       WHERE cart_id = $1 AND product_id = $2`,
      [id, productId, quantity],
    );

    await this.touchCart(id);
    return this.getCartById(id);
  }

  async removeItem(owner: CartOwner, productId: number): Promise<Cart> {
    const id = await this.requireCartId(owner, productId);

    // RETURNING tells us whether a row was actually deleted
    const deleted = await this.db.query(
      `DELETE FROM cart_items
       WHERE cart_id = $1 AND product_id = $2
       RETURNING product_id`,
      [id, productId],
    );
    if (deleted.length === 0) {
      throw this.itemNotFoundError(productId);
    }

    await this.touchCart(id);
    return this.getCartById(id);
  }

  // Moves a guest cart into the account's cart after signing in, in one
  // transaction: either everything moves, or nothing changes.
  async mergeGuestCart(userId: number, guestCartId: string): Promise<void> {
    if (!this.isValidId(guestCartId)) {
      return;
    }

    await this.db.transaction(async (tx) => {
      // FOR UPDATE locks the guest cart. If two requests try to merge it at
      // the same moment (e.g. the header and the cart page load together),
      // the second one waits, then finds it already merged and does nothing.
      const [guestCart] = await tx.query<{ id: string }>(
        'SELECT id FROM carts WHERE id = $1 AND user_id IS NULL FOR UPDATE',
        [guestCartId],
      );
      if (!guestCart) {
        return;
      }

      const [userCart] = await tx.query<{ id: string }>(
        'SELECT id FROM carts WHERE user_id = $1 FOR UPDATE',
        [userId],
      );

      // The account has no cart yet: the guest cart simply becomes its cart
      if (!userCart) {
        await tx.query(
          'UPDATE carts SET user_id = $2, updated_at = now() WHERE id = $1',
          [guestCartId, userId],
        );
        return;
      }

      // Both carts exist: copy the guest items into the account's cart.
      // A product that is in both gets the quantities added up, but not above
      // the stock (or 99). If one of the carts already had more than the
      // stock allows, that larger quantity is kept: we don't silently take
      // away what the user chose, checkout will ask them to fix it.
      await tx.query(
        `INSERT INTO cart_items (cart_id, product_id, quantity)
         SELECT $1, product_id, quantity
         FROM cart_items
         WHERE cart_id = $2
         ON CONFLICT (cart_id, product_id) DO UPDATE
           SET quantity = LEAST(
                 cart_items.quantity + EXCLUDED.quantity,
                 GREATEST(
                   (SELECT stock FROM products WHERE id = EXCLUDED.product_id),
                   cart_items.quantity,
                   EXCLUDED.quantity
                 ),
                 ${MAX_QUANTITY}
               ),
               updated_at = now()`,
        [userCart.id, guestCartId],
      );

      // The guest cart and its items (ON DELETE CASCADE) are no longer needed
      await tx.query('DELETE FROM carts WHERE id = $1', [guestCartId]);
      await tx.query('UPDATE carts SET updated_at = now() WHERE id = $1', [
        userCart.id,
      ]);
    });
  }

  // Changing an item needs an existing cart: without one there is nothing
  // to change
  private async requireCartId(
    owner: CartOwner,
    productId: number,
  ): Promise<string> {
    const cartId = await this.findCartId(owner);
    if (!cartId) {
      throw this.itemNotFoundError(productId);
    }
    return cartId;
  }

  private itemNotFoundError(productId: number): NotFoundException {
    return new NotFoundException(`Product ${productId} is not in the cart`);
  }

  private async findOrCreateCart(owner: CartOwner): Promise<string> {
    const existing = await this.findCartId(owner);
    if (existing) {
      return existing;
    }

    if (owner.userId !== null) {
      // ON CONFLICT: if another request created the account's cart a moment
      // ago, use that one. UNIQUE (user_id) guarantees there is only one.
      const [cart] = await this.db.query<{ id: string }>(
        `INSERT INTO carts (user_id) VALUES ($1)
         ON CONFLICT (user_id) DO UPDATE SET updated_at = now()
         RETURNING id`,
        [owner.userId],
      );
      return cart.id;
    }

    // DEFAULT VALUES: every column uses its default, including a new UUID
    const [created] = await this.db.query<{ id: string }>(
      'INSERT INTO carts DEFAULT VALUES RETURNING id',
    );
    return created.id;
  }

  // updated_at shows when the cart was last used, e.g. to clean up old carts
  private async touchCart(cartId: string): Promise<void> {
    await this.db.query('UPDATE carts SET updated_at = now() WHERE id = $1', [
      cartId,
    ]);
  }

  // The id comes from a cookie, which anyone can edit. Postgres would throw
  // an error for text that isn't a UUID, so check the format first.
  private isValidId(cartId: string | undefined): cartId is string {
    return cartId !== undefined && isUUID(cartId);
  }

  private stockLimitError(limit: number): ConflictException {
    return new ConflictException(
      limit === 0
        ? 'This product is out of stock'
        : `You can add at most ${limit} of this product`,
    );
  }

  private toCart(rows: CartItemRow[]): Cart {
    const items = rows.map((row) => ({
      ...row,
      lineTotal: row.price * row.quantity,
    }));

    // Totals count only what can be bought: a product hidden in the admin
    // panel stays on the list, but not in the badge or the subtotal
    const available = items.filter((item) => item.available);
    return {
      items,
      totalQuantity: available.reduce((sum, item) => sum + item.quantity, 0),
      subtotal: available.reduce((sum, item) => sum + item.lineTotal, 0),
    };
  }
}
