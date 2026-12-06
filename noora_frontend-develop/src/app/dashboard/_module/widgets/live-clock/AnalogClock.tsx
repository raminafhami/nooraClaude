import moment from "jalali-moment";
import { useEffect, useState } from "react";

const AnalogClock = () => {
	const [time, setTime] = useState(new Date());
	const hours = time.getHours().toString().padStart(2, "0");
	const minutes = time.getMinutes().toString().padStart(2, "0");
	const todayDate = moment().locale("fa").format("jD");
	const todayMonth = moment().locale("fa").format("jMMMM");
	const today = moment().locale("fa").format("dddd");

	useEffect(() => {
		const interval = setInterval(() => {
			setTime(new Date());
		}, 1000);

		return () => clearInterval(interval);
	}, []);

	const secondsRatio = time.getSeconds() / 60;
	const minutesRatio = (secondsRatio + time.getMinutes()) / 60;
	const hoursRatio = (minutesRatio + time.getHours()) / 12;

	return (
		<div className="flex flex-col items-center gap-3">
			<div className="relative flex size-16 flex-col items-center justify-center rounded-full border border-gray-200 bg-white shadow-sm">
				{/* Hour hand */}
				<div
					className="absolute z-10 h-5 w-[1.5px] rounded-full bg-gray-800"
					style={{
						transform: `rotate(${hoursRatio * 360}deg)`,
						transformOrigin: "bottom center",
						bottom: "50%",
					}}
				/>
				{/* Minute hand */}
				<div
					className="absolute z-20 h-7 w-[1.5px] rounded-full bg-gray-700"
					style={{
						transform: `rotate(${minutesRatio * 360}deg)`,
						transformOrigin: "bottom center",
						bottom: "50%",
					}}
				/>
				{/* Second hand */}
				<div
					className="absolute z-30 h-7 w-[1px] rounded-full bg-saffron"
					style={{
						transform: `rotate(${secondsRatio * 360}deg)`,
						transformOrigin: "bottom center",
						bottom: "50%",
					}}
				/>
				{/* Center dot */}
				<div className="z-40 size-1.5 rounded-full bg-darkblue" />
			</div>

			<div className="flex flex-col items-center justify-center">
				<span className="text-2xl font-semibold tracking-wide text-darkblue">
					{hours}:{minutes}
				</span>
				<div className="mt-1 text-sm font-normal text-gray-600">
					<span>
						{today}، {todayDate} {todayMonth}
					</span>
				</div>
			</div>
		</div>
	);
};

export { AnalogClock };
