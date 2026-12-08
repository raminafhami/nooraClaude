import {
  IsBoolean,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Min,
} from 'class-validator';

export class CreateProductDto {
  @IsNotEmpty()
  @IsString()
  name: string;

  @IsNotEmpty()
  @IsString()
  categoryId: string;

  @IsNotEmpty()
  @IsNumber()
  @Min(0)
  startIndex: number;

  @IsNotEmpty()
  @IsNumber()
  @Min(0)
  endIndex: number;

  @IsNotEmpty()
  @IsNumber()
  alertThreshold: number;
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
