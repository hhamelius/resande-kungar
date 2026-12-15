import type { Place } from "../api/client";
import { leastCertain, placeDisplayCertainty, POINT_RADIUS_KM, type PlaceDisplayCertainty } from "../domain/placeCertainty";
import { hasLocation, type PlacedCharter } from "../domain/selection";

/** One dot on the map: all selected charters of one ruler at one place. */
export interface PlaceMarker {
  key: string;
  rulerId: string;
  place: Place & { location: NonNullable<Place["location"]> };
  charters: PlacedCharter[];
  /** The least certain of the charters, so that one weak charter is not hidden by firm ones. */
  certainty: PlaceDisplayCertainty;
  /** Position among the rulers at the same place, to draw their dots side by side. */
  indexAtPlace: number;
  countAtPlace: number;
}

/** Dots for the selected charters, one per place and selected issuer, in a stable order. */
export function placeMarkers(items: PlacedCharter[], selectedRulerIds: ReadonlySet<string>): PlaceMarker[] {
  const byKey = new Map<string, PlaceMarker>();
  for (const item of items) {
    if (!hasLocation(item)) continue;
    for (const rulerId of item.charter.issuers) {
      if (!selectedRulerIds.has(rulerId)) continue;
      const key = `${item.place.id}|${rulerId}`;
      let marker = byKey.get(key);
      if (!marker) {
        marker = { key, rulerId, place: item.place, charters: [], certainty: "firm", indexAtPlace: 0, countAtPlace: 1 };
        byKey.set(key, marker);
      }
      marker.charters.push(item);
    }
  }

  const markers = [...byKey.values()];
  const markersByPlace = new Map<number, PlaceMarker[]>();
  for (const marker of markers) {
    marker.certainty = leastCertain(marker.charters.map(({ charter, place }) => placeDisplayCertainty(charter, place)));
    const atPlace = markersByPlace.get(marker.place.id) ?? [];
    atPlace.push(marker);
    markersByPlace.set(marker.place.id, atPlace);
  }
  for (const atPlace of markersByPlace.values()) {
    atPlace.forEach((marker, index) => {
      marker.indexAtPlace = index;
      marker.countAtPlace = atPlace.length;
    });
  }
  return markers;
}

/**
 * Places whose uncertainty radius is larger than a point, once per place, drawn as an area
 * around the display point. The first marker at the place gives the colour.
 */
export function uncertaintyAreas(markers: PlaceMarker[]): PlaceMarker[] {
  return markers.filter((marker) => marker.indexAtPlace === 0 && (marker.place.uncertaintyRadiusKm ?? 0) > POINT_RADIUS_KM);
}

/** Kilometres to degrees of arc on the globe, for d3's geoCircle. */
export function kilometresToDegrees(kilometres: number): number {
  return kilometres / 111.32;
}
