import { describe, expect, it } from "vitest";
import { rulerColors } from "./colors";
import { ruler } from "./testFixtures";

describe("rulerColors", () => {
  it("gives each dynasty its family and each ruler its own shade", () => {
    const colors = rulerColors([
      ruler({ id: "johan_sverkersson", dynasty: { id: 5, name: "Sverkerska ätten" } }),
      ruler({ id: "erik_eriksson", dynasty: { id: 1, name: "Erikska ätten" } }),
      ruler({ id: "valdemar", dynasty: { id: 2, name: "Folkungaätten" } }),
      ruler({ id: "magnus_ladulas", dynasty: { id: 2, name: "Folkungaätten" } }),
      ruler({ id: "without_dynasty", dynasty: null }),
    ]);
    expect(colors.get("johan_sverkersson")).toBe("#2f9e5b");
    expect(colors.get("erik_eriksson")).toBe("#d64532");
    expect(colors.get("valdemar")).toBe("#2f6fdc");
    expect(colors.get("magnus_ladulas")).toBe("#6a4fc9");
    expect(colors.get("without_dynasty")).toBe("#9a7b2f");
  });
});
