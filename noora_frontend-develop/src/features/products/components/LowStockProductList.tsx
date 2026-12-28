"use client";

import { useCallback } from "react";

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
import { getLowStockProducts } from "../services/getLowStockProducts";
import { ProductRowActions } from "./ProductRowActions";

function LowStockProductList({
	shouldRefetch,
	onChange,
}: {
	shouldRefetch?: boolean;
	onChange: () => void;
}) {
	const queryFn = useCallback(async (page: number, pageSize: number) => {
		const result = await getLowStockProducts({ page, pageSize });
		return [result.data, result.count] as [Product[], number];
	}, []);

	const {
		items: products,
		isLoading,
		offset,
		totalCount,
		Pagination,
	} = useProductPagination(queryFn, shouldRefetch, undefined, 5);

	return (
		<Card>
			<CardHeader>
				<CardTitle>فهرست کالاهای با موجودی محدود</CardTitle>
			</CardHeader>
			<CardContent className="px-0">
				<Table
					loading={isLoading}
					pagination={totalCount > 5 && <Pagination setSize={null} />}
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
											{product.name}
										</DynamicLink>
									</TableCell>
									<TableCell>{product.category?.name}</TableCell>
									<TableCell>
										{product.stockQuantity || (
											<span className="text-red-600">اتمام موجودی</span>
										)}
									</TableCell>
									<TableCell>{product.alertThreshold}</TableCell>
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

export { LowStockProductList };
