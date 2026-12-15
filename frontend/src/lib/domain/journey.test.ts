import { describe, expect, it } from "vitest";
import { combinedVisits, routeSegments, visitDurationMs, visits } from "./journey";
import { withPlaces } from "./selection";
import { charter, place } from "./testFixtures";

const stockholm = place({ id: 1, name: "Stockholm" });
const uppsala = place({ id: 2, name: "Uppsala" });
const somewhereInTiohärad = place({ id: 3, name: "Påtorp", locationPrecision: "hundred", uncertaintyRadiusKm: 20 });
const unidentified = place({ id: 4, name: "Okänd", location: null, locationPrecision: "unknown", identification: "unidentified" });
const parish = place({ id: 5, name: "Säby", placeType: "parish", locationPrecision: "parish" });
const placesById = new Map([stockholm, uppsala, somewhereInTiohärad, unidentified, parish].map((p) => [p.id, p]));

const day = (iso: string) => ({ from: iso, to: iso, precision: "day" as const });

describe("visits", () => {
  it("joins charters from the same place within two weeks and orders by display midpoint", () => {
    const items = withPlaces(
      [
        charter({ id: 3, placeId: 2, date: day("1280-06-01") }),
        charter({ id: 1, placeId: 1, date: day("1280-01-01") }),
        charter({ id: 2, placeId: 1, date: day("1280-01-12") }),
        charter({ id: 6, placeId: 1, date: day("1280-03-02") }),
        charter({ id: 4, placeId: 1, date: day("1281-01-01") }),
        charter({ id: 5, placeId: 4, date: day("1281-02-01") }),
      ],
      placesById,
    );
    const result = visits(items, "magnus_ladulas");
    expect(result.map((visit) => [visit.place.name, visit.charters.map((item) => item.charter.id)])).toEqual([
      ["Stockholm", [1, 2]],
      ["Stockholm", [6]],
      ["Uppsala", [3]],
      ["Stockholm", [4]],
    ]);
  });

  it("never joins a charter that is not dated to the day", () => {
    const items = withPlaces(
      [
        charter({ id: 1, placeId: 1, date: day("1280-06-01") }),
        charter({ id: 2, placeId: 1, date: { from: "1280-01-01", to: "1280-12-31", precision: "year" } }),
        charter({ id: 3, placeId: 1, date: day("1280-07-20") }),
      ],
      placesById,
    );
    expect(visits(items, "magnus_ladulas").map((visit) => visit.charters.map((item) => item.charter.id))).toEqual([[1], [2], [3]]);
  });

  it("only includes the given ruler", () => {
    const items = withPlaces([charter({ issuers: ["birger_jarl"] })], placesById);
    expect(visits(items, "magnus_ladulas")).toEqual([]);
  });
});

describe("routeSegments", () => {
  it("connects consecutive places and dashes every leg that is not day-dated between firm places", () => {
    const items = withPlaces(
      [
        charter({ id: 1, placeId: 1, date: day("1280-01-01") }),
        charter({ id: 2, placeId: 1, date: day("1280-01-05") }),
        charter({ id: 3, placeId: 2, date: day("1280-02-01") }),
        charter({ id: 4, placeId: 1, date: { from: "1280-03-01", to: "1280-03-31", precision: "month" } }),
        charter({ id: 5, placeId: 3, date: day("1280-06-01") }),
        charter({ id: 7, placeId: 2, date: day("1280-07-01") }),
        charter({ id: 8, placeId: 5, date: day("1280-08-01") }),
      ],
      placesById,
    );
    const segments = routeSegments(items, "magnus_ladulas");
    expect(segments.map((segment) => [segment.from.charter.id, segment.to.charter.id, segment.uncertain])).toEqual([
      [2, 3, false],
      [3, 4, true],
      [4, 5, true],
      [5, 7, true],
      [7, 8, true],
    ]);
  });
});

describe("visitDurationMs", () => {
  it("is longer for a long stay but has a ceiling", () => {
    const items = withPlaces(
      [
        charter({ id: 1, placeId: 1, date: day("1280-01-01") }),
        charter({ id: 2, placeId: 1, date: day("1280-01-11") }),
        charter({ id: 3, placeId: 2, date: day("1280-06-01") }),
      ],
      placesById,
    );
    const [long, short] = visits(items, "magnus_ladulas");
    expect(visitDurationMs(long!)).toBe(900 + 10 * 15);
    expect(visitDurationMs(short!)).toBe(900);
    expect(visitDurationMs({ ...long!, endTime: long!.startTime + 365 * 86_400_000 })).toBe(3000);
  });
});

describe("combinedVisits", () => {
  it("interleaves the rulers' visits in time order", () => {
    const items = withPlaces(
      [
        charter({ id: 1, placeId: 1, date: day("1280-01-01"), issuers: ["magnus_ladulas"] }),
        charter({ id: 2, placeId: 2, date: day("1280-02-01"), issuers: ["birger_jarl"] }),
        charter({ id: 3, placeId: 2, date: day("1280-03-01"), issuers: ["magnus_ladulas"] }),
      ],
      placesById,
    );
    expect(combinedVisits(items, ["magnus_ladulas", "birger_jarl"]).map((visit) => [visit.rulerId, visit.place.name])).toEqual([
      ["magnus_ladulas", "Stockholm"],
      ["birger_jarl", "Uppsala"],
      ["magnus_ladulas", "Uppsala"],
    ]);
  });
});
