package io.github.hhamelius.travellingkings.model;

import java.util.List;

public record CharterPage(List<Charter> items, List<Place> places, long total, int limit, int offset) {
}
