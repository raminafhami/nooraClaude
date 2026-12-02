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
  /** Existing catalog roles that had empty parentId and got a catalog parent. */
  parentsLinked: string[];
};

/**
 * Creates the records the code looks up by a fixed key (financial categories,
 * counters, groups). Idempotent: existing records are never changed, except
 * that a category with the same type and code but no key gets the key, and
 * catalog roles with an empty parentId may get a parent link filled in.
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
    created.push(
      ...roles.parentsLinked.map((name) => `group parent ${name}`),
    );

    this.logger.log(
      created.length
        ? `System data created: ${created.join(', ')}`
        : 'System data already present - nothing to do.',
    );
    return created;
  }

  /**
   * Idempotent role restore: create missing roles from the code catalog with
   * optional parentName → parentId. Never deletes customer roles. Never
   * changes title, permissions, memberships, or a non-empty parentId.
   * If an existing catalog role has no parentId, fills it from the catalog.
   */
  async seedMissingSystemRoles(
    catalog: SystemRoleSeed[] = systemUserGroups,
  ): Promise<RoleUpsertResult> {
    const created: string[] = [];
    const skipped: string[] = [];
    const parentsLinked: string[] = [];
    const ordered = this.orderCatalogParentsFirst(catalog);

    for (const role of ordered) {
      const existing: UserGroupDocument = await this.userGroupModel.findOne({
        name: role.name,
      });
      const parentId = await this.resolveParentId(role.parentName);

      if (existing) {
        skipped.push(role.name);
        const linked = await this.linkEmptyParentIfNeeded(
          existing,
          role,
          parentId,
        );
        if (linked) parentsLinked.push(role.name);
        continue;
      }

      const permissions = await this.defaultPermissionsForNewRole(role);
      await this.userGroupModel.create({
        name: role.name,
        title: role.title,
        type: USER_GROUP_TYPE.ROLE,
        permissions,
        parentId: parentId ?? null,
      });
      created.push(role.name);
    }

    this.logger.log(
      [
        created.length
          ? `Roles created: ${created.join(', ')}`
          : `No new roles (${skipped.length} already present)`,
        parentsLinked.length
          ? `Empty parents linked: ${parentsLinked.join(', ')}`
          : null,
      ]
        .filter(Boolean)
        .join('. '),
    );
    return { created, skipped, parentsLinked };
  }

  /**
   * Parents before children so create/link can resolve parentName in one pass.
   */
  private orderCatalogParentsFirst(
    catalog: SystemRoleSeed[],
  ): SystemRoleSeed[] {
    const byName = new Map(catalog.map((role) => [role.name, role]));
    const visiting = new Set<string>();
    const done = new Set<string>();
    const ordered: SystemRoleSeed[] = [];

    const visit = (name: string) => {
      if (done.has(name) || !byName.has(name)) return;
      if (visiting.has(name)) {
        throw new Error(`Cycle in systemUserGroups parentName at ${name}`);
      }
      visiting.add(name);
      const role = byName.get(name);
      if (role.parentName) visit(role.parentName);
      visiting.delete(name);
      done.add(name);
      ordered.push(role);
    };

    for (const role of catalog) visit(role.name);
    return ordered;
  }

  private async resolveParentId(
    parentName?: string,
  ): Promise<UserGroupDocument['_id'] | null> {
    if (!parentName) return null;
    const parent: UserGroupDocument = await this.userGroupModel.findOne({
      name: parentName,
      type: USER_GROUP_TYPE.ROLE,
    });
    if (!parent) {
      this.logger.warn(
        `Parent role "${parentName}" not found yet — child will be created without parentId.`,
      );
      return null;
    }
    return parent._id;
  }

  /**
   * Only when parentId is null/undefined: set catalog parent. Never replaces
   * a customer-chosen parent (including an intentional empty is only filled
   * for catalog rows that still look unlinked after restore).
   */
  private async linkEmptyParentIfNeeded(
    existing: UserGroupDocument,
    role: SystemRoleSeed,
    parentId: UserGroupDocument['_id'] | null,
  ): Promise<boolean> {
    if (!parentId || !role.parentName) return false;
    if (existing.parentId) return false;
    if (existing.type && existing.type !== USER_GROUP_TYPE.ROLE) return false;

    const result = await this.userGroupModel.updateOne(
      {
        _id: existing._id,
        $or: [{ parentId: null }, { parentId: { $exists: false } }],
      },
      { $set: { parentId } },
    );
    return (result.modifiedCount ?? 0) > 0;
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
