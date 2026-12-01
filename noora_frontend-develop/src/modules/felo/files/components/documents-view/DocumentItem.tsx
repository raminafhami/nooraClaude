"use client";

import { useState } from "react";
import { FaDownload, FaFile } from "react-icons/fa6";
import { toast } from "sonner";

import { Card } from "@/components/ui/card";
import { File } from "@/felo/files/models/File";
import { getInstanceFile } from "@/felo/files/services/getFile";
import downloadBlob from "@/utils/downloadBlob";

function DocumentItem({ file: { id, name, types } }: { file: File }) {
	const [isDownloading, setIsDownloading] = useState(false);

	async function handleDownload() {
		if (isDownloading) return;
		try {
			setIsDownloading(true);
			const blob = await getInstanceFile(String(id));
			await downloadBlob({ blob, filename: name });
		} catch (err) {
			console.error(err);
			toast.error("دانلود فایل با خطا مواجه شد.");
		} finally {
			setIsDownloading(false);
		}
	}

	return (
		<Card className="flex cursor-default flex-col gap-2 rounded-2xl bg-white p-2 md:flex-row">
			<div className="flex shrink-0 basis-16 flex-col space-y-2">
				<div className="flex h-8 w-full items-center justify-center rounded-xl bg-gray-100 text-sm">
					{name.substring(name.lastIndexOf(".") + 1).toUpperCase()}
				</div>
				<button
					type="button"
					className="flex justify-center rounded-xl border px-4 py-2 transition hover:text-primary-500 disabled:opacity-50"
					disabled={isDownloading}
					onClick={handleDownload}
					aria-label="دانلود"
				>
					<FaDownload />
				</button>
			</div>
			<div className="grow space-y-1.5 overflow-hidden text-xs">
				<div className="flex items-center">
					<FaFile />
					<span className="ms-2 overflow-hidden truncate">
						{name.substring(0, name.lastIndexOf("."))}
					</span>
				</div>
				<div
					className="max-h-12 divide-y divide-gray-100 overflow-y-auto rounded-xl bg-gray-100"
					title={types.map((x) => x.title).join("\n")}
				>
					{types.map((type) => (
						<div
							key={type.name}
							className="overflow-hidden truncate px-2 py-0.5 leading-6"
						>
							{type.title}
						</div>
					))}
				</div>
			</div>
		</Card>
	);
}

export { DocumentItem };
