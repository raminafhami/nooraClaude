import { getInstanceById } from "@/felo/instances/services/getInstanceById";
import { validateTariffCodesValue } from "@/inspection/dispatcher-category/utils/tariffCode";
import type { Goods } from "@/inspection/flows/bank-coi/models/Goods";
import {
  hasGoodsText,
  hasStandardNumber,
  positiveQuantity,
  validateBillDate,
} from "./inspectionValidation";

// Check older files still awaiting approval before consuming an issuance counter.
export async function validateBeforeIssuance(instanceId: string, bank: boolean) {
  const keys = ["BillOfLadingDate", "ProformaDate"];
  if (bank) keys.push("Goods");
  const { parameters } = await getInstanceById(instanceId, keys);
  const message = validateBillDate(
    parameters?.BillOfLadingDate,
    parameters?.ProformaDate,
  );
  if (message !== true) throw new Error(message + " پرونده را برای اصلاح ارجاع دهید.");
  if (!bank) return;
  const rows: Goods = parameters?.Goods;
  if (!Array.isArray(rows) || !rows.length)
    throw new Error("پرونده را برای ثبت ردیف کالا به کارشناس بازگردانید.");
  const invalid = rows.findIndex(
    (row) =>
      !positiveQuantity(row?.qty) ||
      !hasGoodsText(row?.description) ||
      !hasGoodsText(row?.packingOrUnit) ||
      !hasStandardNumber(row?.document) ||
      typeof row?.customTariffNoOrHsCode !== "string" ||
      validateTariffCodesValue(row.customTariffNoOrHsCode, { required: true }) !== true,
  );
  if (invalid >= 0)
    throw new Error(
      "اطلاعات ردیف " +
        (invalid + 1) +
        " کالا ناقص است. پرونده را برای اصلاح ارجاع دهید.",
    );
}
