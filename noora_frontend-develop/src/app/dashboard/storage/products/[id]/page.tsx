"use client";

import { useParams } from "next/navigation";
import { ArrowRight, Package, Trash2 } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

import GetAllProductById from "@/api/products/getAllProductById";
import { useLoggedInUser } from "@/auth/hooks/useLoggedInUser";
import { Button } from "@/components/ui/button";
import { DynamicLink } from "@/components/ui/dynamic-link";

import DeleteProduct from "./_components/modal/DeleteProduct";
import { ProductPage } from "./_components/ProductPage";

export default function ProductDetailPage() {
	const { identity } = useLoggedInUser();
	const [product, setProduct] = useState<any>();
	const [loading, setLoading] = useState(true);
	const [deleteModal, setDeleteActionModal] = useState<boolean>(false);
	const operationalCategory =
		product?.category?.key === "operational-inspection" ||
		product?.category?.name === "بازرسی عملیاتی";
	const operational = Boolean(product?.operationalKey) || operationalCategory;
	const canRemove = !operational || identity.groups.some((role) => role === "super-admin" || role === "ceo");

	const params = useParams();

	const getProduct = useCallback(async () => {
		if (!params.id) return;

		setLoading(true);
		try {
			const response = await GetAllProductById({ id: params.id as string });
			setProduct(response.result);
		} catch {
			toast.error("خطایی در دریافت اطلاعات کالا رخ داد.");
		} finally {
			setLoading(false);
		}
	}, [params.id]);
	useEffect(() => {
		getProduct();
	}, [getProduct]);
	return (
		<main
			dir="rtl"
			className="mx-auto my-6 max-w-[1440px] rounded-[2rem] border border-white bg-gradient-to-br from-[#e9eaef] via-[#f7f7f9] to-[#edeef2] p-3 text-slate-900 shadow-[0_18px_60px_-38px_#475569] sm:p-6 lg:p-8"
		>
			{deleteModal && canRemove && (
				<DeleteProduct
					setShow={setDeleteActionModal}
					isShow={deleteModal}
					data={product}
					archive={operational}
				/>
			)}
			<header className="relative isolate overflow-hidden rounded-3xl border border-white bg-[#ececf0] shadow-sm">
				<div
					aria-hidden="true"
					className="absolute inset-y-0 left-0 -z-10 hidden w-[62%] bg-[url('/images/warehouse-hero.webp')] bg-cover bg-[position:right_75%] md:block"
				/>
				<div
					aria-hidden="true"
					className="absolute inset-0 -z-10 hidden bg-[linear-gradient(to_left,#f5f5f8_27%,#f2f2f6_37%,rgba(242,242,246,0.85)_42%,transparent_61%)] md:block"
				/>
				<div className="flex min-h-[15rem] flex-col items-start justify-between gap-7 p-5 sm:p-8 md:max-w-[48%] lg:min-h-[17rem] lg:p-9">
					<Button
						asChild
						variant="outline"
						size="sm"
						className="min-h-9 border-white bg-white/75 text-slate-700 hover:bg-white focus-visible:ring-2 focus-visible:ring-amber-600"
					>
						<DynamicLink href="/dashboard/storage?tab=product">
							<ArrowRight size={15} aria-hidden="true" />
							بازگشت به کالاها
						</DynamicLink>
					</Button>
					<div className="min-w-0">
						<div className="mb-3 flex items-center gap-2 text-sm font-medium text-[#994413]">
							<Package size={18} aria-hidden="true" />
							جزئیات کالای انبار
						</div>
						<h1 className="break-words font-sans text-2xl font-bold leading-snug text-slate-900 sm:text-4xl">
							{product?.name ??
								(loading
									? "در حال دریافت اطلاعات…"
									: "اطلاعات کالا در دسترس نیست")}
						</h1>
						{operationalCategory && product?.operationalKey && (
							<p className="mt-3 break-words text-sm text-slate-600">
								کلید انگلیسی <bdi dir="ltr" className="font-mono">{product.operationalKey}</bdi>
							</p>
						)}
					</div>
					{product && !product.archivedAt && canRemove && (
						<Button
							type="button"
							variant="outline"
							size="sm"
							className="min-h-9 border-rose-200 bg-white/70 text-rose-800 hover:bg-rose-50 hover:text-rose-900 focus-visible:ring-2 focus-visible:ring-rose-600"
							onClick={() => setDeleteActionModal(true)}
						>
							<Trash2 size={14} aria-hidden="true" />
							{operational ? "بایگانی کالا" : "حذف کالا"}
						</Button>
					)}
				</div>
				<div
					aria-hidden="true"
					className="h-32 border-t border-white/70 bg-[url('/images/warehouse-hero.webp')] bg-cover bg-[position:right_62%] sm:h-44 md:hidden"
				/>
			</header>
			<ProductPage loading={loading} product={product} getData={getProduct} />
		</main>
	);
}
