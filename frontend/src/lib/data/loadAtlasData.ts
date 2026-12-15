import { apiClient, type Charter, type Place, type Ruler } from "../api/client";

/** Everything the map needs, read once from the API. */
export interface AtlasData {
  rulers: Ruler[];
  charters: Charter[];
  placesById: Map<number, Place>;
}

/** The largest page the contract allows for /charters. */
const PAGE_SIZE = 1000;

type Client = Pick<typeof apiClient, "GET">;

/**
 * Reads all rulers and all charters with their places. Charters are read page by page,
 * so that it also works when the data grows past one page.
 */
export async function loadAtlasData(client: Client = apiClient): Promise<AtlasData> {
  const rulersResponse = await client.GET("/rulers");
  if (!rulersResponse.data) throw new Error("Kunde inte läsa regenterna från API:t.");

  // The contract orders /charters by date and id, so pages do not overlap. Should data be
  // reloaded between two pages, a charter could still come twice; it is then kept once.
  const chartersById = new Map<number, Charter>();
  const placesById = new Map<number, Place>();
  for (let offset = 0; ; offset += PAGE_SIZE) {
    const { data } = await client.GET("/charters", { params: { query: { limit: PAGE_SIZE, offset } } });
    if (!data) throw new Error(`Kunde inte läsa breven från API:t (från nummer ${offset + 1}).`);
    for (const charter of data.items) chartersById.set(charter.id, charter);
    for (const place of data.places) placesById.set(place.id, place);
    if (data.items.length === 0 || offset + data.items.length >= data.total) break;
  }

  return { rulers: rulersResponse.data, charters: [...chartersById.values()], placesById };
}
