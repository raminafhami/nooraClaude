"use client";

import { FaFolderOpen } from "react-icons/fa6";

import {
	Card,
	CardContent,
	CardHeader,
	CardIcon,
	CardTitle,
} from "@/components/ui/card";
import { ContractNumber } from "@/contract-number/models/ContractNumber";
import { CONTRACT_SHARED_FOLDERS } from "@/felo/files/contractSharedFiles";
import { FilesWidget } from "@/felo/files/components/files-widget/FilesWidget";

function ContractFilesCard({ contract }: { contract: ContractNumber }) {
	return (
		<Card className="col-span-full flex h-full flex-col lg:col-span-6">
			<CardHeader className="p-5">
				<CardTitle className="text-sm">
					<CardIcon className="size-8">
						<FaFolderOpen />
					</CardIcon>
					فایل‌های قرارداد
				</CardTitle>
			</CardHeader>
			<CardContent className="px-5 pb-5">
				<FilesWidget
					instanceId={contract.id}
					contractId={contract.id}
					folderFilter={[...CONTRACT_SHARED_FOLDERS]}
					compact
				/>
			</CardContent>
		</Card>
	);
}

export { ContractFilesCard };
