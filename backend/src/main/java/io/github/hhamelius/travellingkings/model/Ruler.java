package io.github.hhamelius.travellingkings.model;

/**
 * A ruler or another power holder (jarl, duke, regent). {@code role} is free text as written in
 * the source data; {@code reignStart} and {@code reignEnd} are years and may be unknown.
 */
public record Ruler(
        String id,
        String name,
        String role,
        boolean isFormalRuler,
        Dynasty dynasty,
        Integer reignStart,
        Integer reignEnd,
        String note) {
}
