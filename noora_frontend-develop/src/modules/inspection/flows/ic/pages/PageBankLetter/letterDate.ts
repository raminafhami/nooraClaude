export function letterDate(value?: string) {
  return (
    value ||
    new Date().toLocaleDateString("fa-IR-u-nu-latn", {
      timeZone: "Asia/Tehran",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    })
  );
}
