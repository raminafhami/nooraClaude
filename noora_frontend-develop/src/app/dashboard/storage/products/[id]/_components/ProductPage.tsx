"use client";

import moment from "jalali-moment";
import {
	ArrowDownToLine,
	ArrowUpFromLine,
	Boxes,
	History,
	Tags,
} from "lucide-react";
import { useEffect, useState } from "react";
import { FaCircleExclamation } from "react-icons/fa6";
import { toast } from "sonner";

import GetProductHistoryList from "@/api/products/getProductHistoryList";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import Pagination from "@/components/ui/pagination/Pagination";
import { Table } from "@/ui/Table";

import { MovementDialog, type Correction } from "./modal/MovementDialog";
import ProductAction from "./modal/ProductAction";
import SummaryCard from "./SummaryCard";

interface ProductPageProps {
	product: any;
	loading: boolean;
	getData: () => void;
}

type Product = {
	name: string;
	id: string;
};

type Branch = {
	title: string;
	name: string;
	id: string;
};

type HistoryUser = {
	name?: string;
	lastname?: string;
};

type DataItem = {
	hasCounter?: boolean;
	from: number;
	to: number;
	product: Product;
	branch?: Branch;
	user?: HistoryUser;
	id: string;
	quantity: number;
	date: string;
	createdBy: {
		name: string;
		lastname: string;
	};
	description?: string;
};

function formatAssignee(history: DataItem): string {
	if (history.branch?.title) return history.branch.title;
	const userName = [history.user?.name, history.user?.lastname]
		.filter(Boolean)
		.join(" ")
		.trim();
	return userName || "-";
}

const tablePanelClass =
	"min-w-0 overflow-hidden rounded-2xl border border-white bg-white/75 shadow-sm backdrop-blur-sm";
const tableHeadClass = "bg-[#f0f1f5] text-right text-sm text-slate-700";
const numberBadgeClass =
	"inline-flex rounded-md bg-slate-100 px-2 py-0.5 font-medium tabular-nums text-slate-700";
const actionClass =
	"min-h-9 border-amber-200 bg-[#fff5e8] text-[#8b3c12] hover:bg-[#ffe9ce] hover:text-[#71300e] focus-visible:ring-2 focus-visible:ring-amber-600";

export function ProductPage({ product, loading, getData }: ProductPageProps) {
	const [correction, setCorrection] = useState<Correction>();
	function actions(values: Omit<Correction, "remove" | "version">) {
		return (
			<div className="flex items-center gap-1">
				{[false, true].map((remove) => (
					<Button
						key={String(remove)}
						variant="outline"
						type="button"
						size="sm"
						disabled={loading || !values.id || !!product.archivedAt}
						className={remove ? "text-rose-700" : "text-primary-800"}
						onClick={() =>
							setCorrection({
								...values,
								version: product.inventoryVersion ?? 0,
								remove,
							})
						}
					>
						{remove ? "حذف" : "اصلاح"}
					</Button>
				))}
			</div>
		);
	}
	const [items, setItems] = useState<number>(0);
	const [currentPage, setCurrentPage] = useState<number>(0);
	const [size, setSize] = useState<number>(15);
	const [actionModal, setActionModal] = useState<boolean>(false);
	const [history, setHistory] = useState<DataItem[]>();
	const [mode, setMode] = useState<"+" | "-" | undefined>();
	useEffect(() => {
		if (!product) return;

		let active = true;
		setHistory(undefined);
		const getProductHistory = async () => {
			try {
				const response = await GetProductHistoryList({
					page: currentPage,
					size,
					productId: product.id,
				});
				if (active) {
					if (!response.result.data.length && currentPage > 0)
						setCurrentPage(currentPage - 1);
					setHistory(response.result.data);
					setItems(response.result.count);
				}
			} catch {
				if (active) toast.error("خطایی در دریافت اطلاعات رخ داد!");
			}
		};
		void getProductHistory();
		return () => {
			active = false;
		};
	}, [product, currentPage, size]);

	return (
		<>
			<div className="mt-5 space-y-5 sm:mt-6 sm:space-y-6">
				{product && (
					<dl className="grid gap-3 sm:grid-cols-3 sm:gap-4">
						<SummaryCard
							label="موجودی فعلی"
							value={product.stockQuantity?.toLocaleString() ?? "—"}
							icon={Boxes}
							emphasized
						/>
						<SummaryCard
							label="دسته‌بندی"
							value={product.category?.name ?? "—"}
							icon={Tags}
						/>
						<SummaryCard
							label="آخرین خروج"
							value={history?.[history.length - 1]?.to?.toLocaleString() ?? "—"}
							icon={History}
						/>
					</dl>
				)}

				<section
					className={tablePanelClass}
					aria-labelledby="warehouse-inbound"
				>
					<div className="flex flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-5">
						<h2
							id="warehouse-inbound"
							className="flex items-center gap-3 text-base font-bold"
						>
							<span className="grid size-9 place-items-center rounded-xl bg-emerald-100 text-emerald-800">
								<ArrowDownToLine size={18} aria-hidden="true" />
							</span>
							ورود به انبار
						</h2>
						<Button
							type="button"
							variant="outline"
							size="sm"
							className={actionClass}
							disabled={!product || loading}
							onClick={() => {
								setMode("+");
								setActionModal(true);
							}}
						>
							ثبت ورود
						</Button>
					</div>
					{product &&
						typeof product.stockQuantity === "number" &&
						typeof product.alertThreshold === "number" &&
						product.stockQuantity < product.alertThreshold && (
							<Alert variant="warn" className="mx-4 mb-4 w-auto sm:mx-5">
								<FaCircleExclamation />
								<AlertDescription>
									موجودی انبار به کمتر از میزان هشدار مشخص شده رسیده است.
								</AlertDescription>
							</Alert>
						)}
					<div
						className="overflow-x-auto focus-visible:outline focus-visible:-outline-offset-2 focus-visible:outline-amber-600"
						role="region"
						aria-labelledby="warehouse-inbound"
						tabIndex={0}
					>
						<Table.Root className="min-w-[53rem] bg-transparent text-sm">
							<Table.Head>
								<Table.Row className={tableHeadClass}>
									<Table.Cell as="th">ردیف</Table.Cell>
									<Table.Cell as="th">از شماره</Table.Cell>
									<Table.Cell as="th">تا شماره</Table.Cell>
									<Table.Cell as="th">مقدار ورود</Table.Cell>
									<Table.Cell as="th">مقدار باقی‌مانده</Table.Cell>
									<Table.Cell as="th">قابل استفاده از</Table.Cell>
									<Table.Cell as="th">واحد</Table.Cell>
									<Table.Cell as="th">عملیات</Table.Cell>
								</Table.Row>
							</Table.Head>
							<Table.Body>
								{product?.stock?.length ? (
									product?.stock.map((pr: any, index: number) => {
										const withCounter = pr?.hasCounter !== false;
										const initial =
											pr.initialQuantity ??
											(withCounter
												? pr.endIndex - pr.startIndex + 1
												: pr.quantity);
										return (
											<Table.Row key={pr.id}>
												<Table.Cell>{index + 1}</Table.Cell>
												<Table.Cell>
													<span className={numberBadgeClass}>
														{withCounter
															? (pr?.startIndex?.toLocaleString() ?? "-")
															: "—"}
													</span>
												</Table.Cell>
												<Table.Cell>
													<span className={numberBadgeClass}>
														{withCounter
															? (pr?.endIndex?.toLocaleString() ?? "-")
															: "—"}
													</span>
												</Table.Cell>
												<Table.Cell>
													<span>{initial.toLocaleString()}</span>
												</Table.Cell>
												<Table.Cell>{pr.quantity.toLocaleString()}</Table.Cell>
												<Table.Cell>
													<span>
														{withCounter && pr.quantity
															? (
																	pr.counter ?? pr.endIndex - pr.quantity + 1
																).toLocaleString()
															: "—"}
													</span>
												</Table.Cell>
												<Table.Cell>
													{pr.unit || (withCounter ? "شمارنده" : "—")}
												</Table.Cell>
												<Table.Cell>
													{actions({
														direction: "stock",
														id: pr.id,
														serial: withCounter,
														startIndex: pr.startIndex,
														quantity: initial,
														remaining: pr.quantity,
														unit: pr.unit,
													})}
												</Table.Cell>
											</Table.Row>
										);
									})
								) : (
									<Table.Row>
										<Table.Cell
											colSpan={8}
											className="py-7 text-center text-slate-600"
										>
											{loading
												? "در حال دریافت اطلاعات…"
												: "ورودی برای نمایش وجود ندارد."}
										</Table.Cell>
									</Table.Row>
								)}
							</Table.Body>
						</Table.Root>
					</div>
				</section>

				<section
					className={tablePanelClass}
					aria-labelledby="warehouse-outbound"
				>
					<div className="flex flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-5">
						<h2
							id="warehouse-outbound"
							className="flex items-center gap-3 text-base font-bold"
						>
							<span className="grid size-9 place-items-center rounded-xl bg-orange-100 text-[#994413]">
								<ArrowUpFromLine size={18} aria-hidden="true" />
							</span>
							خروج از انبار
						</h2>
						<Button
							type="button"
							variant="outline"
							size="sm"
							className={actionClass}
							disabled={!product || loading}
							onClick={() => {
								setMode("-");
								setActionModal(true);
							}}
						>
							ثبت خروج
						</Button>
					</div>

					<div
						className="overflow-x-auto focus-visible:outline focus-visible:-outline-offset-2 focus-visible:outline-amber-600"
						role="region"
						aria-labelledby="warehouse-outbound"
						tabIndex={0}
					>
						<Table.Root className="min-w-[65rem] bg-transparent text-sm">
							<Table.Head>
								<Table.Row className={tableHeadClass}>
									<Table.Cell as="th">ردیف</Table.Cell>
									<Table.Cell as="th">استفاده‌کننده</Table.Cell>
									<Table.Cell as="th">از شماره</Table.Cell>
									<Table.Cell as="th">تا شماره</Table.Cell>
									<Table.Cell as="th">مقدار</Table.Cell>
									<Table.Cell as="th">ثبت‌کننده</Table.Cell>
									<Table.Cell as="th">تاریخ</Table.Cell>
									<Table.Cell as="th">زمان</Table.Cell>
									<Table.Cell as="th">توضیحات</Table.Cell>
									<Table.Cell as="th">عملیات</Table.Cell>
								</Table.Row>
							</Table.Head>
							<Table.Body>
								{history?.length ? (
									history.map((histories, index) => (
										<Table.Row key={histories.id}>
											<Table.Cell>{index + 1}</Table.Cell>
											<Table.Cell>{formatAssignee(histories)}</Table.Cell>
											<Table.Cell>
												<span className={numberBadgeClass}>
													{(histories.hasCounter ??
													(histories.from !== 0 || histories.to !== 0))
														? histories.from.toLocaleString()
														: "—"}
												</span>
											</Table.Cell>
											<Table.Cell>
												<span className={numberBadgeClass}>
													{(histories.hasCounter ??
													(histories.from !== 0 || histories.to !== 0))
														? histories.to.toLocaleString()
														: "—"}
												</span>
											</Table.Cell>
											<Table.Cell>
												<span>
													{histories?.quantity
														? histories?.quantity?.toLocaleString()
														: "-"}
												</span>
											</Table.Cell>
											<Table.Cell>
												<span>
													{histories?.createdBy
														? `${histories?.createdBy?.name} ${histories?.createdBy?.lastname}`
														: "-"}
												</span>
											</Table.Cell>
											<Table.Cell>
												<span>
													{histories?.date
														? moment(histories?.date)
																.locale("fa")
																.format("YYYY/MM/DD")
														: "-"}
												</span>
											</Table.Cell>
											<Table.Cell>
												<span>
													{histories?.date
														? moment(histories?.date)
																.locale("fa")
																.format("HH:mm:ss")
														: "-"}
												</span>
											</Table.Cell>
											<Table.Cell>
												<div className="whitespace-pre-line">
													{histories.description}
												</div>
											</Table.Cell>
											<Table.Cell>
												{actions({
													direction: "transfers",
													id: histories.id,
													serial:
														histories.hasCounter ??
														(histories.from !== 0 || histories.to !== 0),
													startIndex: histories.from,
													quantity: histories.quantity,
													description: histories.description,
													recipient: formatAssignee(histories),
												})}
											</Table.Cell>
										</Table.Row>
									))
								) : (
									<Table.Row>
										<Table.Cell
											colSpan={10}
											className="py-7 text-center text-slate-600"
										>
											{loading
												? "در حال دریافت اطلاعات…"
												: "خروجی برای نمایش وجود ندارد."}
										</Table.Cell>
									</Table.Row>
								)}
							</Table.Body>
						</Table.Root>
					</div>

					<div className="border-t border-slate-200/70 px-4 py-3">
						<Pagination
							items={items}
							currentPage={currentPage}
							size={size}
							onPageChange={setCurrentPage}
							loading={loading}
							setSize={setSize}
						/>
					</div>
				</section>
			</div>

			{correction && (
				<MovementDialog
					productId={product.id}
					movement={correction}
					onClose={() => setCorrection(undefined)}
					refresh={getData}
				/>
			)}
			{actionModal && (
				<ProductAction
					isShow={actionModal}
					setShow={setActionModal}
					data={product}
					getCardData={getData}
					mode={mode}
				/>
			)}
		</>
	);
}
