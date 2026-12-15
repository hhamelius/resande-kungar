import type { Charter, Place, Ruler } from "../api/client";

/** Small builders for tests. Defaults describe a firm, day-dated charter at a certain place. */

export function place(overrides: Partial<Place> = {}): Place {
  return {
    id: 1,
    name: "Kungsåra",
    location: { latitude: 59.6, longitude: 16.7 },
    placeType: "place",
    locationPrecision: "place",
    identification: "certain",
    uncertaintyRadiusKm: 1,
    comment: null,
    reviewReason: null,
    ...overrides,
  };
}

export function charter(overrides: Partial<Charter> = {}): Charter {
  return {
    id: 1,
    sdhkId: 100,
    date: { from: "1280-05-01", to: "1280-05-01", precision: "day" },
    issuers: ["magnus_ladulas"],
    placeId: 1,
    placeEvidence: "in_charter",
    placeSourceText: null,
    placeCertainty: "high",
    coordinateCertainty: "high",
    inStromberg: "yes",
    recipientAndContent: null,
    note: null,
    sources: [],
    ...overrides,
  };
}

export function ruler(overrides: Partial<Ruler> = {}): Ruler {
  return {
    id: "magnus_ladulas",
    name: "Magnus Ladulås",
    role: "kung",
    isFormalRuler: true,
    dynasty: { id: 2, name: "Folkungaätten" },
    reignStart: 1275,
    reignEnd: 1290,
    note: null,
    ...overrides,
  };
}
