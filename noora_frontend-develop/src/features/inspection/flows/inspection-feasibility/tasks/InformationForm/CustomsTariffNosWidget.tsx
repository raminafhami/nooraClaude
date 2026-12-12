"use client";

import { useFormContext } from "react-hook-form";

import { FormField, FormItem, FormMessage } from "@/components/ui/form";
import { TariffCodeField } from "@/inspection/dispatcher-category/components/TariffCodeField";

import { ids } from "../../models/Ids";

export function CustomsTariffNosWidget({ required }: { required?: boolean }) {
	const { control } = useFormContext();

	return (
		<FormField
			control={control}
			name={ids.customsTariffNos}
			rules={{
				validate: (codes) =>
					!required || Boolean(codes?.length) || "افزودن حداقل یک مورد الزامی است.",
			}}
			render={({ field }) => (
				<FormItem className="col-span-full !col-start-1 xl:col-span-9">
					<TariffCodeField
						codes={field.value ?? []}
						onChange={field.onChange}
						required={required}
					/>
					<FormMessage />
				</FormItem>
			)}
		/>
	);
}
