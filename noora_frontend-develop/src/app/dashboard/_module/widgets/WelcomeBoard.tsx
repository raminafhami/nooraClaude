"use client";

import bg from "/public/images/background-welcomeBoard.png";

import { useLoggedInUser } from "@/auth/hooks/useLoggedInUser";

import styles from "../DashboardClient.module.css";
import { AnalogClock } from "./live-clock/AnalogClock";

const WelcomeBoard = () => {
	const user = useLoggedInUser();

	return (
		<div
			className={`${styles.welcome} flex items-center justify-between gap-4 break-words border px-5 py-5 sm:px-10 lg:px-14`}
			style={{
				backgroundImage: `url(${bg.src})`,
				backgroundPosition: "top right",
				backgroundRepeat: "no-repeat",
				backgroundSize: "250px 150px",
			}}
		>
			<div className="flex min-w-0 flex-col justify-center gap-y-2">
				<span className="text-2xl font-bold">
					سلام <span>{user.identity.fullname.split(" ")[0]}</span>
					👋
				</span>
				<span className="text-base font-medium text-slate-800">
					به روال خوش آمدی!
				</span>
			</div>

			<div className="flex w-fit shrink-0">
				<AnalogClock />
			</div>
		</div>
	);
};

export { WelcomeBoard };
