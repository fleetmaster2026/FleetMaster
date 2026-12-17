import { useMemo, useState } from "react";

const BLANK = "(Blanks)";

const normalize = (value: unknown): string => {
  const str = value === null || value === undefined ? "" : String(value).trim();
  return str === "" ? BLANK : str;
};

export type SortDir = "asc" | "desc";

// Compare two raw cell values the way Excel does: blanks always last,
// dd-mm-yyyy / dd/mm/yyyy dates as dates, numbers as numbers, text A-Z.
const sortKey = (value: unknown): { kind: number; n: number; s: string } => {
  const str = value === null || value === undefined ? "" : String(value).trim();
  if (str === "") return { kind: 3, n: 0, s: "" };

  const dmy = str.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/);
  if (dmy) {
    return { kind: 0, n: Number(dmy[3]) * 10000 + Number(dmy[2]) * 100 + Number(dmy[1]), s: "" };
  }
  const iso = str.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) {
    return { kind: 0, n: Number(iso[1]) * 10000 + Number(iso[2]) * 100 + Number(iso[3]), s: "" };
  }
  const num = Number(str.replace(/,/g, ""));
  if (!Number.isNaN(num)) return { kind: 1, n: num, s: "" };
  return { kind: 2, n: 0, s: str };
};

const compareValues = (a: unknown, b: unknown, dir: SortDir): number => {
  const x = sortKey(a);
  const y = sortKey(b);
  // blanks stay at the bottom whichever way you sort
  if (x.kind === 3 || y.kind === 3) return x.kind === y.kind ? 0 : x.kind === 3 ? 1 : -1;
  let result: number;
  if (x.kind !== y.kind) result = x.kind - y.kind;
  else if (x.kind === 2)
    result = x.s.localeCompare(y.s, undefined, { numeric: true, sensitivity: "base" });
  else result = x.n - y.n;
  return dir === "asc" ? result : -result;
};

/**
 * Excel-style "click the funnel icon on a column header, tick the values you
 * want" filtering. One instance of this hook drives an entire table: it
 * tracks which values are checked per column, and `applyFilters` narrows a
 * row list down to only the rows that match every active column filter.
 *
 * Unique value lists are computed from the *unfiltered* dataset (not
 * cascading against other active filters) - simpler to reason about, and
 * avoids a column's option list shrinking out from under the user while
 * they're mid-selection.
 */
export function useColumnFilters<T extends object>(rows: T[]) {
  // key -> set of checked raw values (BLANK stands in for empty/null).
  // A key with no entry here means "no filter applied, show everything".
  const [filters, setFilters] = useState<Record<string, Set<string>>>({});

  // One column at a time can be sorted (like Excel's header sort).
  const [sort, setSort] = useState<{ key: string; dir: SortDir } | null>(null);

  const getSort = (key: string): SortDir | null =>
    sort && sort.key === key ? sort.dir : null;

  const setColumnSort = (key: string, dir: SortDir | null) =>
    setSort(dir ? { key, dir } : null);

  const getUniqueValues = (key: string): string[] => {
    const set = new Set<string>();
    for (const row of rows) {
      set.add(normalize((row as Record<string, unknown>)[key]));
    }
    return Array.from(set).sort((a, b) =>
      a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" })
    );
  };

  const setColumnFilter = (key: string, values: Set<string> | null) => {
    setFilters((prev) => {
      const next = { ...prev };
      if (!values) {
        delete next[key];
      } else {
        next[key] = values;
      }
      return next;
    });
  };

  const clearColumnFilter = (key: string) => setColumnFilter(key, null);

  const clearAllFilters = () => {
    setFilters({});
    setSort(null);
  };

  const isColumnFiltered = (key: string) => Boolean(filters[key]);

  const activeFilterCount = Object.keys(filters).length;

  const applyFilters = useMemo(() => {
    const entries = Object.entries(filters);
    if (entries.length === 0 && !sort) return (data: T[]) => data;

    return (data: T[]) => {
      const filtered =
        entries.length === 0
          ? data
          : data.filter((row) =>
              entries.every(([key, allowed]) =>
                allowed.has(normalize((row as Record<string, unknown>)[key]))
              )
            );
      if (!sort) return filtered;
      // copy first so the original order is never changed; Array.sort is stable
      return [...filtered].sort((r1, r2) =>
        compareValues(
          (r1 as Record<string, unknown>)[sort.key],
          (r2 as Record<string, unknown>)[sort.key],
          sort.dir
        )
      );
    };
  }, [filters, sort]);

  return {
    filters,
    getUniqueValues,
    getSort,
    setColumnSort,
    setColumnFilter,
    clearColumnFilter,
    clearAllFilters,
    isColumnFiltered,
    activeFilterCount,
    applyFilters,
    BLANK,
  };
}
