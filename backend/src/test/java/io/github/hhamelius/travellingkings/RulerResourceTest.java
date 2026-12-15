package io.github.hhamelius.travellingkings;

import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.nullValue;

import io.quarkus.test.common.WithTestResource;
import io.quarkus.test.junit.QuarkusTest;
import org.junit.jupiter.api.Test;

@QuarkusTest
@WithTestResource(PostgresTestResource.class)
class RulerResourceTest {

    private final Api api = new Api(new ContractValidator());

    @Test
    void dynastiesAreInSwedishOrder() {
        api.get("/dynasties").then()
                .body("name", contains("Erikska ätten", "Folkungaätten", "Sverkerska ätten"))
                .body("id", contains(3, 2, 1));
    }

    @Test
    void rulersAreOrderedByStartOfReignWithUnknownLast() {
        api.get("/rulers").then()
                .body("id", contains("johan_sverkersson", "birger_jarl", "valdemar_birgersson", "unknown_holder"));
    }

    @Test
    void rulerHasDynastyAndFormalRole() {
        api.get("/rulers/{rulerId}", "birger_jarl").then()
                .body("name", equalTo("Birger jarl"))
                .body("role", equalTo("jarl"))
                .body("isFormalRuler", equalTo(false))
                .body("dynasty.id", equalTo(2))
                .body("dynasty.name", equalTo("Folkungaätten"))
                .body("reignStart", equalTo(1248))
                .body("reignEnd", equalTo(1266));
    }

    @Test
    void missingValuesAreNull() {
        api.get("/rulers/{rulerId}", "unknown_holder").then()
                .body("role", nullValue())
                .body("dynasty", nullValue())
                .body("reignStart", nullValue())
                .body("reignEnd", nullValue());
    }

    @Test
    void unknownRulerIsProblem404() {
        api.get("/rulers/{rulerId}", "no_such_ruler").then()
                .statusCode(404)
                .contentType("application/problem+json")
                .body("status", equalTo(404))
                .body("title", equalTo("Not Found"));
    }
}
