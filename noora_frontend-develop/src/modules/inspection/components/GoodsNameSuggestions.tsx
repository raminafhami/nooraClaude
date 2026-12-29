"use client";

import { type ReactElement, useEffect, useId, useRef, useState } from "react";
import { Anchor } from "@radix-ui/react-popover";

import apiClient from "@/api/client";
import { Popover, PopoverContent } from "@/components/ui/popover";

interface Props {
	children: ReactElement;
	value?: string;
	onPick: (name: string) => void;
	commaSeparated?: boolean;
}

// Keep the original text control, including its form registration and free text behavior.
export function GoodsNameSuggestions({ children, value = "", onPick, commaSeparated }: Props) {
	const listId = useId();
	const anchor = useRef<HTMLElement | null>(null);
	const [focused, setFocused] = useState(false);
	const [dismissed, setDismissed] = useState<string | null>(null);
	const [active, setActive] = useState(-1);
	const [options, setOptions] = useState<string[]>([]);
	const text = value ?? "";
	const prefix = commaSeparated ? text.slice(0, text.lastIndexOf(",") + 1) : "";
	const query = text.slice(prefix.length).trim();
	const enabled = focused && text !== dismissed && query.length <= 150 &&
		query.replace(/[\s\u200b-\u200f\ufeff]/g, "").length >= 2;

	useEffect(() => {
		setActive(-1);
		setOptions([]);
		if (!enabled) return;
		let current = true;
		const timer = setTimeout(async () => {
			try {
				const { result } = await apiClient.get<string[]>({
					url: "contract-number/goods-suggestions",
					searchParams: { q: query },
				});
				if (current) setOptions(result);
			} catch {
				// A failed lookup must not block typing or saving a new name.
				if (current) setOptions([]);
			}
		}, 250);
		return () => {
			current = false;
			clearTimeout(timer);
		};
	}, [enabled, query]);

	const open = enabled && options.length > 0;
	function pick(name: string) {
		const next = prefix + name;
		setDismissed(next);
		setOptions([]);
		onPick(next);
	}
	useEffect(() => {
		if (active >= 0) document.getElementById(listId + active)?.scrollIntoView({ block: "nearest" });
	}, [active, listId]);

	return (
		<Popover open={open}>
			<Anchor
				asChild
				role="combobox"
				aria-autocomplete="list"
				aria-controls={open ? listId : undefined}
				aria-expanded={open}
				aria-activedescendant={open && active >= 0 ? listId + active : undefined}
				onFocus={(event) => {
					anchor.current = event.currentTarget;
					setFocused(true);
					setDismissed(null);
				}}
				onBlur={() => setFocused(false)}
				onInput={() => setDismissed(null)}
				onKeyDownCapture={(event) => {
					if (!open || event.nativeEvent.isComposing) return;
					switch (event.key) {
						case "ArrowDown":
							setActive((active + 1) % options.length);
							break;
						case "ArrowUp":
							setActive(active <= 0 ? options.length - 1 : active - 1);
							break;
						case "Enter":
							if (active < 0) return;
							pick(options[active]);
							break;
						case "Escape":
							setDismissed(text);
							break;
						default:
							return;
					}
					event.preventDefault();
					event.stopPropagation();
				}}
			>
				{children}
			</Anchor>
			<PopoverContent
				id={listId}
				role="listbox"
				aria-label="کالاهای ثبت‌شده"
				portalContainer={anchor.current?.closest<HTMLElement>('[role="dialog"]')}
				onOpenAutoFocus={(event) => event.preventDefault()}
				onCloseAutoFocus={(event) => event.preventDefault()}
				onEscapeKeyDown={(event) => { event.preventDefault(); setDismissed(text); }}
				onMouseDown={(event) => event.preventDefault()}
				className="z-[100] max-h-52 w-[var(--radix-popover-trigger-width)] overflow-y-auto p-1"
			>
				{options.map((name, index) => (
					<div
						key={name}
						id={listId + index}
						role="option"
						dir="auto"
						aria-selected={index === active}
						className="cursor-pointer break-words rounded-lg px-3 py-2 text-start text-sm hover:bg-gray-100 aria-selected:bg-gray-100"
						onClick={() => pick(name)}
					>
						{name}
					</div>
				))}
			</PopoverContent>
		</Popover>
	);
}
