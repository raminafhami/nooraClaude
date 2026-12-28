import {
  ConflictException,
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  NotFoundException,
  Put,
  Query,
  BadRequestException,
} from '@nestjs/common';
import { Types } from 'mongoose';
import { MovementDto } from './dto/movement.dto';
import { inventoryChanged, StockCorrectionService } from './stock-correction.service';
import { Delivery, freeRanges, requireStock, serial, validRange } from './stock-ledger';
import { ProductService } from './product.service';
import { IStock } from './schemas/product.schema';
import { AddStockItemDto, CreateProductDto } from './dto/create-product.dto';
import { UpdateProductDto } from './dto/update-product.dto';
import { ProductHistoryService } from './product-history.service';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { GetQueryDto } from 'src/shared/crud/dto/get-query.dto';
import {
  ChangeHistoryDataDto,
  CreateProductTransferBatchDto,
  CreateProductTransferDto,
} from './dto/product-history.dto';
import { ActiveUser } from '../iam/authentication/decorators/active-user.decorator';
import { ActiveUserData } from '../iam/authentication/interfaces/active-user-data.interface';
import { PermissionAction, Subjects } from '../iam/authentication/enums';
import {
  CheckPermissions,
  RequireAuthentication,
} from '../iam/authentication/decorators/permissions.decorator';
import { QueueService } from '../queue/queue.service';
import { OPERATIONAL_PRODUCT_ROLES } from './operational-inventory.constants';
import { SamplingInventoryService } from './sampling-inventory.service';

@ApiTags('products')
@ApiBearerAuth('token')
@Controller('products')
export class ProductController {
  constructor(
    private readonly productService: ProductService,
    private readonly productHistoryService: ProductHistoryService,
    private readonly queueService: QueueService,
    private readonly corrections: StockCorrectionService,
    private readonly samplingInventory: SamplingInventoryService,
  ) {}

  private stockUsesCounter(stock: { hasCounter?: boolean }): boolean {
    return stock?.hasCounter !== false;
  }

  private buildQuantityStockLot(quantity: number, unit?: string) {
    return {
      quantity,
      startIndex: 0,
      endIndex: 0,
      counter: 0,
      hasCounter: false,
      initialQuantity: quantity,
      unit: unit?.trim() || undefined,
    };
  }

  private buildCounterStockLot(startIndex: number, endIndex: number) {
    validRange(startIndex, endIndex - startIndex + 1);
    const quantity = endIndex - startIndex + 1;
    return {
      startIndex,
      endIndex,
      quantity,
      counter: startIndex,
      hasCounter: true,
      initialQuantity: quantity,
    };
  }

  @CheckPermissions({
    action: PermissionAction.CREATE,
    subject: Subjects.PRODUCT,
    orGroups: OPERATIONAL_PRODUCT_ROLES,
  })
  @Post()
  async create(@Body() createProductDto: CreateProductDto, @ActiveUser() user: ActiveUserData) {
    const operational = await this.productService.isOperationalCategory(createProductDto.categoryId);
    if (operational) this.productService.assertCanManageOperational(user);
    if (operational !== Boolean(createProductDto.operationalKey)) {
      throw new BadRequestException('کلید انگلیسی یکتا برای کالای بازرسی عملیاتی الزامی است.');
    }
    const operationalKey = createProductDto.operationalKey;
    if (operationalKey && (await this.productService.findOne({ operationalKey }))) {
      throw new BadRequestException('این کلید انگلیسی قبلاً استفاده شده است.');
    }
    const useCounter = createProductDto.useCounter !== false;

    if (!useCounter) {
      const qty = createProductDto.quantity;
      if (!Number.isSafeInteger(qty) || qty < 1) {
        throw new BadRequestException('مقدار ورودی باید عدد صحیح مثبت باشد.');
      }
      return this.productService.create({
        name: createProductDto.name,
        categoryId: createProductDto.categoryId,
        operationalKey,
        alertThreshold: createProductDto.alertThreshold,
        stock: [this.buildQuantityStockLot(qty, createProductDto.unit)],
      });
    }

    let startIndex = createProductDto.startIndex;
    let endIndex = createProductDto.endIndex;
    if (startIndex != null && endIndex == null && createProductDto.quantity != null) {
      endIndex = startIndex + createProductDto.quantity - 1;
    }

    if (startIndex == null || endIndex == null) {
      throw new BadRequestException('startIndex and endIndex (or quantity) are required');
    }
    if (startIndex > endIndex) {
      throw new BadRequestException('startIndex must lower than endIndex');
    }

    return this.productService.create({
      name: createProductDto.name,
      categoryId: createProductDto.categoryId,
      operationalKey,
      alertThreshold: createProductDto.alertThreshold,
      stock: [this.buildCounterStockLot(startIndex, endIndex)],
    });
  }

  @CheckPermissions({
    action: PermissionAction.READ,
    subject: Subjects.PRODUCT,
  })
  @Get()
  async findAll(@Query() queryDto: GetQueryDto) {
    queryDto.populate = 'category';
    queryDto.filters = JSON.stringify({
      $and: [queryDto.filters ? JSON.parse(queryDto.filters) : {}, { archivedAt: null }],
    });
    const { data, count } = await this.productService.findAll(queryDto);

    return {
      data: data.map((d) => {
        d = d.toJSON();
        delete d.stock;
        return d;
      }),
      count,
    };
  }

  @Get('low-stock')
  async getLowStock(@Query('page') page: number = 0, @Query('size') size: number = 10) {
    const populate = 'category';
    const data = await this.productService.findWithOutPagination(
      {
        archivedAt: null,
        alertThreshold: { $exists: true, $ne: null },
      },
      populate,
    );
    const jsonData = data.map((product) => product.toJSON());

    const lowStockProducts = jsonData.filter(
      (product: any) => product.stockQuantity <= product.alertThreshold,
    );

    const startIndex = page * size;
    const paginatedProducts = lowStockProducts.slice(startIndex, startIndex + Number(size));

    return {
      data: paginatedProducts,
      count: lowStockProducts.length,
    };
  }

  @RequireAuthentication()
  @Get('sampling-personnel/:samplerId')
  async samplingPersonnel(@Param('samplerId') samplerId: string, @ActiveUser() user: ActiveUserData) {
    return { personnelCode: await this.samplingInventory.personnelCode(user, samplerId) };
  }

  @RequireAuthentication()
  @Get('sampling-available/:samplerId')
  async listSamplingInventory(
    @Param('samplerId') samplerId: string,
    @ActiveUser() user: ActiveUserData,
  ) {
    return this.samplingInventory.listAvailable(user, samplerId);
  }

  @CheckPermissions({
    action: PermissionAction.READ,
    subject: Subjects.PRODUCT,
  })
  @Get(':id')
  async findOne(@Param('id') id: string) {
    const product = await this.productService.findById(id, 'category');
    if (!product) {
      throw new NotFoundException('product not exist');
    }
    return product;
  }

  @CheckPermissions({
    action: PermissionAction.UPDATE,
    subject: Subjects.PRODUCT,
    orGroups: OPERATIONAL_PRODUCT_ROLES,
  })
  @Put(':id')
  async update(
    @Param('id') id: string,
    @Body() updateProductDto: UpdateProductDto,
    @ActiveUser() user: ActiveUserData,
  ) {
    const product = await this.productService.findById(id);
    if (!product || product.archivedAt) throw new NotFoundException('product not exist');
    const previousCategoryId = String(product.categoryId);
    const wasOperational =
      Boolean(product.operationalKey) ||
      (await this.productService.isOperationalCategory(previousCategoryId));
    const nextCategoryId = updateProductDto.categoryId ?? previousCategoryId;
    const operational =
      nextCategoryId === previousCategoryId
        ? wasOperational
        : await this.productService.isOperationalCategory(nextCategoryId);
    if (wasOperational || operational) this.productService.assertCanManageOperational(user);
    if (
      product.operationalKey &&
      updateProductDto.operationalKey !== undefined &&
      updateProductDto.operationalKey !== product.operationalKey
    ) {
      throw new BadRequestException('کلید عملیاتی ثبت‌شده قابل تغییر نیست.');
    }
    if (product.operationalKey && !operational) {
      throw new BadRequestException('کالای دارای کلید عملیاتی را بایگانی کنید.');
    }
    const key = product.operationalKey ?? updateProductDto.operationalKey;
    if ((key && !operational) || (operational && !key && !wasOperational)) {
      throw new BadRequestException('کلید انگلیسی یکتا برای کالای بازرسی عملیاتی الزامی است.');
    }
    if (
      key &&
      key !== product.operationalKey &&
      (await this.productService.findOne({ operationalKey: key }))
    ) {
      throw new BadRequestException('این کلید انگلیسی قبلاً استفاده شده است.');
    }
    const metadata = {
      categoryId: new Types.ObjectId(nextCategoryId),
      ...(key ? { operationalKey: key } : {}),
      ...(updateProductDto.name != null ? { name: updateProductDto.name } : {}),
      ...(updateProductDto.alertThreshold != null
        ? { alertThreshold: updateProductDto.alertThreshold }
        : {}),
    };
    const version = product.inventoryVersion ?? 0;
    if (updateProductDto.inventoryVersion != null && updateProductDto.inventoryVersion !== version)
      throw new ConflictException(inventoryChanged);
    if (updateProductDto.availableQuantity != null) {
      requireStock(!!updateProductDto.adjustStockId, 'ردیف ورود را انتخاب کنید.');
      return this.corrections.correct(
        id,
        {
          kind: 'balance',
          version: updateProductDto.inventoryVersion,
          rowId: updateProductDto.adjustStockId,
          availableQuantity: updateProductDto.availableQuantity,
          metadata,
        },
        user,
      );
    }
    const result = await this.productService.model.findOneAndUpdate(
      this.currentProduct(id, version),
      { $set: metadata, $inc: { inventoryVersion: 1 } },
      { new: true },
    );
    if (!result) throw new ConflictException(inventoryChanged);
    return result;
  }

  private currentProduct(id: string, version: number) {
    return {
      _id: id,
      archivedAt: null,
      $or: [{ inventoryVersion: version }, ...(version === 0 ? [{ inventoryVersion: null }] : [])],
    };
  }

  private async appendLot(id: string, version: number, lot: IStock) {
    const updated = await this.productService.model.findOneAndUpdate(
      this.currentProduct(id, version),
      { $push: { stock: lot }, $inc: { inventoryVersion: 1 } },
      { new: true },
    );
    if (!updated) throw new ConflictException(inventoryChanged);
    return updated;
  }

  @CheckPermissions({
    action: PermissionAction.UPDATE,
    subject: Subjects.PRODUCT,
  })
  @Put(':id/add-stock')
  async updateStock(@Param('id') id: string, @Body() addStockItemDto: AddStockItemDto) {
    const product = await this.productService.findById(id);
    if (!product || product.archivedAt) {
      throw new NotFoundException('product not exist');
    }

    const useCounter = addStockItemDto.useCounter !== false;

    if (!useCounter) {
      const qty = addStockItemDto.quantity;
      if (!Number.isSafeInteger(qty) || qty < 1) {
        throw new BadRequestException('مقدار ورودی باید عدد صحیح مثبت باشد.');
      }
      return this.appendLot(
        id,
        product.inventoryVersion ?? 0,
        this.buildQuantityStockLot(qty, addStockItemDto.unit),
      );
    }

    let startIndex = addStockItemDto.startIndex;
    let endIndex = addStockItemDto.endIndex;

    if (startIndex != null && endIndex == null && addStockItemDto.quantity != null) {
      endIndex = startIndex + addStockItemDto.quantity - 1;
    }

    if (startIndex == null || endIndex == null) {
      throw new BadRequestException('startIndex and endIndex (or quantity) are required');
    }

    const checkArr = product.stock.filter(
      (item) => !this.stockUsesCounter(item) || startIndex > item.endIndex || endIndex < item.startIndex,
    );
    if (checkArr.length != product.stock.length || startIndex > endIndex) {
      throw new BadRequestException('بازه شماره‌ها نامعتبر است یا با یک ورودی دیگر تداخل دارد.');
    }
    return this.appendLot(
      id,
      product.inventoryVersion ?? 0,
      this.buildCounterStockLot(startIndex, endIndex),
    );
  }

  @CheckPermissions({
    action: PermissionAction.DELETE,
    subject: Subjects.PRODUCT,
    orGroups: OPERATIONAL_PRODUCT_ROLES,
  })
  @Delete(':id')
  async remove(
    @Param('id') id: string,
    @ActiveUser() user: ActiveUserData,
    @Query('version') expectedVersion?: string,
  ) {
    const product = await this.productService.findById(id);
    if (!product || product.archivedAt) throw new NotFoundException('product not exist');
    const version = product.inventoryVersion ?? 0;
    if (expectedVersion !== undefined && String(version) !== expectedVersion)
      throw new ConflictException(inventoryChanged);
    const operational =
      Boolean(product.operationalKey) ||
      (await this.productService.isOperationalCategory(String(product.categoryId)));
    if (operational) {
      this.productService.assertCanManageOperational(user);
      const archived = await this.productService.model.findOneAndUpdate(
        this.currentProduct(id, version),
        { $set: { archivedAt: new Date() }, $inc: { inventoryVersion: 1 } },
      );
      if (!archived) throw new ConflictException(inventoryChanged);
      return;
    }
    const history = await this.productService.model.db.db
      .collection('producthistories')
      .findOne({ productId: { $in: [new Types.ObjectId(id), id] } }, { projection: { _id: 1 } });
    if (history) {
      throw new BadRequestException('کالای دارای سابقه خروج قابل حذف نیست.');
    }
    // Do not remove the product if a delivery was created after the history check.
    const deleted = await this.productService.model.deleteOne(this.currentProduct(id, version));
    if (!deleted.deletedCount) throw new ConflictException(inventoryChanged);
  }

  @CheckPermissions({ action: PermissionAction.UPDATE, subject: Subjects.PRODUCT })
  @Patch(':id/stock/:rowId')
  editStock(
    @Param('id') id: string,
    @Param('rowId') rowId: string,
    @Body() changes: MovementDto,
    @ActiveUser() user: ActiveUserData,
  ) {
    return this.corrections.correct(
      id,
      { kind: 'stock', rowId, changes, version: changes.version },
      user,
    );
  }

  @CheckPermissions({ action: PermissionAction.DELETE, subject: Subjects.PRODUCT })
  @Delete(':id/stock/:rowId')
  removeStock(
    @Param('id') id: string,
    @Param('rowId') rowId: string,
    @Query('version') version: string,
    @ActiveUser() user: ActiveUserData,
  ) {
    return this.corrections.correct(id, { kind: 'stock', rowId, version: Number(version) }, user);
  }

  @CheckPermissions({ action: PermissionAction.UPDATE, subject: Subjects.PRODUCT })
  @Patch(':id/transfers/:rowId')
  editTransfer(
    @Param('id') id: string,
    @Param('rowId') rowId: string,
    @Body() changes: MovementDto,
    @ActiveUser() user: ActiveUserData,
  ) {
    return this.corrections.correct(
      id,
      { kind: 'transfers', rowId, changes, version: changes.version },
      user,
    );
  }

  @CheckPermissions({ action: PermissionAction.DELETE, subject: Subjects.PRODUCT })
  @Delete(':id/transfers/:rowId')
  removeTransfer(
    @Param('id') id: string,
    @Param('rowId') rowId: string,
    @Query('version') version: string,
    @ActiveUser() user: ActiveUserData,
  ) {
    return this.corrections.correct(id, { kind: 'transfers', rowId, version: Number(version) }, user);
  }

  @CheckPermissions({
    action: PermissionAction.UPDATE,
    subject: Subjects.PRODUCT,
  })
  @Post(':id/transfer')
  async transferToBranch(
    @Param('id') id: string,
    @Body() dto: CreateProductTransferDto,
    @ActiveUser() user: ActiveUserData,
  ) {
    const { histories, product } = await this.transferToPersonnel(id, dto, user, dto.stockId);
    const total = product.stock.reduce((sum, item) => sum + item.quantity, 0);
    if (product.alertThreshold && total <= product.alertThreshold) {
      // Notification failure must not turn a committed stock transfer into a retry.
      await this.queueService
        .warehouseQuantityAlert({
          quantity: total,
          userId: user.id,
          productName: product.name,
        })
        .catch(() => undefined);
    }
    return histories[0];
  }

  @CheckPermissions({
    action: PermissionAction.UPDATE,
    subject: Subjects.PRODUCT,
  })
  @Post(':id/transfer/batch')
  async transferToBranchBatch(
    @Param('id') id: string,
    @Body() dto: CreateProductTransferBatchDto,
    @ActiveUser() user: ActiveUserData,
  ) {
    const { histories } = await this.transferToPersonnel(id, dto, user);
    return { histories };
  }

  private async transferToPersonnel(
    id: string,
    dto: CreateProductTransferBatchDto,
    user: ActiveUserData,
    stockId?: string,
  ) {
    await this.productService.assertPersonnelDestination(dto.userId, dto.branchId);
    if (!Number.isSafeInteger(dto.qty) || dto.qty < 1) {
      throw new BadRequestException('تعداد خروج باید عدد صحیح مثبت باشد.');
    }
    const useCounter = dto.useCounter !== false;
    let result;
    await this.productService.model.db.transaction(async (session) => {
      const { product, ledger } = await this.corrections.read(id, session);
      const lots = ledger.lots.filter(
        (lot) =>
          (!stockId || String(lot._id) === stockId) && serial(lot) === useCounter && lot.quantity > 0,
      );
      if (lots.reduce((sum, item) => sum + item.quantity, 0) < dto.qty)
        throw new NotFoundException('product not exist or out of quantity');

      const histories = [];
      let remaining = dto.qty;
      for (const lot of lots) {
        if (!remaining) break;
        // A corrected middle transfer can leave several disjoint free ranges.
        // Persist a separate ordinary history row for each contiguous interval.
        const ranges = useCounter
          ? freeRanges(lot, ledger.assigned(lot))
          : [{ from: 0, to: lot.quantity - 1 }];
        for (const range of ranges) {
          if (!remaining) break;
          const quantity = Math.min(remaining, range.to - range.from + 1);
          requireStock(
            !useCounter || quantity <= 1_000_000,
            'تعداد سریال‌های یک خروج بیش از حد مجاز است.',
          );
          const from = range.from;
          const to = useCounter ? from + quantity - 1 : 0;
          const description = [dto.description?.trim(), dto.unit?.trim() || lot.unit?.trim()]
            .filter(Boolean)
            .join(' · ');
          const history = await this.productHistoryService.createTransfer(
            {
              productId: id,
              stockId: String(lot._id),
              hasCounter: useCounter,
              branchId: null,
              userId: dto.userId,
              from,
              to,
              quantity,
              unUsedCodes: useCounter ? Array.from({ length: quantity }, (_, i) => from + i) : [],
              description: description || undefined,
              createdBy: user.id,
            },
            session,
          );
          histories.push(history);
          const row = history.toObject({ transform: false, virtuals: false }) as unknown as Delivery;
          ledger.rows.push(row);
          ledger.links.set(row, lot);
          remaining -= quantity;
        }
      }
      requireStock(remaining === 0, 'موجودی کافی نیست.');
      ledger.recalculate();
      const written = await this.productService.model.collection.updateOne(
        { _id: product._id, archivedAt: null },
        { $set: { stock: ledger.lots }, $inc: { inventoryVersion: 1 } },
        { session },
      );
      if (!written.matchedCount) throw new ConflictException(inventoryChanged);
      result = { histories, product };
    });
    return result;
  }

  @CheckPermissions({
    action: PermissionAction.READ,
    subject: Subjects.PRODUCT,
  })
  @Get('history/list')
  async getHistory(@Query() queryDto: GetQueryDto) {
    queryDto.populate = [
      { path: 'createdBy', select: '_id name lastname' },
      'branch',
      'user',
      'product',
    ] as any;
    queryDto.projection = '-unUsedCodes';
    const data = await this.productHistoryService.findAll(queryDto);
    return data;
  }

  @CheckPermissions({
    action: PermissionAction.READ,
    subject: Subjects.PRODUCT,
  })
  @Get('history/list-category/:categoryName/:branchId')
  async getListCategory(
    @Param('categoryName') categoryName: string,
    @Param('branchId') branchId: string,
  ) {
    const products = await this.productService.aggregate([
      {
        $lookup: {
          from: 'productcategories',
          localField: 'categoryId',
          foreignField: '_id',
          as: 'category',
        },
      },
      {
        $unwind: {
          path: '$category',
        },
      },
      {
        $match: {
          'category.name': categoryName,
        },
      },

      {
        $project: {
          _id: 1,
        },
      },
    ]);

    const histories = await this.productHistoryService.getListHistory(
      products.map((p) => p._id),
      branchId,
    );
    return histories;
  }

  @CheckPermissions({
    action: PermissionAction.READ,
    subject: Subjects.PRODUCT,
  })
  @Get('history/list-product/:productId/:assigneeId')
  async getListByProductAndAssignee(
    @Param('productId') productId: string,
    @Param('assigneeId') assigneeId: string,
  ) {
    return this.productHistoryService.getAssigneeProductCodes(productId, assigneeId);
  }

  @CheckPermissions({
    action: PermissionAction.READ,
    subject: Subjects.PRODUCT,
  })
  @Get('history/:historyId')
  async getOneHistory(@Param('historyId') id: string) {
    const history = await this.productHistoryService.findById(id, [
      { path: 'createdBy', select: '_id name lastname' },
      'branch',
      'user',
      'product',
    ]);
    if (!history) {
      throw new NotFoundException('product history not found');
    }
    return history;
  }

  @CheckPermissions({
    action: PermissionAction.UPDATE,
    subject: Subjects.PRODUCT,
  })
  @Put('history/products')
  async changeHistoryData(@Body() { historyItems }: ChangeHistoryDataDto) {
    for (const item of historyItems) {
      const product = await this.productService.findById(item.productId);
      if (
        !product ||
        product.operationalKey ||
        (await this.productService.isOperationalCategory(String(product.categoryId)))
      ) {
        throw new BadRequestException(
          'مصرف اقلام عملیاتی فقط هنگام ثبت مرحلهٔ نمونه‌برداری ثبت می‌شود.',
        );
      }
    }
    await Promise.all(
      historyItems.map((item) => {
        return this.productHistoryService.updateMany(
          { productId: item.productId },
          {
            $pull: {
              unUsedCodes: { $in: item.usedCodes },
            },
          },
        );
      }),
    );
  }

  @CheckPermissions({
    action: PermissionAction.READ,
    subject: Subjects.PRODUCT,
  })
  @Get(':productId/check-branch/:code')
  async findBrach(@Param('productId') id: string, @Param('code') code: number) {
    const history = await this.productHistoryService.findOne(
      {
        productId: id,
        from: { $lte: code },
        to: { $gte: code },
      },
      null,
      'branch',
    );
    if (!history) {
      throw new NotFoundException('this code not found in product');
    }

    return {
      ...history.toJSON().branch,
      codeIsUsed: !history.unUsedCodes.includes(code),
    };
  }
}
