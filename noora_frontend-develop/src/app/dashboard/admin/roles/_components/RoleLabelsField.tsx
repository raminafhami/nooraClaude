"use client";

import { useMemo, useState } from "react";
import { FaPlus, FaXmark } from "react-icons/fa6";

import { useLoggedInUser } from "@/auth/hooks/useLoggedInUser";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { SYSTEM_ROLE_LABEL } from "@/identity/groups/models/Group";
import { canManageSystemRoles } from "@/identity/groups/utils/canManageSystemRoles";

const SYSTEM_LABEL_ALIASES = new Set(["system", "سیستمی", "سيستمي"]);

function normalizeLabel(raw: string): string | null {
	const trimmed = raw.trim();
	if (!trimmed) return null;
	if (SYSTEM_LABEL_ALIASES.has(trimmed.toLowerCase()) || SYSTEM_LABEL_ALIASES.has(trimmed)) {
		return SYSTEM_ROLE_LABEL;
	}
	return trimmed;
}

interface RoleLabelsFieldProps {
	value: string[];
	onChange: (labels: string[]) => void;
	/** Extra suggestions (e.g. labels already used on other roles). */
	suggestions?: string[];
	disabled?: boolean;
	/** When true, the built-in `system` label cannot be cleared (e.g. super-admin). */
	lockSystemLabel?: boolean;
}

export function RoleLabelsField({
	value,
	onChange,
	suggestions = [],
	disabled = false,
	lockSystemLabel = false,
}: RoleLabelsFieldProps) {
	const { identity } = useLoggedInUser();
	const canToggleSystem =
		canManageSystemRoles(identity) && !lockSystemLabel;
	const [draft, setDraft] = useState("");

	const hasSystem = value.includes(SYSTEM_ROLE_LABEL) || lockSystemLabel;
	const customLabels = value.filter((label) => label !== SYSTEM_ROLE_LABEL);

	const suggestionItems = useMemo(() => {
		const seen = new Set(value);
		return [...new Set(suggestions)]
			.map((label) => normalizeLabel(label))
			.filter((label): label is string => Boolean(label) && !seen.has(label))
			.filter((label) => label !== SYSTEM_ROLE_LABEL || canToggleSystem);
	}, [suggestions, value, canToggleSystem]);

	function setSystem(checked: boolean) {
		if (disabled || !canToggleSystem) return;
		if (checked) {
			onChange([...new Set([...value, SYSTEM_ROLE_LABEL])]);
		} else {
			onChange(value.filter((label) => label !== SYSTEM_ROLE_LABEL));
		}
	}

	function removeLabel(label: string) {
		if (disabled) return;
		if (label === SYSTEM_ROLE_LABEL && (!canToggleSystem || lockSystemLabel))
			return;
		onChange(value.filter((item) => item !== label));
	}

	function addLabel(raw: string) {
		if (disabled) return;
		const label = normalizeLabel(raw);
		if (!label) return;
		if (label === SYSTEM_ROLE_LABEL && !canToggleSystem) return;
		onChange([...new Set([...value, label])]);
		setDraft("");
	}

	return (
		<div className="space-y-3">
			<label className="flex items-center gap-2 text-sm">
				<Checkbox
					checked={hasSystem}
					disabled={disabled || !canToggleSystem}
					onCheckedChange={(checked) => setSystem(checked === true)}
				/>
				<span>سیستمی</span>
				<code className="text-xs text-muted-foreground">system</code>
				{lockSystemLabel ? (
					<span className="text-xs text-muted-foreground">(قفل)</span>
				) : (
					!canToggleSystem && (
						<span className="text-xs text-muted-foreground">
							(فقط مدیر سیستم)
						</span>
					)
				)}
			</label>

			{customLabels.length > 0 && (
				<div className="flex flex-wrap gap-2">
					{customLabels.map((label) => (
						<span
							key={label}
							className="inline-flex items-center gap-1 rounded-full border bg-white px-2.5 py-1 text-sm"
						>
							{label}
							{!disabled && (
								<button
									type="button"
									className="text-muted-foreground hover:text-red-600"
									aria-label={`حذف برچسب ${label}`}
									onClick={() => removeLabel(label)}
								>
									<FaXmark className="size-3" />
								</button>
							)}
						</span>
					))}
				</div>
			)}

			{!disabled && (
				<div className="flex max-w-md items-center gap-2">
					<Input
						value={draft}
						placeholder="برچسب سفارشی..."
						onChange={(e) => setDraft(e.target.value)}
						onKeyDown={(e) => {
							if (e.key === "Enter") {
								e.preventDefault();
								addLabel(draft);
							}
						}}
					/>
					<Button
						type="button"
						variant="outline"
						disabled={!draft.trim()}
						onClick={() => addLabel(draft)}
					>
						<FaPlus className="size-3" />
						افزودن
					</Button>
				</div>
			)}

			{!disabled && suggestionItems.length > 0 && (
				<div className="flex flex-wrap gap-2">
					{suggestionItems.slice(0, 12).map((label) => (
						<button
							key={label}
							type="button"
							className="rounded-full border border-dashed px-2.5 py-1 text-xs text-muted-foreground hover:border-slate-400 hover:text-slate-700"
							onClick={() => addLabel(label)}
						>
							+ {label === SYSTEM_ROLE_LABEL ? "سیستمی" : label}
						</button>
					))}
				</div>
			)}
		</div>
	);
}
