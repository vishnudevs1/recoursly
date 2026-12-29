"use client";

import { useId, useMemo, useState, type KeyboardEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";
import { countryName, TYPE_LABELS } from "@/lib/labels";
import type { InstitutionType } from "@/lib/types";
import { cn } from "@/lib/utils";

export type SearchItem = { slug: string; name: string; type: InstitutionType; country: string };

const MAX_RESULTS = 6;

/** "Find your bank or card" box with instant suggestions. */
export function BankSearch({ items }: { items: SearchItem[] }) {
  const router = useRouter();
  const listId = useId();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return items
      .filter((item) => item.name.toLowerCase().includes(q))
      .sort(
        (a, b) =>
          Number(b.name.toLowerCase().startsWith(q)) - Number(a.name.toLowerCase().startsWith(q)),
      )
      .slice(0, MAX_RESULTS);
  }, [items, query]);

  const showList = open && query.trim().length > 0;

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setOpen(true);
      setActive((i) => (results.length ? (i + 1) % results.length : 0));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActive((i) => (results.length ? (i - 1 + results.length) % results.length : 0));
    } else if (event.key === "Enter") {
      event.preventDefault();
      const target = results[active] ?? results[0];
      router.push(target ? `/bank/${target.slug}` : "/scorecard");
    } else if (event.key === "Escape") {
      setOpen(false);
    }
  }

  return (
    <div className="relative">
      <label htmlFor={`${listId}-input`} className="sr-only">
        Find your bank or card
      </label>
      <Search
        className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-muted-foreground"
        aria-hidden
      />
      <input
        id={`${listId}-input`}
        type="search"
        role="combobox"
        aria-expanded={showList}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={showList && results[active] ? `${listId}-${active}` : undefined}
        autoComplete="off"
        placeholder="Find your bank or card"
        value={query}
        onChange={(event) => {
          setQuery(event.target.value);
          setActive(0);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={onKeyDown}
        className="h-14 w-full rounded-2xl border-2 border-transparent bg-white pr-4 pl-12 text-base text-ink shadow-lg outline-none placeholder:text-muted-foreground focus-visible:border-brand [&::-webkit-search-cancel-button]:hidden"
      />
      {showList && (
        <ul
          id={listId}
          role="listbox"
          aria-label="Matching institutions"
          className="absolute inset-x-0 top-full z-30 mt-2 overflow-hidden rounded-2xl border bg-popover p-1.5 text-popover-foreground shadow-xl"
        >
          {results.map((item, index) => (
            <li key={item.slug} id={`${listId}-${index}`} role="option" aria-selected={index === active}>
              <Link
                href={`/bank/${item.slug}`}
                onMouseDown={(event) => event.preventDefault()}
                onMouseEnter={() => setActive(index)}
                className={cn(
                  "flex items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-sm",
                  index === active && "bg-muted",
                )}
              >
                <span className="font-semibold">{item.name}</span>
                <span className="text-xs text-muted-foreground">
                  {TYPE_LABELS[item.type]} · {countryName(item.country)}
                </span>
              </Link>
            </li>
          ))}
          {results.length === 0 && (
            <li className="px-3 py-3 text-sm text-muted-foreground">
              We don&apos;t track that one yet.{" "}
              <Link
                href="/scorecard"
                onMouseDown={(event) => event.preventDefault()}
                className="font-semibold text-foreground underline underline-offset-4"
              >
                Browse the full scorecard
              </Link>
            </li>
          )}
        </ul>
      )}
    </div>
  );
}
