"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
	FaArrowsRotate,
	FaEnvelope,
	FaEnvelopeOpen,
	FaPlus,
} from "react-icons/fa6";
import { toast } from "sonner";

import { useLoggedInUser } from "@/auth/hooks/useLoggedInUser";
import { Button } from "@/components/ui/button";
import {
	Card,
	CardContent,
	CardHeader,
	CardIcon,
	CardNav,
	CardTitle,
} from "@/components/ui/card";
import { DateTime } from "@/components/ui/datetime";
import { DynamicLink } from "@/components/ui/dynamic-link";
import { Spinner } from "@/components/ui/spinner";
import { LETTER_HOLD_REASON } from "@/contract-number/data/letterHoldReason";
import { ContractNumber } from "@/contract-number/models/ContractNumber";
import { resumeContractLetterProcess } from "@/contract-number/services/resumeContractLetterProcess";
import { startContractLetterProcess } from "@/contract-number/services/startContractLetterProcess";
import { InstanceStatusBadge } from "@/felo/instances/components/InstanceStatusBadge";
import {
	InstanceHoldReason,
	instanceHoldReason,
} from "@/felo/instances/enums/InstanceHoldReason";
import { InstanceStatus } from "@/felo/instances/enums/InstanceStatus";
import { Instance } from "@/felo/instances/models/Instance";
import { getInstances } from "@/felo/instances/services/getInstances";
import { firstTaskRoute } from "@/felo/tasks/services/openFirstTaskAfterCreate";
import { getInspectionCaseUrl } from "@/inspection/utils/getInspectionCaseUrl";
import { Loading } from "@/ui/Loader";
import { getDynamicUrl } from "@/utils/url/getDynamicUrl";

function bankLetterUrl(instance: Instance) {
	return `${getInspectionCaseUrl(instance)}?section=bankLetter`;
}

function isPendingContractLetter(letter: Instance) {
	return letter.status === InstanceStatus.OnHold;
}

function contractLetterConvertedAt(letter: Instance) {
	if (letter.timeResumed) {
		return new Date(letter.timeResumed);
	}
	return letter.updateAt;
}

function ContractLettersCard({ contract }: { contract: ContractNumber }) {
	const router = useRouter();
	const { identity } = useLoggedInUser();

	const [letters, setLetters] = useState<Instance[]>([]);
	const [isLoading, setIsLoading] = useState(true);
	const [isCreating, setIsCreating] = useState(false);
	const [resumingId, setResumingId] = useState<string>();

	const loadLetters = useCallback(async () => {
		try {
			setIsLoading(true);

			// Flat filters: process-instances API wraps the object in $and once;
			// nested $and/$or top-level keys do not match reliably here.
			const instances = await getInstances({
				filters: [
					{ name: "contractId", value: contract.id },
					{
						name: "processDefinitionKey",
						value: "Inspection_Case_IC",
					},
					{ name: "reason", value: LETTER_HOLD_REASON },
				],
				sort: { createdAt: "desc" },
				populate: ["holdBy"],
			});

			setLetters(instances as Instance[]);
		} catch (err) {
			console.error(err);
			toast.error("دریافت نامه‌های قرارداد با خطا مواجه شد.");
		} finally {
			setIsLoading(false);
		}
	}, [contract.id]);

	useEffect(() => {
		loadLetters();
	}, [loadLetters]);

	async function handleCreate() {
		if (isCreating) return;

		try {
			setIsCreating(true);

			const { task } = await startContractLetterProcess({
				contract,
				userId: identity.id,
				userGroups: identity.groups,
				branchId: identity.branchId,
			});

			const route = firstTaskRoute(task);
			if (!route) {
				toast.warning(
					"درخواست ایجاد شد ولی تسک اول آماده نبود؛ از کارهای من باز کنید.",
				);
				return;
			}

			router.push(getDynamicUrl(route));
		} catch (err) {
			console.error(err);
			toast.error(
				(err as { message?: string })?.message ||
					"ایجاد نامه انجام نشد.",
			);
		} finally {
			setIsCreating(false);
		}
	}

	async function handleResume(instance: Instance) {
		if (resumingId) return;

		try {
			setResumingId(instance.id);

			const { route } = await resumeContractLetterProcess(instance);
			toast.success("فرایند نامه با موفقیت شروع شد.");
			router.push(getDynamicUrl(route));
		} catch (err) {
			console.error(err);
			toast.error(
				(err as { message?: string })?.message ||
					"شروع فرایند نامه انجام نشد.",
			);
			setResumingId(undefined);
		}
	}

	return (
		<Card className="col-span-full flex h-full flex-col lg:col-span-6">
			<CardHeader className="p-5" orientation="horizontal">
				<CardTitle className="text-sm">
					<CardIcon className="size-8">
						<FaEnvelopeOpen />
					</CardIcon>
					نامه‌ها
				</CardTitle>
				<CardNav>
					<Button
						disabled={isCreating}
						size="sm"
						variant="primary"
						onClick={handleCreate}
					>
						<FaPlus />
						<span>ایجاد نامه</span>
						{isCreating && <Loading intent="white" size="xs" />}
					</Button>
				</CardNav>
			</CardHeader>
			<CardContent className="space-y-3 px-5 pb-5">
				{isLoading ? (
					<Spinner label="در حال دریافت نامه‌ها..." size="sm" />
				) : letters.length === 0 ? (
					<p className="text-xs text-muted-foreground">
						نامه‌ای به این قرارداد پیوند داده نشده است.
					</p>
				) : (
					letters.map((letter) => {
						const pending = isPendingContractLetter(letter);
						const convertedAt = contractLetterConvertedAt(letter);
						const reasonTitle =
							instanceHoldReason[
								letter.reason as InstanceHoldReason
							]?.title || letter.description || "نامه پذیرش";

						return (
							<div
								key={letter.id}
								className="flex flex-wrap items-center gap-3 rounded-xl border bg-gradient-to-l from-teal-50/80 to-background px-4 py-3 text-xs"
							>
								<div className="min-w-0 flex-1 space-y-1">
									<div className="flex flex-wrap items-center gap-2">
										<span className="font-medium">
											نامه {letter.caseNo}
										</span>
										<InstanceStatusBadge instance={letter} />
									</div>
									<div className="text-muted-foreground">
										{letter.processName} · {reasonTitle}
									</div>
									{letter.createAt && (
										<div className="text-muted-foreground">
											<DateTime date={letter.createAt} />
										</div>
									)}
								</div>
								<div className="flex flex-wrap items-center gap-2">
									<DynamicLink
										href={bankLetterUrl(letter)}
										passHref
									>
										<Button size="sm" variant="ghost">
											<FaEnvelope />
											<span>مشاهده نامه</span>
										</Button>
									</DynamicLink>
									{pending ? (
										<Button
											disabled={!!resumingId}
											size="sm"
											variant="outline"
											onClick={() => handleResume(letter)}
										>
											<Spinner
												loading={resumingId === letter.id}
												size="xs"
											>
												<FaArrowsRotate />
											</Spinner>
											<span>ادامه فرایند</span>
										</Button>
									) : (
										<div className="flex max-w-[11rem] flex-col gap-0.5 rounded-md border border-dashed bg-muted/40 px-3 py-2 text-[11px] text-muted-foreground">
											<span className="font-medium text-foreground">
												تبدیل به فرایند
											</span>
											{convertedAt && (
												<DateTime date={convertedAt} />
											)}
										</div>
									)}
								</div>
							</div>
						);
					})
				)}
			</CardContent>
		</Card>
	);
}

export { ContractLettersCard };
