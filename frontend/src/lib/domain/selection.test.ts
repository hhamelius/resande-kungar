import { describe, expect, it } from "vitest";
import { selectCharters, withPlaces, type Selection } from "./selection";
import { charter, place } from "./testFixtures";

const everything: Selection = {
  rulerIds: new Set(["magnus_ladulas", "birger_jarl"]),
  fromYear: 1200,
  toYear: 1400,
  onlyInStromberg: false,
  onlyDayPrecision: false,
  showUncertainPlaces: true,
};

const guessedPlace = place({ id: 2, identification: "guess" });
const placesById = new Map([[1, place()], [2, guessedPlace]]);

describe("withPlaces", () => {
  it("joins each charter with its place and leaves unknown places null", () => {
    const [known, unknown] = withPlaces([charter(), charter({ id: 2, placeId: null })], placesById);
    expect(known!.place?.name).toBe("Kungsåra");
    expect(unknown!.place).toBeNull();
  });
});

describe("selectCharters", () => {
  const items = withPlaces(
    [
      charter({ id: 1 }),
      charter({ id: 2, issuers: ["valdemar_birgersson"] }),
      charter({ id: 3, date: { from: "1290-01-01", to: "1290-12-31", precision: "year" }, inStromberg: "unknown" }),
      charter({ id: 4, placeId: 2 }),
      charter({ id: 5, placeId: null, placeCertainty: "missing", coordinateCertainty: "missing" }),
      charter({ id: 6, issuers: ["valdemar_birgersson", "birger_jarl"] }),
    ],
    placesById,
  );
  const ids = (selection: Partial<Selection>) => selectCharters(items, { ...everything, ...selection }).map((item) => item.charter.id);

  it("keeps charters by any selected issuer, also joint ones", () => {
    expect(ids({})).toEqual([1, 3, 4, 5, 6]);
  });

  it("keeps a charter whose date range overlaps the period", () => {
    expect(ids({ fromYear: 1290, toYear: 1300 })).toEqual([3]);
    expect(ids({ fromYear: 1281, toYear: 1289 })).toEqual([]);
  });

  it("can keep only charters confirmed by Strömberg's book", () => {
    expect(ids({ onlyInStromberg: true })).toEqual([1, 4, 5, 6]);
  });

  it("can keep only charters dated to the day", () => {
    expect(ids({ onlyDayPrecision: true })).toEqual([1, 4, 5, 6]);
  });

  it("can hide guessed places but keeps charters without a place", () => {
    expect(ids({ showUncertainPlaces: false })).toEqual([1, 3, 5, 6]);
  });
});
