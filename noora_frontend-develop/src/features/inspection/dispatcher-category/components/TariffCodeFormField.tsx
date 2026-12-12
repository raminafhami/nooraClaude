"use client";

import { Controller, useFormContext } from "react-hook-form";

import { TariffCodeStringField, splitTariffCodes } from "./TariffCodeField";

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
				validate: (value) =>
					!required ||
					splitTariffCodes(value).length > 0 ||
					"افزودن حداقل یک مورد الزامی است.",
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
