"use client";

import Image from "next/image";

const HeroVisualCard = () => {
	return (
		<div className="col-span-full flex min-h-52 overflow-hidden rounded-2xl border border-white/80 bg-white/80 p-3 shadow-[0_12px_28px_-16px_rgba(10,38,59,0.45)] backdrop-blur-md lg:col-span-6 2xl:col-span-3">
			<div className="relative h-full min-h-44 w-full overflow-hidden rounded-xl bg-[#F3F6FA]">
				<Image
					src="/assets/dashboard-hero-illustration.jpg"
					alt="تصویر داشبورد"
					fill
					className="object-cover object-center"
					sizes="(max-width: 1536px) 50vw, 25vw"
					priority
				/>
			</div>
		</div>
	);
};

export { HeroVisualCard };
