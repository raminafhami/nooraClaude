import { OmitType, PartialType } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayNotEmpty,
  IsArray,
  IsBoolean,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
} from 'class-validator';

export class CreateProductTransferDto {
  @IsOptional()
  @IsString()
  branchId: string;

  @IsOptional()
  @IsString()
  userId?: string;

  @IsNotEmpty()
  @IsString()
  stockId: string;

  @IsNotEmpty()
  @IsNumber()
  qty: number;

  @IsOptional()
  @IsString()
  description: string;

  /** true/omitted: advance serial counter. false: quantity-only lots. */
  @IsOptional()
  @IsBoolean()
  useCounter?: boolean;

  @IsOptional()
  @IsString()
  unit?: string;
}

export class CreateProductTransferBatchDto extends PartialType(
  OmitType(CreateProductTransferDto, ['stockId'] as const),
) {}

class ChangeHistoryDataItemDto {
  @IsArray()
  @ArrayNotEmpty()
  @Type(() => Number)
  usedCodes: number[];

  @IsNotEmpty()
  productId: string;
}

export class ChangeHistoryDataDto {
  @IsArray()
  @ArrayNotEmpty()
  historyItems: ChangeHistoryDataItemDto[];
}
