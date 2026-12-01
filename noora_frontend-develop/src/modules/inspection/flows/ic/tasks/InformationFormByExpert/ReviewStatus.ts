import { getObjectEntries } from "@/utils/object/getObjectEntries";

export enum ReviewStatus {
  Forward = "forward",
  Cancel = "cancel",
}

export const reviewStatus: {
  [key in ReviewStatus]: string;
} = {
  [ReviewStatus.Forward]: "ادامه صدور IC",
  [ReviewStatus.Cancel]: "لغو",
};

export const reviewStatusOptions: {
  label: string;
  value: ReviewStatus;
}[] = getObjectEntries(reviewStatus).map(([key, title]) => {
  return { label: title, value: key };
});
