import { Product } from '../products/product.interface.js';

// One product on the wishlist. A product hidden in the admin panel stays on
// the list with isActive: false, so the customer sees it's gone instead of
// it disappearing without a word.
export class WishlistItem {
  product!: Product;
  addedAt!: string;
}
