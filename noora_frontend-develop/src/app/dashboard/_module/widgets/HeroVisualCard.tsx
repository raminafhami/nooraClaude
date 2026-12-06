"use client";

import Image from "next/image";

const HeroVisualCard = () => {
	return (
		<div className="col-span-full flex h-full min-h-52 overflow-hidden rounded-2xl border border-white/50 bg-white/55 p-3 shadow-[0_12px_28px_-16px_rgba(10,38,59,0.45)] backdrop-blur-lg lg:col-span-6 xl:col-span-3">
			<div className="relative h-full min-h-44 w-full overflow-hidden rounded-xl bg-gray-50">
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
