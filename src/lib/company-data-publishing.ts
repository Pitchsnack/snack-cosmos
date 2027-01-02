export type PublishDataState =
  | "missing"
  | "extracting"
  | "extracted"
  | "failed"
  | "stored"
  | "non_thai"
  | "individual";
export const thaiCompanyNumber = (value: string | null | undefined) => {
  const number = String(value ?? "").replace(/\D/g, "");
  return /^\d{13}$/.test(number) ? number : null;
};
export function validCompanyNumber(value: string) {
  if (!/^\d{13}$/.test(value)) return false;
  const sum = [...value.slice(0, 12)].reduce((n, digit, i) => n + Number(digit) * (13 - i), 0);
  return (11 - (sum % 11)) % 10 === Number(value[12]);
}
export function publishDataState(input: {
  individual?: boolean;
  reg?: string | null;
  stored: boolean;
  running?: boolean;
  error?: string | null;
  justExtracted?: boolean;
}): PublishDataState {
  if (input.individual) return "individual";
  if (!thaiCompanyNumber(input.reg)) return "non_thai";
  if (input.running) return "extracting";
  if (input.error) return "failed";
  if (input.stored) return input.justExtracted ? "extracted" : "stored";
  return "missing";
}
export const registerFailureText = (reason: string) =>
  reason.replace(/\bDBD\b|กรมพัฒนาธุรกิจการค้า/g, "the company register");
export function publishDataNotice(
  state: PublishDataState,
  advisor = false,
  reason = "",
  unavailable: string[] = [],
) {
  switch (state) {
    case "stored":
      return null;
    case "missing":
      return {
        tone: "amber",
        title: "Company data hasn't been extracted",
        text: advisor
          ? "Its registration details can't be checked until it is."
          : "No reports can be made for this company until it is.",
      };
    case "extracting":
      return {
        tone: "amber",
        title: "Extracting the company data",
        text: "This can take a few minutes. You can close this pop-up. It opens again on this review when it's done.",
      };
    case "failed":
      reason = registerFailureText(reason);
      return {
        tone: "amber",
        title: "The company data couldn't be extracted",
        text: `${reason} ${advisor ? "Its registration details can't be checked" : "No reports can be made for this company"} until the data is extracted or entered by hand.`.trim(),
      };
    case "extracted":
      return {
        tone: "green",
        title: "✓ Company data extracted",
        text: advisor
          ? "The data is stored. You can publish now."
          : unavailable.length
            ? `The data is stored. These reports can't be made: ${unavailable.join(", ")}. You can publish now.`
            : "The data is stored and the reports are made. You can publish now.",
      };
    case "individual":
      return {
        tone: "amber",
        title: "This is an individual, not a company",
        text: "There is no company registration number, so no reports can be made.",
      };
    case "non_thai":
      return {
        tone: "amber",
        title: "This is not a Thai company",
        text: advisor
          ? "It has no Thai registration number, so its details can't be checked with the register."
          : "It has no Thai registration number, so no reports can be made for it.",
      };
  }
}
export function mayPublishWithoutStoredData(
  reg: string | null,
  stored: boolean,
  bypass: boolean,
  individual = false,
) {
  return individual || !thaiCompanyNumber(reg) || stored || bypass;
}
