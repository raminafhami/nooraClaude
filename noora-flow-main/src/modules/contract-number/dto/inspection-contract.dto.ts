import { Type } from 'class-transformer';
import {
  IsArray,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

import { currencies as Currency } from 'src/common/const/enums';

const currencies = Object.values(Currency);
const decimal = /^\d{1,16}(\.\d{1,6})?$/;

export class InspectionContractServiceDto {
  @IsString()
  @IsNotEmpty()
  id: string;

  @IsIn(['ic', 'lc', 'coi', 'voc2', 'loading'])
  type: string;

  @IsIn(['source', 'destination'])
  method: string;

  @IsIn(['official', 'unofficial'])
  requestType: string;

  @Matches(decimal)
  amount: string;

  @IsIn(currencies)
  currency: string;

  @IsInt()
  @Min(0)
  loadingDays: number;

  @IsInt()
  @Min(0)
  psiDays: number;

  @IsIn(['buyer', 'customer'])
  payer: string;
}

export class InspectionContractDto {
  @IsIn([
    'goods',
    'agri',
    'petroleum',
    'physical',
    'vehicle-type-approval',
    'cop',
  ])
  type: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  referenceNo: string;

  @IsIn(['proforma', 'registration', 'lc'])
  referenceType: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  importerName?: string;

  @IsOptional()
  @IsIn(['', 'normal', 'high', 'very-high'])
  riskLevel?: string;

  @IsOptional()
  @IsString()
  customsDeclarationNo?: string;

  @IsOptional()
  @IsString()
  registrationOrderNo?: string;

  @IsOptional()
  @Matches(/^(|\d{4}\/\d{2}\/\d{2})$/)
  proformaDate?: string;

  @IsOptional()
  @IsString()
  destinationCustoms?: string;

  @IsOptional()
  @IsString()
  inspectionCity?: string;

  @IsArray()
  @IsString({ each: true })
  goods: string[];

  @IsArray()
  @Matches(/^\d{8}$/, {
    each: true,
    message: 'each value in tariffCodes must be an 8-digit HS code',
  })
  tariffCodes: string[];

  @Matches(decimal)
  proformaAmount: string;

  @IsIn(currencies)
  proformaCurrency: string;
}
