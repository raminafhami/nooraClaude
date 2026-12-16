"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { FaCircleExclamation, FaUserGear } from "react-icons/fa6";

import { useLoggedInUser } from "@/auth/hooks/useLoggedInUser";
import { parseBuyer } from "@/buyers/utils/parseBuyer";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { useDialogs } from "@/components/ui/dialog/use-dialogs";
import { Spinner } from "@/components/ui/spinner";
import { ContractNumberSelectDialog } from "@/contract-number/components/contract-number-select/ContractNumberSelectDialog";
import { ContractNumber } from "@/contract-number/models/ContractNumber";
import {
	isContractOptionalProcess,
	isContractPageStartableProcess,
	isSamplingProcess,
} from "@/felo/processes/data/contractOptionalProcessKeys";
import { Process } from "@/felo/processes/models";
import getStartableProcesses from "@/felo/processes/services/getStartableProcesses";
import sortProcessesByName from "@/felo/processes/utils/sortByName";
import {
	firstTaskRoute,
	openFirstTaskAfterCreate,
} from "@/felo/tasks/services/openFirstTaskAfterCreate";
import { toast } from "sonner";
import { UserGroup } from "@/identity/groups/models/Group";
import { getGroups } from "@/identity/groups/services/getGroups";
import { parseUserLookup } from "@/identity/users/utils/parseUserLookup";
import { ProformaValueCurrency } from "@/inspection/flows/inspection-feasibility/enums/ProformaValueCurrency";
import { pickBuyerInfo } from "@/inspection/flows/inspection-feasibility/utils/pickBuyerInfo";
import { pickContractNumberInfo } from "@/inspection/flows/inspection-feasibility/utils/pickContractNumberInfo";
import { newGoodsItem } from "@/inspection/flows/coi/utils/newGoodsItem";
import { QAZVIN_PROCESS_KEY } from "@/inspection/flows/qazvin-sampling/data/Ids";
import { pickContractProforma } from "@/contract-number/utils/pickContractProforma";
import { cn } from "@/lib/utils";
import { Loading } from "@/ui/Loader";
import { asNavigationProp } from "@/utils/asNavigationProp";
import { getDynamicUrl } from "@/utils/url/getDynamicUrl";

import { addWatcherToInstance } from "../services/addWatcherToInstance";
import { createInstance } from "../services/createInstance";
import { getInstanceById } from "../services/getInstanceById";
import { setStageOfInstance } from "../services/setStageOfInstance";

type ProcessTemplate = {
	process: Process;
	group?: Pick<UserGroup, "name" | "title">;
};

function InstanceCreateWidget({ contract }: { contract?: ContractNumber }) {
	const { identity } = useLoggedInUser();

	const [errorMessage, setErrorMessage] = useState<string>();
	const [isLoading, setLoading] = useState<boolean>(true);
	const [processTemplates, setProcessTemplates] = useState<ProcessTemplate[]>(
		[],
	);

	useEffect(() => {
		(async () => {
			try {
				setLoading(true);
				setErrorMessage(undefined);

				const processes = await getStartableProcesses();
				// Contract page: inspection/IC/LC/COI — never sampling.
				// Workspace «درخواست دستی»: optional non-inspection + all sampling.
				const visibleProcesses = contract
					? processes.filter((process) =>
							isContractPageStartableProcess(process.key),
						)
					: processes.filter((process) =>
							isContractOptionalProcess(process.key),
						);
				sortProcessesByName(visibleProcesses);

				const groups = await fetchProcessAndUserCandidateGroups(
					visibleProcesses,
					identity.groups,
				);

				const templates = prepareProcessTemplates(
					visibleProcesses,
					identity.groups,
					groups,
				);

				setProcessTemplates(templates);
			} catch (err: any) {
				console.error(err);

				setErrorMessage(
					err.message || "خطای نامشخصی در هنگام دریافت اطلاعات رخ داد.",
				);
			} finally {
				setLoading(false);
			}
		})();
	}, [contract, identity.groups]);

	return (
		<div className="space-y-3">
			{!contract && <h6>درخواست دستی:</h6>}

			<div>
				{isLoading ? (
					<Spinner loading size="sm" />
				) : errorMessage ? (
					<Alert variant="destructive">
						<FaCircleExclamation />
						<AlertDescription>{errorMessage}</AlertDescription>
					</Alert>
				) : (
					<>
						{contract ? (
							<p className="mb-2 text-xs text-muted-foreground">
								نمونه‌برداری گمرکی و تولیدی از «درخواست دستی» در کارهای من شروع
								می‌شود، نه از این صفحه.
							</p>
						) : (
							<p className="mb-2 text-xs text-muted-foreground">
								فرایندهای بازرسی و IC را از صفحه قرارداد شروع کنید. نمونه‌برداری
								و موارد زیر از همین‌جا قابل ایجاد هستند.
							</p>
						)}
						<InstanceCreateForm
							templates={processTemplates}
							contract={contract}
						/>
					</>
				)}
			</div>
		</div>
	);
}

function InstanceCreateForm({
	templates,
	contract,
}: {
	templates: ProcessTemplate[];
	contract?: ContractNumber;
}) {
	const router = useRouter();
	const dialogs = useDialogs();

	const { identity } = useLoggedInUser();

	const [isPending, setIsPending] = useState<boolean>(false);
	const [selectedTemplate, setSelectedTemplate] =
		useState<ProcessTemplate | null>(null);

	async function handleSelectProcess() {
		if (!selectedTemplate || isPending) {
			return;
		}

		try {
			setIsPending(true);

			let contractNumber = contract;
			const processKey = selectedTemplate.process.key;

			// Sampling stays outside contractual start flows.
			if (contract && isSamplingProcess(processKey)) {
				toast.info(
					"نمونه‌برداری را از درخواست دستی در کارهای من ایجاد کنید.",
				);
				return;
			}
			if (
				!contractNumber &&
				!isContractOptionalProcess(processKey)
			) {
				toast.info(
					"این فرایند را از صفحه قرارداد بازرسی شروع کنید.",
				);
				router.push(getDynamicUrl("/dashboard/inspection?view=contract"));
				return;
			}
			// Sampling must not attach a contract number even if useCN is set in DB.
			if (
				!contractNumber &&
				selectedTemplate.process.useCN &&
				!isSamplingProcess(processKey)
			) {
				const result = await dialogs.open(ContractNumberSelectDialog);

				if (!result) return;

				contractNumber = result;
			}

			const parameters: Record<string, unknown> = {};
			if (contractNumber && (selectedTemplate.process.useCN || contract)) {
				const buyer = asNavigationProp(contractNumber.buyerId);
				const customer = asNavigationProp(contractNumber.customerId);
				const inspection = contractNumber.inspection;
				const isFeasibility = processKey === "Inspection_Feasibility";
				const proformaFields = pickContractProforma(contractNumber);

				const copyParties =
					selectedTemplate.process.useCN || processKey === "Inspection_Case_COI";
				if (copyParties && buyer) {
					const parsedBuyer = parseBuyer(buyer);
					parameters.Buyer = parsedBuyer;
					if (
						processKey === "Inspection_Case_IC" &&
						parsedBuyer.nameEn
					) {
						parameters.BuyerNameEn = parsedBuyer.nameEn;
					}
				}
				if (copyParties && customer) {
					parameters.Assignees = { customer: parseUserLookup(customer) };
				}
				if (
					selectedTemplate.process.useCN ||
					isFeasibility ||
					!!contract
				) {
					Object.assign(parameters, proformaFields);
				}

				if (contract) {
					if (identity.branchId) parameters.BranchId = identity.branchId;
					else if (contractNumber.branchId) {
						parameters.BranchId =
							typeof contractNumber.branchId === "string"
								? contractNumber.branchId
								: contractNumber.branchId.id;
					}

					if (isFeasibility) {
						parameters.ContractNumber = pickContractNumberInfo(contractNumber);
						if (buyer) parameters.Buyer = pickBuyerInfo(buyer);
						if (customer) parameters.Customer = customer;
						if (inspection?.tariffCodes?.length)
							parameters.CustomsTariffNos = inspection.tariffCodes;
						if (inspection?.destinationCustoms)
							parameters.CustomName = inspection.destinationCustoms;
						if (
							inspection?.proformaCurrency &&
							Object.values(ProformaValueCurrency).some(
								(value) => value === inspection.proformaCurrency,
							)
						) {
							parameters.ProformaValueCurrency = inspection.proformaCurrency;
							parameters.ProformaValue = inspection.proformaAmount;
						}
					}

					if (processKey.startsWith("Inspection_Case") && inspection) {
						const serviceType = {
							Inspection_Case_IC: "ic",
							Inspection_Case_COI: "coi",
							Inspection_Case_LC: "lc",
						}[processKey];
						const matchingServices = inspection.services?.filter(
							(service) => service.type === serviceType,
						);
						if (matchingServices?.length === 1) {
							parameters.CaseType = matchingServices[0].requestType;
							parameters.InspectionMethod = matchingServices[0].method;
						}
						if (inspection.registrationOrderNo)
							parameters.RegistrationOrderNo = inspection.registrationOrderNo;
						if (inspection.destinationCustoms)
							parameters.CustomName = inspection.destinationCustoms;
						if (
							inspection.goods?.length &&
							processKey !== "Inspection_Case_COI"
						) {
							parameters.GoodsDescriptions = inspection.goods.join(",");
						}
						if (inspection.tariffCodes?.length) {
							if (processKey === "Inspection_Case_COI") {
								parameters.Goods = inspection.tariffCodes.map((code) =>
									newGoodsItem({ customsTariffNo: code }),
								);
							} else {
								parameters.GoodsCustomTariffNos =
									inspection.tariffCodes.join(",");
							}
						}
					}
				}
			}
			// گزارش‌ها filters by parameters.BranchId for branch users — set on create.
			if (selectedTemplate.process.key === QAZVIN_PROCESS_KEY) {
				if (identity.branchId) {
					parameters.BranchId = identity.branchId;
				}
				parameters.CaseType = "official";
			}

			const starterGroup =
				selectedTemplate.group?.name ??
				selectedTemplate.process.starters.groups.at(0) ??
				null;
			const createdInstance = await createInstance({
				processId: selectedTemplate.process.id,
				parameters: {
					ownerGroup:
						processKey === "Inspection_Case_COI" && starterGroup === "coi-manager"
							? "coi-admin"
							: starterGroup,
					...parameters,
				},
				cnId: contractNumber?.id,
			});

			const watch = addWatcherToInstance(createdInstance.id, identity.id);
			const stage = getInstanceById(createdInstance.id).then((instance) => {
				const firstPhase = instance.processPhases?.at(0);
				if (firstPhase) return setStageOfInstance(instance.id, firstPhase.name);
			});
			const initialUpdates = await Promise.allSettled([watch, stage]);
			for (const update of initialUpdates) {
				if (update.status === "rejected") console.error(update.reason);
			}

			const nextTask = await openFirstTaskAfterCreate(createdInstance.id);
			const nextRoute = firstTaskRoute(nextTask);
			if (!nextRoute) {
				toast.warning(
					"درخواست ایجاد شد ولی تسک اول هنوز آماده نبود؛ از کارهای من باز کنید.",
				);
				return;
			}
			router.push(getDynamicUrl(nextRoute));
		} catch (err) {
			console.error(err);
			toast.error(
				(err as { message?: string })?.message || "ایجاد درخواست انجام نشد.",
			);
		} finally {
			setIsPending(false);
		}
	}

	return (
		<div className="space-y-3">
			<div className="space-y-1 rounded-2xl border border-gray-100 p-2">
				{templates.length !== 0 ? (
					templates.map((template) => {
						let key = template.process.id;
						if (template.group) {
							key += `_${template.group.name}`;
						}

						return (
							<div
								key={key}
								className="cursor-pointer"
								onClick={() => {
									setSelectedTemplate(template);
								}}
							>
								<div
									className={cn(
										"flex select-none items-center rounded-xl px-2 py-1 transition-colors",
										template === selectedTemplate && "bg-gray-100",
									)}
								>
									<FaUserGear className="me-2 text-base" />

									<div>
										{template.process.key === QAZVIN_PROCESS_KEY
											? "نمونه‌برداری گمرکی قزوین"
											: template.process.name}
									</div>

									{template.group && (
										<span className="ms-2 rounded-md bg-gray-300 px-1 py-[1px] text-xs">
											{template.group.title}
										</span>
									)}
								</div>
							</div>
						);
					})
				) : (
					<div className="px-2 py-1">نوع درخواستی برای شما تعریف نشده است.</div>
				)}
			</div>

			<div>
				<Button
					disabled={!selectedTemplate || isPending}
					variant="primary"
					onClick={() => handleSelectProcess()}
				>
					<span>ایجاد درخواست</span>
					{isPending && <Loading size="xs" />}
				</Button>
			</div>
		</div>
	);
}

async function fetchProcessAndUserCandidateGroups(
	processes: Process[],
	userGroups: string[],
): Promise<UserGroup[]> {
	const processesGroups = [
		...new Set(processes.flatMap((process) => process.starters.groups)),
	];

	const commonGroups = processesGroups.filter((group) =>
		userGroups.includes(group),
	);

	const groups = await getGroups(null, {
		filters: [{ name: "name", value: commonGroups }],
	});

	return groups;
}

function prepareProcessTemplates(
	processes: Process[],
	userGroups: string[],
	groups: UserGroup[],
): ProcessTemplate[] {
	// One row per process. Multiple starter groups used to clone the same
	// process in the list; keep a single entry and pick the first matching
	// starter group for ownerGroup when creating.
	const templates: ProcessTemplate[] = [];
	const seen = new Set<string>();

	processes.forEach((process) => {
		if (seen.has(process.id)) return;
		seen.add(process.id);

		const candidateGroups = process.starters.groups.filter((x) =>
			userGroups.includes(x),
		);

		if (candidateGroups.length === 0) {
			templates.push({ process });
			return;
		}

		const primary = candidateGroups[0];
		const group = groups.find((x) => x.name === primary);
		templates.push(
			group
				? { process, group: { name: group.name, title: group.title } }
				: { process },
		);
	});

	return templates;
}

export { InstanceCreateWidget };
