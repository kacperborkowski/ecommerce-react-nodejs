import {
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Put,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard, CurrentUser } from '../auth/auth.guard.js';
import type { User } from '../auth/user.interface.js';
import { WishlistItem } from './wishlist.interface.js';
import { WishlistService } from './wishlist.service.js';

// Signed-in users only (401 for guests). Every endpoint returns the whole
// wishlist, like the cart does, so the page can show it without asking again.
@Controller('wishlist')
@UseGuards(AuthGuard)
export class WishlistController {
  constructor(private readonly wishlist: WishlistService) {}

  // GET /api/wishlist
  @Get()
  list(@CurrentUser() user: User): Promise<WishlistItem[]> {
    return this.wishlist.list(user.id);
  }

  // PUT /api/wishlist/3: put product 3 on the wishlist. PUT, not POST,
  // because doing it twice has the same result as doing it once.
  @Put(':productId')
  add(
    @CurrentUser() user: User,
    @Param('productId', ParseIntPipe) productId: number,
  ): Promise<WishlistItem[]> {
    return this.wishlist.add(user.id, productId);
  }

  // DELETE /api/wishlist/3
  @Delete(':productId')
  remove(
    @CurrentUser() user: User,
    @Param('productId', ParseIntPipe) productId: number,
  ): Promise<WishlistItem[]> {
    return this.wishlist.remove(user.id, productId);
  }
}
