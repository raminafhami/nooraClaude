"use client";

import { useCallback, useState } from "react";
import { FaDownload } from "react-icons/fa6";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import downloadBlob from "@/utils/downloadBlob";

function PublicDocumentDownloadButton({
	filename,
	label,
	getFile,
}: {
	filename: string;
	label: string;
	getFile: () => Promise<Blob>;
}) {
	const [isPending, setIsPending] = useState<boolean>(false);

	const handleClick = useCallback(async () => {
		try {
			setIsPending(true);

			const blob = await getFile();

			await downloadBlob({
				blob,
				filename,
			});
		} catch (err) {
			console.error(err);
			toast.error("خطای نامشخصی در هنگام دریافت اطلاعات رخ داد.");
		} finally {
			setIsPending(false);
		}
	}, [filename, getFile]);

	return (
		<Button
			className="min-w-full xs:min-w-24"
			disabled={isPending}
			onClick={handleClick}
		>
			<Spinner loading={isPending} size="xs">
				<FaDownload />
			</Spinner>
			<span>{label}</span>
		</Button>
	);
}

export { PublicDocumentDownloadButton };
