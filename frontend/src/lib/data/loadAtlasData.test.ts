import { describe, expect, it, vi } from "vitest";
import { charter, place, ruler } from "../domain/testFixtures";
import { loadAtlasData } from "./loadAtlasData";

describe("loadAtlasData", () => {
  it("reads all pages of charters and collects their places once", async () => {
    const pages = [
      { items: Array.from({ length: 1000 }, (_, index) => charter({ id: index + 1 })), places: [place({ id: 1 })], total: 1001, limit: 1000, offset: 0 },
      { items: [charter({ id: 1001, placeId: 2 })], places: [place({ id: 2, name: "Uppsala" })], total: 1001, limit: 1000, offset: 1000 },
    ];
    const get = vi.fn(async (path: string, options?: { params: { query: { offset: number } } }) => {
      if (path === "/rulers") return { data: [ruler()] };
      return { data: pages[options!.params.query.offset / 1000] };
    });

    const data = await loadAtlasData({ GET: get } as never);

    expect(data.rulers).toHaveLength(1);
    expect(data.charters).toHaveLength(1001);
    expect([...data.placesById.keys()]).toEqual([1, 2]);
    expect(get).toHaveBeenCalledTimes(3);
  });

  it("keeps a charter once if it comes on two pages", async () => {
    const pages = [
      { items: Array.from({ length: 1000 }, (_, index) => charter({ id: index + 1 })), places: [place()], total: 1001, limit: 1000, offset: 0 },
      { items: [charter({ id: 1000 })], places: [place()], total: 1001, limit: 1000, offset: 1000 },
    ];
    const get = vi.fn(async (path: string, options?: { params: { query: { offset: number } } }) =>
      path === "/rulers" ? { data: [ruler()] } : { data: pages[options!.params.query.offset / 1000] },
    );
    expect((await loadAtlasData({ GET: get } as never)).charters).toHaveLength(1000);
  });

  it("reports an error when the API does not answer", async () => {
    const get = vi.fn(async () => ({ error: { title: "Internal Server Error", status: 500 } }));
    await expect(loadAtlasData({ GET: get } as never)).rejects.toThrow("Kunde inte läsa regenterna");
  });
});
