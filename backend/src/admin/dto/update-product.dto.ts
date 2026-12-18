import {
  IsBoolean,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { Trim } from '../../common/transforms.js';

// Body of PATCH /api/admin/products/:id. Every field is optional: only the
// fields sent are changed, e.g. { "stock": 15 }.
export class UpdateProductDto {
  @IsOptional()
  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  name?: string;

  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(2000)
  description?: string;

  // In grosze, like everywhere in the API. The upper limit (1 million PLN)
  // catches typos such as an extra zero or two.
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(100_000_000)
  price?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(100_000)
  stock?: number;

  // false hides the product in the shop, true shows it again
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
