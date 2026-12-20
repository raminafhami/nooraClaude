import { Controller, useFormContext } from "react-hook-form";
import { Select } from "@/form/select";
import { CaseType, caseTypes } from "@/inspection/models/CaseType";

export function SamplingCaseType({
	className = "col-span-full space-y-2 sm:col-span-6 lg:col-span-3",
}) {
	const { control } = useFormContext();
	return (
		<Controller
			control={control}
			name="CaseType"
			defaultValue={CaseType.Official}
			render={({ field }) => (
				<div className={className}>
					<label htmlFor={field.name}>
						نوع درخواست <span className="text-red-600">*</span>
					</label>
					<Select
						id={field.name}
						items={caseTypes}
						value={field.value}
						onMutate={(value) => field.onChange(value ?? "")}
					/>
				</div>
			)}
		/>
	);
}
