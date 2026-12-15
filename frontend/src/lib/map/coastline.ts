import type { MultiPolygon } from "geojson";

/** Present-day coastline and lakes from Natural Earth (public/coastline.json). */
export interface Coastline {
  land: MultiPolygon;
  lakes: MultiPolygon;
}

const isMultiPolygon = (value: unknown): value is MultiPolygon =>
  typeof value === "object" && value !== null && (value as { type?: unknown }).type === "MultiPolygon";

/** Reads the coastline, with a readable error if the file is missing or has the wrong shape. */
export async function loadCoastline(url = import.meta.env.BASE_URL + "coastline.json"): Promise<Coastline> {
  const response = await fetch(url);
  if (!response.ok) throw new Error("Kunde inte läsa kustlinjen.");
  const content: unknown = await response.json().catch(() => null);
  const { land, lakes } = (content ?? {}) as Partial<Record<keyof Coastline, unknown>>;
  if (!isMultiPolygon(land) || !isMultiPolygon(lakes)) throw new Error("Kustlinjen har fel format.");
  return { land, lakes };
}
