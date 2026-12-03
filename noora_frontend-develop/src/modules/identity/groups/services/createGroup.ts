import apiClient from "@/api/client";

import { UserGroup, UserGroupApi } from "../models/Group";
import { UserGroupType } from "../models/GroupType";
import { parseGroup } from "../utils/parseGroup";

interface GroupCreateModel {
  type: UserGroupType;
  name: string;
  title: string;
  metadata?: any;
  parent?: string | null;
  labels?: string[];
  permissions?: string[];
}

interface GroupCreateReturn extends UserGroup {}

interface GroupCreateApiModel {
  type: UserGroupType;
  name: string;
  title: string;
  metadata: any;
  parentId: string | null;
  labels?: string[];
  permissions?: string[];
}

interface GroupCreateApiReturn extends UserGroupApi {}

export async function createGroup(
  details: GroupCreateModel,
): Promise<GroupCreateReturn> {
  const data: GroupCreateApiModel = {
    name: details.name,
    title: details.title,
    type: details.type,
    metadata: details.metadata || {},
    parentId: details.parent || null,
  };
  if (details.labels) data.labels = details.labels;
  if (details.permissions?.length) data.permissions = details.permissions;

  const response = await apiClient.post<GroupCreateApiReturn>({
    url: data.permissions ? "/user-groups/with-permissions" : "/user-groups",
    body: data,
  });

  return parseGroup(response.result);
}
