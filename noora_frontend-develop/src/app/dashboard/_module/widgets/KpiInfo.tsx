"use client";

import moment from "jalali-moment";
import { useEffect, useId, useState } from "react";
import { Cell, Pie, PieChart } from "recharts";

import { useLoggedInUser } from "@/auth/hooks/useLoggedInUser";
import {
	Card,
	CardContent,
	CardHeader,
	CardNav,
	CardTitle,
} from "@/components/ui/card";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select";
import { getInstancesReport } from "@/felo/instances/services/getInstancesReport";
import { KpiApi } from "@/kpi/models/Kpi";
import { getKpi } from "@/kpi/services/getKpi";

import styles from "../DashboardClient.module.css";

const KpiInfo = () => {
	const {
		identity: { id: userId },
	} = useLoggedInUser();
	const [report, setReport] = useState<{
		kpi: KpiApi;
		userId: string;
		total: number;
	}>();
	const [kpiList, setKpiList] = useState<KpiApi[]>();
	const [selectedKpi, setSelectedKpi] = useState<KpiApi>();

	useEffect(() => {
		let active = true;
		const checkUserHaveKpi = async () => {
			try {
				const result = await getKpi({ filters: { userId } });
				const fileCountKpis = result.filter((kpi) =>
					kpi.targets.some((target) => target.metric === "fileCount"),
				);
				if (active) {
					setKpiList(fileCountKpis);
					setSelectedKpi(fileCountKpis[0]);
				}
			} catch (error) {
				if (active) console.error(error);
			}
		};
		setKpiList(undefined);
		setSelectedKpi(undefined);
		void checkUserHaveKpi();
		return () => {
			active = false;
		};
	}, [userId]);

	useEffect(() => {
		if (!selectedKpi) return;
		const kpi = selectedKpi;
		let active = true;
		const fetchKpiReport = async () => {
			try {
				const filters: string[] = [
					`processDefinitionKey::match::${kpi.processKeys.join(",")}`,
					"status::match::completed,active",
					`parameters.assignees.coordinator.id::term::${userId}`,
				];

				const rangeStart = new Date(
					moment(kpi.startDate).format("YYYY-MM-DD"),
				)
					.toISOString()
					.split("T")[0];

				const rangeEnd = new Date(
					moment(kpi.endDate).format("YYYY-MM-DD"),
				)
					.toISOString()
					.split("T")[0];

				filters.push(`date::range::${rangeStart},${rangeEnd}`);

				const res = await getInstancesReport({
					page: 0,
					size: 100,
					filters,
				});
				if (active) setReport({ kpi, userId, total: res.total });
			} catch (err) {
				if (active) console.error(err);
			}
		};
		void fetchKpiReport();
		return () => {
			active = false;
		};
	}, [selectedKpi, userId]);

	const totalFiles =
		report && report.kpi === selectedKpi && report.userId === userId
			? report.total
			: undefined;

	return (
		<Card className={`${styles.kpi} flex min-h-[11.25rem] flex-col`}>
			<CardHeader orientation="horizontal" className="gap-2 px-3 pb-0 pt-2">
				<CardTitle className="whitespace-normal font-bold">
					نمودار شاخص عملکرد
				</CardTitle>
				<CardNav className="min-w-0 sm:max-w-[45%]">
					<Select
						onValueChange={(value: string) => {
							setSelectedKpi(kpiList?.find((kpi) => kpi.id === value));
						}}
						value={selectedKpi?.id ?? ""}
					>
						<SelectTrigger className="h-9 min-w-0 bg-white/50 px-2 text-xs">
							<SelectValue placeholder="انتخاب شاخص" />
						</SelectTrigger>
						<SelectContent>
							{kpiList?.map((kpi) => (
								<SelectItem key={kpi.id} value={kpi.id}>
									{kpi.title}
								</SelectItem>
							))}
						</SelectContent>
					</Select>
				</CardNav>
			</CardHeader>
			<CardContent className="flex flex-1 items-center justify-center p-0">
				<KpiChart totalFiles={totalFiles} kpi={selectedKpi} />
			</CardContent>
		</Card>
	);
};

export { KpiInfo };

const KpiChart = ({
	totalFiles,
	kpi,
}: {
	totalFiles?: number;
	kpi?: KpiApi;
}) => {
	const gradientId = useId();
	const target = kpi?.targets.find((item) => item.metric === "fileCount")?.value;
	const hasResult =
		typeof totalFiles === "number" &&
		Number.isFinite(totalFiles) &&
		typeof target === "number" &&
		Number.isFinite(target) &&
		target > 0;

	const percentage = hasResult
		? Math.max(0, Math.min((totalFiles / target) * 100, 100))
		: 0;
	const formattedPercentage = new Intl.NumberFormat("fa-IR", {
		style: "percent",
		maximumFractionDigits: 0,
	}).format(percentage / 100);

	const data = [
		{
			name: "Metric",
			value: percentage,
			color: `url(#${gradientId})`,
		},
		{ name: "Remaining", value: 100 - percentage, color: "#d7dbe7" },
	];

	return (
		<div className="relative flex w-full max-w-[198px] justify-center">
			<PieChart width={198} height={132} aria-hidden="true">
				<defs>
					<linearGradient id={gradientId} x1="0%" y1="0%" x2="95%" y2="68%">
						<stop offset="0%" stopColor="#ffe9d0" />
						<stop offset="100%" stopColor="#ffa73d" />
					</linearGradient>
				</defs>
				<Pie
					dataKey="value"
					startAngle={202}
					endAngle={-22}
					data={data}
					cx="50%"
					cy={96}
					innerRadius={54}
					outerRadius={87}
					stroke="#f9faff"
				>
					{data.map((entry, index) => (
						<Cell key={`cell-${index}`} fill={entry.color} />
					))}
				</Pie>
			</PieChart>

			<div className="pointer-events-none absolute inset-x-0 top-[49%] text-center text-3xl font-bold text-slate-950">
				{hasResult ? formattedPercentage : "—"}
			</div>
		</div>
	);
};
