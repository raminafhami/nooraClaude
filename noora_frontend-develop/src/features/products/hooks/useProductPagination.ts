import { useEffect, useRef } from "react";

import { usePagination } from "@/components/ui/pagination/usePagination";

import type { Product } from "../models/Product";

export function useProductPagination(
	fetchPage: (page: number, size: number) => Promise<[Product[], number]>,
	shouldRefetch?: boolean,
	initialPage?: number,
	initialSize?: number,
) {
	const pagination = usePagination(fetchPage, initialPage, initialSize);
	const { isLoading, offset, totalCount, pageSize, refetch } = pagination;
	const previous = useRef(shouldRefetch);

	useEffect(() => {
		if (previous.current !== shouldRefetch) {
			previous.current = shouldRefetch;
			refetch();
		}
	}, [shouldRefetch, refetch]);

	// The last row on this page may have just been removed in either list.
	useEffect(() => {
		if (!isLoading && offset > 0 && offset >= totalCount) {
			refetch(Math.max(0, Math.ceil(totalCount / pageSize) - 1));
		}
	}, [isLoading, offset, totalCount, pageSize, refetch]);

	return pagination;
}
