import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';

import { Category } from '../categories/entity/category.schema';
import { Indicator } from '../indicator/schemas/indicator.schema';
import { PermissionAction, Subjects } from '../iam/authentication/enums';
import {
  Permission,
  PermissionDocument,
} from '../permissions/schemas/permission.schema';
import {
  USER_GROUP_TYPE,
  UserGroup,
  UserGroupDocument,
} from '../user-groups/schemas/user-group.schema';
import {
  SystemRoleSeed,
  systemCategories,
  systemIndicators,
  systemUserGroups,
} from './seeder-data';

const PERFORMANCE_REPORT_READ_DESCRIPTION = 'مشاهده گزارش عملکرد - مشاهده';

export type RoleUpsertResult = {
  created: string[];
  skipped: string[];
};

/**
 * Creates the records the code looks up by a fixed key (financial categories,
 * counters, groups). Idempotent: existing records are never changed, except
 * that a category with the same type and code but no key gets the key.
 */
@Injectable()
export class SystemDataSeederService {
  private readonly logger = new Logger(SystemDataSeederService.name);

  constructor(
    @InjectModel(Category.name) private readonly categoryModel: Model<Category>,
    @InjectModel(Indicator.name)
    private readonly indicatorModel: Model<Indicator>,
    @InjectModel(UserGroup.name)
    private readonly userGroupModel: Model<UserGroup>,
    @InjectModel(Permission.name)
    private readonly permissionModel: Model<Permission>,
  ) {}

  async seedSystemData(): Promise<string[]> {
    const created: string[] = [];

    for (const category of systemCategories) {
      if (await this.categoryModel.exists({ key: category.key })) continue;

      const sameCode = await this.categoryModel.findOne({
        type: category.type,
        code: category.code,
      });
      if (sameCode) {
        await this.categoryModel.updateOne(
          { _id: sameCode._id },
          { $set: { key: category.key } },
        );
        created.push(`category key ${category.key}`);
        continue;
      }

      await this.categoryModel.create(category);
      created.push(`category ${category.key}`);
    }

    for (const indicator of systemIndicators) {
      if (await this.indicatorModel.exists({ key: indicator.key })) continue;

      await this.indicatorModel.create(indicator);
      created.push(`indicator ${indicator.key}`);
    }

    const roles = await this.seedMissingSystemRoles();
    created.push(...roles.created.map((name) => `group ${name}`));

    this.logger.log(
      created.length
        ? `System data created: ${created.join(', ')}`
        : 'System data already present - nothing to do.',
    );
    return created;
  }

  /**
   * Idempotent role restore: create missing `type=role` rows from the code
   * catalog. Never deletes customer roles. Never updates title, permissions,
   * or memberships when a UserGroup with the same `name` already exists
   * (any type — preserves customer renames / type choices).
   */
  async seedMissingSystemRoles(
    catalog: SystemRoleSeed[] = systemUserGroups,
  ): Promise<RoleUpsertResult> {
    const created: string[] = [];
    const skipped: string[] = [];

    for (const role of catalog) {
      const existing: UserGroupDocument = await this.userGroupModel.findOne({
        name: role.name,
      });
      if (existing) {
        skipped.push(role.name);
        continue;
      }

      const permissions = await this.defaultPermissionsForNewRole(role);
      await this.userGroupModel.create({
        name: role.name,
        title: role.title,
        type: USER_GROUP_TYPE.ROLE,
        permissions,
      });
      created.push(role.name);
    }

    this.logger.log(
      created.length
        ? `Roles created: ${created.join(', ')} (skipped existing: ${skipped.length})`
        : `All ${skipped.length} catalog roles already present - nothing to do.`,
    );
    return { created, skipped };
  }

  private async defaultPermissionsForNewRole(
    role: SystemRoleSeed,
  ): Promise<PermissionDocument['_id'][]> {
    const ids: PermissionDocument['_id'][] = [];

    if (role.manageAll) {
      const manageAll = await this.ensureManageAllPermission();
      ids.push(manageAll._id);
    }

    if (role.performanceReportRead) {
      const perf = await this.ensurePerformanceReportReadPermission();
      ids.push(perf._id);
    }

    return ids;
  }

  private async ensureManageAllPermission(): Promise<PermissionDocument> {
    const query = {
      subject: Subjects.ALL,
      actions: PermissionAction.MANAGE,
    };
    const existing: PermissionDocument = await this.permissionModel.findOne(
      query,
    );
    if (existing) return existing;
    return this.permissionModel.create({
      actions: [PermissionAction.MANAGE],
      subject: Subjects.ALL,
      conditions: '{}',
      description: 'Full access - super administrator',
    });
  }

  private async ensurePerformanceReportReadPermission(): Promise<PermissionDocument> {
    const existing: PermissionDocument = await this.permissionModel.findOne({
      subject: Subjects.PERFORMANCE_REPORT,
      actions: PermissionAction.READ,
    });
    if (existing) return existing;
    return this.permissionModel.create({
      actions: [PermissionAction.READ],
      subject: Subjects.PERFORMANCE_REPORT,
      conditions: '{}',
      description: PERFORMANCE_REPORT_READ_DESCRIPTION,
    });
  }
}
