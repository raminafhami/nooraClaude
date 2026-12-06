import {
  BadRequestException,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { CrudService } from 'src/shared/crud/service/crud.service';
import {
  SYSTEM_ROLE_LABEL,
  UserGroupDocument,
} from './schemas/user-group.schema';
import { UserGroupRepositoryImpl } from './repository/user-group.repository';
import { PermissionsService } from '../permissions/permissions.service';
import { CreateUserGroupDto } from './dto/create-user-group.dto';
import { UpdateUserGroupDto } from './dto/update-user-group.dto';
import { ActiveUserData } from '../iam/authentication/interfaces/active-user-data.interface';
import { UserTypes } from '../users/schemas/user.schema';

export const SYSTEM_ADMIN_ROLE = 'system-admin';
export const SUPER_ADMIN_ROLE = 'super-admin';

@Injectable()
export class UserGroupsService extends CrudService<UserGroupDocument> {
  constructor(
    userGroupRepositoryImpl: UserGroupRepositoryImpl,
    private readonly permissionsService: PermissionsService,
  ) {
    super(userGroupRepositoryImpl);
  }

  static isSystemLabeled(group: {
    name?: string | null;
    labels?: string[] | null;
  }): boolean {
    // Break-glass role is always treated as system-locked (PR#8 label pattern).
    if (group?.name === SUPER_ADMIN_ROLE) return true;
    return (group.labels ?? []).includes(SYSTEM_ROLE_LABEL);
  }

  static canManageSystemRoles(user?: ActiveUserData | null): boolean {
    if (!user) return false;
    if (user.type === UserTypes.SYSTEM) return true;
    return (user.groups ?? []).includes(SYSTEM_ADMIN_ROLE);
  }

  async createGroup(
    dto: CreateUserGroupDto & { permissions?: string[] },
    user?: ActiveUserData,
  ) {
    await this.validateParent(dto.parentId, dto.type);
    await this.validatePermissions(dto.permissions);
    const labels = this.sanitizeLabelsOnWrite(dto.labels, user, false);
    return this.create({ ...dto, labels });
  }

  async updateGroup(
    id: string,
    dto: Partial<UpdateUserGroupDto>,
    user?: ActiveUserData,
  ) {
    const group = await this.findById(id);
    if (!group) return null;

    this.assertCanMutateSystemRole(group, user);

    const parentId = dto.parentId === undefined ? group.parentId : dto.parentId;
    const type = dto.type ?? group.type;
    if (
      parentId &&
      (String(parentId) !== String(group.parentId) || type !== group.type)
    ) {
      await this.validateParent(String(parentId), type, id);
    }

    // Existing roles can contain references to permissions deleted from the catalog.
    const currentPermissions = new Set(group.permissions ?? []);
    await this.validatePermissions(
      dto.permissions?.filter(
        (permission) => !currentPermissions.has(permission),
      ),
    );

    const patch: Partial<UpdateUserGroupDto> = { ...dto };
    if (dto.labels !== undefined) {
      patch.labels = this.sanitizeLabelsOnWrite(
        dto.labels,
        user,
        UserGroupsService.isSystemLabeled(group),
      );
    }
    // super-admin must stay system-locked even if a privileged editor clears labels.
    if (group.name === SUPER_ADMIN_ROLE) {
      const labels = patch.labels ?? group.labels ?? [];
      patch.labels = [...new Set([...labels.map(String), SYSTEM_ROLE_LABEL])];
      if (dto.name !== undefined && dto.name !== SUPER_ADMIN_ROLE) {
        throw new BadRequestException(
          'نام نقش مدیر ارشد سیستم قابل تغییر نیست.',
        );
      }
      delete patch.name;
    }
    return this.findByIdAndUpdate(id, patch);
  }

  async deleteGroup(id: string, user?: ActiveUserData) {
    const group = await this.findById(id);
    if (!group) return null;
    if (group.name === SUPER_ADMIN_ROLE) {
      throw new ForbiddenException('نقش مدیر ارشد سیستم قابل حذف نیست.');
    }
    this.assertCanMutateSystemRole(group, user);
    return this.deleteById(id);
  }

  private assertCanMutateSystemRole(
    group: UserGroupDocument,
    user?: ActiveUserData,
  ) {
    if (!UserGroupsService.isSystemLabeled(group)) return;
    if (UserGroupsService.canManageSystemRoles(user)) return;
    throw new ForbiddenException(
      'ویرایش یا حذف نقش‌های سیستمی فقط برای مدیر سیستم مجاز است.',
    );
  }

  /**
   * Non-privileged callers cannot add/remove the `system` label.
   * Privileged callers may set labels as sent.
   */
  private sanitizeLabelsOnWrite(
    labels: string[] | undefined,
    user: ActiveUserData | undefined,
    keepSystemIfAlready: boolean,
  ): string[] {
    const incoming = [...new Set((labels ?? []).map(String))];
    if (UserGroupsService.canManageSystemRoles(user)) {
      return incoming;
    }
    const withoutSystem = incoming.filter((l) => l !== SYSTEM_ROLE_LABEL);
    if (keepSystemIfAlready) {
      return [...new Set([...withoutSystem, SYSTEM_ROLE_LABEL])];
    }
    return withoutSystem;
  }

  private async validatePermissions(ids?: string[]) {
    if (!ids?.length) return;
    const count = await this.permissionsService.count({ _id: { $in: ids } });
    if (count !== ids.length) {
      throw new BadRequestException('یک یا چند مجوز انتخاب‌شده وجود ندارد.');
    }
  }

  private async validateParent(
    parentId: string | null,
    type: string,
    id?: string,
  ) {
    if (!parentId) return;
    const visited = new Set(id ? [id.toLowerCase()] : []);
    let ancestorId = parentId.toLowerCase();
    while (ancestorId) {
      if (visited.has(ancestorId)) {
        throw new BadRequestException('انتخاب این والد باعث ایجاد چرخه می‌شود.');
      }
      visited.add(ancestorId);
      const ancestor = await this.findById(ancestorId);
      if (!ancestor || ancestor.type !== type) {
        throw new BadRequestException('والد انتخاب‌شده معتبر نیست.');
      }
      ancestorId = ancestor.parentId ? String(ancestor.parentId) : null;
    }
  }
}
