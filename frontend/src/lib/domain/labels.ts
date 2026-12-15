import type { Certainty, Place } from "../api/client";

/** Swedish text shown to the user for the code values in the API. */

export const LOCATION_PRECISION_LABEL: Record<Place["locationPrecision"], string> = {
  place: "exakt ort",
  parish: "socken",
  hundred: "härad",
  province: "landskap",
  area: "område",
  unknown: "okänt läge",
};

export const PLACE_TYPE_LABEL: Record<Place["placeType"], string> = {
  place: "plats",
  parish: "socken",
  hundred: "härad",
  province: "landskap",
};

export const IDENTIFICATION_LABEL: Record<Place["identification"], string> = {
  certain: "säker",
  probable: "trolig",
  guess: "gissning",
  unidentified: "ej identifierad",
};

export const CERTAINTY_LABEL: Record<Certainty, string> = {
  high: "hög",
  medium: "medel",
  low: "låg",
  missing: "saknas",
};

export const SOURCE_STATUS_LABEL = { yes: "ja", no: "nej", unknown: "okänt" } as const;
