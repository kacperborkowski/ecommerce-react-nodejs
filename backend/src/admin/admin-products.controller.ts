import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBody, ApiConsumes } from '@nestjs/swagger';
import { AdminGuard } from '../auth/auth.guard.js';
import { SearchProductsDto } from '../products/dto/search-products.dto.js';
import type { Product, ProductPage } from '../products/product.interface.js';
import { ProductsService } from '../products/products.service.js';
import { AdminProductsService } from './admin-products.service.js';
import { CreateProductDto } from './dto/create-product.dto.js';
import { UpdateProductDto } from './dto/update-product.dto.js';

const MAX_IMAGE_SIZE = 2 * 1024 * 1024; // 2 MB

@Controller('admin/products')
@UseGuards(AdminGuard)
export class AdminProductsController {
  constructor(
    private readonly adminProducts: AdminProductsService,
    private readonly productsService: ProductsService,
  ) {}

  // GET /api/admin/products?q=nova&page=1: the same search as the shop's
  // GET /api/products, but hidden products are listed too
  @Get()
  list(@Query() query: SearchProductsDto): Promise<ProductPage> {
    return this.productsService.findAll(query, { includeHidden: true });
  }

  // POST /api/admin/products  { name, brand, category, description, price, stock }
  @Post()
  create(@Body() body: CreateProductDto): Promise<Product> {
    return this.adminProducts.create(body);
  }

  // GET /api/admin/products/3: one product, for the edit form
  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number): Promise<Product> {
    return this.adminProducts.findOne(id);
  }

  // PATCH /api/admin/products/3  { "price": 179900, "stock": 10 }
  @Patch(':id')
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: UpdateProductDto,
  ): Promise<Product> {
    return this.adminProducts.update(id, body);
  }

  // POST /api/admin/products/3/image, a form with one file in the "image" field
  // (multipart/form-data, like an <input type="file"> in a <form>).
  // FileInterceptor reads it into memory, up to 2 MB: anything bigger is
  // refused with 413 before it's fully received.
  @Post(':id/image')
  // For the API description: the body is a form with a file, not JSON
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['image'],
      properties: {
        image: {
          type: 'string',
          format: 'binary',
          description: 'PNG, JPEG or WebP, up to 2 MB',
        },
      },
    },
  })
  @UseInterceptors(
    FileInterceptor('image', {
      limits: { fileSize: MAX_IMAGE_SIZE, files: 1 },
    }),
  )
  uploadImage(
    @Param('id', ParseIntPipe) id: number,
    @UploadedFile() file: { buffer: Buffer } | undefined,
  ): Promise<Product> {
    if (!file) {
      throw new BadRequestException('Send the image in the "image" field');
    }
    return this.adminProducts.setImage(id, file.buffer);
  }
}
