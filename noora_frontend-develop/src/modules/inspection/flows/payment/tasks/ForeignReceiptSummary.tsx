import { getCurrencyLabel } from "@/enums/Currency";
import { ids } from "../models/Ids";

export function ForeignReceiptSummary({ data }: { data: Record<string, unknown> }) {
  const receiptNo = String(data[ids.receiptNo] ?? "").trim();
  const format = (value: unknown) =>
    Number(value).toLocaleString("en-US", { maximumFractionDigits: 6 });
  return (
    <div className="col-span-full flex flex-wrap gap-6 text-sm">
      <span>
        مبلغ ارزی {format(data[ids.foreignAmount])}{" "}
        {getCurrencyLabel(data[ids.paymentCurrency])}
      </span>
      <span>نرخ تبدیل هر واحد {format(data[ids.exchangeRate])} ریال</span>
      <span>معادل ریالی {format(data[ids.paymentAmount])} ریال</span>
      {receiptNo && <span>شماره رسید {receiptNo}</span>}
    </div>
  );
}
