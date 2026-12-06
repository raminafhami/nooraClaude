"use client";

import bg from "/public/images/background-welcomeBoard.png";

import { useLoggedInUser } from "@/auth/hooks/useLoggedInUser";

import { AnalogClock } from "./live-clock/AnalogClock";

const WelcomeBoard = () => {
	const user = useLoggedInUser();
	const firstName = user.identity.fullname.split(" ")[0];

	return (
		<div className="col-span-full flex min-h-52 overflow-hidden rounded-2xl border border-white/80 bg-white/80 shadow-[0_12px_28px_-16px_rgba(10,38,59,0.45)] backdrop-blur-md md:min-h-52 2xl:col-span-6">
			<div className="flex w-full flex-col items-stretch md:flex-row">
				{/* Welcome text — start side in RTL (right) */}
				<div
					className="flex flex-1 flex-col justify-center gap-y-3 px-8 py-8 sm:px-12"
					style={{
						backgroundImage: `url(${bg.src})`,
						backgroundPosition: "top right",
						backgroundRepeat: "no-repeat",
						backgroundSize: "220px 130px",
					}}
				>
					<span className="text-2xl font-bold text-darkblue">
						سلام {firstName} 👋
					</span>
					<span className="text-base font-normal text-gray-600">
						به روال خوش آمدید!
					</span>
				</div>

				{/* Orange divider */}
				<div className="hidden w-px shrink-0 bg-saffron md:block" />
				<div className="h-px w-full shrink-0 bg-saffron md:hidden" />

				{/* Clock — end side in RTL (left of welcome) */}
				<div className="flex shrink-0 items-center justify-center px-8 py-6 sm:px-10">
					<AnalogClock />
				</div>
			</div>
		</div>
	);
};

export { WelcomeBoard };
