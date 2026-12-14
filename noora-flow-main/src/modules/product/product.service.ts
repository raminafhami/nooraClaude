import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { Types, isValidObjectId } from 'mongoose';
import { CrudService } from 'src/shared/crud/service/crud.service';
import { ActiveUserData } from '../iam/authentication/interfaces/active-user-data.interface';
import { OPERATIONAL_CATEGORY_KEY, OPERATIONAL_CATEGORY_NAME, OPERATIONAL_PRODUCT_ROLES } from './operational-inventory.constants';
import { ProductDocument } from './schemas/product.schema';
import { ProductRepositoryImpl } from './repository/product.repository';

@Injectable()
export class ProductService extends CrudService<ProductDocument> {
  constructor(private readonly products: ProductRepositoryImpl) {
    super(products);
  }

  get model() {
    return this.products.model;
  }

  async isOperationalCategory(id: string) {
    if (!isValidObjectId(id)) throw new BadRequestException('دستهٔ کالا نامعتبر است.');
    const category = await this.model.db.collection('productcategories')
      .findOne({ _id: new Types.ObjectId(id) });
    if (!category) throw new NotFoundException('دستهٔ کالا پیدا نشد.');
    return category.key === OPERATIONAL_CATEGORY_KEY || category.name === OPERATIONAL_CATEGORY_NAME;
  }

  assertCanManageOperational(user: ActiveUserData) {
    if (!OPERATIONAL_PRODUCT_ROLES.some((role) => user.groups?.includes(role))) {
      throw new ForbiddenException('مدیریت اقلام بازرسی عملیاتی فقط برای مدیر ارشد سیستم و مدیرعامل مجاز است.');
    }
  }

  async assertPersonnelDestination(userId?: string, branchId?: string) {
    if (branchId || !isValidObjectId(userId)) {
      throw new BadRequestException('خروج انبار فعلاً فقط به نام یک نفر از پرسنل ثبت می‌شود.');
    }
    const user = await this.model.db.collection('users').findOne({
      _id: new Types.ObjectId(userId),
      type: { $in: ['personnel', 'regular'] },
      isActive: true,
    });
    if (!user) throw new BadRequestException('پرسنل فعال برای تخصیص پیدا نشد.');
  }
}
