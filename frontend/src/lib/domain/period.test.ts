import { describe, expect, it } from "vitest";
import { formatPeriod, periodBetweenHandles, periodForRulers } from "./period";
import { ruler } from "./testFixtures";

const whole = { fromYear: 1216, toYear: 1318 };
const rulers = [
  ruler({ id: "johan_sverkersson", reignStart: 1216, reignEnd: 1222 }),
  ruler({ id: "magnus_ladulas", reignStart: 1275, reignEnd: 1290 }),
  ruler({ id: "birger_magnusson", reignStart: 1290, reignEnd: 1318 }),
  ruler({ id: "unknown_reign", reignStart: null, reignEnd: null }),
];

describe("periodForRulers", () => {
  it("covers the chosen reigns with a year's margin", () => {
    expect(periodForRulers(rulers, new Set(["magnus_ladulas"]), whole)).toEqual({ fromYear: 1274, toYear: 1291 });
  });

  it("stays within the years of the data", () => {
    expect(periodForRulers(rulers, new Set(["johan_sverkersson", "birger_magnusson"]), whole)).toEqual(whole);
  });

  it("gives the whole period when the reigns lie outside the years of the data", () => {
    const later = [...rulers, ruler({ id: "later", reignStart: 1400, reignEnd: 1410 })];
    expect(periodForRulers(later, new Set(["later"]), whole)).toEqual(whole);
  });

  it("leaves a side open when one chosen reign is unknown there", () => {
    expect(periodForRulers(rulers, new Set(["magnus_ladulas", "unknown_reign"]), whole)).toEqual(whole);
  });

  it("gives the whole period for everyone, nobody or unknown reigns", () => {
    expect(periodForRulers(rulers, new Set(rulers.map((r) => r.id)), whole)).toEqual(whole);
    expect(periodForRulers(rulers, new Set(), whole)).toEqual(whole);
    expect(periodForRulers(rulers, new Set(["unknown_reign"]), whole)).toEqual(whole);
  });
});

describe("periodBetweenHandles", () => {
  it("reads the handles as year boundaries in either order", () => {
    expect(periodBetweenHandles(1280, 1290, whole)).toEqual({ fromYear: 1280, toYear: 1289 });
    expect(periodBetweenHandles(1290, 1280, whole)).toEqual({ fromYear: 1280, toYear: 1289 });
  });

  it("always covers at least one year", () => {
    expect(periodBetweenHandles(1280, 1280, whole)).toEqual({ fromYear: 1280, toYear: 1280 });
    expect(periodBetweenHandles(1319, 1319, whole)).toEqual({ fromYear: 1318, toYear: 1318 });
  });
});

describe("formatPeriod", () => {
  it("writes one year or a span", () => {
    expect(formatPeriod({ fromYear: 1280, toYear: 1280 })).toBe("1280");
    expect(formatPeriod({ fromYear: 1280, toYear: 1290 })).toBe("1280–1290");
  });
});
