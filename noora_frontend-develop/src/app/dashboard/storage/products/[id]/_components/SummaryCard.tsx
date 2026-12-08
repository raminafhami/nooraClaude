import type { LucideIcon } from "lucide-react";

interface SummaryCardProps {
	label: string;
	value: string | number;
	icon: LucideIcon;
	emphasized?: boolean;
}

export default function SummaryCard({
	label,
	value,
	icon: Icon,
	emphasized,
}: SummaryCardProps) {
	return (
		<div
			className={`flex min-w-0 items-center gap-4 rounded-2xl border p-4 shadow-sm backdrop-blur-sm sm:p-5 ${
				emphasized
					? "border-[#f2d1ac] bg-gradient-to-bl from-[#fff2df] to-white/[0.85]"
					: "border-white bg-white/[0.65]"
			}`}
		>
			<span
				className={`grid size-11 shrink-0 place-items-center rounded-xl border ${
					emphasized
						? "border-[#f4d1a5] bg-[#ffe6c6] text-[#9a4315]"
						: "border-slate-200/80 bg-slate-50 text-slate-600"
				}`}
			>
				<Icon size={20} aria-hidden="true" />
			</span>
			<div className="min-w-0">
				<dt className="text-sm text-slate-600">{label}</dt>
				<dd className="mt-1 break-words text-lg font-bold tabular-nums text-slate-900">
					{value}
				</dd>
			</div>
		</div>
	);
}
