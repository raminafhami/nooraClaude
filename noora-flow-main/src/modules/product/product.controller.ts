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
import { CheckPermissions } from '../iam/authentication/decorators/permissions.decorator';
import { QueueService } from '../queue/queue.service';

@ApiTags('products')
@ApiBearerAuth('token')
@Controller('products')
export class ProductController {
  constructor(
    private readonly productService: ProductService,
    private readonly productHistoryService: ProductHistoryService,
    private readonly queueService: QueueService,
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
  })
  @Post()
  async create(@Body() createProductDto: CreateProductDto) {
    const useCounter = createProductDto.useCounter !== false;

    if (!useCounter) {
      const qty = createProductDto.quantity;
      if (qty == null || qty < 1) {
        throw new BadRequestException('quantity is required');
      }
      return this.productService.create({
        name: createProductDto.name,
        categoryId: createProductDto.categoryId,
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
  })
  @Put(':id')
  async update(
    @Param('id') id: string,
    @Body() updateProductDto: UpdateProductDto,
  ) {
    const newProduct = await this.productService.findByIdAndUpdate(
      id,
      updateProductDto,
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
    if (!product) {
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
  })
  @Delete(':id')
  async remove(@Param('id') id: string) {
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
    @Body() createProductTransferDto: CreateProductTransferDto,
    @ActiveUser() user: ActiveUserData,
  ) {
    if (!createProductTransferDto.branchId && !createProductTransferDto.userId) {
      throw new BadRequestException('branchId or userId is required');
    }

    const existing = await this.productService.findById(id);
    if (!existing) {
      throw new NotFoundException('product not exist');
    }
    const stockItemBefore = existing.stock.find(
      (item) => item['id'] == createProductTransferDto.stockId,
    );
    if (!stockItemBefore) {
      throw new NotFoundException('product not exist or out of quantity');
    }

    const useCounter = createProductTransferDto.useCounter !== false;
    if (this.stockUsesCounter(stockItemBefore) !== useCounter) {
      throw new BadRequestException(
        useCounter
          ? 'selected stock lot does not use counter'
          : 'selected stock lot requires counter',
      );
    }

    const product = await this.productService.findOneAndUpdate(
      {
        _id: id,
        'stock._id': createProductTransferDto.stockId,
        'stock.quantity': { $gte: createProductTransferDto.qty },
      },
      {
        $inc: useCounter
          ? {
              'stock.$.quantity': -createProductTransferDto.qty,
              'stock.$.counter': createProductTransferDto.qty,
            }
          : {
              'stock.$.quantity': -createProductTransferDto.qty,
            },
      },
    );

    if (!product) {
      throw new NotFoundException('product not exist or out of quantity');
    }
    const stockItem = product.stock.find(
      (item) => item['id'] == createProductTransferDto.stockId,
    );

    let from: number;
    let to: number;
    let unUsedCodes: number[];
    if (useCounter) {
      from = stockItem.counter - createProductTransferDto.qty;
      to = stockItem.counter - 1;
      unUsedCodes = Array.from(
        { length: createProductTransferDto.qty },
        (_, i) => i + from,
      );
    } else {
      from = 0;
      to = 0;
      unUsedCodes = [];
    }

    const unitLabel =
      createProductTransferDto.unit?.trim() || stockItem.unit?.trim();
    const description = [createProductTransferDto.description, unitLabel]
      .map((part) => part?.trim())
      .filter(Boolean)
      .join(' · ');

    const history = await this.productHistoryService.create({
      productId: id,
      branchId: createProductTransferDto.branchId ?? null,
      userId: createProductTransferDto.userId ?? null,
      from,
      to,
      unUsedCodes,
      createdBy: user.id,
      quantity: createProductTransferDto.qty,
      description: description || undefined,
    });

    let targetStock: number =
      product.stock?.reduce((total, elem) => total + elem.quantity, 0) || 0;

    if (product.alertThreshold && targetStock <= product.alertThreshold) {
      await this.queueService.warehouseQuantityAlert({
        quantity: targetStock,
        userId: user.id,
        productName: product.name,
      });
    }

    return history;
  }

  @CheckPermissions({
    action: PermissionAction.UPDATE,
    subject: Subjects.PRODUCT,
  })
  @Post(':id/transfer/batch')
  async transferToBranchBatch(
    @Param('id') id: string,
    @Body() createProductTransferDto: CreateProductTransferBatchDto,
    @ActiveUser() user: ActiveUserData,
  ) {
    if (!createProductTransferDto.branchId && !createProductTransferDto.userId) {
      throw new BadRequestException('branchId or userId is required');
    }
    const product = await this.productService.findById(id);
    const useCounter = createProductTransferDto.useCounter !== false;
    let remainingQuantity = createProductTransferDto.qty;
    const updateStock = [];
    product?.stock.forEach((s) => {
      if (
        remainingQuantity != 0 &&
        s.quantity != 0 &&
        this.stockUsesCounter(s) === useCounter
      ) {
        if (s.quantity >= remainingQuantity) {
          updateStock.push({
            stockId: s['id'],
            transferQuantity: remainingQuantity,
          });
          remainingQuantity = 0;
        } else {
          updateStock.push({
            stockId: s['id'],
            transferQuantity: s.quantity,
          });
          remainingQuantity = remainingQuantity - s.quantity;
        }
      }
    });
    if (!product || remainingQuantity != 0) {
      throw new NotFoundException('product not exist or out of quantity');
    }

    const unitLabel = createProductTransferDto.unit?.trim();
    const baseDescription = createProductTransferDto.description?.trim();

    const histories = await Promise.all(
      updateStock.map(async (sItem) => {
        const product = await this.productService.findOneAndUpdate(
          {
            _id: id,
            'stock._id': sItem.stockId,
          },
          {
            $inc: useCounter
              ? {
                  'stock.$.quantity': -sItem.transferQuantity,
                  'stock.$.counter': sItem.transferQuantity,
                }
              : {
                  'stock.$.quantity': -sItem.transferQuantity,
                },
          },
        );
        const stockItem = product.stock.find(
          (item) => item['id'] == sItem.stockId,
        );
        let from: number;
        let to: number;
        let unUsedCodes: number[];
        if (useCounter) {
          from = stockItem.counter - sItem.transferQuantity;
          to = stockItem.counter - 1;
          unUsedCodes = Array.from(
            { length: sItem.transferQuantity },
            (_, i) => i + from,
          );
        } else {
          from = 0;
          to = 0;
          unUsedCodes = [];
        }
        const lotUnit = unitLabel || stockItem.unit?.trim();
        const description = [baseDescription, lotUnit]
          .filter(Boolean)
          .join(' · ');
        const history = await this.productHistoryService.create({
          productId: id,
          branchId: createProductTransferDto.branchId ?? null,
          userId: createProductTransferDto.userId ?? null,
          from,
          to,
          unUsedCodes,
          quantity: sItem.transferQuantity,
          description: description || undefined,
          createdBy: user.id,
        });
        return history;
      }),
    );

    return { histories };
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
