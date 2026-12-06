import Image from "next/image";
import { FaComments } from "react-icons/fa6";
import { toast } from "sonner";

import aiImage from "@/assets/images/ai-image.png";
import { Button } from "@/components/ui/button";

const AiWidget = () => {
	const handleAiButton = () => {
		toast.success("به زودی");
	};

	return (
		<div className="col-span-full flex flex-col items-center justify-start gap-y-6 overflow-hidden rounded-2xl border border-orange-100 bg-[linear-gradient(160deg,_#FFF7EB_0%,_#FFCF89_45%,_#EF9B20_100%)] px-5 py-7 shadow-[0_12px_28px_-16px_rgba(239,155,32,0.35)] xl:col-span-3">
			<div className="flex size-14 items-center justify-center rounded-2xl bg-white/70 shadow-sm backdrop-blur-sm">
				<Image src={aiImage} width={40} height={40} alt="ai-widget" />
			</div>
			<div className="text-center text-lg font-semibold text-darkblue">
				من آماده‌ام که کمکت کنم
			</div>
			<div className="text-center text-sm font-normal text-[#3D2A12]/80">
				تجربه لذت بخش با دستیار هوشمند!
			</div>
			<Button
				onClick={handleAiButton}
				className="mt-auto flex w-full items-center justify-center gap-2 rounded-xl border-0 bg-darkblue text-center text-sm font-bold text-white shadow-md hover:bg-[#0d3149]"
			>
				<FaComments className="size-4" />
				شروع چت آنلاین
			</Button>
		</div>
	);
};

export { AiWidget };
