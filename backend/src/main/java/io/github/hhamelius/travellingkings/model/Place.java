package io.github.hhamelius.travellingkings.model;

/**
 * A place. {@code location} is null when the place is not identified. How reliable the location
 * is is given by {@code placeType}, {@code locationPrecision}, {@code identification} and
 * {@code uncertaintyRadiusKm}.
 */
public record Place(
        int id,
        String name,
        Location location,
        String placeType,
        String locationPrecision,
        String identification,
        Double uncertaintyRadiusKm,
        String comment,
        String reviewReason) {
}
