package io.github.hhamelius.travellingkings.api;

import io.github.hhamelius.travellingkings.model.Charter;
import java.util.List;
import java.util.Objects;
import java.util.Set;
import java.util.TreeSet;
import java.util.stream.Collectors;

final class PlaceIds {

    private PlaceIds() {
    }

    /** Each place referenced by the charters, once. */
    static Set<Integer> of(List<Charter> charters) {
        return charters.stream()
                .map(Charter::placeId)
                .filter(Objects::nonNull)
                .collect(Collectors.toCollection(TreeSet::new));
    }
}
