"use client";

import { Controller, useFormContext } from "react-hook-form";

import { splitTariffCodes, validateTariffCodesValue, validateTariffCoverage } from "../utils/tariffCode";
import { TariffCodeStringField } from "./TariffCodeField";

export function TariffCodeFormField({
	name,
	required,
}: {
	name: string;
	required?: boolean;
}) {
	const { control } = useFormContext();

	return (
		<Controller
			control={control}
			name={name}
			defaultValue=""
			rules={{
				validate: async (value) => {
					const format = validateTariffCodesValue(value, { required });
					return format === true ? validateTariffCoverage(splitTariffCodes(value)) : format;
				},
			}}
			render={({ field, fieldState }) => (
				<>
					<TariffCodeStringField
						value={field.value}
						onChange={field.onChange}
						required={required}
					/>
					{fieldState.error?.message && (
						<p role="alert" className="text-sm text-red-600">
							{fieldState.error.message}
						</p>
					)}
				</>
			)}
		/>
	);
}
