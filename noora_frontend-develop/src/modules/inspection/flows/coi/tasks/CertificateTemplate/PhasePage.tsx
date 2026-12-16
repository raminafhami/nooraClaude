"use client";

import moment from "jalali-moment";
import { useEffect, useState } from "react";
import { Controller, useFormContext } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import { Instance } from "@/felo/instances/models/Instance";
import { getInstanceById } from "@/felo/instances/services/getInstanceById";
import { setStageOfInstance } from "@/felo/instances/services/setStageOfInstance";
import { useTaskContext } from "@/felo/tasks/hooks/useTaskContext";
import { getTemplateString } from "@/felo/templates/services/getTemplateString";
import { FieldError } from "@/form/FieldError";
import { getIndicatorCounterByKey } from "@/indicator/services/getIndicatorCounterByKey";
import { messages } from "@/messages";
import Select from "@/ui/Select/Select";

import { COI_CERTIFICATE_KEYS, COI_CERTIFICATE_TEMPLATE } from "../../consts";
import { assigneesTemplate, AssigneeType } from "../../models/Assignee";
import { certificateTemplateStatusOptions } from "../../models/CertificateTemplateStatus";
import { ids } from "../../models/Ids";
import { downloadCoiCertificateWord } from "../../utils/downloadCertificateWord";
import { schema } from "./PhaseSchema";

type FormData = z.infer<typeof schema>;

export function PhasePage() {
	const { task, hooks } = useTaskContext();
	const { control, register } = useFormContext<FormData>();
	const [certificate, setCertificate] = useState<Instance>();
	const [content, setContent] = useState("");

	useEffect(() => {
		register(ids.certificateIssueDate);
		register(ids.certificateIssueNo);
	}, [register]);

	useEffect(() => {
		let active = true;
		Promise.all([
			getInstanceById(task.instanceId, COI_CERTIFICATE_KEYS),
			getTemplateString(task.instanceId, COI_CERTIFICATE_TEMPLATE, COI_CERTIFICATE_KEYS),
		]).then(([instance, html]) => {
			if (active) {
				setCertificate(instance);
				setContent(html ?? "");
			}
		}).catch(() => {
			if (active) toast.error("دریافت پیش‌نمایش گواهی انجام نشد.");
		});
		return () => { active = false; };
	}, [task.instanceId]);

	useEffect(() => {
		if (hooks.get().length === 0) {
			hooks.registerHook("pre-submit", async ({ task, data }) => {
				if (data[ids.certificateTemplateStatus] === "confirm") {
					const current = await getInstanceById(task.instanceId, [
						ids.certificateIssueDate,
						ids.certificateIssueNo,
					]);
					data[ids.certificateIssueDate] =
						current.parameters?.[ids.certificateIssueDate] ||
						data[ids.certificateIssueDate] ||
						moment().format("YYYY-MM-DD");
					data[ids.certificateIssueNo] =
						current.parameters?.[ids.certificateIssueNo] ||
						(await getIndicatorCounterByKey("coi-certificate"));
					data[ids.previousTask] = {
						taskKey: task.key,
						assigneeKey: AssigneeType.TechnicalManager,
						assigneeTitle: assigneesTemplate[AssigneeType.TechnicalManager],
						noteContent: task.data[ids.informationFinalReviewNote],
					};
				}
			});
			hooks.registerHook("submit", async ({ task, data }) => {
				if (data[ids.certificateTemplateStatus] === "confirm") {
					await setStageOfInstance(task.instanceId, "certificate-issued");
				}
			});
		}
	}, [hooks]);

	const results = task.key === "CertificatePreview"
		? certificateTemplateStatusOptions.filter((option) => option.value === "confirm")
		: certificateTemplateStatusOptions;

	return (
		<div className="space-y-6">
			<iframe
				className="block h-[32rem] w-a4-portrait max-w-full rounded-xl border border-gray-200"
				srcDoc={content}
				title="پیش‌نمایش گواهی COI"
			/>
			<Button
				type="button"
				disabled={!certificate}
				onClick={() => certificate && downloadCoiCertificateWord(certificate)}
			>
				دانلود Word
			</Button>
			<div className="max-w-72 space-y-2">
				<label htmlFor={ids.certificateTemplateStatus}>نتیجه بررسی:</label>
				<Controller
					control={control}
					name={ids.certificateTemplateStatus}
					render={({ field, fieldState }) => (
						<>
							<Select id={field.name} items={results} {...field} />
							<FieldError error={fieldState.error} />
						</>
					)}
					rules={{ required: messages.validation.required }}
				/>
			</div>
		</div>
	);
}
