package io.github.hhamelius.travellingkings;

import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.empty;
import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.nullValue;

import io.quarkus.test.common.WithTestResource;
import io.quarkus.test.junit.QuarkusTest;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

@QuarkusTest
@WithTestResource(PostgresTestResource.class)
class CharterResourceTest {

    private final Api api = new Api(new ContractValidator());

    @Test
    void chartersAreOrderedByDateFromThenId() {
        api.get("/charters").then()
                .body("items.id", contains(107, 106, 102, 103, 104, 105, 101, 108))
                .body("total", equalTo(8))
                .body("limit", equalTo(500))
                .body("offset", equalTo(0))
                .body("places.id", contains(1, 2, 3, 4));
    }

    @Test
    void pageHasTotalAndOnlyItsOwnPlaces() {
        api.get("/charters", Map.of("limit", "2", "offset", "1")).then()
                .body("items.id", contains(106, 102))
                .body("total", equalTo(8))
                .body("limit", equalTo(2))
                .body("offset", equalTo(1))
                .body("places.id", contains(1, 2));
    }

    @Test
    void offsetPastTheEndGivesEmptyPageWithTotal() {
        api.get("/charters", Map.of("offset", "100")).then()
                .body("items", empty())
                .body("places", empty())
                .body("total", equalTo(8));
    }

    @Test
    void rulerFilterIncludesJointCharters() {
        api.get("/charters", Map.of("rulerId", "birger_jarl")).then()
                .body("items.id", contains(106, 108));
    }

    @Test
    void unknownRulerGivesEmptyList() {
        api.get("/charters", Map.of("rulerId", "no_such_ruler")).then()
                .statusCode(200)
                .body("items", empty())
                .body("total", equalTo(0));
    }

    @Test
    void placeFilter() {
        api.get("/charters", Map.of("placeId", "1")).then()
                .body("items.id", contains(106, 101))
                .body("places.id", contains(1));
    }

    @Test
    void periodSelectsOverlappingCharters() {
        api.get("/charters", Map.of("from", "1260-06-16", "to", "1260-06-18")).then()
                .body("items.id", contains(102, 103, 104, 105));
        api.get("/charters", Map.of("from", "1260-06-21")).then()
                .body("items.id", contains(102, 103, 108));
        api.get("/charters", Map.of("to", "1258-03-03")).then()
                .body("items.id", contains(107, 106));
    }

    @Test
    void precisionFilter() {
        api.get("/charters", Map.of("precision", "month,year")).then()
                .body("items.id", contains(102, 103));
        api.get("/charters", Map.of("precision", "range")).then()
                .body("items.id", contains(104, 105));
    }

    @Test
    void filtersAreCombined() {
        api.get("/charters", Map.of("rulerId", "valdemar_birgersson", "placeId", "1", "precision", "day",
                "from", "1260-01-01")).then()
                .body("items.id", contains(101));
    }

    @ParameterizedTest
    @CsvSource({
            "from, 1260-13-01",
            "to, 1260",
            "limit, 0",
            "limit, 1001",
            "limit, many",
            "offset, -1",
            "placeId, Stockholm",
            "precision, week",
            "precision, 'day,'",
            "rulerId, Birger-Jarl",
    })
    void invalidParameterIs400(String name, String value) {
        api.get("/charters", Map.of(name, value)).then()
                .statusCode(400)
                .contentType("application/problem+json")
                .body("status", equalTo(400));
    }

    @Test
    void reversedPeriodIs400() {
        api.get("/charters", Map.of("from", "1261-01-01", "to", "1260-01-01")).then().statusCode(400);
    }

    @Test
    void charterFields() {
        api.get("/charters/{charterId}", 101).then()
                .body("sdhkId", equalTo(1001))
                .body("date.from", equalTo("1260-06-15"))
                .body("date.to", equalTo("1260-06-15"))
                .body("date.precision", equalTo("day"))
                .body("issuers", contains("valdemar_birgersson"))
                .body("placeId", equalTo(1))
                .body("placeEvidence", equalTo("in_charter"))
                .body("placeSourceText", equalTo("i brevet \"Datum Stokholm\""))
                .body("placeCertainty", equalTo("high"))
                .body("coordinateCertainty", equalTo("high"))
                .body("recipientAndContent", equalTo("Till Uppsala domkyrka"))
                .body("note", nullValue())
                .body("sources.source", contains("SDHK", "Strömberg"))
                .body("sources[1].detail", equalTo("s. 45"));
    }

    @Test
    void charterKnownOnlyFromTheBookHasNoSdhkId() {
        api.get("/charters/{charterId}", 106).then()
                .body("sdhkId", nullValue())
                .body("placeEvidence", equalTo("book_only"));
    }

    /** yes wins over no and no over unknown; without a Strömberg row the answer is unknown. */
    @ParameterizedTest
    @CsvSource({
            "101, yes",
            "102, no",
            "103, unknown",
            "104, unknown",
            "105, yes",
            "108, unknown",
    })
    void inStromberg(int charterId, String expected) {
        api.get("/charters/{charterId}", charterId).then().body("inStromberg", equalTo(expected));
    }

    @Test
    void charterWithoutSources() {
        api.get("/charters/{charterId}", 108).then().body("sources", empty());
    }

    @Test
    void unknownCharterIs404() {
        api.get("/charters/{charterId}", 999).then()
                .statusCode(404)
                .contentType("application/problem+json");
    }
}
