import { describe, expect, it } from "vitest";
import { leastCertain, placeDisplayCertainty, shortPlaceName } from "./placeCertainty";
import { charter, place } from "./testFixtures";

describe("placeDisplayCertainty", () => {
  it("is firm only for a certain place with a certain coordinate", () => {
    expect(placeDisplayCertainty(charter(), place())).toBe("firm");
  });

  it.each([
    ["a parish", place({ placeType: "parish", locationPrecision: "parish" })],
    ["a farm known only to its hundred", place({ locationPrecision: "hundred", uncertaintyRadiusKm: 15 })],
    ["a probable identification", place({ identification: "probable" })],
    ["a radius over 2 km", place({ uncertaintyRadiusKm: 5 })],
    ["a missing radius", place({ uncertaintyRadiusKm: null })],
  ])("is approximate for %s", (_description, approximatePlace) => {
    expect(placeDisplayCertainty(charter(), approximatePlace)).toBe("approximate");
  });

  it("is approximate when only the coordinate is uncertain", () => {
    expect(placeDisplayCertainty(charter({ coordinateCertainty: "medium" }), place())).toBe("approximate");
  });

  it.each([
    ["a province", place({ placeType: "province", locationPrecision: "province" })],
    ["an area that is not an administrative unit", place({ locationPrecision: "area", uncertaintyRadiusKm: 45 })],
    ["a guessed identification", place({ identification: "guess" })],
  ])("is uncertain for %s", (_description, uncertainPlace) => {
    expect(placeDisplayCertainty(charter(), uncertainPlace)).toBe("uncertain");
  });

  it("is uncertain when the charter is only loosely tied to the place", () => {
    expect(placeDisplayCertainty(charter({ placeCertainty: "low" }), place())).toBe("uncertain");
  });
});

describe("leastCertain", () => {
  it("picks the weakest value", () => {
    expect(leastCertain(["firm", "uncertain", "approximate"])).toBe("uncertain");
    expect(leastCertain(["firm", "approximate"])).toBe("approximate");
    expect(leastCertain([])).toBe("firm");
  });
});

describe("shortPlaceName", () => {
  it("drops a parenthesised addition", () => {
    expect(shortPlaceName("Bjärka (Säby socken)")).toBe("Bjärka");
    expect(shortPlaceName("Stockholm")).toBe("Stockholm");
  });
});
