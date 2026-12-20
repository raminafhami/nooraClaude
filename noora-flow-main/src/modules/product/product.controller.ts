import {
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
import { ProductService } from './product.service';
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
import { CheckPermissions, RequireAuthentication } from '../iam/authentication/decorators/permissions.decorator';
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
    private readonly samplingInventory: SamplingInventoryService,
  ) {}

  private stockUsesCounter(stock: {
    hasCounter?: boolean;
  }): boolean {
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
    if (operationalKey && await this.productService.findOne({ operationalKey })) {
      throw new BadRequestException('این کلید انگلیسی قبلاً استفاده شده است.');
    }
    const useCounter = createProductDto.useCounter !== false;

    if (!useCounter) {
      const qty = createProductDto.quantity;
      if (qty == null || qty < 1) {
        throw new BadRequestException('quantity is required');
      }
      return this.productService.create({
        name: createProductDto.name,
        categoryId: createProductDto.categoryId,
        operationalKey,
        alertThreshold: createProductDto.alertThreshold,
        stock: [
          this.buildQuantityStockLot(qty, createProductDto.unit),
        ],
      });
    }

    let startIndex = createProductDto.startIndex;
    let endIndex = createProductDto.endIndex;
    if (
      startIndex != null &&
      endIndex == null &&
      createProductDto.quantity != null
    ) {
      endIndex = startIndex + createProductDto.quantity - 1;
    }

    if (startIndex == null || endIndex == null) {
      throw new BadRequestException(
        'startIndex and endIndex (or quantity) are required',
      );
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
  async getLowStock(
    @Query('page') page: number = 0,
    @Query('size') size: number = 10,
  ) {
    const populate = 'category';
    const data = await this.productService.findWithOutPagination(
      {
        $and: [
          { alertThreshold: { $exists: true } },
          { alertThreshold: { $ne: null } },
        ],
      },
      populate,
    );
    const jsonData = data.map((product) => product.toJSON());

    const lowStockProducts = jsonData.filter(
      (product: any) => product.stockQuantity <= product.alertThreshold,
    );

    const startIndex = page * size;
    const paginatedProducts = lowStockProducts.slice(
      startIndex,
      startIndex + size,
    );

    return {
      data: paginatedProducts,
      count: lowStockProducts.length,
    };
  }

  @RequireAuthentication()
  @Get('sampling-personnel/:samplerId')
  async samplingPersonnel(
    @Param('samplerId') samplerId: string,
    @ActiveUser() user: ActiveUserData,
  ) {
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
    const wasOperational = Boolean(product.operationalKey) ||
      await this.productService.isOperationalCategory(previousCategoryId);
    const nextCategoryId = updateProductDto.categoryId ?? previousCategoryId;
    const operational = nextCategoryId === previousCategoryId
      ? wasOperational
      : await this.productService.isOperationalCategory(nextCategoryId);
    if (wasOperational || operational) this.productService.assertCanManageOperational(user);
    if (product.operationalKey && updateProductDto.operationalKey !== undefined &&
        updateProductDto.operationalKey !== product.operationalKey) {
      throw new BadRequestException('کلید عملیاتی ثبت‌شده قابل تغییر نیست.');
    }
    if (product.operationalKey && !operational) {
      throw new BadRequestException('کالای دارای کلید عملیاتی را بایگانی کنید.');
    }
    const key = product.operationalKey ?? updateProductDto.operationalKey;
    if ((key && !operational) || (operational && !key && !wasOperational)) {
      throw new BadRequestException('کلید انگلیسی یکتا برای کالای بازرسی عملیاتی الزامی است.');
    }
    if (key && key !== product.operationalKey && await this.productService.findOne({ operationalKey: key })) {
      throw new BadRequestException('این کلید انگلیسی قبلاً استفاده شده است.');
    }
    const newProduct = await this.productService.findOneAndUpdate(
      { _id: id, categoryId: previousCategoryId, operationalKey: product.operationalKey ?? null, archivedAt: null },
      { ...updateProductDto, operationalKey: key },
    );
    if (!newProduct) {
      throw new NotFoundException('product not exist');
    }
    return newProduct;
  }

  @CheckPermissions({
    action: PermissionAction.UPDATE,
    subject: Subjects.PRODUCT,
  })
  @Put(':id/add-stock')
  async updateStock(
    @Param('id') id: string,
    @Body() addStockItemDto: AddStockItemDto,
  ) {
    const product = await this.productService.findById(id);
    if (!product || product.archivedAt) {
      throw new NotFoundException('product not exist');
    }

    const useCounter = addStockItemDto.useCounter !== false;

    if (!useCounter) {
      const qty = addStockItemDto.quantity;
      if (qty == null || qty < 1) {
        throw new BadRequestException('quantity is required');
      }
      return this.productService.findByIdAndUpdate(id, {
        $push: {
          stock: this.buildQuantityStockLot(qty, addStockItemDto.unit),
        },
      });
    }

    let startIndex = addStockItemDto.startIndex;
    let endIndex = addStockItemDto.endIndex;

    if (
      startIndex != null &&
      endIndex == null &&
      addStockItemDto.quantity != null
    ) {
      endIndex = startIndex + addStockItemDto.quantity - 1;
    }

    if (startIndex == null || endIndex == null) {
      throw new BadRequestException(
        'startIndex and endIndex (or quantity) are required',
      );
    }

    const checkArr = product.stock.filter(
      (item) =>
        !this.stockUsesCounter(item) ||
        startIndex > item.endIndex ||
        endIndex < item.startIndex,
    );
    if (
      checkArr.length != product.stock.length ||
      startIndex > endIndex
    ) {
      throw new BadRequestException('you cant add this item.');
    }
    const newProduct = await this.productService.findByIdAndUpdate(id, {
      $push: {
        stock: this.buildCounterStockLot(startIndex, endIndex),
      },
    });

    return newProduct;
  }

  @CheckPermissions({
    action: PermissionAction.DELETE,
    subject: Subjects.PRODUCT,
    orGroups: OPERATIONAL_PRODUCT_ROLES,
  })
  @Delete(':id')
  async remove(@Param('id') id: string, @ActiveUser() user: ActiveUserData) {
    const product = await this.productService.findById(id);
    if (!product) throw new NotFoundException('product not exist');
    const operational = Boolean(product.operationalKey) ||
      await this.productService.isOperationalCategory(String(product.categoryId));
    if (operational) {
      this.productService.assertCanManageOperational(user);
      await this.productService.findByIdAndUpdate(id, { archivedAt: new Date() });
      return;
    }
    const history = await this.productHistoryService.findOne(
      { productId: id },
      { _id: 1 },
    );
    if (history) {
      throw new BadRequestException('can not delete this product');
    }
    const checkDeleted = await this.productService.deleteById(id);
    if (!checkDeleted) {
      throw new NotFoundException('product not exist');
    }
  }

  @CheckPermissions({
    action: PermissionAction.DELETE,
    subject: Subjects.PRODUCT,
  })
  @Delete(':id/stock/:stockId')
  async removeStock(
    @Param('id') id: string,
    @Param('stockId') stockId: string,
  ) {
    const product = await this.productService.findById(id);
    if (!product) {
      throw new NotFoundException('product not exist');
    }

    const stockItem = product.stock.find((item) => item['id'] == stockId);

    if (!stockItem) {
      throw new NotFoundException('product stock item not exist');
    }

    if (!this.stockUsesCounter(stockItem)) {
      const initialQty = stockItem.initialQuantity ?? stockItem.quantity ?? 0;
      if (stockItem.quantity !== initialQty) {
        throw new BadRequestException('can not delete this product stock item');
      }
    } else {
      const history = await this.productHistoryService.findOne(
        {
          productId: id,
          from: { $gte: stockItem.startIndex },
          to: { $lte: stockItem.endIndex },
        },
        { _id: 1 },
      );

      if (history) {
        throw new BadRequestException('can not delete this product stock item');
      }
    }
    await this.productService.updateById(id, {
      $pull: { stock: { _id: stockId } },
    });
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
      await this.queueService.warehouseQuantityAlert({
        quantity: total,
        userId: user.id,
        productName: product.name,
      }).catch(() => undefined);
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
      let product = await this.productService.model.findOne({ _id: id, archivedAt: null }).session(session);
      if (!product) throw new NotFoundException('product not exist');
      const lots = product.stock.filter((item) =>
        (!stockId || String(item['_id']) === stockId) &&
        this.stockUsesCounter(item) === useCounter && item.quantity > 0,
      );
      if (lots.reduce((sum, item) => sum + item.quantity, 0) < dto.qty) {
        throw new NotFoundException('product not exist or out of quantity');
      }

      const histories = [];
      let remaining = dto.qty;
      for (const lot of lots) {
        if (!remaining) break;
        const quantity = Math.min(remaining, lot.quantity);
        const from = useCounter ? lot.counter : 0;
        const to = useCounter ? from + quantity - 1 : 0;
        const changes: Record<string, number> = { 'stock.$.quantity': -quantity };
        if (useCounter) changes['stock.$.counter'] = quantity;
        product = await this.productService.model.findOneAndUpdate(
          {
            _id: id,
            archivedAt: null,
            stock: { $elemMatch: { _id: lot['_id'], quantity: { $gte: quantity } } },
          },
          { $inc: changes },
          { new: true, session },
        );
        if (!product) throw new BadRequestException('موجودی کالا تغییر کرده است. دوباره تلاش کنید.');
        const description = [dto.description?.trim(), dto.unit?.trim() || lot.unit?.trim()]
          .filter(Boolean).join(' · ');
        histories.push(await this.productHistoryService.createTransfer({
          productId: id,
          branchId: null,
          userId: dto.userId,
          from,
          to,
          unUsedCodes: useCounter ? Array.from({ length: quantity }, (_, offset) => from + offset) : [],
          quantity,
          description: description || undefined,
          createdBy: user.id,
        }, session));
        remaining -= quantity;
      }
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
    return this.productHistoryService.getAssigneeProductCodes(
      productId,
      assigneeId,
    );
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
      if (!product || product.operationalKey ||
          await this.productService.isOperationalCategory(String(product.categoryId))) {
        throw new BadRequestException('مصرف اقلام عملیاتی فقط هنگام ثبت مرحلهٔ نمونه‌برداری ثبت می‌شود.');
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
