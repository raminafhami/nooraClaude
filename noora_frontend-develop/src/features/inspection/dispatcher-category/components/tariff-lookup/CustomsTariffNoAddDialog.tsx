"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { AlertDescription } from "@/components/ui/alert";
import { DestructiveAlert } from "@/components/ui/alert/destructive-alert";
import { Button } from "@/components/ui/button";
import {
	Dialog,
	DialogContent,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";
import { DialogProps } from "@/components/ui/dialog/use-dialogs";
import {
	Form,
	FormControl,
	FormField,
	FormItem,
	FormLabel,
	FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { messages } from "@/messages";
import { toEnglishNum } from "@/utils/string/toEnglishNum";
import { zodResolver } from "@hookform/resolvers/zod";

import {
	getDispatcherCategoryByCode,
	GetDispatcherCategoryByCodeReturn,
} from "../../services/getDispatcherCategoryByCode";
import {
	TARIFF_CODE_INVALID_MESSAGE,
	TARIFF_CODE_NOT_FOUND_MESSAGE,
	TARIFF_CODE_OUT_OF_DOMAIN_MESSAGE,
	TARIFF_CODE_PATTERN,
} from "../../utils/tariffCode";
import { TariffLookupResult } from "./CustomsTariffNosItemList";

const formSchema = z.object({
	tariffNo: z
		.string()
		.min(1, messages.validation.required)
		.regex(TARIFF_CODE_PATTERN, TARIFF_CODE_INVALID_MESSAGE),
});

type FormSchema = z.infer<typeof formSchema>;

function CustomsTariffNoAddDialog({
	open,
	onClose,
	payload,
}: DialogProps<{ lookupOnly: boolean }, string | undefined>) {
	const { lookupOnly } = payload;
	const [lookupResult, setLookupResult] =
		useState<GetDispatcherCategoryByCodeReturn>();
	const form = useForm<FormSchema>({
		defaultValues: {
			tariffNo: "",
		},
		resolver: zodResolver(formSchema),
	});

	const {
		control,
		formState: { errors, isDirty, isSubmitting, isSubmitSuccessful },
		setError,
	} = form;

	async function handleSubmit(values: FormSchema) {
		setLookupResult(undefined);
		try {
			const result = await getDispatcherCategoryByCode(values.tariffNo);

			if (!result.categories.length) {
				setError("tariffNo", { message: TARIFF_CODE_NOT_FOUND_MESSAGE });
				return;
			}

			if (!result.existInYourDomainCode) {
				setError("tariffNo", {
					message: TARIFF_CODE_OUT_OF_DOMAIN_MESSAGE,
				});
				if (lookupOnly) {
					setLookupResult(result);
				}
				return;
			}

			if (lookupOnly) {
				setLookupResult(result);
				return;
			}

			onClose(values.tariffNo);
		} catch (err: any) {
			const message =
				(typeof err?.message === "string" && err.message) ||
				(Array.isArray(err?.errors) && err.errors[0]) ||
				"استعلام تعرفه انجام نشد. دوباره تلاش کنید.";
			setError("tariffNo", { message: String(message) });
		}
	}

	return (
		<Dialog open={open} onOpenChange={onClose.bind(null, undefined)}>
			<DialogContent
				aria-describedby={undefined}
				className="max-w-screen-xs"
				onInteractOutside={(event) => {
					if (isDirty) {
						event.preventDefault();
					}
				}}
			>
				<DialogHeader>
					<DialogTitle>
						{lookupOnly ? "استعلام کد تعرفه گمرکی" : "افزودن کد تعرفه گمرکی"}
					</DialogTitle>
				</DialogHeader>

				<Form {...form}>
					<form onSubmit={form.handleSubmit(handleSubmit)}>
						<fieldset
							className="space-y-8"
							disabled={isSubmitting || (!lookupOnly && isSubmitSuccessful)}
						>
							<div className="grid gap-6">
								<FormField
									control={control}
									name="tariffNo"
									render={({ field }) => (
										<FormItem>
											<FormLabel>کد تعرفه گمرکی</FormLabel>
											<FormControl>
												<Input
													{...field}
													dir="ltr"
													inputMode="numeric"
													maxLength={8}
													onChange={(event) => {
														setLookupResult(undefined);
														field.onChange(
															toEnglishNum(event.target.value) ?? "",
														);
													}}
												/>
											</FormControl>
											<FormMessage />
										</FormItem>
									)}
								/>
							</div>

							{errors.root?.server && (
								<DestructiveAlert>
									<AlertDescription>
										{errors.root.server.message}
									</AlertDescription>
								</DestructiveAlert>
							)}

							{lookupResult && <TariffLookupResult result={lookupResult} />}

							<DialogFooter>
								<Button className="min-w-24" type="submit" variant="primary">
									<Spinner loading={isSubmitting}>
										{lookupOnly ? "استعلام" : "افزودن"}
									</Spinner>
								</Button>

								<Button
									type="button"
									variant="ghost"
									onClick={onClose.bind(null, undefined)}
								>
									بازگشت
								</Button>
							</DialogFooter>
						</fieldset>
					</form>
				</Form>
			</DialogContent>
		</Dialog>
	);
}

export default CustomsTariffNoAddDialog;
