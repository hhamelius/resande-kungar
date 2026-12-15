import type { Ruler } from "../api/client";

/** A period of whole years, both inclusive. */
export interface YearPeriod {
  fromYear: number;
  toYear: number;
}

/**
 * The period to show when some rulers are chosen: their reigns with a year's margin on each
 * side, within the years the data covers. All rulers, or rulers without known reigns, give the
 * whole period.
 */
export function periodForRulers(rulers: Ruler[], rulerIds: ReadonlySet<string>, whole: YearPeriod): YearPeriod {
  const chosen = rulers.filter((ruler) => rulerIds.has(ruler.id));
  if (chosen.length === 0 || chosen.length === rulers.length) return whole;
  const starts = chosen.flatMap((ruler) => (ruler.reignStart != null ? [ruler.reignStart] : []));
  const ends = chosen.flatMap((ruler) => (ruler.reignEnd != null ? [ruler.reignEnd] : []));
  return {
    fromYear: starts.length > 0 ? Math.max(whole.fromYear, Math.min(...starts) - 1) : whole.fromYear,
    toYear: ends.length > 0 ? Math.min(whole.toYear, Math.max(...ends) + 1) : whole.toYear,
  };
}

/**
 * The period between two slider handles. The handles mark year boundaries (the start of a year),
 * in either order, and the period always covers at least one year.
 */
export function periodBetweenHandles(first: number, second: number, whole: YearPeriod): YearPeriod {
  let start = Math.min(first, second);
  let end = Math.max(first, second);
  if (start === end) {
    if (end <= whole.toYear) end += 1;
    else start -= 1;
  }
  return { fromYear: start, toYear: end - 1 };
}

export function formatPeriod(period: YearPeriod): string {
  return period.fromYear === period.toYear ? String(period.fromYear) : `${period.fromYear}–${period.toYear}`;
}
