import Docxtemplater from "docxtemplater";
import { saveAs } from "file-saver";
import PizZip from "pizzip";
import { toast } from "sonner";

import apiClient from "@/api/client";

interface DocxGenerator {
  docxPath: string;
  data: object;
  outPutFileName: string;
  instanceId?: string;
  withCompanySeal?: boolean;
}

async function docxGenerator({
  docxPath,
  data,
  outPutFileName,
  instanceId,
  withCompanySeal = false,
}: DocxGenerator) {
  try {
    if (instanceId) {
      await apiClient.get({
        url: `/process-instances/${instanceId}/tariff-coverage`,
      });
    }
    const template = await fetch(docxPath, { cache: "no-store" });
    if (!template.ok) throw new Error("دریافت قالب Word انجام نشد.");
    const doc = new Docxtemplater(new PizZip(await template.arrayBuffer()), {
      paragraphLoop: true,
      linebreaks: true,
    });
    doc.render({ ...data, WithCompanySeal: withCompanySeal });
    const output = doc.getZip().generate({
      type: "blob",
      mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      compression: "DEFLATE",
    });
    saveAs(output, `${outPutFileName}.docx`);
  } catch (error) {
    const message = error && typeof error === "object" && "message" in error
      ? error.message
      : undefined;
    toast.error(typeof message === "string" ? message : "ایجاد فایل Word انجام نشد.");
  }
}

export default docxGenerator;
