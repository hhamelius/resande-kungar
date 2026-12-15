import type { Charter, Place, Ruler } from "../api/client";
import { CERTAINTY_LABEL, IDENTIFICATION_LABEL, LOCATION_PRECISION_LABEL, PLACE_TYPE_LABEL, SOURCE_STATUS_LABEL } from "./labels";

/** Short texts about a charter, shown in the lists and the details panel. */

export function issuerNames(charter: Charter, rulersById: ReadonlyMap<string, Ruler>): string {
  return charter.issuers.map((id) => rulersById.get(id)?.name ?? id).join(" och ");
}

export function sourceReference(charter: Charter): string {
  return charter.sdhkId != null ? `SDHK ${charter.sdhkId}` : "endast boken";
}

/** What is known about where the place is, without adding anything the data does not say. */
export function placeDescription(place: Place | null): string {
  if (!place) return "Ort saknas.";
  const radius = place.uncertaintyRadiusKm != null ? ` ±${place.uncertaintyRadiusKm} km` : "";
  return (
    `Ortstyp: ${PLACE_TYPE_LABEL[place.placeType]}, läge: ${LOCATION_PRECISION_LABEL[place.locationPrecision]}${radius}, ` +
    `identifiering: ${IDENTIFICATION_LABEL[place.identification]}.`
  );
}

export function certaintyDescription(charter: Charter): string {
  return (
    `Säkerhet ort: ${CERTAINTY_LABEL[charter.placeCertainty]}, koordinat: ${CERTAINTY_LABEL[charter.coordinateCertainty]}. ` +
    `Strömberg: ${SOURCE_STATUS_LABEL[charter.inStromberg]}.`
  );
}
