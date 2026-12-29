"use client";

import { DialogProps } from "@/components/ui/dialog/use-dialogs";

import { ContractNumber } from "../../models/ContractNumber";
import { InspectionContractDialog } from "../InspectionContractDialog";

// The quick-create flow must collect the same inspection data as the full contract page.
export function ContractNumberUpsertDialog({
	payload,
	open,
	onClose,
}: DialogProps<Partial<ContractNumber> | undefined, ContractNumber | undefined>) {
	return (
		<InspectionContractDialog
			open={open}
			payload={payload?.id ? { contract: payload as ContractNumber } : { initial: payload }}
			onClose={onClose}
		/>
	);
}
