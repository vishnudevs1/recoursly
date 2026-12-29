import { describe, expect, it } from "vitest";
import { filterAndSortRows, NO_FILTERS, type ScorecardRow } from "@/lib/scorecard-filter";

function row(overrides: Partial<ScorecardRow> & Pick<ScorecardRow, "name">): ScorecardRow {
  return {
    slug: overrides.name.toLowerCase().replaceAll(" ", "-"),
    type: "bank",
    country: "US",
    logoUrl: null,
    grade: null,
    score: null,
    lastVerifiedAt: null,
    ...overrides,
  };
}

const rows: ScorecardRow[] = [
  row({ name: "Zed Bank" }),
  row({ name: "Mid Card", type: "card", grade: "C", score: 58, lastVerifiedAt: "2026-12-01T00:00:00Z" }),
  row({ name: "Alpha Pay", type: "wallet", country: "IN" }),
  row({ name: "Top Bank", country: "GB", grade: "A", score: 92, lastVerifiedAt: "2026-11-01T00:00:00Z" }),
  row({ name: "Low Bank", grade: "F", score: 12, lastVerifiedAt: "2026-12-20T00:00:00Z" }),
];

const names = (result: ScorecardRow[]) => result.map((r) => r.name);

describe("filterAndSortRows", () => {
  it("puts the safest first and unverified institutions last, in name order", () => {
    const result = filterAndSortRows(rows, NO_FILTERS, { key: "score", descending: true });
    expect(names(result)).toEqual(["Top Bank", "Mid Card", "Low Bank", "Alpha Pay", "Zed Bank"]);
  });

  it("keeps unverified institutions last when sorting riskiest first", () => {
    const result = filterAndSortRows(rows, NO_FILTERS, { key: "score", descending: false });
    expect(names(result)).toEqual(["Low Bank", "Mid Card", "Top Bank", "Alpha Pay", "Zed Bank"]);
  });

  it("sorts by most recently verified", () => {
    const result = filterAndSortRows(rows, NO_FILTERS, { key: "verified", descending: true });
    expect(names(result).slice(0, 3)).toEqual(["Low Bank", "Mid Card", "Top Bank"]);
  });

  it("sorts by name in both directions", () => {
    const ascending = filterAndSortRows(rows, NO_FILTERS, { key: "name", descending: false });
    expect(names(ascending)).toEqual(["Alpha Pay", "Low Bank", "Mid Card", "Top Bank", "Zed Bank"]);
    const descending = filterAndSortRows(rows, NO_FILTERS, { key: "name", descending: true });
    expect(names(descending)).toEqual(["Zed Bank", "Top Bank", "Mid Card", "Low Bank", "Alpha Pay"]);
  });

  it("filters by country, type and grade together", () => {
    const sort = { key: "name", descending: false } as const;
    expect(names(filterAndSortRows(rows, { ...NO_FILTERS, country: "IN" }, sort))).toEqual(["Alpha Pay"]);
    expect(names(filterAndSortRows(rows, { ...NO_FILTERS, type: "card" }, sort))).toEqual(["Mid Card"]);
    expect(names(filterAndSortRows(rows, { ...NO_FILTERS, grade: "A" }, sort))).toEqual(["Top Bank"]);
    expect(filterAndSortRows(rows, { ...NO_FILTERS, country: "IN", grade: "A" }, sort)).toEqual([]);
  });

  it("can show only institutions that are not yet verified", () => {
    const result = filterAndSortRows(rows, { ...NO_FILTERS, grade: "unverified" }, { key: "score", descending: true });
    expect(names(result)).toEqual(["Alpha Pay", "Zed Bank"]);
  });

  it("searches by name without caring about case or extra spaces", () => {
    const result = filterAndSortRows(rows, { ...NO_FILTERS, query: "  BANK " }, { key: "name", descending: false });
    expect(names(result)).toEqual(["Low Bank", "Top Bank", "Zed Bank"]);
  });

  it("does not change the original list", () => {
    const before = names(rows);
    filterAndSortRows(rows, NO_FILTERS, { key: "name", descending: false });
    expect(names(rows)).toEqual(before);
  });
});
