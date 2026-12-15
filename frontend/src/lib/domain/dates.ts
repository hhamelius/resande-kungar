import type { DateRange } from "../api/client";

const DAY_MS = 86_400_000;
const AVERAGE_YEAR_MS = 365.2425 * DAY_MS;

/** Milliseconds since 1970 for an ISO date (yyyy-mm-dd), read as UTC. */
export function dateToTime(isoDate: string): number {
  return Date.parse(isoDate + "T00:00:00Z");
}

/**
 * Midpoint of a date range, for display only: ordering an itinerary or placing a tick on the
 * time strip. It is never stored or shown as a date.
 */
export function displayMidpoint(date: DateRange): number {
  return (dateToTime(date.from) + dateToTime(date.to)) / 2;
}

export function yearOf(isoDate: string): number {
  return Number(isoDate.slice(0, 4));
}

/** A time as a fractional year, for linear time axes. */
export function timeToFractionalYear(time: number): number {
  return 1970 + time / AVERAGE_YEAR_MS;
}

export const DAYS = (count: number): number => count * DAY_MS;

/** The date as precise as the source gives it, and no more. */
export function formatDateRange(date: DateRange): string {
  switch (date.precision) {
    case "day":
      return date.from;
    case "month":
      return date.from.slice(0, 7);
    case "year":
      return date.from.slice(0, 4);
    case "range":
      return `${date.from} – ${date.to}`;
  }
}
