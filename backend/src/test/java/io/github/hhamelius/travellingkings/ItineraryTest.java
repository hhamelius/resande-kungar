package io.github.hhamelius.travellingkings;

import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.empty;
import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.not;
import static org.hamcrest.Matchers.nullValue;

import io.quarkus.test.common.WithTestResource;
import io.quarkus.test.junit.QuarkusTest;
import java.util.Map;
import org.junit.jupiter.api.Test;

@QuarkusTest
@WithTestResource(PostgresTestResource.class)
class ItineraryTest {

    private final Api api = new Api(new ContractValidator());

    /**
     * 106 is 1258. In 1260: 104 and 105 (10–20 June) and 101 (15 June) share the midpoint
     * 15 June; ties go by date.from (104, 105 before 101) and then id (104 before 105). 103
     * (June, midpoint 15.5 June) and 102 (the whole year, midpoint 1 July) follow, although
     * ordering by date.from alone would put 102 first.
     */
    @Test
    void stopsAreInTravelOrder() {
        api.get("/rulers/{rulerId}/itinerary", "valdemar_birgersson").then()
                .statusCode(200)
                .body("ruler.id", equalTo("valdemar_birgersson"))
                .body("stops.id", contains(106, 104, 105, 101, 103, 102));
    }

    @Test
    void midpointIsNotReturned() {
        api.get("/rulers/{rulerId}/itinerary", "valdemar_birgersson").then()
                .body("stops[0].date.keySet()", contains("from", "to", "precision"))
                .body("stops.find { it.id == 102 }.date.from", equalTo("1260-01-01"))
                .body("stops.find { it.id == 102 }.date.to", equalTo("1260-12-31"))
                .body("stops.find { it.id == 102 }.date.precision", equalTo("year"));
    }

    @Test
    void jointCharterIsInTheItineraryOfEachIssuer() {
        api.get("/rulers/{rulerId}/itinerary", "birger_jarl").then()
                .body("stops.id", contains(106, 108))
                .body("stops[0].issuers", contains("birger_jarl", "valdemar_birgersson"));
    }

    @Test
    void charterWithoutPlaceIsIncludedAndPlacesAreListedOnce() {
        api.get("/rulers/{rulerId}/itinerary", "valdemar_birgersson").then()
                .body("stops.find { it.id == 103 }.placeId", nullValue())
                .body("places.id", contains(1, 2, 3, 4))
                .body("places.find { it.id == 3 }.location", nullValue());
    }

    @Test
    void periodSelectsOverlappingCharters() {
        api.get("/rulers/{rulerId}/itinerary", Map.of("from", "1260-06-16", "to", "1260-06-18"),
                "valdemar_birgersson").then()
                .body("stops.id", contains(104, 105, 103, 102))
                .body("stops.id", not(hasItem(101)))
                .body("places.id", contains(2, 3, 4));
    }

    @Test
    void rulerWithoutChartersHasEmptyItinerary() {
        api.get("/rulers/{rulerId}/itinerary", "unknown_holder").then()
                .body("stops", empty())
                .body("places", empty());
    }

    @Test
    void invalidPeriodIs400() {
        api.get("/rulers/{rulerId}/itinerary", Map.of("from", "1261-01-01", "to", "1260-01-01"),
                "valdemar_birgersson").then().statusCode(400);
        api.get("/rulers/{rulerId}/itinerary", Map.of("to", "not-a-date"), "valdemar_birgersson").then()
                .statusCode(400)
                .contentType("application/problem+json");
    }

    @Test
    void unknownRulerIs404() {
        api.get("/rulers/{rulerId}/itinerary", "no_such_ruler").then().statusCode(404);
    }
}
