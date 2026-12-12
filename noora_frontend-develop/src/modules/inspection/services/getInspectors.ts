import { UserGroupType } from "@/identity/groups/models/GroupType";
import { getGroupById } from "@/identity/groups/services/getGroupById";
import { getGroupByName } from "@/identity/groups/services/getGroupByName";
import { User } from "@/identity/users/models/User";
import { UserQueryFilter } from "@/identity/users/models/UserQuery";
import { getUsers } from "@/identity/users/services/getUsers";
import searchUserFullname from "@/identity/users/utils/searchUserFullname";

async function usersInGroup(
  groupId: string,
  name?: string,
): Promise<User[]> {
  let filters: Partial<UserQueryFilter> = {
    groups: groupId,
  };

  if (name) {
    filters = { filters, ...searchUserFullname(name) };
  }

  return getUsers({ filters });
}

/**
 * Samplers for inspection/sampling forms.
 * Prefer `{branch}-inspectors` when present, and always also include the
 * system role `surveyors` («نمونه بردار») so personnel-style samplers appear.
 */
export async function getInspectors(
  branchId: string | null,
  name?: string
): Promise<User[]> {
  const byId = new Map<string, User>();

  if (branchId) {
    try {
      const userBranch = await getGroupById(branchId);
      const inspectorsGroupName = `${userBranch.name}-inspectors`;
      const inspectorsGroup = await getGroupByName(
        UserGroupType.Group,
        inspectorsGroupName
      );
      if (inspectorsGroup?.id) {
        const branchInspectors = await usersInGroup(inspectorsGroup.id, name);
        for (const user of branchInspectors) {
          byId.set(user.id, user);
        }
      }
    } catch (err) {
      console.error(err);
    }
  }

  try {
    const surveyorsGroup = await getGroupByName(null, "surveyors");
    if (surveyorsGroup?.id) {
      const surveyors = await usersInGroup(surveyorsGroup.id, name);
      for (const user of surveyors) {
        byId.set(user.id, user);
      }
    } else if (byId.size === 0) {
      console.error("Inspectors group 'surveyors' was not found.");
    }
  } catch (err) {
    console.error(err);
  }

  return Array.from(byId.values());
}
