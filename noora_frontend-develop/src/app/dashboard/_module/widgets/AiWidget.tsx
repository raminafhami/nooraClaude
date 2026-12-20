import Image from "next/image";
import { toast } from "sonner";

import aiImage from "@/assets/images/ai-image.png";
import { Button } from "@/components/ui/button";

import styles from "../DashboardClient.module.css";

const AiWidget = () => {
	const handleAiButton = () => {
		toast.success("به زودی");
	};

	return (
		<div className={`${styles.assistant} flex flex-col items-center justify-center gap-y-2 rounded-2xl border px-5 py-3 text-center`}>
			<Image src={aiImage} width={36} height={36} alt="" />
			<div className="text-lg font-bold text-[#111827]">
				من آماده ام که کمکت کنم
			</div>
			<div className="text-sm font-normal text-[#111827]">
				تجربه لذت بخش با دستیار هوشمند!
			</div>
			<Button
				onClick={handleAiButton}
				className="h-10 w-full rounded-xl border border-white/90 bg-[#0A263B] text-center text-sm font-bold text-white hover:bg-slate-800"
			>
				شروع چت آنلاین
			</Button>
		</div>
	);
};

export { AiWidget };
