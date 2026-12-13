"use client";

import { TariffCodeFormField } from "@/inspection/dispatcher-category/components/TariffCodeFormField";

import { icFormFieldFullClass } from "../../icFormLayout";
import { ids } from "../../models/Ids";

export function GoodsCustomTariffNosWidget({ required = true }: { required?: boolean }) {
	return (
		<div className={icFormFieldFullClass}>
			<TariffCodeFormField name={ids.goodsCustomTariffNos} required={required} />
		</div>
	);
}
