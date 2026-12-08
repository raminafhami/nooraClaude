import {
  IsEnum,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Min,
  ValidateIf,
} from 'class-validator';
import {
  DEFAULT_PRODUCT_INVENTORY_TYPE,
  ProductInventoryType,
} from '../product-inventory-type.enum';

export class CreateProductDto {
  @IsNotEmpty()
  @IsString()
  name: string;

  @IsNotEmpty()
  @IsString()
  categoryId: string;

  @IsOptional()
  @IsEnum(ProductInventoryType)
  inventoryType?: ProductInventoryType = DEFAULT_PRODUCT_INVENTORY_TYPE;

  @ValidateIf(
    (o) =>
      (o.inventoryType ?? DEFAULT_PRODUCT_INVENTORY_TYPE) ===
      ProductInventoryType.SERIALIZED,
  )
  @IsNotEmpty()
  @IsNumber()
  @Min(0)
  startIndex?: number;

  @ValidateIf(
    (o) =>
      (o.inventoryType ?? DEFAULT_PRODUCT_INVENTORY_TYPE) ===
      ProductInventoryType.SERIALIZED,
  )
  @IsNotEmpty()
  @IsNumber()
  @Min(0)
  endIndex?: number;

  @ValidateIf(
    (o) =>
      (o.inventoryType ?? DEFAULT_PRODUCT_INVENTORY_TYPE) ===
      ProductInventoryType.QUANTITY,
  )
  @IsNotEmpty()
  @IsNumber()
  @Min(0)
  initialQuantity?: number;

  @ValidateIf(
    (o) =>
      (o.inventoryType ?? DEFAULT_PRODUCT_INVENTORY_TYPE) ===
      ProductInventoryType.QUANTITY,
  )
  @IsOptional()
  @IsString()
  unit?: string;

  @IsNotEmpty()
  @IsNumber()
  alertThreshold: number;
}

export class AddStockItemDto {
  @ValidateIf((o) => o.quantity == null)
  @IsNotEmpty()
  @IsNumber()
  @Min(0)
  startIndex?: number;

  @ValidateIf((o) => o.quantity == null)
  @IsNotEmpty()
  @IsNumber()
  @Min(0)
  endIndex?: number;

  @ValidateIf((o) => o.startIndex == null && o.endIndex == null)
  @IsNotEmpty()
  @IsNumber()
  @Min(0)
  quantity?: number;
}