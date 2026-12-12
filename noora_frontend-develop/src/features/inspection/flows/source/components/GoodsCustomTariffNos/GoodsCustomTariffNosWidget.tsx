"use client";

import { TariffCodeFormField } from "@/inspection/dispatcher-category/components/TariffCodeFormField";

import { ids } from "../../models/Ids";

export function GoodsCustomTariffNosWidget({ required = true }: { required?: boolean }) {
	return (
		<div className="col-span-full !col-start-1">
			<TariffCodeFormField name={ids.goodsCustomTariffNos} required={required} />
		</div>
	);
}
