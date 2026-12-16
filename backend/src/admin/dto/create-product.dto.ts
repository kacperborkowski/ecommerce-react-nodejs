import {
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { Trim } from '../../common/transforms.js';
import { PRODUCT_CATEGORIES } from '../../products/product.interface.js';
import type { ProductCategory } from '../../products/product.interface.js';

// Body of POST /api/admin/products. The address of the product page (slug)
// is made from the name by the server, and the image is uploaded separately.
export class CreateProductDto {
  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  name!: string;

  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  brand!: string;

  @IsIn(PRODUCT_CATEGORIES)
  category!: ProductCategory;

  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(2000)
  description?: string;

  // In grosze, like everywhere in the API
  @IsInt()
  @Min(0)
  @Max(100_000_000)
  price!: number;

  @IsInt()
  @Min(0)
  @Max(100_000)
  stock!: number;
}
