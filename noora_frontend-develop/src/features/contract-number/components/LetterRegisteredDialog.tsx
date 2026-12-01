"use client";

import { Button } from "@/components/ui/button";
import {
	Dialog,
	DialogContent,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";
import { DialogProps } from "@/components/ui/dialog/use-dialogs";

function LetterRegisteredDialog({
	open,
	onClose,
}: DialogProps<undefined, boolean>) {
	return (
		<Dialog open={open} onOpenChange={() => onClose(true)}>
			<DialogContent className="max-w-sm">
				<DialogHeader>
					<DialogTitle>نامه با موفقیت ثبت شد</DialogTitle>
				</DialogHeader>
				<p className="text-sm text-muted-foreground">
					فرایند نامه متوقف شد. از بخش نامه‌ها می‌توانید فرایند را شروع کنید.
				</p>
				<DialogFooter>
					<Button variant="primary" onClick={() => onClose(true)}>
						بازگشت به قرارداد
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
}

export { LetterRegisteredDialog };
