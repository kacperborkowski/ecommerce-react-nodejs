import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Req,
  Res,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { setCartCookie } from './cart-cookie.js';
import { CartOwnerResolver } from './cart-owner.js';
import { Cart } from './cart.interface.js';
import { CartService } from './cart.service.js';
import { AddCartItemDto } from './dto/add-cart-item.dto.js';
import { UpdateCartItemDto } from './dto/update-cart-item.dto.js';

// Every endpoint works for guests (cart in a cookie) and signed-in users
// (cart of the account). passthrough: true lets us set or clear a cookie and
// still return the cart as JSON.
@Controller('cart')
export class CartController {
  constructor(
    private readonly cartService: CartService,
    private readonly cartOwner: CartOwnerResolver,
  ) {}

  // GET /api/cart
  @Get()
  async getCart(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<Cart> {
    return this.cartService.getCart(await this.cartOwner.resolve(req, res));
  }

  // POST /api/cart/items  { "productId": 3, "quantity": 1 }
  @Post('items')
  async addItem(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
    @Body() body: AddCartItemDto,
  ): Promise<Cart> {
    const owner = await this.cartOwner.resolve(req, res);
    const { cartId, cart } = await this.cartService.addItem(
      owner,
      body.productId,
      body.quantity,
    );

    // A guest's browser has to remember the cart. A signed-in user's cart is
    // found through the account, so no cookie is needed.
    if (owner.userId === null) {
      setCartCookie(res, cartId);
    }
    return cart;
  }

  // PATCH /api/cart/items/3  { "quantity": 2 }
  // ParseIntPipe turns "3" from the URL into a number, or returns 400
  @Patch('items/:productId')
  async updateItem(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
    @Param('productId', ParseIntPipe) productId: number,
    @Body() body: UpdateCartItemDto,
  ): Promise<Cart> {
    return this.cartService.updateItem(
      await this.cartOwner.resolve(req, res),
      productId,
      body.quantity,
    );
  }

  // DELETE /api/cart/items/3
  @Delete('items/:productId')
  async removeItem(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
    @Param('productId', ParseIntPipe) productId: number,
  ): Promise<Cart> {
    return this.cartService.removeItem(
      await this.cartOwner.resolve(req, res),
      productId,
    );
  }
}
