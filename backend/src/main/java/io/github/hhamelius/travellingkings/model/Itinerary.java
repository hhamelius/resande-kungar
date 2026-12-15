package io.github.hhamelius.travellingkings.model;

import java.util.List;

public record Itinerary(Ruler ruler, List<Charter> stops, List<Place> places) {
}
