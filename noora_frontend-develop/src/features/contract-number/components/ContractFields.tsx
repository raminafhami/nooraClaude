import { Input, inputClasses } from "@/components/ui/input";
import { toEnglishNum } from "@/utils/string/toEnglishNum";

export const decimal = "[0-9۰-۹٠-٩]{1,16}([.٫][0-9۰-۹٠-٩]{1,6})?";
export const normalizeNumber = (value: string) =>
	(toEnglishNum(value) ?? "").replace("٫", ".");

export function SelectField({
	label,
	value,
	options,
	onChange,
	required,
}: {
	label: string;
	value: string;
	options: readonly { value: string; label: string }[];
	onChange: (value: string) => void;
	required?: boolean;
}) {
	return (
		<label className="grid gap-2 text-sm">
			<span>
				{label}
				{required && <span className="text-destructive"> *</span>}
			</span>
			<select
				className={inputClasses}
				value={value}
				required={required}
				onChange={(event) => onChange(event.target.value)}
			>
				<option value="">انتخاب کنید</option>
				{options.map((option) => (
					<option key={option.value} value={option.value}>
						{option.label}
					</option>
				))}
			</select>
		</label>
	);
}

export function TextField({
	label,
	value,
	onChange,
	required,
	pattern,
	inputMode,
}: {
	label: string;
	value: string;
	onChange: (value: string) => void;
	required?: boolean;
	pattern?: string;
	inputMode?: "numeric" | "decimal";
}) {
	return (
		<label className="grid gap-2 text-sm">
			<span>
				{label}
				{required && <span className="text-destructive"> *</span>}
			</span>
			<Input
				value={value}
				required={required}
				pattern={pattern}
				inputMode={inputMode}
				onChange={(event) => onChange(event.target.value)}
			/>
		</label>
	);
}
