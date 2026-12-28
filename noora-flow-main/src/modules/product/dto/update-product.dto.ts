import { OmitType, PartialType } from '@nestjs/swagger';
import { CreateProductDto } from './create-product.dto';
import { IsInt, IsOptional, Min, IsMongoId, Max } from 'class-validator';

export class UpdateProductDto extends PartialType(
  OmitType(CreateProductDto, ['startIndex', 'endIndex'] as const),
) {
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(Number.MAX_SAFE_INTEGER)
  inventoryVersion?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(Number.MAX_SAFE_INTEGER)
  availableQuantity?: number;

  @IsOptional()
  @IsMongoId()
  adjustStockId?: string;
}
