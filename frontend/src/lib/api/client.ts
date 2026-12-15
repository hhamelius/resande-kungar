import createClient from "openapi-fetch";
import type { components, paths } from "./schema";

/** Typed client for the API. Paths, parameters and responses come from api/openapi.yaml. */
export const apiClient = createClient<paths>({ baseUrl: "/api/v1" });

export type Dynasty = components["schemas"]["Dynasty"];
export type Ruler = components["schemas"]["Ruler"];
export type Charter = components["schemas"]["Charter"];
export type CharterPage = components["schemas"]["CharterPage"];
export type Place = components["schemas"]["Place"];
export type Itinerary = components["schemas"]["Itinerary"];
export type DateRange = components["schemas"]["DateRange"];
export type DatePrecision = components["schemas"]["DatePrecision"];
export type Certainty = components["schemas"]["Certainty"];
export type Problem = components["schemas"]["Problem"];
