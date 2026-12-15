import { describe, expect, it } from "vitest";
import { withPlaces } from "../domain/selection";
import { charter, place } from "../domain/testFixtures";
import { placeMarkers, uncertaintyAreas } from "./mapLayers";

const stockholm = place({ id: 1, name: "Stockholm" });
const somewhereInTiohärad = place({ id: 2, name: "Påtorp", locationPrecision: "hundred", uncertaintyRadiusKm: 20 });
const unidentified = place({ id: 3, location: null, locationPrecision: "unknown", identification: "unidentified" });
const placesById = new Map([stockholm, somewhereInTiohärad, unidentified].map((p) => [p.id, p]));

describe("placeMarkers", () => {
  const items = withPlaces(
    [
      charter({ id: 1, placeId: 1 }),
      charter({ id: 2, placeId: 1, coordinateCertainty: "low" }),
      charter({ id: 3, placeId: 1, issuers: ["magnus_ladulas", "birger_jarl"] }),
      charter({ id: 4, placeId: 2 }),
      charter({ id: 5, placeId: 3 }),
      charter({ id: 6, placeId: null }),
    ],
    placesById,
  );

  it("makes one marker per place and selected ruler, skipping places without a point", () => {
    const markers = placeMarkers(items, new Set(["magnus_ladulas", "birger_jarl"]));
    expect(markers.map((marker) => [marker.key, marker.charters.map((item) => item.charter.id)])).toEqual([
      ["1|magnus_ladulas", [1, 2, 3]],
      ["1|birger_jarl", [3]],
      ["2|magnus_ladulas", [4]],
    ]);
    expect(markers.map((marker) => [marker.indexAtPlace, marker.countAtPlace])).toEqual([
      [0, 2],
      [1, 2],
      [0, 1],
    ]);
  });

  it("shows the least certain charter of the marker", () => {
    const [stockholmMagnus, stockholmBirger, tiohärad] = placeMarkers(items, new Set(["magnus_ladulas", "birger_jarl"]));
    expect(stockholmMagnus!.certainty).toBe("approximate");
    expect(stockholmBirger!.certainty).toBe("firm");
    expect(tiohärad!.certainty).toBe("approximate");
    expect(stockholmBirger!.certaintyAtPlace).toBe("approximate");
  });

  it("leaves out rulers that are not selected", () => {
    expect(placeMarkers(items, new Set(["birger_jarl"])).map((marker) => marker.key)).toEqual(["1|birger_jarl"]);
  });

  it("draws an uncertainty area once per place with a radius over 2 km", () => {
    const markers = placeMarkers(items, new Set(["magnus_ladulas", "birger_jarl"]));
    expect(uncertaintyAreas(markers).map((marker) => marker.key)).toEqual(["2|magnus_ladulas"]);
  });
});
