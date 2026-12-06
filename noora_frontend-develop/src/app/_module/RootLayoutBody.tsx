"use client";

import { usePathname } from "next/navigation";

import { cn } from "@/lib/utils";

function RootLayoutBody(props: React.PropsWithChildren) {
	const pathname = usePathname();

	return (
		<body
			className={cn(
				"text-xsm",
				pathname === "/dashboard"
					? "bg-[linear-gradient(160deg,#e1e4f0_0%,#e8ebf5_54%,#d7ddea_100%)]"
					: "bg-white",
			)}
			{...props}
		/>
	);
}

export default RootLayoutBody;
