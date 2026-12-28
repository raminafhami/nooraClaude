"use client";

import { useCallback, useEffect } from "react";

import GetAllProducts from "@/api/products/getAllProducts";
import { useTableStore } from "@/cache/store/tableStore";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DynamicLink } from "@/components/ui/dynamic-link";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@/components/ui/table";

import { useProductPagination } from "../hooks/useProductPagination";
import { Product } from "../models/Product";
import { ProductRowActions } from "./ProductRowActions";

function ProductList({
	shouldRefetch,
	onChange,
}: {
	shouldRefetch?: boolean;
	onChange: () => void;
}) {
	const { setTableData, getTableData } = useTableStore();

	const fetchData = useCallback(async (page: number, pageSize: number) => {
		const products = await GetAllProducts({
			page: page,
			size: pageSize,
		});

		return [products.result.data, products.result.count] as [Product[], number];
	}, []);

	const {
		isLoading,
		items: products,
		offset,
		page,
		pageSize,
		Pagination,
	} = useProductPagination(
		fetchData,
		shouldRefetch,
		getTableData("StorageTable")?.page,
		getTableData("StorageTable")?.size,
	);

	useEffect(() => {
		setTableData({
			tableName: "StorageTable",
			page: page,
			size: pageSize,
			data: products,
		});
	}, [page, pageSize, products, setTableData]);

	return (
		<Card>
			<CardHeader>
				<CardTitle>فهرست کالاها</CardTitle>
			</CardHeader>
			<CardContent className="px-0">
				<Table
					loading={isLoading}
					pagination={<Pagination />}
					slotProps={{
						root: { className: "border-x-0 rounded-none" },
					}}
				>
					<TableHeader>
						<TableRow>
							<TableHead className="w-20">#</TableHead>
							<TableHead>نام</TableHead>
							<TableHead className="w-72">دسته بندی</TableHead>
							<TableHead className="w-64">موجودی</TableHead>
							<TableHead className="w-64">میزان هشدار</TableHead>
							<TableHead className="w-36">عملیات</TableHead>
						</TableRow>
					</TableHeader>
					<TableBody>
						{products?.length ? (
							products.map((product, index) => (
								<TableRow key={product.id}>
									<TableCell>{offset + index + 1}</TableCell>
									<TableCell>
										<DynamicLink
											href={`/dashboard/storage/products/${product.id}`}
										>
											{product.name || "-"}
										</DynamicLink>
										{product.operationalKey &&
											(product.category?.key === "operational-inspection" ||
												product.category?.name === "بازرسی عملیاتی") && (
												<div className="mt-1 text-xs text-muted-foreground">
													کلید انگلیسی{" "}
													<bdi dir="ltr" className="font-mono">
														{product.operationalKey}
													</bdi>
												</div>
											)}
									</TableCell>
									<TableCell>{product.category?.name || "-"}</TableCell>
									<TableCell>
										{product.stockQuantity || (
											<span className="text-red-600">اتمام موجودی</span>
										)}
									</TableCell>
									<TableCell>{product.alertThreshold || "نامشخص"}</TableCell>
									<TableCell>
										<ProductRowActions product={product} onChange={onChange} />
									</TableCell>
								</TableRow>
							))
						) : (
							<TableRow>
								<TableCell colSpan={100}>هیچ موردی یافت نشد.</TableCell>
							</TableRow>
						)}
					</TableBody>
				</Table>
			</CardContent>
		</Card>
	);
}

export { ProductList };
