import { Injectable } from '@nestjs/common';
import type { Request, Response } from 'express';
import { AuthService } from '../auth/auth.service.js';
import { readSessionToken } from '../auth/session-cookie.js';
import { clearCartCookie, readCartId } from './cart-cookie.js';
import { CartService } from './cart.service.js';

// Whose cart a request uses:
// - a signed-in user: the cart of their account (userId), on every device
// - a guest: the cart from the cartId cookie (guestCartId)
export type CartOwner =
  | { userId: number; guestCartId?: undefined }
  | { userId: null; guestCartId: string | undefined };

// Used by the cart and orders controllers, so both find the cart the same way
@Injectable()
export class CartOwnerResolver {
  constructor(
    private readonly authService: AuthService,
    private readonly cartService: CartService,
  ) {}

  async resolve(req: Request, res: Response): Promise<CartOwner> {
    const user = await this.authService.getUserBySession(readSessionToken(req));
    const guestCartId = readCartId(req);

    if (!user) {
      return { userId: null, guestCartId };
    }

    // Signed in, but the browser still has a guest cart: what the user added
    // before signing in moves to the account's cart. The cookie is no longer
    // needed, the account identifies the cart from now on.
    if (guestCartId) {
      await this.cartService.mergeGuestCart(user.id, guestCartId);
      clearCartCookie(res);
    }

    return { userId: user.id };
  }
}
