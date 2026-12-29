import type { CoverageLevel, InstitutionType } from "@/lib/types";

export const TYPE_LABELS: Record<InstitutionType, string> = {
  bank: "Bank",
  card_network: "Card network",
  card: "Card",
  wallet: "Wallet",
  bnpl: "Buy now, pay later",
};

export const COVERAGE_LABELS: Record<CoverageLevel, string> = {
  yes: "Covered",
  partial: "Partly covered",
  no: "Not covered",
  unclear: "Unclear",
};

export const UNCLEAR_ADVICE = "Unclear, check with your bank.";

const regionNames = new Intl.DisplayNames(["en"], { type: "region" });

export function countryName(code: string): string {
  try {
    return regionNames.of(code) ?? code;
  } catch {
    return code;
  }
}

const dateFormat = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

export function formatDate(iso: string | null): string {
  if (!iso) return "—";
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? "—" : dateFormat.format(date);
}
