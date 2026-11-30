import { Type } from 'class-transformer';
import {
  InspectionContractDto,
  InspectionContractServiceDto,
} from './inspection-contract.dto';
import {
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsIn,
  IsOptional,
  IsNotEmpty,
  IsObject,
  IsString,
  ValidateIf,
  ValidateNested,
} from 'class-validator';

export class UpdateContractNumberDto {
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  title?: string;

  @IsOptional()
  @IsString()
  @IsNotEmpty()
  buyerId?: string;

  @IsOptional()
  @IsString()
  customerId?: string;

  @IsOptional()
  @IsString()
  proforma?: string;

  @ValidateIf((_contract, value) => value !== undefined)
  @IsObject()
  @ValidateNested()
  @Type(() => InspectionContractDto)
  inspection?: InspectionContractDto;

  @IsOptional()
  @IsBoolean()
  isDeleted?: boolean;

  @ValidateIf((_contract, value) => value !== undefined)
  @IsArray()
  @ArrayUnique((service: InspectionContractServiceDto) => service?.id)
  @ValidateNested({ each: true })
  @Type(() => InspectionContractServiceDto)
  inspectionServices?: InspectionContractServiceDto[];

  @ValidateIf((_contract, value) => value !== undefined)
  @IsObject()
  @ValidateNested()
  @Type(() => InspectionContractServiceDto)
  inspectionService?: InspectionContractServiceDto;

  @ValidateIf((_contract, value) => value !== undefined)
  @IsArray()
  @ArrayUnique()
  @IsIn(
    [
      'pre-shipment',
      'destination',
      'random',
      'complete',
      'count',
      'weight',
      'shipping-docs',
      'visual',
      'marking',
      'lab',
      'loaded-goods',
      'labeling',
      'container',
      'port',
      'ic',
      'lc',
      'coi',
      'voc2',
      'loading-report',
    ],
    { each: true },
  )
  inspectionScope?: string[];
}
