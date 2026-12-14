import {
  IsBoolean,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Min,
} from 'class-validator';

/**
 * Category is always required.
 * Counter mode (default): startIndex + endIndex (or startIndex + quantity).
 * Quantity-only: useCounter=false + quantity (+ optional unit).
 */
export class CreateProductDto {
  @IsNotEmpty()
  @IsString()
  name: string;

  @IsNotEmpty()
  @IsString()
  categoryId: string;

  @IsOptional()
  @IsString()
  @Matches(/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/)
  operationalKey?: string;

  @IsNotEmpty()
  @IsNumber()
  alertThreshold: number;

  @IsOptional()
  @IsBoolean()
  useCounter?: boolean;

  @IsOptional()
  @IsNumber()
  @Min(0)
  startIndex?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  endIndex?: number;

  @IsOptional()
  @IsNumber()
  @Min(1)
  quantity?: number;

  @IsOptional()
  @IsString()
  unit?: string;
}

/**
 * Counter mode (default): startIndex+endIndex, or startIndex+quantity.
 * Quantity-only: useCounter=false + quantity (+ optional unit).
 * Controller enforces the combination.
 */
export class AddStockItemDto {
  @IsOptional()
  @IsBoolean()
  useCounter?: boolean;

  @IsOptional()
  @IsNumber()
  @Min(0)
  startIndex?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  endIndex?: number;

  @IsOptional()
  @IsNumber()
  @Min(1)
  quantity?: number;

  @IsOptional()
  @IsString()
  unit?: string;
}
