import type { Charter, Place } from "../api/client";

/**
 * How a charter's place is drawn on the map, combining the separate judgements in the data:
 * - `firm`: certain place in a known spot, filled dot.
 * - `approximate`: parish, hundred, probable identification, a radius over 2 km or a coordinate
 *   that is not certain or no known radius, open dot.
 * - `uncertain`: only a province or a looser area, a guessed identification or a weak tie between
 *   charter and place, dashed dot. These are hidden by "Visa gissade orter".
 */
export type PlaceDisplayCertainty = "firm" | "approximate" | "uncertain";

/** Radius below which a place counts as a point. */
export const POINT_RADIUS_KM = 2;

export function isPlaceUncertain(charter: Charter, place: Place | null): boolean {
  if (charter.placeCertainty === "low") return true;
  if (!place) return false;
  return place.locationPrecision === "province" || place.locationPrecision === "area" || place.identification === "guess";
}

export function placeDisplayCertainty(charter: Charter, place: Place | null): PlaceDisplayCertainty {
  if (isPlaceUncertain(charter, place)) return "uncertain";
  if (
    !place ||
    place.locationPrecision !== "place" ||
    place.identification !== "certain" ||
    place.uncertaintyRadiusKm == null || // a missing radius is not a known point
    place.uncertaintyRadiusKm > POINT_RADIUS_KM ||
    charter.coordinateCertainty !== "high"
  ) {
    return "approximate";
  }
  return "firm";
}

/** The least certain of several, e.g. for one dot that stands for many charters. */
export function leastCertain(values: Iterable<PlaceDisplayCertainty>): PlaceDisplayCertainty {
  const order: PlaceDisplayCertainty[] = ["firm", "approximate", "uncertain"];
  let worst = 0;
  for (const value of values) worst = Math.max(worst, order.indexOf(value));
  return order[worst]!;
}

/** The place name without a parenthesised addition, for short map labels. */
export function shortPlaceName(name: string): string {
  return name.split(" (")[0]!;
}
