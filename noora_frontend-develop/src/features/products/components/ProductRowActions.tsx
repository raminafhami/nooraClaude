import { useState } from "react";
import { FaEye, FaPenToSquare, FaTrashCan } from "react-icons/fa6";

import AddNewProduct from "@/app/dashboard/storage/_module/products/modal/AddNewProduct";
import DeleteProduct from "@/app/dashboard/storage/products/[id]/_components/modal/DeleteProduct";
import { useLoggedInUser } from "@/auth/hooks/useLoggedInUser";
import { Button } from "@/components/ui/button";
import { DynamicLink } from "@/components/ui/dynamic-link";
import { TableAction, TableActions } from "@/components/ui/table";
import {
	Tooltip,
	TooltipContent,
	TooltipProvider,
	TooltipTrigger,
} from "@/components/ui/tooltip";

import { Product, productRemoval } from "../models/Product";

export function ProductRowActions({
	product,
	onChange,
}: {
	product: Product;
	onChange: () => void;
}) {
	const [dialog, setDialog] = useState<"edit" | "delete">();
	const { identity } = useLoggedInUser();
	const { archive, canRemove } = productRemoval(product, identity.groups);
	const removeLabel = archive ? "بایگانی کالا" : "حذف کالا";
	const close = () => setDialog(undefined);

	return (
		<>
			<TableActions className="h-8 gap-1">
				<TooltipProvider>
					<TableAction>
						<Tooltip>
							<TooltipTrigger asChild>
								<DynamicLink
									className="inline-flex size-7 items-center justify-center rounded-lg hover:bg-slate-200"
									aria-label={`مشاهده کالا ${product.name}`}
									href={`/dashboard/storage/products/${product.id}`}
								>
									<FaEye />
								</DynamicLink>
							</TooltipTrigger>
							<TooltipContent>مشاهده کالا</TooltipContent>
						</Tooltip>
					</TableAction>
					<TableAction>
						<Tooltip>
							<TooltipTrigger asChild>
								<Button
									type="button"
									className="size-7"
									variant="link"
									size="icon"
									aria-label={`ویرایش کالا ${product.name}`}
									onClick={() => setDialog("edit")}
								>
									<FaPenToSquare />
								</Button>
							</TooltipTrigger>
							<TooltipContent>ویرایش کالا</TooltipContent>
						</Tooltip>
					</TableAction>
					{canRemove && (
						<TableAction>
							<Tooltip>
								<TooltipTrigger asChild>
									<Button
										type="button"
										className="size-7 text-rose-700 hover:bg-rose-100"
										variant="link"
										size="icon"
										aria-label={`${removeLabel} ${product.name}`}
										onClick={() => setDialog("delete")}
									>
										<FaTrashCan />
									</Button>
								</TooltipTrigger>
								<TooltipContent>{removeLabel}</TooltipContent>
							</Tooltip>
						</TableAction>
					)}
				</TooltipProvider>
			</TableActions>
			{dialog === "edit" && (
				<AddNewProduct
					isShow
					setShow={close}
					getData={onChange}
					isEdit={product.id}
				/>
			)}
			{dialog === "delete" && canRemove && (
				<DeleteProduct
					isShow
					setShow={close}
					data={product}
					archive={archive}
					onDeleted={onChange}
					onRefresh={onChange}
				/>
			)}
		</>
	);
}
