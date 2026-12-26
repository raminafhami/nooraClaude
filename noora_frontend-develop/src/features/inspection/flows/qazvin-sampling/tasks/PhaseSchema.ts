import { z } from "zod";

import { tariffCodeItemSchema } from "@/inspection/dispatcher-category/utils/tariffCode";

import { QazvinIds } from "../data/Ids";

const sealEntry = z.object({
	sealType: z.string().optional(),
	sealProductId: z.string(),
	seal: z.string(),
});

const goodsRow = z.object({
	description: z.string(),
	specs: z.string(),
	weight: z.string(),
	sample: z.string(),
	marking: z.string(),
	packageCount: z.string(),
	packageType: z.string(),
});

export const schema = z.object({
	[QazvinIds.seals]: z.array(sealEntry),
	[QazvinIds.goodsRows]: z.array(goodsRow),
	[QazvinIds.caseType]: z.string().optional(),
	[QazvinIds.branchId]: z.string().optional(),
	[QazvinIds.buyerId]: z.string(),
	[QazvinIds.buyerName]: z.string(),
	[QazvinIds.buyerAddress]: z.string(),
	[QazvinIds.buyerNationalId]: z.string(),
	[QazvinIds.buyerEconomicCode]: z.string().optional(),
	[QazvinIds.shipmentType]: z.string(),
	[QazvinIds.formCode]: z.string().optional(), // Previous workflow definitions and drafts
	[QazvinIds.formNo]: z.string(),
	[QazvinIds.formDate]: z.string(),
	[QazvinIds.coordinatorName]: z.string(),
	[QazvinIds.customsLetterNo]: z.string(),
	[QazvinIds.customsLetterDate]: z.string(),
	[QazvinIds.samplingTime]: z.string(),
	[QazvinIds.samplingCustoms]: z.string(),
	[QazvinIds.samplingPlace]: z.string(),
	[QazvinIds.samplingPlaceDetail]: z.string(),
	[QazvinIds.declarationNo]: z.string(),
	[QazvinIds.customsTariffNos]: z.array(tariffCodeItemSchema).optional(),
	[QazvinIds.declarationDate]: z.string(),
	[QazvinIds.warehouseReceiptNo]: z.string(),
	[QazvinIds.warehouseReceiptDate]: z.string(),
	[QazvinIds.labReferralNo]: z.string().optional(),
	[QazvinIds.labName]: z.string().optional(),
	[QazvinIds.goodsDescription]: z.string(),
	[QazvinIds.physicalSpecs]: z.string(),
	[QazvinIds.grossWeight]: z.string(),
	[QazvinIds.sampleQuantity]: z.string(),
	[QazvinIds.serviceType]: z.string(),
	[QazvinIds.serviceTitle]: z.string(),
	[QazvinIds.servicePrice]: z.string(),
	[QazvinIds.sealType]: z.string(),
	[QazvinIds.sealProductId]: z.string(),
	[QazvinIds.sealNumber]: z.string(),
	[QazvinIds.marking]: z.string(),
	[QazvinIds.packageCount]: z.string(),
	[QazvinIds.packageType]: z.string(),
	[QazvinIds.samplerId]: z.string(),
	[QazvinIds.samplerName]: z.string(),
	[QazvinIds.inspectorPersonnelNo]: z.string().optional(),
	[QazvinIds.photoStatus]: z.string(),
	[QazvinIds.minPhotos]: z.string(),
	[QazvinIds.noPhotoReason]: z.string(),
	[QazvinIds.nonConformityStatus]: z.string(),
	[QazvinIds.nonConformityDescription]: z.string(),
	[QazvinIds.finalResult]: z.string(),
	[QazvinIds.productOwnerName]: z.string(),
	[QazvinIds.customsEvaluatorName]: z.string(),
	[QazvinIds.customsEvaluatorComment]: z.string(),
	[QazvinIds.warehouseKeeperName]: z.string(),
	[QazvinIds.warehouseKeeperComment]: z.string(),
});
