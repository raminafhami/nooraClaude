export function certificateFilename(caseNo: string, processKey: string, draft = false) {
  const types: Record<string, string> = {
    Inspection_Case_IC: "IC",
    Inspection_Case_Bank_COI: "COI",
    Inspection_Case_COI: "COI",
    Inspection_Case_LC: "LC",
    Inspection_Case_SC: "SC",
  };
  return [caseNo, types[processKey] ?? "Certificate", draft ? "Draft" : ""]
    .filter(Boolean)
    .join(" ");
}
