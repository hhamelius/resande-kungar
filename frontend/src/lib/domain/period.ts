import type { Ruler } from "../api/client";

/** A period of whole years, both inclusive. */
export interface YearPeriod {
  fromYear: number;
  toYear: number;
}

/**
 * The period to show when some rulers are chosen: their reigns with a year's margin on each
 * side, within the years the data covers. All rulers give the whole period, and an unknown
 * start or end of any chosen reign leaves that side open.
 */
export function periodForRulers(rulers: Ruler[], rulerIds: ReadonlySet<string>, whole: YearPeriod): YearPeriod {
  const chosen = rulers.filter((ruler) => rulerIds.has(ruler.id));
  if (chosen.length === 0 || chosen.length === rulers.length) return whole;
  // A ruler whose reign start (or end) is unknown could have charters anywhere on that side,
  // so the period is then open to the start (or end) of the data rather than guessed.
  const starts = chosen.map((ruler) => ruler.reignStart);
  const ends = chosen.map((ruler) => ruler.reignEnd);
  const knownStarts = starts.filter((year): year is number => year != null);
  const knownEnds = ends.filter((year): year is number => year != null);
  const period = {
    fromYear: knownStarts.length === starts.length ? Math.max(whole.fromYear, Math.min(...knownStarts) - 1) : whole.fromYear,
    toYear: knownEnds.length === ends.length ? Math.min(whole.toYear, Math.max(...knownEnds) + 1) : whole.toYear,
  };
  // Reigns that lie wholly outside the years of the data leave no period, so the whole one is shown.
  return period.fromYear <= period.toYear ? period : whole;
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
