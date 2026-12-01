"use client";

import { useCallback, useEffect, useState } from "react";
import { FaLeftLong } from "react-icons/fa6";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { DynamicLink } from "@/components/ui/dynamic-link";
import { Spinner } from "@/components/ui/spinner";
import { ContractNumber } from "@/contract-number/models/ContractNumber";
import { getContractNumbers } from "@/contract-number/services/getContractNumbers";
import { Layout } from "@/ui/Layout";

import { ContractServicesCard } from "./ContractServicesCard";
import { ContractInfo } from "./ContractInfo";
import { ContractInstanceList } from "./ContractInstanceList";
import { ContractLettersCard } from "./ContractLettersCard";
import { ContractFilesCard } from "./ContractFilesCard";

function ContractPage({ id }: { id: string }) {
	const [isLoading, setIsLoading] = useState<boolean>(true);
	const [contract, setContract] = useState<ContractNumber>();

	const contractQueryFn = useCallback(async () => {
		try {
			setIsLoading(true);

			const contract = await getContractNumbers({
				filters: { _id: id },
				populate: ["buyerId", "customerId", "branchId", "createdBy"],
			}).then((response) => response[0]);

			setContract(contract);
		} catch (err) {
			console.error(err);
			toast.error("خطای نامشخصی در هنگام دریافت اطلاعات رخ داد.");
		} finally {
			setIsLoading(false);
		}
	}, [id]);

	useEffect(() => {
		contractQueryFn();
	}, [contractQueryFn]);

	return (
		<Layout.Root>
			<Layout.Head
				back={false}
				title={
					<div className="flex flex-wrap items-center gap-2">
						<h1 className="text-base font-medium">جزئیات قرارداد</h1>
						{contract?.cn && (
							<span
								className="rounded-md bg-muted px-2 py-1 text-xs tabular-nums"
								dir="ltr"
							>
								{contract.cn}
							</span>
						)}
					</div>
				}
			>
				<div className="ms-auto">
					<DynamicLink href="/dashboard/inspection?view=contract" passHref>
						<Button size="sm" variant="outline">
							<FaLeftLong />
							<span>بازگشت به لیست</span>
						</Button>
					</DynamicLink>
				</div>
			</Layout.Head>
			<Layout.Content>
				{isLoading && <Spinner label="در حال دریافت اطلاعات..." size="sm" />}

				{!isLoading && !contract && (
					<p className="text-sm text-muted-foreground">قرارداد پیدا نشد.</p>
				)}
				{!isLoading && contract && (
					<div className="grid grid-cols-12 items-start gap-5">
						<div className="col-span-full">
							<ContractInfo contract={contract} onChange={contractQueryFn} />
						</div>

						<ContractLettersCard contract={contract} />
						<ContractFilesCard contract={contract} />

						<div className="col-span-full">
							<ContractServicesCard
								contract={contract}
								onChange={contractQueryFn}
							/>
						</div>
						<div className="col-span-full">
							<ContractInstanceList contract={contract} />
						</div>
					</div>
				)}
			</Layout.Content>
		</Layout.Root>
	);
}

export { ContractPage };
