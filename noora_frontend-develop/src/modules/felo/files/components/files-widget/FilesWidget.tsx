"use client";

import { useEffect, useState } from "react";

import { useLoggedInUser } from "@/auth/hooks/useLoggedInUser";
import { Spinner } from "@/components/ui/spinner";
import { File } from "@/felo/files/models/File";
import { FileType } from "@/felo/files/models/FileType";
import { Folder } from "@/felo/files/models/Folder";
import { cn } from "@/lib/utils";

import {
	CONTRACT_SHARED_FILE_TYPES,
	folderForContractSharedType,
	isContractSharedFileType,
} from "../../contractSharedFiles";
import { deleteInstanceFile } from "../../services/deleteFile";
import { getInstanceFileDefinitions } from "../../services/getFileDefinitions";
import { getDocuments } from "../../services/getDocuments";
import { getInstanceFiles } from "../../services/getFiles";
import { uploadInstanceFile } from "../../services/uploadFile";
import { parseFileTypes } from "../../utils/parseFileTypes";
import { parseFolders } from "../../utils/parseFolders";
import { FolderView } from "./FolderView";

function FilesWidget({
	instanceId,
	contractId,
	folderFilter,
	compact = false,
}: {
	instanceId: string;
	/** When set, contract shared types are stored/read on the contract document host. */
	contractId?: string | null;
	/** Limit visible folders (e.g. contract / addendum / amendment on the contract page). */
	folderFilter?: string[];
	/** Smaller layout for side-by-side cards (e.g. next to letters). */
	compact?: boolean;
}) {
	const { identity } = useLoggedInUser();

	const [isLoading, setIsLoading] = useState<boolean>(true);

	const [files, setFiles] = useState<File[]>();
	const [fileTypes, setFileTypes] = useState<FileType[]>();
	const [folders, setFolders] = useState<Folder[]>();
	const [selectedTab, setSelectedTab] = useState<string>("");

	const sharedContractId = contractId || undefined;

	useEffect(() => {
		async function loadDocuments() {
			setIsLoading(true);

			const {
				files: instanceFiles,
				folders: processFolders,
				fileTypes: processTypes,
			} = await getDocuments({ instanceId });

			let types = processTypes;
			let allFolders = processFolders;
			let mergedFiles = instanceFiles;

			if (sharedContractId && sharedContractId !== instanceId) {
				try {
					const contractDefs =
						await getInstanceFileDefinitions(sharedContractId);
					const contractTypes = parseFileTypes(contractDefs.types || {});
					const contractFolders = parseFolders(
						contractDefs.folders || {},
						contractTypes,
					);

					types = [
						...processTypes,
						...contractTypes.filter(
							(type) => !processTypes.some((existing) => existing.name === type.name),
						),
					];
					allFolders = [
						...processFolders.filter(
							(folder) =>
								!contractFolders.some((shared) => shared.name === folder.name),
						),
						...contractFolders,
					];

					const shared = await getInstanceFiles(
						{
							instanceId: sharedContractId,
							types: [...CONTRACT_SHARED_FILE_TYPES],
						},
						types,
					);
					const withoutLocalShared = instanceFiles.filter(
						(file) =>
							!file.types.some((type) => isContractSharedFileType(type.name)),
					);
					mergedFiles = [
						...withoutLocalShared,
						...shared.map((file) => {
							const sharedType =
								file.types.find((type) => isContractSharedFileType(type.name))
									?.name ?? "contract";
							return {
								...file,
								folder: folderForContractSharedType(sharedType),
							};
						}),
					];
				} catch (err) {
					console.error(err);
				}
			}

			const visibleFolders = folderFilter?.length
				? allFolders.filter((folder) => folderFilter.includes(folder.name))
				: allFolders;

			setFiles(mergedFiles);
			setFolders(visibleFolders);
			setFileTypes(types);
			setSelectedTab((current) =>
				visibleFolders.some((folder) => folder.name === current)
					? current
					: (visibleFolders[0]?.name ?? ""),
			);

			setIsLoading(false);
		}

		loadDocuments();
	}, [instanceId, sharedContractId, folderFilter?.join("|")]);

	async function handleUpload(file: any, folder: string, types: string[]) {
		try {
			const sharedType = types.find((type) => isContractSharedFileType(type));
			const usesSharedContract = !!sharedContractId && !!sharedType;
			const targetId = usesSharedContract ? sharedContractId! : instanceId;
			const targetFolder = usesSharedContract
				? folderForContractSharedType(sharedType!)
				: folder;

			const uploadedFile = await uploadInstanceFile({
				instanceId: targetId,
				file,
				folder: targetFolder,
				fileTypes: types,
			});

			setFiles((prev) => {
				const next = [...(prev ?? [])];
				if (!types.some((type) => typesIncludeMultiple(type, fileTypes))) {
					// Replace non-multiple types (especially shared contract).
					for (const typeName of types) {
						const index = next.findIndex((item) =>
							item.types.some((type) => type.name === typeName),
						);
						if (index >= 0) next.splice(index, 1);
					}
				}
				next.push({
					id: uploadedFile.id,
					name: uploadedFile.name,
					folder: targetFolder,
					types: types.map((x) => fileTypes!.find((type) => type.name === x)!),
					uploadById: identity.id,
					uploadBy: identity!.fullname,
					uploadAt: uploadedFile.createAt,
				});
				return next;
			});
		} catch (err) {
			console.log(err);
		}
	}

	async function handleDelete(fileId: string) {
		try {
			await deleteInstanceFile({ id: fileId });
			setFiles((files) => [...files!.filter((file) => file.id !== fileId)]);
		} catch (err) {
			console.error(err);
		}
	}

	if (!isLoading && (!fileTypes?.length || !folders?.length)) {
		return <>بخش مدارک برای این فرایند تعریف نشده است.</>;
	}

	const hideFolderRail = compact && (folders?.length ?? 0) <= 1;

	return (
		<Spinner loading={isLoading || !fileTypes || !folders || !files}>
			<div
				className={cn(
					"flex flex-col rounded-2xl border border-gray-100",
					compact ? "max-w-none" : "max-w-4xl",
					(!compact || !hideFolderRail) && "md:flex-row",
				)}
			>
				{!hideFolderRail && (
					<div
						className={cn(
							"shrink-0 overflow-hidden rounded-t-2xl bg-gray-100 md:rounded-e-none md:rounded-s-2xl",
							compact
								? "md:min-h-[7rem] md:basis-[9rem]"
								: "md:min-h-[12rem] md:basis-[16rem]",
						)}
					>
						<div className={cn("px-4 md:pe-0", compact ? "my-2" : "my-4")}>
							{folders?.map((folder) => (
								<div
									key={folder.name}
									className={cn(
										"cursor-pointer truncate rounded-xl px-4 py-1 text-xs leading-6 transition-colors md:rounded-e-none",
										selectedTab === folder.name && "bg-white",
									)}
									onClick={() => setSelectedTab(folder.name)}
								>
									{folder.title}
								</div>
							))}
						</div>
					</div>
				)}
				<div
					className={cn(
						"grow overflow-auto",
						compact
							? "min-h-[7.5rem] max-h-44 px-3 py-3"
							: "h-96 px-4 py-8 md:px-8",
					)}
				>
					{folders?.map(
						(folder) =>
							selectedTab === folder.name && (
								<FolderView
									key={folder.name}
									{...folder}
									files={
										files?.filter((file) => file.folder === folder.name) ?? []
									}
									onUpload={handleUpload}
									onDelete={handleDelete}
								/>
							),
					)}
				</div>
			</div>
		</Spinner>
	);
}

function typesIncludeMultiple(
	typeName: string,
	fileTypes: FileType[] | undefined,
) {
	return !!fileTypes?.find((type) => type.name === typeName)?.multiple;
}

export { FilesWidget };
