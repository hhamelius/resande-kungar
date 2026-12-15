package io.github.hhamelius.travellingkings.model;

import java.time.LocalDate;

/**
 * Earliest and latest possible day plus precision, exactly as stored. No midpoint is ever part of
 * this type: midpoints are only computed for ordering and never returned.
 */
public record DateRange(LocalDate from, LocalDate to, String precision) {
}
