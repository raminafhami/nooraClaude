import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

import { warehouseMessage } from "@/api/products/correctMovement";
import DeleteProductById from "@/api/products/deleteProductById";
import { Button } from "@/components/ui/button";
import type { Product } from "@/products/models/Product";
import MyModal from "@/ui/Modal/contextlessModal/Modal";

interface DeleteProductProps {
	isShow: boolean;
	setShow: (show: boolean) => void;
	data: Product;
	archive: boolean;
	onRefresh: () => void;
	onDeleted?: () => void;
}

export default function DeleteProduct({
	isShow,
	setShow,
	data,
	archive,
	onRefresh,
	onDeleted,
}: DeleteProductProps) {
	const [loading, setLoading] = useState(false);
	const [error, setError] = useState("");
	const router = useRouter();
	const action = archive ? "بایگانی" : "حذف";

	async function removeProduct() {
		if (loading) return;
		setLoading(true);
		setError("");
		try {
			await DeleteProductById({
				id: data.id,
				inventoryVersion: data.inventoryVersion ?? 0,
			});
		} catch (e) {
			setLoading(false);
			const status = (e as { statusCode?: number })?.statusCode;
			if (status === 404 || status === 409) {
				toast.error("اطلاعات کالا تغییر کرده است. فهرست را دوباره بررسی کنید.");
				setShow(false);
				onRefresh();
			} else {
				setError(warehouseMessage(e));
			}
			return;
		}
		toast.success(`کالا با موفقیت ${action} شد.`);
		setShow(false);
		if (onDeleted) onDeleted();
		else router.replace("/dashboard/storage?tab=product");
	}

	return (
		<MyModal
			size="xl"
			title={`${action} کالا`}
			name="deleteProduct"
			show={isShow}
			onClose={() => {
				if (!loading) setShow(false);
			}}
			content={
				<div className="space-y-4 text-sm leading-7">
					<p className="break-words">
						کالای «<strong>{data.name}</strong>» با موجودی فعلی{" "}
						<bdi>{(data.stockQuantity ?? 0).toLocaleString("fa-IR")}</bdi>{" "}
						{action} شود؟
					</p>
					<p className="text-muted-foreground">
						{archive
							? "این کالا از فهرست انبار و گزینه‌های نمونه‌برداری خارج می‌شود. سوابق قبلی آن باقی می‌ماند."
							: "کالا و تمام ورودی‌های آن حذف می‌شوند. این کار قابل بازگشت نیست."}
					</p>
					{error && (
						<p role="alert" className="text-destructive">
							{error}
						</p>
					)}
					<div className="flex justify-end gap-3">
						<Button
							type="button"
							variant="outline"
							disabled={loading}
							onClick={() => setShow(false)}
						>
							انصراف
						</Button>
						<Button
							type="button"
							variant="destructive"
							disabled={loading}
							onClick={removeProduct}
						>
							{loading ? "در حال ثبت…" : `تأیید ${action}`}
						</Button>
					</div>
				</div>
			}
		/>
	);
}
