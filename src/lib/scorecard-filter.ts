import type { Grade } from "@/lib/scoring";
import type { InstitutionType } from "@/lib/types";

export type ScorecardRow = {
  slug: string;
  name: string;
  type: InstitutionType;
  country: string;
  logoUrl: string | null;
  grade: Grade | null;
  score: number | null;
  lastVerifiedAt: string | null;
};

export type SortKey = "score" | "name" | "verified";
export type Sort = { key: SortKey; descending: boolean };

export type ScorecardFilters = {
  query: string;
  /** A country code, or "all". */
  country: string;
  /** An institution type, or "all". */
  type: string;
  /** A grade letter, "unverified", or "all". */
  grade: string;
};

export const NO_FILTERS: ScorecardFilters = { query: "", country: "all", type: "all", grade: "all" };

function sortValue(row: ScorecardRow, key: Exclude<SortKey, "name">): number | null {
  if (key === "score") return row.score;
  return row.lastVerifiedAt ? Date.parse(row.lastVerifiedAt) : null;
}

function compareRows(a: ScorecardRow, b: ScorecardRow, { key, descending }: Sort): number {
  const direction = descending ? -1 : 1;
  if (key === "name") return direction * a.name.localeCompare(b.name);
  const av = sortValue(a, key);
  const bv = sortValue(b, key);
  // Unverified rows have no score or date: they always go last, in name order.
  if (av === null || bv === null) {
    if (av === bv) return a.name.localeCompare(b.name);
    return av === null ? 1 : -1;
  }
  return direction * (av - bv) || a.name.localeCompare(b.name);
}

export function filterAndSortRows(
  rows: ScorecardRow[],
  filters: ScorecardFilters,
  sort: Sort,
): ScorecardRow[] {
  const query = filters.query.trim().toLowerCase();
  return rows
    .filter((row) => !query || row.name.toLowerCase().includes(query))
    .filter((row) => filters.country === "all" || row.country === filters.country)
    .filter((row) => filters.type === "all" || row.type === filters.type)
    .filter((row) => {
      if (filters.grade === "all") return true;
      if (filters.grade === "unverified") return row.grade === null;
      return row.grade === filters.grade;
    })
    .sort((a, b) => compareRows(a, b, sort));
}
