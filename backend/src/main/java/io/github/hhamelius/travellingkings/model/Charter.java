package io.github.hhamelius.travellingkings.model;

import java.util.List;

/**
 * A charter. The place is referenced by {@code placeId} and not embedded, so that lists of
 * charters carry each place only once.
 */
public record Charter(
        int id,
        Integer sdhkId,
        DateRange date,
        List<String> issuers,
        Integer placeId,
        String placeEvidence,
        String placeSourceText,
        String placeCertainty,
        String coordinateCertainty,
        String inStromberg,
        String recipientAndContent,
        String note,
        List<CharterSource> sources) {
}
