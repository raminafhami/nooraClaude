"use client";

import { PageBankLetter } from "@/inspection/flows/ic/pages/PageBankLetter/PageBankLetter";

import { BankLetterEditForm } from "./BankLetterEditForm";

export function BankLetterPage() {
	return <PageBankLetter editor={<BankLetterEditForm />} />;
}
