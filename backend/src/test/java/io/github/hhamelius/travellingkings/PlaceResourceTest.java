package io.github.hhamelius.travellingkings;

import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.nullValue;

import io.quarkus.test.common.WithTestResource;
import io.quarkus.test.junit.QuarkusTest;
import java.util.Map;
import org.junit.jupiter.api.Test;

@QuarkusTest
@WithTestResource(PostgresTestResource.class)
class PlaceResourceTest {

    private final Api api = new Api(new ContractValidator());

    /** Bjälbo has no charter and is left out. Swedish order puts Öninge last. */
    @Test
    void placesWithChartersInSwedishOrder() {
        api.get("/places").then()
                .body("name", contains("Aspeboda", "Okänd ort", "Stockholm", "Öninge"));
    }

    @Test
    void needsReviewFilter() {
        api.get("/places", Map.of("needsReview", "true")).then()
                .body("name", contains("Okänd ort", "Öninge"));
        api.get("/places", Map.of("needsReview", "false")).then()
                .body("name", contains("Aspeboda", "Stockholm"));
    }

    @Test
    void needsReviewMustBeBoolean() {
        api.get("/places", Map.of("needsReview", "yes")).then()
                .statusCode(400)
                .contentType("application/problem+json");
    }

    @Test
    void guessedPlaceKeepsItsPointAndPrecision() {
        api.get("/places/{placeId}", 2).then()
                .body("name", equalTo("Öninge"))
                .body("location.latitude", equalTo(58.0f))
                .body("location.longitude", equalTo(13.0f))
                .body("placeType", equalTo("place"))
                .body("locationPrecision", equalTo("province"))
                .body("identification", equalTo("guess"))
                .body("uncertaintyRadiusKm", equalTo(80.0f))
                .body("comment", equalTo("troligen Västergötland"))
                .body("reviewReason", equalTo("Osäker identifiering"));
    }

    @Test
    void unidentifiedPlaceHasNoLocation() {
        api.get("/places/{placeId}", 3).then()
                .body("location", nullValue())
                .body("locationPrecision", equalTo("unknown"))
                .body("identification", equalTo("unidentified"))
                .body("uncertaintyRadiusKm", nullValue());
    }

    @Test
    void placeWithoutChartersCanBeFetched() {
        api.get("/places/{placeId}", 5).then()
                .statusCode(200)
                .body("name", equalTo("Bjälbo"));
    }

    @Test
    void unknownPlaceIs404() {
        api.get("/places/{placeId}", 999).then().statusCode(404);
    }
}
