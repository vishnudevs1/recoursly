"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronRight, SearchX } from "lucide-react";
import { GradeBadge, UnverifiedBadge } from "@/components/grade-badge";
import { InstitutionAvatar } from "@/components/institution-avatar";
import { NativeSelect } from "@/components/native-select";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { SCORING } from "@/config/scoring";
import { countryName, formatDate, TYPE_LABELS } from "@/lib/labels";
import {
  filterAndSortRows,
  NO_FILTERS,
  type ScorecardFilters,
  type ScorecardRow,
  type Sort,
  type SortKey,
} from "@/lib/scorecard-filter";

const SORT_OPTIONS: { value: string; label: string; sort: Sort }[] = [
  { value: "score-desc", label: "Safest first", sort: { key: "score", descending: true } },
  { value: "score-asc", label: "Riskiest first", sort: { key: "score", descending: false } },
  { value: "name-asc", label: "Name A to Z", sort: { key: "name", descending: false } },
  { value: "name-desc", label: "Name Z to A", sort: { key: "name", descending: true } },
  { value: "verified-desc", label: "Recently verified", sort: { key: "verified", descending: true } },
  { value: "verified-asc", label: "Oldest verification", sort: { key: "verified", descending: false } },
];

function SortHeader({
  label,
  sortKey,
  sort,
  onToggle,
  className,
}: {
  label: string;
  sortKey: SortKey;
  sort: Sort;
  onToggle: (key: SortKey) => void;
  className?: string;
}) {
  const isActive = sort.key === sortKey;
  const Icon = !isActive ? ArrowUpDown : sort.descending ? ArrowDown : ArrowUp;
  return (
    <TableHead
      className={className}
      aria-sort={isActive ? (sort.descending ? "descending" : "ascending") : "none"}
    >
      <button
        type="button"
        onClick={() => onToggle(sortKey)}
        className="-ml-2 inline-flex items-center gap-1.5 rounded-md px-2 py-1 font-semibold hover:bg-muted"
      >
        {label}
        <Icon className={isActive ? "size-3.5" : "size-3.5 text-muted-foreground"} aria-hidden />
      </button>
    </TableHead>
  );
}

export function ScorecardTable({ rows }: { rows: ScorecardRow[] }) {
  const [filters, setFilters] = useState<ScorecardFilters>(NO_FILTERS);
  const [sort, setSort] = useState<Sort>(SORT_OPTIONS[0].sort);
  const { query, country, type, grade } = filters;

  function setFilter(key: keyof ScorecardFilters, value: string) {
    setFilters((current) => ({ ...current, [key]: value }));
  }

  const countries = useMemo(
    () =>
      [...new Set(rows.map((row) => row.country))]
        .map((code) => ({ code, name: countryName(code) }))
        .sort((a, b) => a.name.localeCompare(b.name)),
    [rows],
  );
  const types = useMemo(() => [...new Set(rows.map((row) => row.type))], [rows]);

  const visible = useMemo(() => filterAndSortRows(rows, filters, sort), [rows, filters, sort]);

  const filtersActive = query !== "" || country !== "all" || type !== "all" || grade !== "all";

  function clearFilters() {
    setFilters(NO_FILTERS);
  }

  function toggleSort(key: SortKey) {
    setSort((current) =>
      current.key === key
        ? { key, descending: !current.descending }
        : { key, descending: key !== "name" },
    );
  }

  const sortOptionValue = `${sort.key}-${sort.descending ? "desc" : "asc"}`;

  if (rows.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed bg-card p-8 text-center">
        <p className="font-heading text-lg font-bold">No institutions yet</p>
        <p className="mt-1 text-sm text-muted-foreground">
          The database is empty. Run the seed step from the README to load the starter list. Just
          did that? Wait a few seconds and reload this page.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-3 rounded-2xl border bg-card p-3 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_1fr]">
        <Input
          type="search"
          aria-label="Search by name"
          placeholder="Search by name"
          value={query}
          onChange={(event) => setFilter("query", event.target.value)}
          className="h-10 bg-card"
        />
        <NativeSelect
          aria-label="Filter by country"
          value={country}
          onChange={(event) => setFilter("country", event.target.value)}
        >
          <option value="all">All countries</option>
          {countries.map(({ code, name }) => (
            <option key={code} value={code}>
              {name}
            </option>
          ))}
        </NativeSelect>
        <NativeSelect
          aria-label="Filter by type"
          value={type}
          onChange={(event) => setFilter("type", event.target.value)}
        >
          <option value="all">All types</option>
          {types.map((value) => (
            <option key={value} value={value}>
              {TYPE_LABELS[value]}
            </option>
          ))}
        </NativeSelect>
        <NativeSelect
          aria-label="Filter by grade"
          value={grade}
          onChange={(event) => setFilter("grade", event.target.value)}
        >
          <option value="all">All grades</option>
          {SCORING.grades.map((g) => (
            <option key={g.grade} value={g.grade}>
              Grade {g.grade}
            </option>
          ))}
          <option value="unverified">Not yet verified</option>
        </NativeSelect>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground" aria-live="polite">
          Showing {visible.length} of {rows.length}
          {filtersActive && (
            <>
              {" · "}
              <button
                type="button"
                onClick={clearFilters}
                className="font-semibold text-foreground underline underline-offset-4"
              >
                Clear filters
              </button>
            </>
          )}
        </p>
        <div className="w-44 md:hidden">
          <NativeSelect
            aria-label="Sort by"
            value={sortOptionValue}
            onChange={(event) => {
              const option = SORT_OPTIONS.find((o) => o.value === event.target.value);
              if (option) setSort(option.sort);
            }}
          >
            {SORT_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </NativeSelect>
        </div>
      </div>

      {visible.length === 0 ? (
        <div className="rounded-2xl border border-dashed bg-card p-8 text-center">
          <SearchX className="mx-auto size-8 text-muted-foreground" aria-hidden />
          <p className="mt-3 font-heading text-lg font-bold">Nothing matches those filters</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Try a different name, country, type or grade.
          </p>
          <Button variant="outline" size="lg" className="mt-4" onClick={clearFilters}>
            Clear filters
          </Button>
        </div>
      ) : (
        <>
          <ul className="space-y-2 md:hidden">
            {visible.map((row) => (
              <li key={row.slug}>
                <Link
                  href={`/bank/${row.slug}`}
                  className="flex items-center gap-3 rounded-2xl border bg-card p-3 transition-colors active:bg-muted"
                >
                  <InstitutionAvatar name={row.name} logoUrl={row.logoUrl} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">{row.name}</span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {TYPE_LABELS[row.type]} · {countryName(row.country)}
                    </span>
                    <span className="mt-1 block text-xs text-muted-foreground">
                      {row.grade ? (
                        <>Verified {formatDate(row.lastVerifiedAt)}</>
                      ) : (
                        <UnverifiedBadge />
                      )}
                    </span>
                  </span>
                  {row.grade && (
                    <span className="font-mono text-sm text-muted-foreground">{row.score}</span>
                  )}
                  <GradeBadge grade={row.grade} />
                </Link>
              </li>
            ))}
          </ul>

          <div className="hidden overflow-hidden rounded-2xl border bg-card md:block">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <SortHeader
                    label="Institution"
                    sortKey="name"
                    sort={sort}
                    onToggle={toggleSort}
                    className="pl-6"
                  />
                  <TableHead>Type</TableHead>
                  <TableHead>Country</TableHead>
                  <SortHeader label="Grade" sortKey="score" sort={sort} onToggle={toggleSort} />
                  <SortHeader label="Last verified" sortKey="verified" sort={sort} onToggle={toggleSort} />
                  <TableHead className="w-10">
                    <span className="sr-only">Details</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {visible.map((row) => (
                  <TableRow key={row.slug}>
                    <TableCell className="py-3 pl-4">
                      <Link
                        href={`/bank/${row.slug}`}
                        className="flex items-center gap-3 font-semibold hover:underline hover:underline-offset-4"
                      >
                        <InstitutionAvatar name={row.name} logoUrl={row.logoUrl} />
                        {row.name}
                      </Link>
                    </TableCell>
                    <TableCell className="text-muted-foreground">{TYPE_LABELS[row.type]}</TableCell>
                    <TableCell className="text-muted-foreground">
                      {countryName(row.country)}
                    </TableCell>
                    <TableCell>
                      {row.grade ? (
                        <span className="flex items-center gap-2.5">
                          <GradeBadge grade={row.grade} size="sm" />
                          <span className="font-mono text-sm text-muted-foreground">
                            {row.score}/100
                          </span>
                        </span>
                      ) : (
                        <UnverifiedBadge />
                      )}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {formatDate(row.lastVerifiedAt)}
                    </TableCell>
                    <TableCell className="pr-4">
                      <Link
                        href={`/bank/${row.slug}`}
                        aria-label={`View ${row.name}`}
                        className="grid size-8 place-items-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground"
                      >
                        <ChevronRight className="size-4" aria-hidden />
                      </Link>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </>
      )}
    </div>
  );
}
