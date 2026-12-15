package io.github.hhamelius.travellingkings;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import io.quarkus.test.common.WithTestResource;
import io.quarkus.test.junit.QuarkusTest;
import java.util.Map;
import java.util.Set;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.Test;

/**
 * Calls every operation in api/openapi.yaml with every documented status and validates the
 * responses against the contract. Afterwards checks that nothing in the contract was left out, so
 * a new operation or status in the contract makes this test fail until the backend implements it.
 */
@QuarkusTest
@WithTestResource(PostgresTestResource.class)
class ContractTest {

    private static final ContractValidator CONTRACT = new ContractValidator();
    private final Api api = new Api(CONTRACT);

    @Test
    void dynasties() {
        assertEquals(200, api.get("/dynasties").statusCode());
    }

    @Test
    void rulers() {
        assertEquals(200, api.get("/rulers").statusCode());
        assertEquals(200, api.get("/rulers/{rulerId}", "valdemar_birgersson").statusCode());
        assertEquals(200, api.get("/rulers/{rulerId}", "unknown_holder").statusCode());
        assertEquals(404, api.get("/rulers/{rulerId}", "no_such_ruler").statusCode());
    }

    @Test
    void itinerary() {
        assertEquals(200, api.get("/rulers/{rulerId}/itinerary", "valdemar_birgersson").statusCode());
        assertEquals(200, api.get("/rulers/{rulerId}/itinerary",
                Map.of("from", "1260-06-01", "to", "1260-06-30"), "valdemar_birgersson").statusCode());
        assertEquals(200, api.get("/rulers/{rulerId}/itinerary", "unknown_holder").statusCode());
        assertEquals(400, api.get("/rulers/{rulerId}/itinerary", Map.of("from", "1260-6-1"),
                "valdemar_birgersson").statusCode());
        assertEquals(404, api.get("/rulers/{rulerId}/itinerary", "no_such_ruler").statusCode());
    }

    @Test
    void charters() {
        assertEquals(200, api.get("/charters").statusCode());
        assertEquals(200, api.get("/charters", Map.of("rulerId", "birger_jarl", "precision", "day,year"))
                .statusCode());
        assertEquals(400, api.get("/charters", Map.of("limit", "0")).statusCode());
        for (int charterId = 101; charterId <= 108; charterId++) {
            assertEquals(200, api.get("/charters/{charterId}", charterId).statusCode());
        }
        assertEquals(404, api.get("/charters/{charterId}", 999).statusCode());
    }

    @Test
    void places() {
        assertEquals(200, api.get("/places").statusCode());
        assertEquals(200, api.get("/places", Map.of("needsReview", "true")).statusCode());
        assertEquals(400, api.get("/places", Map.of("needsReview", "maybe")).statusCode());
        for (int placeId = 1; placeId <= 5; placeId++) {
            assertEquals(200, api.get("/places/{placeId}", placeId).statusCode());
        }
        assertEquals(404, api.get("/places/{placeId}", 999).statusCode());
    }

    @AfterAll
    static void everyOperationAndStatusIsExercised() {
        Set<String> unexercised = CONTRACT.unexercised();
        assertTrue(unexercised.isEmpty(), "Not exercised by ContractTest: " + unexercised);
    }

    @Test
    void validatorRejectsResponsesThatBreakTheContract() {
        String placeSchema = "/components/schemas/Place";
        String valid = """
                {"id": 1, "name": "Stockholm", "location": {"latitude": 59.3, "longitude": 18.1},
                 "placeType": "place", "locationPrecision": "place", "identification": "certain",
                 "uncertaintyRadiusKm": 1, "comment": null, "reviewReason": null}""";
        assertTrue(CONTRACT.validateBody(placeSchema, valid).isEmpty());
        // A required property is missing
        assertFalse(CONTRACT.validateBody(placeSchema, valid.replace("\"name\": \"Stockholm\",", "")).isEmpty());
        // A code value outside the enum
        assertFalse(CONTRACT.validateBody(placeSchema, valid.replace("\"certain\"", "\"exact\"")).isEmpty());
        // A wrong type
        assertFalse(CONTRACT.validateBody(placeSchema, valid.replace("\"id\": 1", "\"id\": \"1\"")).isEmpty());
        // A malformed date (format assertions are on)
        String dateRange = "/components/schemas/DateRange";
        assertTrue(CONTRACT.validateBody(dateRange,
                "{\"from\": \"1260-06-15\", \"to\": \"1260-06-15\", \"precision\": \"day\"}").isEmpty());
        assertFalse(CONTRACT.validateBody(dateRange,
                "{\"from\": \"1260-6-15\", \"to\": \"1260-06-15\", \"precision\": \"day\"}").isEmpty());
    }
}
