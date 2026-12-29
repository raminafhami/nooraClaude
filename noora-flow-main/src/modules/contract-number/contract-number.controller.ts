import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  Query,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { ContractNumberService } from './contract-number.service';
import { CreateContractNumberDto } from './dto/create-contract-number.dto';
import { UpdateContractNumberDto } from './dto/update-contract-number.dto';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CheckPermissions } from '../iam/authentication/decorators/permissions.decorator';
import { PermissionAction, Subjects } from '../iam/authentication/enums';
import { ActiveUserData } from '../iam/authentication/interfaces/active-user-data.interface';
import { ActiveUser } from '../iam/authentication/decorators/active-user.decorator';
import { GetQueryDto } from '../process-instances/dtos';

@ApiTags('contract-number')
@ApiBearerAuth('token')
@Controller('contract-number')
export class ContractNumberController {
  constructor(private readonly contractNumberService: ContractNumberService) {}

  @CheckPermissions({
    action: PermissionAction.CREATE,
    subject: Subjects.CONTRACT_NUMBER,
  })
  @Post()
  async create(
    @ActiveUser() activeUser: ActiveUserData,
    @Body() createContractNumberDto: CreateContractNumberDto,
  ) {
    const CN = await this.contractNumberService.createCN({
      ...createContractNumberDto,
      branchId: activeUser.branchId ?? null,
      createdBy: activeUser.id,
    });
    return CN;
  }

  @CheckPermissions({
    action: PermissionAction.READ,
    subject: Subjects.CONTRACT_NUMBER,
  })
  @Get()
  async findAll(@Query() queryDto: GetQueryDto) {
    const data = await this.contractNumberService.findAll(queryDto);
    return data;
  }

  @CheckPermissions({
    action: PermissionAction.READ,
    subject: Subjects.CONTRACT_NUMBER,
  })
  @Get('goods-suggestions')
  goodsSuggestions(@Query('q') query: string, @ActiveUser() user: ActiveUserData) {
    return this.contractNumberService.goodsSuggestions(query, user.branchId);
  }

  @CheckPermissions({
    action: PermissionAction.READ,
    subject: Subjects.CONTRACT_NUMBER,
  })
  @Get(':id')
  async findOne(@Param('id') id: string) {
    const contractNumber = await this.contractNumberService.findById(id);
    if (!contractNumber) {
      throw new NotFoundException('contract number not exist');
    }
    return contractNumber;
  }

  @CheckPermissions({
    action: PermissionAction.UPDATE,
    subject: Subjects.CONTRACT_NUMBER,
  })
  @Patch(':id')
  async update(
    @Param('id') id: string,
    @Body() updateContractNumberDto: UpdateContractNumberDto,
  ) {
    const {
      inspection,
      inspectionServices,
      inspectionService,
      inspectionScope,
      ...changes
    } = updateContractNumberDto;
    if (inspectionService) {
      if (
        inspection ||
        inspectionServices ||
        inspectionScope ||
        Object.keys(changes).length
      ) {
        throw new BadRequestException('ویرایش یک خدمت باید جداگانه ثبت شود.');
      }
      const result = await this.contractNumberService.findOneAndUpdate(
        {
          _id: id,
          isDeleted: { $ne: true },
          'inspection.services.id': inspectionService.id,
        },
        { $set: { 'inspection.services.$': inspectionService } },
      );
      if (!result) {
        throw new NotFoundException('خدمت قرارداد پیدا نشد.');
      }
      return result;
    }

    const parameters: Record<string, unknown> = { ...changes };

    if (inspection) {
      await this.contractNumberService.validateInspectionTariffs(inspection);
      if (!changes.customerId) {
        throw new BadRequestException('مشتری قرارداد را انتخاب کنید.');
      }
      if (inspection.referenceNo != null) {
        await this.contractNumberService.assertUniqueReferenceNo(
          inspection.referenceNo,
          id,
        );
      }
      for (const [field, value] of Object.entries(inspection)) {
        parameters[`inspection.${field}`] = value;
      }
    }

    if (inspectionServices !== undefined || inspectionScope !== undefined) {
      const contract = await this.contractNumberService.findById(id);
      if (!contract || contract.isDeleted) {
        throw new NotFoundException('contract number not exist');
      }
      if (!contract.inspection && !inspection) {
        throw new BadRequestException(
          'ابتدا اطلاعات قرارداد بازرسی را تکمیل کنید.',
        );
      }
      if (inspectionServices !== undefined) {
        parameters['inspection.services'] = inspectionServices;
      }
      if (inspectionScope !== undefined) {
        parameters['inspection.scope'] = inspectionScope;
      }
    }

    const newContractNumber =
      await this.contractNumberService.findByIdAndUpdate(id, parameters);
    if (!newContractNumber) {
      throw new NotFoundException('contract number not exist');
    }
    return newContractNumber;
  }

  @CheckPermissions({
    action: PermissionAction.DELETE,
    subject: Subjects.CONTRACT_NUMBER,
  })
  @Delete(':id')
  async remove(@Param('id') id: string) {
    const checkDeleted = await this.contractNumberService.softDeleteById(id);
    if (!checkDeleted) {
      throw new NotFoundException('contract number not exist.');
    }
  }
}
