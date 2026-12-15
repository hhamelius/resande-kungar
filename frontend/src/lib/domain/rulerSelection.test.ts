import { describe, expect, it } from "vitest";
import { rulersAfterClick } from "./rulerSelection";

const all = ["erik_eriksson", "birger_jarl", "magnus_ladulas"];

describe("rulersAfterClick", () => {
  it("shows only the clicked ruler", () => {
    expect([...rulersAfterClick(new Set(all), "birger_jarl", false, all)]).toEqual(["birger_jarl"]);
  });

  it("shows everyone again when the ruler was already shown alone", () => {
    expect([...rulersAfterClick(new Set(["birger_jarl"]), "birger_jarl", false, all)]).toEqual(all);
  });

  it("adds or removes the ruler with Shift", () => {
    expect([...rulersAfterClick(new Set(["birger_jarl"]), "erik_eriksson", true, all)]).toEqual(["birger_jarl", "erik_eriksson"]);
    expect([...rulersAfterClick(new Set(["birger_jarl"]), "birger_jarl", true, all)]).toEqual([]);
  });
});
