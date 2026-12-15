package io.github.hhamelius.travellingkings;

import static io.restassured.RestAssured.given;

import io.restassured.response.Response;
import java.util.Map;

/** Calls the API and validates every response against the contract. */
final class Api {

    static final String BASE_PATH = "/api/v1";

    private final ContractValidator contract;

    Api(ContractValidator contract) {
        this.contract = contract;
    }

    Response get(String pathTemplate, Object... pathParameters) {
        return get(pathTemplate, Map.of(), pathParameters);
    }

    Response get(String pathTemplate, Map<String, ?> queryParameters, Object... pathParameters) {
        Response response = given()
                .queryParams(queryParameters)
                .get(BASE_PATH + pathTemplate, pathParameters);
        return contract.validate(pathTemplate, response);
    }
}
