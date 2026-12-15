package io.github.hhamelius.travellingkings.model;

import java.time.LocalDate;
import java.util.List;

/**
 * Filters for listing charters, combined with AND. A null field means no filter. {@code from} and
 * {@code to} select charters whose date range overlaps the period.
 */
public record CharterFilter(
        String rulerId,
        Integer placeId,
        LocalDate from,
        LocalDate to,
        List<String> precisions) {
}
