"use client";

import { useCallback, useEffect, useState } from "react";

import { PagedResult } from "@/models";

import { UserGroup } from "../models/Group";
import {
  GroupBaseQuery,
  GroupPagedQuery,
  GroupQuery,
} from "../models/GroupQuery";
import { UserGroupType } from "../models/GroupType";
import { getGroups } from "../services/getGroups";

interface UseRolesReturn<T> {
  isLoading: boolean;
  error: string | undefined;
  groups: T | undefined;
  reload: () => void;
}

export function useRoles(
  options: GroupPagedQuery
): UseRolesReturn<PagedResult<UserGroup>>;

export function useRoles(
  options?: GroupBaseQuery & { page?: never }
): UseRolesReturn<UserGroup[]>;

export function useRoles(
  options?: GroupQuery
): UseRolesReturn<UserGroup[] | PagedResult<UserGroup>> {
  const [isLoading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string>();
  const [groups, setGroups] = useState<UserGroup[] | PagedResult<UserGroup>>();
  const [tick, setTick] = useState(0);
  const reload = useCallback(() => setTick((n) => n + 1), []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        setLoading(true);
        setError(undefined);
        const result = await getGroups(UserGroupType.Role, {
          sort: { parentId: "asc", title: "asc" },
          ...options,
        });
        if (!cancelled) setGroups(result);
      } catch {
        if (!cancelled) {
          setError("دریافت نقش‌ها انجام نشد.");
          setGroups(undefined);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [options, tick]);

  return { isLoading, error, groups, reload };
}
