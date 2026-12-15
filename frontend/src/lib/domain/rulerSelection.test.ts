import { describe, expect, it } from "vitest";
import { rulersAfterClick, rulersAfterDynastyClick } from "./rulerSelection";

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

describe("rulersAfterDynastyClick", () => {
  const sverker = ["johan_sverkersson"];
  const folkunga = ["birger_jarl", "magnus_ladulas"];

  it("shows only the dynasty's rulers", () => {
    expect([...rulersAfterDynastyClick(new Set(sverker), folkunga, false)]).toEqual(folkunga);
  });

  it("adds the dynasty with Shift", () => {
    expect([...rulersAfterDynastyClick(new Set(["johan_sverkersson", "birger_jarl"]), folkunga, true)]).toEqual([
      "johan_sverkersson",
      "birger_jarl",
      "magnus_ladulas",
    ]);
  });

  it("removes the dynasty with Shift when all its rulers are shown", () => {
    expect([...rulersAfterDynastyClick(new Set([...sverker, ...folkunga]), folkunga, true)]).toEqual(sverker);
  });
});
