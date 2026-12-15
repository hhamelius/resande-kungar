import type { Place } from "../api/client";
import { DAYS, displayMidpoint } from "./dates";
import { isPlaceUncertain } from "./placeCertainty";
import { hasLocation, type PlacedCharter } from "./selection";

/** Charters from the same place this close in time count as one visit. */
export const SAME_VISIT_MAX_GAP_DAYS = 60;

/** One stay at a place: consecutive charters from the same place in display order. */
export interface Visit {
  rulerId: string;
  place: Place;
  charters: PlacedCharter[];
  /** Display midpoint of the first and last charter. For ordering and animation only. */
  startTime: number;
  endTime: number;
}

/** A leg of the route between two consecutive charters at different places. */
export interface RouteSegment {
  rulerId: string;
  from: PlacedCharter;
  to: PlacedCharter;
  /** Drawn dashed: a date that is not a day, an uncertain place or a place known only to its hundred. */
  uncertain: boolean;
}

/** The ruler's charters that have a display point, ordered by display midpoint. */
export function orderedLocatedCharters(items: PlacedCharter[], rulerId: string): PlacedCharter[] {
  return items
    .filter((item) => item.charter.issuers.includes(rulerId) && hasLocation(item))
    .sort((a, b) => displayMidpoint(a.charter.date) - displayMidpoint(b.charter.date));
}

export function visits(items: PlacedCharter[], rulerId: string): Visit[] {
  const result: Visit[] = [];
  for (const item of orderedLocatedCharters(items, rulerId)) {
    const time = displayMidpoint(item.charter.date);
    const previous = result[result.length - 1];
    if (previous && previous.place.id === item.place!.id && time - previous.endTime <= DAYS(SAME_VISIT_MAX_GAP_DAYS)) {
      previous.charters.push(item);
      previous.endTime = time;
    } else {
      result.push({ rulerId, place: item.place!, charters: [item], startTime: time, endTime: time });
    }
  }
  return result;
}

function isLegUncertain(item: PlacedCharter): boolean {
  return (
    item.charter.date.precision !== "day" ||
    isPlaceUncertain(item.charter, item.place) ||
    item.place?.locationPrecision === "hundred"
  );
}

export function routeSegments(items: PlacedCharter[], rulerId: string): RouteSegment[] {
  const ordered = orderedLocatedCharters(items, rulerId);
  const segments: RouteSegment[] = [];
  for (let index = 1; index < ordered.length; index++) {
    const from = ordered[index - 1]!;
    const to = ordered[index]!;
    if (from.place!.id === to.place!.id) continue;
    segments.push({ rulerId, from, to, uncertain: isLegUncertain(from) || isLegUncertain(to) });
  }
  return segments;
}
