import { describe, expect, it } from "vitest";
import { dateToTime, displayMidpoint, formatDateRange } from "./dates";

describe("formatDateRange", () => {
  it("never shows more precision than the source gives", () => {
    expect(formatDateRange({ from: "1280-05-01", to: "1280-05-01", precision: "day" })).toBe("1280-05-01");
    expect(formatDateRange({ from: "1280-05-01", to: "1280-05-31", precision: "month" })).toBe("1280-05");
    expect(formatDateRange({ from: "1280-01-01", to: "1280-12-31", precision: "year" })).toBe("1280");
    expect(formatDateRange({ from: "1280-01-01", to: "1282-06-30", precision: "range" })).toBe("1280-01-01 – 1282-06-30");
  });
});

describe("displayMidpoint", () => {
  it("is halfway between the first and last possible day", () => {
    const date = { from: "1280-01-01", to: "1280-01-03", precision: "range" } as const;
    expect(displayMidpoint(date)).toBe(dateToTime("1280-01-02"));
  });

  it("handles medieval years as UTC dates", () => {
    expect(new Date(dateToTime("1219-03-04")).toISOString()).toBe("1219-03-04T00:00:00.000Z");
  });
});
