"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import MyModal from "@/ui/Modal/contextlessModal/Modal";
import {
	correctMovement,
	digits,
	warehouseMessage,
} from "@/api/products/correctMovement";
import FindBranch from "../modules/FindBranch";

type Personnel = {
	id: string;
	title: string;
	name: string;
	type: "personnel" | "group" | "branch";
};
export type Correction = {
	direction: "stock" | "transfers";
	remove: boolean;
	id: string;
	version: number;
	serial: boolean;
	startIndex: number;
	quantity: number;
	unit?: string;
	recipient?: string;
	description?: string;
	remaining?: number;
};

export function MovementDialog({
	productId,
	movement: row,
	onClose,
	refresh,
}: {
	productId: string;
	movement: Correction;
	onClose: () => void;
	refresh: () => void;
}) {
	const inbound = row.direction === "stock";
	const [quantity, setQuantity] = useState(String(row.quantity));
	const [start, setStart] = useState(String(row.startIndex));
	const [unit, setUnit] = useState(row.unit ?? "");
	const [description, setDescription] = useState(row.description ?? "");
	const [recipient, setRecipient] = useState<Personnel>();
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState("");
	const q = Number(quantity);
	const end = Number(start) + q - 1;
	const title =
		(row.remove ? "حذف" : "اصلاح") + (inbound ? " ردیف ورود" : " ردیف خروج");
	const input =
		"mt-2 block h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm focus:border-primary-600";
	const submit = async () => {
		if (busy) return;
		if (
			!row.remove &&
			(!quantity ||
				!Number.isSafeInteger(q) ||
				q < 1 ||
				(row.serial &&
					(!start ||
						!Number.isSafeInteger(end) ||
						end >= Number.MAX_SAFE_INTEGER)))
		) {
			setError("مقدار صحیح و مثبت و شماره شروع معتبر وارد کنید.");
			return;
		}
		setBusy(true);
		setError("");
		try {
			await correctMovement(productId, row, {
				quantity: q,
				...(row.serial ? { startIndex: Number(start) } : {}),
				...(inbound
					? !row.serial
						? { unit: unit.trim() }
						: {}
					: { userId: recipient?.id, description: description.trim() }),
			});
			toast.success(
				row.remove ? "ردیف حذف و موجودی به‌روز شد." : "اصلاحات ثبت شد.",
			);
			onClose();
			refresh();
		} catch (e) {
			if ((e as { statusCode?: number })?.statusCode === 409) {
				onClose();
				refresh();
				toast.error(warehouseMessage(e));
			} else setError(warehouseMessage(e));
		} finally {
			setBusy(false);
		}
	};
	return (
		<MyModal
			name="warehouseCorrection"
			title={title}
			show
			size="xl"
			onClose={() => {
				if (!busy) onClose();
			}}
			content={
				<div dir="rtl" className="space-y-4 text-sm leading-7 text-slate-800">
					<div className="rounded-xl bg-slate-50 p-3">
						{inbound
							? "ورود به انبار"
							: "تحویل به " + (row.recipient || "پرسنل")}
						{" · "}
						{row.quantity.toLocaleString("fa-IR")} {row.unit}
						{row.serial && (
							<>
								{" "}
								· از شماره {row.startIndex} تا{" "}
								{row.startIndex + row.quantity - 1}
							</>
						)}
						{inbound && <> · مانده {row.remaining?.toLocaleString("fa-IR")}</>}
					</div>
					{row.remove ? (
						<p>
							{inbound
								? "با حذف این ردیف، مقدار آن از انبار کم می‌شود. ردیف دارای خروج را ابتدا از بخش خروج اصلاح کنید."
								: "با حذف این خروج، اقلام به ردیف ورود برمی‌گردند و از دسترس تحویل‌گیرنده خارج می‌شوند. خروج دارای شماره مصرف‌شده قابل حذف نیست."}
						</p>
					) : (
						<>
							<div className="grid gap-3 sm:grid-cols-2">
								<label>
									{inbound ? "مقدار کل ورودی" : "مقدار تحویلی"}
									<input
										dir="ltr"
										inputMode="numeric"
										className={input}
										value={quantity}
										onChange={(e) => setQuantity(digits(e.target.value))}
									/>
								</label>
								{row.serial && (
									<label>
										شماره شروع
										<input
											dir="ltr"
											inputMode="numeric"
											className={input}
											value={start}
											onChange={(e) => setStart(digits(e.target.value))}
										/>
									</label>
								)}
								{!row.serial && inbound && (
									<label>
										واحد
										<input
											className={input}
											maxLength={60}
											value={unit}
											onChange={(e) => setUnit(e.target.value)}
										/>
									</label>
								)}
							</div>
							{row.serial && start && q > 0 && (
								<p>
									شماره پایان پس از اصلاح <bdi>{end}</bdi>
								</p>
							)}
							{inbound ? (
								<p className="text-slate-600">
									مقدار کل شامل اقلام تحویل‌شده است. اصلاح نباید اقلام تحویل‌شده
									را از این ورودی خارج کند.
								</p>
							) : (
								<>
									<div>
										تغییر تحویل‌گیرنده (اختیاری)
										<FindBranch branch={recipient} setBranch={setRecipient} />
										<p className="text-xs leading-6 text-slate-600">
											بدون انتخاب فرد جدید، تحویل‌گیرنده حفظ می‌شود. شماره‌های
											مصرف‌شده باید نزد همان فرد و در همان ردیف بمانند.
										</p>
									</div>
									<label className="block">
										توضیحات
										<input
											className={input}
											value={description}
											onChange={(e) => setDescription(e.target.value)}
										/>
									</label>
								</>
							)}
						</>
					)}
					{error && (
						<p role="alert" className="rounded-lg bg-red-50 p-3 text-red-800">
							{error}
						</p>
					)}
					<div className="flex gap-2">
						<Button
							type="button"
							disabled={busy}
							onClick={submit}
							className={
								row.remove ? "bg-red-700 text-white hover:bg-red-800" : ""
							}
						>
							{busy
								? "در حال ثبت…"
								: row.remove
									? "تأیید حذف"
									: "ذخیره اصلاحات"}
						</Button>
						<Button
							type="button"
							variant="outline"
							disabled={busy}
							onClick={onClose}
						>
							انصراف
						</Button>
					</div>
				</div>
			}
		/>
	);
}
