import { Permission, PermissionApi } from "@/identity/permissions/models/Permission";
import { User, UserApi } from "@/identity/users/models/User";

import { UserGroupType } from "./GroupType";

/** Catalog / seeded roles; edit/delete locked except system-admin + UserType.System. */
export const SYSTEM_ROLE_LABEL = "system";

export interface UserGroup {
  id: string;
  type: UserGroupType;
  name: string;
  title: string;
  metadata: any;
  labels?: string[];
  parent?: string | UserGroup;

  children?: UserGroup[];
  users?: User[];
  permissions?: (string | Permission)[];
}

export interface UserGroupApi {
  id: string;
  parentId?: string;
  type: UserGroupType;
  name: string;
  title: string;
  metadata: any;
  labels?: string[];
  parent?: UserGroupApi;
  children?: UserGroupApi[];
  users?: UserApi[];
  permissions?: (string | PermissionApi)[];
}

export interface UserGroupDb extends Omit<UserGroupApi, "id"> {
  _id: string;
}
