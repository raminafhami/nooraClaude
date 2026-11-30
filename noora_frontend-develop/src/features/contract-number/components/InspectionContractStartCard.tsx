"use client";

import { useRouter } from "next/navigation";
import { FaPlus } from "react-icons/fa6";

import { Button } from "@/components/ui/button";
import {
	Card,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import { useDialogs } from "@/components/ui/dialog/use-dialogs";

import { InspectionContractDialog } from "./InspectionContractDialog";

export function InspectionContractStartCard() {
	const router = useRouter();
	const dialogs = useDialogs();

	return (
		<Card>
			<CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
				<div className="space-y-2">
					<CardTitle>قرارداد بازرسی</CardTitle>
					<CardDescription>
						برای ثبت قرارداد بازرسی جدید از این بخش استفاده کنید.
					</CardDescription>
				</div>
				<Button
					variant="primary"
					onClick={async () => {
						const contract = await dialogs.open(
							InspectionContractDialog,
							undefined,
						);
						if (contract)
							router.push(`/dashboard/inspection/contract/${contract.id}`);
					}}
				>
					<FaPlus />
					ایجاد قرارداد بازرسی جدید
				</Button>
			</CardHeader>
		</Card>
	);
}
