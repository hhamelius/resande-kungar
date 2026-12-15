import { describe, expect, it, vi } from "vitest";
import { apiClient } from "./client";

describe("apiClient", () => {
  it("builds the URL from the path and parameters in the contract", async () => {
    const fetchMock = vi.fn(async (_request: Request) => Response.json([]));

    await apiClient.GET("/rulers/{rulerId}/itinerary", {
      params: { path: { rulerId: "magnus_ladulas" }, query: { from: "1275-01-01" } },
      baseUrl: "http://localhost/api/v1",
      fetch: fetchMock,
    });

    const request = fetchMock.mock.calls[0]![0];
    expect(request.url).toBe("http://localhost/api/v1/rulers/magnus_ladulas/itinerary?from=1275-01-01");
  });
});
