"use client";

import dynamic from "next/dynamic";
import { parseAsString, useQueryState } from "nuqs";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type View = "contract" | "instance" | "search";

const viewOptions: { label: string; value: View }[] = [
	{ label: "قراردادها", value: "contract" },
	{ label: "درخواست‌ها", value: "instance" },
	{ label: "جستجوی پیشرفته", value: "search" },
];

const InstanceList = dynamic(() => import("./instance-list/InstanceList"));
const ContractList = dynamic(() => import("./contract-list/ContractList"));
const ReportGenerator = dynamic(
	() => import("./instance-search/ReportGenerator"),
);

function InspectionWidget() {
	const [view, setView] = useQueryState<string>(
		"view",
		parseAsString.withDefault("contract"),
	);
	// Legacy links used ?mode=instance-search
	const [mode, setMode] = useQueryState<string>("mode", parseAsString);

	const activeView: View = (() => {
		if (mode === "instance-search" || view === "search") return "search";
		if (view === "instance") return "instance";
		if (view === "contract") return "contract";
		return "contract";
	})();

	async function selectView(next: View) {
		await setMode(null);
		await setView(next);
	}

	return (
		<>
			{/* Same footprint as legacy filter controls: equal-width row of app buttons */}
			<div className="flex flex-col items-stretch justify-start gap-4 xs:flex-row xs:items-center">
				{viewOptions.map((option) => {
					const selected = activeView === option.value;
					return (
						<Button
							key={option.value}
							type="button"
							className={cn("w-full xs:w-48")}
							variant={selected ? "primary" : "default"}
							onClick={() => selectView(option.value)}
						>
							{option.label}
						</Button>
					);
				})}
			</div>

			{activeView === "contract" && <ContractList />}
			{activeView === "instance" && <InstanceList />}
			{activeView === "search" && <ReportGenerator />}
		</>
	);
}

export { InspectionWidget };
