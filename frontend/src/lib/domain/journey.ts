import { DAYS, displayMidpoint } from "./dates";
import { placeDisplayCertainty } from "./placeCertainty";
import { hasLocation, type LocatedCharter, type LocatedPlace, type PlacedCharter } from "./selection";

/** Day-dated charters from the same place this close in time count as one visit. */
export const SAME_VISIT_MAX_GAP_DAYS = 14;

/**
 * One stay at a place: consecutive charters from the same place in display order.
 * Only charters dated to the day are joined, so that a charter dated to a month or a year
 * never makes a stay look longer or more exact than the sources say.
 */
export interface Visit {
  rulerId: string;
  place: LocatedPlace;
  charters: LocatedCharter[];
  /** Display midpoint of the first and last charter. For ordering and animation only. */
  startTime: number;
  endTime: number;
}

/** A leg of the route between two consecutive charters at different places. */
export interface RouteSegment {
  rulerId: string;
  from: LocatedCharter;
  to: LocatedCharter;
  /** Drawn dashed: a date that is not a day, or a place that is not firm (see placeCertainty.ts). */
  uncertain: boolean;
}

/** The ruler's charters that have a display point, ordered by display midpoint. */
export function orderedLocatedCharters(items: PlacedCharter[], rulerId: string): LocatedCharter[] {
  return items
    .filter(hasLocation)
    .filter((item) => item.charter.issuers.includes(rulerId))
    .sort((a, b) => displayMidpoint(a.charter.date) - displayMidpoint(b.charter.date));
}

function belongsToVisit(visit: Visit, item: LocatedCharter, time: number): boolean {
  const last = visit.charters[visit.charters.length - 1]!;
  return (
    visit.place.id === item.place.id &&
    last.charter.date.precision === "day" &&
    item.charter.date.precision === "day" &&
    time - visit.endTime <= DAYS(SAME_VISIT_MAX_GAP_DAYS)
  );
}

export function visits(items: PlacedCharter[], rulerId: string): Visit[] {
  const result: Visit[] = [];
  for (const item of orderedLocatedCharters(items, rulerId)) {
    const time = displayMidpoint(item.charter.date);
    const previous = result[result.length - 1];
    if (previous && belongsToVisit(previous, item, time)) {
      previous.charters.push(item);
      previous.endTime = time;
    } else {
      result.push({ rulerId, place: item.place, charters: [item], startTime: time, endTime: time });
    }
  }
  return result;
}

/** A leg is drawn dashed unless both ends are dated to the day at a firm place (Henrik 2026-12-15). */
function isLegUncertain(item: PlacedCharter): boolean {
  return item.charter.date.precision !== "day" || placeDisplayCertainty(item.charter, item.place) !== "firm";
}

export function routeSegments(items: PlacedCharter[], rulerId: string): RouteSegment[] {
  const ordered = orderedLocatedCharters(items, rulerId);
  const segments: RouteSegment[] = [];
  for (let index = 1; index < ordered.length; index++) {
    const from = ordered[index - 1]!;
    const to = ordered[index]!;
    if (from.place.id === to.place.id) continue;
    segments.push({ rulerId, from, to, uncertain: isLegUncertain(from) || isLegUncertain(to) });
  }
  return segments;
}

/** How long a visit is shown when the journey is played: a fixed time, longer for a long stay. */
export const VISIT_BASE_MS = 900;
export const VISIT_MS_PER_DAY_OF_STAY = 15;
export const VISIT_MAX_MS = 3000;

export function visitDurationMs(visit: Visit): number {
  const stayDays = (visit.endTime - visit.startTime) / DAYS(1);
  return Math.min(VISIT_MAX_MS, VISIT_BASE_MS + stayDays * VISIT_MS_PER_DAY_OF_STAY);
}

/** The visits of several rulers in one sequence, by display midpoint. */
export function combinedVisits(items: PlacedCharter[], rulerIds: readonly string[]): Visit[] {
  return rulerIds.flatMap((rulerId) => visits(items, rulerId)).sort((a, b) => a.startTime - b.startTime);
}
