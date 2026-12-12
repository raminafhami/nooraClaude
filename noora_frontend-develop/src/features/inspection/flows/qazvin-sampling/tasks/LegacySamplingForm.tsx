import { z } from "zod";
import { Controller, useFormContext } from "react-hook-form";
import { TariffCodeField } from "@/inspection/dispatcher-category/components/TariffCodeField";
import { tariffCodeItemSchema } from "@/inspection/dispatcher-category/utils/tariffCode";

import { PhasePage as CustomsSamplingPage } from "@/inspection/flows/customsSampling/tasks/SamplingForm/PhasePage";
import { schema as customsSchema } from "@/inspection/flows/customsSampling/tasks/SamplingForm/PhaseSchema";

import { QazvinFields } from "../components/QazvinFields";
import { qazvinSamplingKeys } from "../data/LegacyIds";
import { QazvinIds } from "../data/Ids";

const schema = customsSchema.extend(
	Object.fromEntries(qazvinSamplingKeys.map((key) => [key, z.string()])) as {
		[K in (typeof qazvinSamplingKeys)[number]]: z.ZodString;
	},
).extend({
	[QazvinIds.customsTariffNos]: z.array(tariffCodeItemSchema).optional(),
});

function LegacyQazvinTariffs() {
	const { control } = useFormContext();
	return (
		<div className="col-span-full">
			<Controller
				control={control}
				name={QazvinIds.customsTariffNos}
				defaultValue={[]}
				render={({ field }) => (
					<TariffCodeField codes={field.value ?? []} onChange={field.onChange} />
				)}
			/>
		</div>
	);
}

/** «تکمیل اطلاعات اولیه»: the customs sampling form + the Qazvin shipment fields */
export const LegacyQazvinSamplingForm = {
	schema,
	render: (
		<>
			<CustomsSamplingPage />
			<QazvinFields section="sampling" />
			<LegacyQazvinTariffs />
		</>
	),
};
