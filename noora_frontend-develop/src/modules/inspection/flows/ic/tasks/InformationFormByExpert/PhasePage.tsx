"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Controller, useFormContext } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";

import { useLoggedInUser } from "@/auth/hooks/useLoggedInUser";
import { getBranchById } from "@/branches/services/getBranchById";
import { Button } from "@/components/ui/button";
import { useDialogs } from "@/components/ui/dialog/use-dialogs";
import { LetterRegisteredDialog } from "@/contract-number/components/LetterRegisteredDialog";
import { LETTER_HOLD_REASON } from "@/contract-number/data/letterHoldReason";
import { useContractDifference } from "@/contract-number/hooks/useContractDifference";
import { banks } from "@/data/banks";
import { customs } from "@/data/customs";
import { instanceHoldReason } from "@/felo/instances/enums/InstanceHoldReason";
import { addWatcherToInstance } from "@/felo/instances/services/addWatcherToInstance";
import { getInstanceById } from "@/felo/instances/services/getInstanceById";
import { setStageOfInstance } from "@/felo/instances/services/setStageOfInstance";
import { TaskSubmitType } from "@/felo/tasks/enums/TaskSubmitType";
import { useTaskCancel } from "@/felo/tasks/hooks/useTaskCancel";
import { useTaskContext } from "@/felo/tasks/hooks/useTaskContext";
import { Task } from "@/felo/tasks/models/Task";
import { submitTask } from "@/felo/tasks/services/submitTask";
import { isFieldInTaskForm } from "@/felo/tasks/utils/isFieldInTaskForm";
import { createDebts } from "@/financial/debts/services/createDebts";
import { FinancialCategoryType } from "@/financial/financial-category/enums/FinancialCategoryType";
import { getFinancialCategories } from "@/financial/financial-category/services/getFinancialCategories";
import { IncomesWidget } from "@/financial/incomes/components/task-incomes/IncomesWidget";
import { getIncomes } from "@/financial/incomes/services/getIncomes";
import { DateInput } from "@/form/DateInput";
import { FieldError } from "@/form/FieldError";
import { Input } from "@/form/Input";
import { Textarea } from "@/form/textarea";
import BuyerSelect from "@/inspection/flows/_module/BuyerSelect";
import CustomerSelect from "@/inspection/flows/_module/CustomerSelect";
import Referrer from "@/inspection/flows/_module/referrer/Referrer";
import getGoodsInspectionFieldOptions from "@/inspection/goodsInspectionFields/services/getGoodsInspectionFieldOptions";
import { useInspectionCancellation } from "@/inspection/hooks/useInspectionCancellation";
import { CaseType, caseType } from "@/inspection/models/CaseType";
import { cancelInspection } from "@/inspection/services/cancelInspection";
import getRelations from "@/inspection/services/getRelations";
import { convertToContractData } from "@/inspection/shared/utils/convertToContractData";
import { messages } from "@/messages";
import { Loading } from "@/ui/Loader";
import { MobileNoInput } from "@/ui/MaskInput/MobileNoInput";
import { PriceInput } from "@/ui/MaskInput/PriceInput";
import Select from "@/ui/Select/Select";
import { Seperator } from "@/ui/Seperator";
import { getDynamicUrl } from "@/utils/url/getDynamicUrl";
import { ObjectType } from "@/utils/object/ObjectType";

import { GoodsCustomTariffNosWidget } from "../../components/GoodsCustomTariffNos/GoodsCustomTariffNosWidget";
import { GoodsDescriptionsWidget } from "../../components/GoodsDescriptions/GoodsDescriptionsWidget";
import { assigneesTemplate, AssigneeType } from "../../models/Assignee";
import { Branch } from "../../models/Branch";
import { ids } from "../../models/Ids";
import {
	InspectionMethod,
	inspectionMethod,
	inspectionMethodOptions,
} from "../../models/InspectionMethod";
// import { validateInspectionFee } from "../../utils/validateInspectionFee";
import { schema } from "./PhaseSchema";
import { ReviewStatus } from "./ReviewStatus";

export type FormData = z.infer<typeof schema>;

export function PhasePage() {
	const router = useRouter();
	const dialogs = useDialogs();
	const { identity } = useLoggedInUser();

	const { task, hooks, dispatch, save } = useTaskContext();
	const [isCreatingLetter, setIsCreatingLetter] = useState(false);

	const { verifyContractData } = useContractDifference(
		task.instanceContractNo!,
	);

	const { openTaskCancelDialog } = useTaskCancel();

	useInspectionCancellation({
		statusId: ids.informationFormByExpertStatus,
	});

	const { control, register, setValue, watch } = useFormContext<FormData>();
	const fields = watch();

	const {
		[ids.assignees]: assignees,
		[ids.branch]: branch,
		[ids.buyer]: buyer,
		[ids.buyerNameEn]: buyerNameEn,
		[ids.informationFormByExpertStatus]: reviewStatus,
	} = fields;

	const isPositiveStatus =
		typeof reviewStatus === "undefined" ||
		reviewStatus === ReviewStatus.Forward;
	const canCreateLetter = Boolean(task.instanceContractId);

	useEffect(() => {
		// Footer actions are the three explicit buttons below; hide default submit.
		dispatch({ type: "update", options: { saveBtn: true, submitBtn: false } });
	}, [dispatch]);

	useEffect(() => {
		if (typeof reviewStatus === "undefined") {
			setValue(ids.informationFormByExpertStatus, ReviewStatus.Forward);
		}
	}, [reviewStatus, setValue]);

	useEffect(() => {
		const englishName = buyer?.nameEn?.trim();
		if (!englishName) return;
		if (buyerNameEn?.trim()) return;
		setValue(ids.buyerNameEn, englishName, {
			shouldDirty: true,
			shouldTouch: true,
			shouldValidate: true,
		});
	}, [buyer, buyerNameEn, setValue]);

	function submitFormWithStatus(status: ReviewStatus) {
		setValue(ids.informationFormByExpertStatus, status, {
			shouldDirty: true,
			shouldTouch: true,
			shouldValidate: true,
		});
		// Let Controller required rules re-render for cancel (relaxed) vs forward.
		window.setTimeout(() => {
			const form = document.querySelector<HTMLFormElement>(
				"form.space-y-8",
			);
			form?.requestSubmit();
		}, 0);
	}

	async function handleCreateLetter() {
		if (!canCreateLetter || isCreatingLetter) return;

		try {
			setIsCreatingLetter(true);

			try {
				await save(fields);
			} catch (err) {
				console.error(err);
			}

			await submitTask({
				instanceId: task.instanceId,
				taskId: task.taskId,
				taskKey: task.key,
				status: TaskSubmitType.Hold,
				data: {},
				reason: LETTER_HOLD_REASON,
				description: instanceHoldReason[LETTER_HOLD_REASON].title,
			});

			await dialogs.open(LetterRegisteredDialog);

			const contractId = task.instanceContractId!;
			router.push(
				getDynamicUrl(`/dashboard/inspection/contract/${contractId}`),
			);
		} catch (err) {
			console.error(err);
			toast.error(
				(err as { message?: string })?.message ||
					"ثبت نامه با خطا مواجه شد.",
			);
			setIsCreatingLetter(false);
		}
	}

	useEffect(() => {
		register(ids.assignees);
		register(ids.branch);

		register(ids.contractMethod, {
			required: messages.validation.required,
		});
	}, [register]);

	useEffect(() => {
		if (!assignees) {
			setValue(ids.assignees, {});
		}
	}, [assignees, setValue]);

	useEffect(() => {
		(async () => {
			if (branch === undefined) {
				let userBranch: Branch | null = null;
				if (identity.branchId) {
					const { id, title, managerId, manager } = await getBranchById(
						identity.branchId,
					);
					userBranch = {
						id,
						name: title,
						managerId: managerId || "",
						managerName: manager?.fullname || "",
					};
				}

				setValue(ids.branch, userBranch);
			}
		})();
	}, [branch, identity.branchId, setValue]);

	useEffect(() => {
		setValue(ids.contractMethod, "manual", {
			shouldDirty: true,
			shouldTouch: true,
			shouldValidate: true,
		});
	}, [setValue]);

	useEffect(() => {
		if (hooks.get().length === 0) {
			hooks.registerHook(
				"pre-submit",
				async ({ task, data }: { task: Task; data: FormData }) => {
					// set expert in assignee
					if (!data[ids.assignees][AssigneeType.Expert]) {
						const { id, fullname: name } = identity;
						data[ids.assignees][AssigneeType.Expert] = { id, name };
					}

					// set nullable fields
					const nullableFields = [
						ids.bankBranch,
						ids.bankName,
						ids.dischargerName,
						ids.dischargerPhoneNo,
					];

					nullableFields.forEach((fieldId) => {
						if (!data[fieldId]) {
							data[fieldId] = null;
						}
					});

					const reviewStatus = data[ids.informationFormByExpertStatus];
					if (
						typeof reviewStatus === "undefined" ||
						reviewStatus === ReviewStatus.Forward
					) {
						// verify caseType
						let caseType = data[ids.caseType] || task.data[ids.caseType];
						if (!caseType) {
							const instance = await getInstanceById(task.instanceId, [
								ids.caseType,
							]);

							if (instance.parameters[ids.caseType]) {
								caseType = instance.parameters[ids.caseType];
							} else {
								throw new Error("نوع درخواست مشخص نشده است.");
							}
						}

						if (!isFieldInTaskForm(task, ids.caseType)) {
							delete data[ids.caseType];
						} else if (caseType && !data[ids.caseType]) {
							data[ids.caseType] = caseType;
						}

						// set financial fields
						const financials = await getIncomes({
							filters: { instanceId: task.instanceId, isDeleted: false },
						});

						const inspectionCategory = await getFinancialCategories({
							filters: {
								type: FinancialCategoryType.Income,
								key: "inspection-certificate",
							},
						}).then((categories) => categories.at(0));

						if (!inspectionCategory) {
							throw new Error("inspection-certificate category is not found.");
						}

						if (
							!financials.length ||
							!financials.some((x) => x.categoryId === inspectionCategory.id)
						) {
							throw new Error(
								`ثبت حداقل یک درآمد «${inspectionCategory.title}» الزامی است.`,
							);
						}

						const totalIncome = financials
							.map((income) => income.total)
							.reduce((acc, curr) => (acc += curr), 0);

						if (isFieldInTaskForm(task, ids.inspectionFeeAmountInRial)) {
							(data as any)[ids.inspectionFeeAmountInRial] =
								totalIncome.toString();
						}

						// validate inspection fee (minimum fee) - disabled for now, the
						// limits are to be decided later
						// validateInspectionFee({
						// 	inspectionFeeInRial: totalIncome,
						// 	inspectionMethod:
						// 		data[ids.inspectionMethod] || task.data[ids.inspectionMethod],
						// 	caseType,
						// });

						// set coordinator & marketer
						const { coordinator, marketer } = await getRelations(
							data[ids.assignees][AssigneeType.Customer]?.id,
							data[ids.branch]?.["managerId"],
						);

						coordinator &&
							(data[ids.assignees][AssigneeType.Coordinator] = {
								id: coordinator.id,
								name: coordinator.fullname,
							});

						marketer &&
							(data[ids.assignees][AssigneeType.Marketer] = {
								id: marketer.id,
								name: marketer.fullname,
							});

						// debts
						try {
							const usersInDebt: ObjectType<"id" | "type">[] = [
								{
									id: data[ids.assignees][AssigneeType.Customer]?.id as string,
									type: "customer",
								},
							];

							if (data[ids.assignees][AssigneeType.Coordinator]) {
								usersInDebt.push({
									id: data[ids.assignees][AssigneeType.Coordinator]
										?.id as string,
									type: "coordinator",
								});
							}

							await createDebts({
								instanceId: task.instanceId,
								users: usersInDebt,
							});
						} catch (err) {
							console.error(err);
						}

						// contract
						await verifyContractData(convertToContractData(data));
					} else if (reviewStatus === ReviewStatus.Cancel) {
						const { reason, description } = await openTaskCancelDialog();
						await cancelInspection(task, data as any, { reason, description });
					}
				},
			);

			hooks.registerHook(
				"submit",
				async ({ task, data }: { task: Task; data: FormData }) => {
					// add customer to watchers
					const customerId = data[ids.assignees][AssigneeType.Customer]?.id;
					if (customerId) {
						await addWatcherToInstance(task.instanceId, customerId);
					}

					// set next stage based on status
					const nextStage =
						data[ids.informationFormByExpertStatus] === ReviewStatus.Cancel
							? "canceled"
							: "information-review";
					await setStageOfInstance(task.instanceId, nextStage);
				},
			);
		}
	}, [hooks, identity, verifyContractData, openTaskCancelDialog]);

	// The review page, the inspection process and reports read GoodsField from
	// this list. The old `instanceVersion >= 6` switch referred to the previous
	// system's definition versions; here the IC definitions start at 1.
	const goodsFieldsItems = useMemo(() => getGoodsInspectionFieldOptions(), []);

	return (
		<>
			<div className="grid grid-cols-12 gap-x-10 gap-y-6">
				{(task.data[ids.historyReviewStatus] === "return" ||
					task.data[ids.informationReviewStatus] === "return") && (
					<>
						{task.data[ids.historyReviewStatus] === "return" ? (
							<Referrer
								assigneeKey={AssigneeType.Reviewer}
								noteId={ids.historyReviewNote}
								noteType="danger"
								title={assigneesTemplate[AssigneeType.Reviewer]}
							/>
						) : (
							task.data[ids.informationReviewStatus] === "return" && (
								<Referrer
									assigneeKey={AssigneeType.Manager}
									noteId={ids.informationReviewNote}
									noteType="danger"
									title={assigneesTemplate[AssigneeType.Reviewer]}
								/>
							)
						)}

						<Seperator className="mt-5" />
					</>
				)}

				{/* {task.data[ids.informationFormByCustomerNote] && (
          <div className="col-span-full">
            <Alert className="flex gap-x-2" intent="info">
              <div className="font-bold">
                {task.data[ids.assignees][AssigneeType.Customer].name}:
              </div>
              <div className="whitespace-pre-wrap">
                {task.data[ids.informationFormByCustomerNote]}
              </div>
            </Alert>
          </div>
        )} */}

				<div className="col-span-3 col-start-1 space-y-2">
					<label htmlFor={ids.inspectionMethod}>روش بازرسی:</label>
					{isFieldInTaskForm(task, ids.inspectionMethod) ? (
						<Controller
							control={control}
							name={ids.inspectionMethod}
							render={({ field, fieldState }) => (
								<>
									<Select
										id={field.name}
										items={inspectionMethodOptions}
										{...field}
									/>
									<FieldError error={fieldState.error} />
								</>
							)}
							rules={{
								required: isPositiveStatus && messages.validation.required,
							}}
						/>
					) : (
						<Input
							defaultValue={
								inspectionMethod[
									task.data[ids.inspectionMethod] as InspectionMethod
								]
							}
							disabled
						/>
					)}
				</div>

				<div className="col-span-3 col-start-1 space-y-2">
					<label htmlFor={ids.caseType}>نوع درخواست:</label>
					<Controller
						control={control}
						name={ids.caseType}
						render={({ field }) => (
							<>
								<Input
									disabled
									value={
										(field.value
											? caseType[field.value]
											: task.data[ids.caseType] &&
												caseType[task.data[ids.caseType] as CaseType]) || "-"
									}
								/>
							</>
						)}
						rules={{}}
					/>
				</div>

				<CustomerSelect required={isPositiveStatus} />

				<Seperator className="mt-5" />

				<BuyerSelect required={isPositiveStatus} />

				<div className="col-span-3 col-start-1 space-y-2">
					<label htmlFor={ids.buyerNameEn}>نام انگلیسی خریدار:</label>
					<Controller
						control={control}
						name={ids.buyerNameEn}
						render={({ field, fieldState }) => (
							<>
								<Input className="text-right" dir="ltr" {...field} />
								<FieldError error={fieldState.error} />
							</>
						)}
						rules={{
							required: isPositiveStatus && messages.validation.required,
						}}
					/>
				</div>

				<Seperator className="mt-5" />

				{/* <div className="col-span-3 col-start-1">
          <label htmlFor={ids.contractMethod}>روش ارسال قرارداد:</label>
          <div className="mt-2">
            <Select
              id={ids.contractMethod}
              items={contractSubmissionMethods}
              value={fields[ids.contractMethod]}
              onLeave={() => trigger(ids.contractMethod)}
              onMutate={(v) =>
                setValue(ids.contractMethod, v!, {
                  shouldDirty: true,
                  shouldTouch: true,
                  shouldValidate: true,
                })
              }
            />
            <FieldError error={errors[ids.contractMethod]} />
          </div>
        </div> */}

				<div className="col-span-3 col-start-1 space-y-2">
					<label htmlFor={ids.proformaNo}>شماره پروفرما:</label>
					<Controller
						control={control}
						name={ids.proformaNo}
						render={({ field, fieldState }) => (
							<>
								<Input className="text-right" dir="ltr" {...field} />
								<FieldError error={fieldState.error} />
							</>
						)}
						rules={{
							required: isPositiveStatus && messages.validation.required,
						}}
					/>
				</div>

				<div className="col-span-3 col-start-1 space-y-2">
					<label htmlFor={ids.proformaDate}>تاریخ پروفرما:</label>
					<Controller
						control={control}
						name={ids.proformaDate}
						render={({
							field: { name, value, onBlur, onChange },
							fieldState,
						}) => (
							<>
								<DateInput
									calendarType="gregorian"
									id={name}
									lang="en"
									value={value}
									onLeave={onBlur}
									onMutate={onChange}
								/>
								<FieldError error={fieldState.error} />
							</>
						)}
						rules={{
							required: isPositiveStatus && messages.validation.required,
						}}
					/>
				</div>

				<div className="col-span-3 col-start-1 space-y-2">
					<label htmlFor={ids.registrationOrderNo}>شماره ثبت سفارش:</label>
					<Controller
						control={control}
						name={ids.registrationOrderNo}
						render={({ field, fieldState }) => (
							<>
								<Input className="text-right" dir="ltr" {...field} />
								<FieldError error={fieldState.error} />
							</>
						)}
						rules={{
							required: isPositiveStatus && messages.validation.required,
						}}
					/>
				</div>

				<div className="col-span-3 col-start-1 space-y-2">
					<label htmlFor={ids.registrationOrderDate}>تاریخ ثبت سفارش:</label>
					<Controller
						control={control}
						name={ids.registrationOrderDate}
						render={({
							field: { name, value, onBlur, onChange },
							fieldState,
						}) => (
							<>
								<DateInput
									id={name}
									value={value}
									onLeave={onBlur}
									onMutate={onChange}
								/>
								<FieldError error={fieldState.error} />
							</>
						)}
						rules={{
							required: isPositiveStatus && messages.validation.required,
						}}
					/>
				</div>

				<Seperator className="mt-5" />

				<div className="col-span-3 col-start-1 space-y-2">
					<label htmlFor={ids.bankName}>نام بانک:</label>
					<Controller
						control={control}
						name={ids.bankName}
						render={({ field, fieldState }) => (
							<>
								<Select items={banks} {...field} />
								<FieldError error={fieldState.error} />
							</>
						)}
						rules={{}}
					/>
				</div>

				<div className="col-span-3 col-start-1 space-y-2">
					<label htmlFor={ids.bankBranch}>شعبه بانک:</label>
					<Controller
						control={control}
						name={ids.bankBranch}
						render={({ field: { value, ...field }, fieldState }) => (
							<>
								<Input value={value ?? ""} {...field} />
								<FieldError error={fieldState.error} />
							</>
						)}
						rules={{}}
					/>
				</div>

				<Seperator className="mt-5" />

				<div className="col-span-3 col-start-1 space-y-2">
					<label htmlFor={ids.customName}>گمرک:</label>
					<Controller
						control={control}
						name={ids.customName}
						render={({ field, fieldState }) => (
							<>
								<Select items={customs} {...field} />
								<FieldError error={fieldState.error} />
							</>
						)}
						rules={{
							required: isPositiveStatus && messages.validation.required,
						}}
					/>
				</div>

				<GoodsCustomTariffNosWidget required={isPositiveStatus} />

				<GoodsDescriptionsWidget required={isPositiveStatus} />

				<div className="col-span-3 col-start-1 space-y-2">
					<label htmlFor={ids.goodsField}>نوع کالاها:</label>
					<Controller
						control={control}
						name={ids.goodsField}
						render={({ field, fieldState }) => (
							<>
								<Select items={goodsFieldsItems} {...field} />
								<FieldError error={fieldState.error} />
							</>
						)}
						rules={{
							required: isPositiveStatus && messages.validation.required,
						}}
					/>
				</div>

				<Seperator className="mt-5" />

				<div className="col-span-3 col-start-1 space-y-2">
					<label htmlFor={ids.invoiceFob}>FOB فاکتور (یورو):</label>
					<Controller
						control={control}
						name={ids.invoiceFob}
						render={({ field, fieldState }) => (
							<>
								<PriceInput {...field} />
								<FieldError error={fieldState.error} />
							</>
						)}
						rules={{
							required: isPositiveStatus && messages.validation.required,
						}}
					/>
				</div>

				<Seperator className="mt-5" />

				<IncomesWidget />

				<Seperator className="mt-5" />

				<div className="col-span-3 col-start-1 space-y-2">
					<label htmlFor={ids.dischargerName}>نام ترخیص کار:</label>
					<Controller
						control={control}
						name={ids.dischargerName}
						render={({ field: { value, ...field }, fieldState }) => (
							<>
								<Input value={value ?? ""} {...field} />
								<FieldError error={fieldState.error} />
							</>
						)}
						rules={{}}
					/>
				</div>

				<div className="col-span-3 col-start-1 space-y-2">
					<label htmlFor={ids.dischargerPhoneNo}>شماره تماس ترخیص کار:</label>
					<Controller
						control={control}
						name={ids.dischargerPhoneNo}
						render={({ field: { value, ...field }, fieldState }) => (
							<>
								<MobileNoInput value={value ?? ""} {...field} />
								<FieldError error={fieldState.error} />
							</>
						)}
						rules={{}}
					/>
				</div>

				<Seperator className="mt-5" />

				{/* Hidden status field — set by the three action buttons */}
				<input
					type="hidden"
					{...register(ids.informationFormByExpertStatus, {
						required: messages.validation.required,
					})}
				/>

				<div className="col-span-full col-start-1 flex flex-wrap items-center gap-3">
					<Button
						type="button"
						variant="primary"
						onClick={() => submitFormWithStatus(ReviewStatus.Forward)}
					>
						ادامه صدور IC
					</Button>
					<Button
						type="button"
						variant="outline"
						onClick={() => submitFormWithStatus(ReviewStatus.Cancel)}
					>
						لغو
					</Button>
					{canCreateLetter && (
						<Button
							disabled={isCreatingLetter}
							type="button"
							variant="secondary"
							onClick={handleCreateLetter}
						>
							<span>ایجاد نامه</span>
							{isCreatingLetter && <Loading size="xs" />}
						</Button>
					)}
				</div>

				{isPositiveStatus && (
					<div className="col-span-full col-start-1 space-y-2">
						<label htmlFor={ids.informationFormByExpertNote}>توضیحات:</label>
						<Controller
							control={control}
							name={ids.informationFormByExpertNote}
							render={({ field, fieldState }) => (
								<>
									<Textarea {...field} />
									<FieldError error={fieldState.error} />
								</>
							)}
							rules={{}}
						/>
					</div>
				)}
			</div>
		</>
	);
}
