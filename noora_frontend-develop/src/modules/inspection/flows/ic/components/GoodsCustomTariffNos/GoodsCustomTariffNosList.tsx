"use client";

import { memo, useMemo } from "react";

import { Badge } from "@/components/ui/badge";
import { useTaskContext } from "@/felo/tasks/hooks/useTaskContext";

import { icFormFieldClass } from "../../icFormLayout";
import { ids } from "../../models/Ids";

export const GoodsCustomTariffNosList = memo(
	function GoodsCustomTariffNosList(): JSX.Element {
		const {
			task: { data },
		} = useTaskContext();

		const value: string = data[ids.goodsCustomTariffNos];
		const valueArray: string[] = useMemo(() => {
			return value?.split(",").filter((x) => x) || [];
		}, [value]);

		return (
			<div className={icFormFieldClass}>
				<label>شماره تعرفه گمرکی کالاها:</label>

				<div className="min-w-0 rounded-xl border-s-4 border-gray-200 bg-gray-50 px-4 py-3 sm:px-6">
					{valueArray.length !== 0 ? (
						<div className="flex min-w-0 flex-wrap gap-2">
							{valueArray.map((valueItem) => (
								<Badge
									key={valueItem}
									variant="secondary"
									className="max-w-full shrink font-mono break-all"
								>
									{valueItem}
								</Badge>
							))}
						</div>
					) : (
						<div key="empty">-</div>
					)}
				</div>
			</div>
		);
	},
);