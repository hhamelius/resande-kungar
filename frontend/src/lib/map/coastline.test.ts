import { afterEach, describe, expect, it, vi } from "vitest";
import { loadCoastline } from "./coastline";

const multiPolygon = { type: "MultiPolygon", coordinates: [] };

describe("loadCoastline", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("returns land and lakes", async () => {
    vi.stubGlobal("fetch", async () => Response.json({ land: multiPolygon, lakes: multiPolygon }));
    expect(await loadCoastline("/coastline.json")).toEqual({ land: multiPolygon, lakes: multiPolygon });
  });

  it("gives a readable error for a file with the wrong shape", async () => {
    vi.stubGlobal("fetch", async () => new Response("<html></html>"));
    await expect(loadCoastline("/coastline.json")).rejects.toThrow("Kustlinjen har fel format.");
  });
});
