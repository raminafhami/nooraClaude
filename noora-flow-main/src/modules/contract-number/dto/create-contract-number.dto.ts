import { ApiHideProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { InspectionContractDto } from './inspection-contract.dto';
import {
  IsObject,
  ValidateNested,
  ValidateIf,
  IsNotEmpty,
  IsOptional,
  IsString,
} from 'class-validator';

export class CreateContractNumberDto {
  @IsNotEmpty()
  @IsString()
  title: string;

  @IsNotEmpty()
  @IsString()
  buyerId: string;

  @ValidateIf(
    (contract) => contract.inspection != null || contract.customerId != null,
  )
  @IsString()
  @IsNotEmpty()
  customerId?: string;

  @IsOptional()
  @IsString()
  proforma?: string;

  @IsOptional()
  @IsString()
  @ApiHideProperty()
  branchId?: string;

  @IsObject({ message: 'ثبت نام کالا و کد تعرفه گمرکی الزامی است.' })
  @ValidateNested()
  @Type(() => InspectionContractDto)
  inspection: InspectionContractDto;
}
