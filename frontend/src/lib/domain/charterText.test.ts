import { describe, expect, it } from "vitest";
import { certaintyDescription, issuerNames, placeDescription, sourceReference } from "./charterText";
import { charter, place, ruler } from "./testFixtures";

describe("charter texts", () => {
  it("names all issuers of a joint charter", () => {
    const rulers = new Map([
      ["magnus_ladulas", ruler()],
      ["birger_jarl", ruler({ id: "birger_jarl", name: "Birger jarl" })],
    ]);
    expect(issuerNames(charter({ issuers: ["birger_jarl", "magnus_ladulas"] }), rulers)).toBe("Birger jarl och Magnus Ladulås");
  });

  it("refers to SDHK or to the book", () => {
    expect(sourceReference(charter({ sdhkId: 1234 }))).toBe("SDHK 1234");
    expect(sourceReference(charter({ sdhkId: null }))).toBe("endast boken");
  });

  it("describes type, precision and identification separately", () => {
    expect(placeDescription(place({ locationPrecision: "hundred", uncertaintyRadiusKm: 15, identification: "probable" }))).toBe(
      "Ortstyp: plats, läge: härad ±15 km, identifiering: trolig.",
    );
    expect(placeDescription(place({ uncertaintyRadiusKm: null }))).toBe("Ortstyp: plats, läge: exakt ort, identifiering: säker.");
    expect(placeDescription(null)).toBe("Ort saknas.");
  });

  it("gives the certainty of the place and of the coordinate separately", () => {
    expect(certaintyDescription(charter({ coordinateCertainty: "low", inStromberg: "unknown" }))).toBe(
      "Säkerhet ort: hög, koordinat: låg. Strömberg: okänt.",
    );
  });
});
