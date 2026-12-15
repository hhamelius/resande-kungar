import type { Charter, Place } from "../api/client";
import { yearOf } from "./dates";
import { isPlaceUncertain } from "./placeCertainty";

/** What the user has chosen to see. Years are inclusive. */
export interface Selection {
  rulerIds: ReadonlySet<string>;
  fromYear: number;
  toYear: number;
  onlyInStromberg: boolean;
  onlyDayPrecision: boolean;
  showUncertainPlaces: boolean;
}

/** A charter together with its place, null when the place is unknown. */
export interface PlacedCharter {
  charter: Charter;
  place: Place | null;
}

export function withPlaces(charters: Charter[], placesById: ReadonlyMap<number, Place>): PlacedCharter[] {
  return charters.map((charter) => ({
    charter,
    place: charter.placeId == null ? null : (placesById.get(charter.placeId) ?? null),
  }));
}

/** The filters that apply to a charter regardless of ruler and period. */
export function passesSourceFilters(item: PlacedCharter, selection: Selection): boolean {
  const { charter, place } = item;
  if (selection.onlyInStromberg && charter.inStromberg !== "yes") return false;
  if (selection.onlyDayPrecision && charter.date.precision !== "day") return false;
  if (!selection.showUncertainPlaces && isPlaceUncertain(charter, place)) return false;
  return true;
}

/**
 * Charters issued by a selected ruler whose date range overlaps the selected years
 * and that pass the source filters.
 */
export function selectCharters(items: PlacedCharter[], selection: Selection): PlacedCharter[] {
  return items.filter(
    (item) =>
      item.charter.issuers.some((id) => selection.rulerIds.has(id)) &&
      yearOf(item.charter.date.to) >= selection.fromYear &&
      yearOf(item.charter.date.from) <= selection.toYear &&
      passesSourceFilters(item, selection),
  );
}

/** A place with a display point. */
export type LocatedPlace = Place & { location: NonNullable<Place["location"]> };

/** A charter whose place has a display point on the map. */
export type LocatedCharter = PlacedCharter & { place: LocatedPlace };

/** Whether the place has a display point on the map. */
export function hasLocation(item: PlacedCharter): item is LocatedCharter {
  return item.place?.location != null;
}
