package io.github.hhamelius.travellingkings;

import static org.junit.jupiter.api.Assertions.fail;

import com.networknt.schema.Error;
import com.networknt.schema.InputFormat;
import com.networknt.schema.Schema;
import com.networknt.schema.SchemaLocation;
import com.networknt.schema.SchemaRegistry;
import com.networknt.schema.SchemaRegistryConfig;
import com.networknt.schema.dialect.Dialects;
import io.restassured.response.Response;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Iterator;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeSet;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.dataformat.yaml.YAMLMapper;

/**
 * Validates responses against api/openapi.yaml: the status code must be documented for the
 * operation, the content type must match, and the body must validate against the documented
 * schema (JSON Schema 2020-12 as used by OpenAPI 3.1, with format assertions such as date).
 * Every validated operation and status is recorded, so a test can check that the whole contract
 * has been exercised.
 */
public final class ContractValidator {

    private static final String DOCUMENT_IRI = "https://contract.invalid/openapi.json";
    private static final Set<String> HTTP_METHODS = Set.of("get", "put", "post", "delete", "patch", "head",
            "options", "trace");

    private final JsonNode contract;
    private final SchemaRegistry registry;
    private final ObjectMapper jsonMapper = new ObjectMapper();
    private final Set<String> exercised = new TreeSet<>();

    public ContractValidator() {
        this(Path.of(System.getProperty("contract.path", "../api/openapi.yaml")));
    }

    public ContractValidator(Path contractPath) {
        try {
            contract = new YAMLMapper().readTree(Files.readString(contractPath));
        } catch (IOException exception) {
            throw new IllegalStateException("Could not read the contract " + contractPath, exception);
        }
        String contractJson = jsonMapper.writeValueAsString(contract);
        registry = SchemaRegistry.withDefaultDialect(Dialects.getOpenApi31(), builder -> builder
                .schemaRegistryConfig(SchemaRegistryConfig.builder().formatAssertionsEnabled(true).build())
                .schemas(Map.of(DOCUMENT_IRI, contractJson)));
    }

    /** Validates a REST Assured response to {@code GET pathTemplate}. Returns the response. */
    public Response validate(String pathTemplate, Response response) {
        return validate("get", pathTemplate, response.statusCode(), response.contentType(), response.asString(),
                response);
    }

    <T> T validate(String method, String pathTemplate, int status, String contentType, String body, T result) {
        String operationPointer = "/paths/" + escape(pathTemplate) + "/" + method;
        if (contract.at(operationPointer).isMissingNode()) {
            fail("The contract has no operation " + method.toUpperCase() + " " + pathTemplate);
        }
        String responsePointer = operationPointer + "/responses/" + status;
        JsonNode responseNode = contract.at(responsePointer);
        if (responseNode.isMissingNode()) {
            fail(method.toUpperCase() + " " + pathTemplate + " answered " + status
                    + ", which the contract does not document");
        }
        if (responseNode.has("$ref")) {
            responsePointer = responseNode.get("$ref").asString().substring(1);
            responseNode = contract.at(responsePointer);
        }
        String mediaType = contentType == null ? "" : contentType.split(";")[0].trim();
        if (!responseNode.path("content").has(mediaType)) {
            fail(method.toUpperCase() + " " + pathTemplate + " " + status + " answered with content type '"
                    + mediaType + "', the contract documents " + responseNode.path("content").propertyNames());
        }
        exercised.add(key(method, pathTemplate, status));
        List<Error> errors = validateBody(responsePointer + "/content/" + escape(mediaType) + "/schema", body);
        if (!errors.isEmpty()) {
            fail(method.toUpperCase() + " " + pathTemplate + " " + status + " does not match the contract:\n"
                    + String.join("\n", errors.stream().map(Error::toString).toList()) + "\nBody: " + body);
        }
        return result;
    }

    /** Validates a JSON body against the schema at a JSON pointer in the contract. */
    public List<Error> validateBody(String schemaPointer, String body) {
        Schema schema = registry.getSchema(SchemaLocation.of(DOCUMENT_IRI + "#" + schemaPointer));
        return schema.validate(body, InputFormat.JSON);
    }

    /** Every documented operation and status that no response has been validated against. */
    public Set<String> unexercised() {
        Set<String> missing = new TreeSet<>();
        JsonNode paths = contract.path("paths");
        for (String path : paths.propertyNames()) {
            JsonNode pathItem = paths.get(path);
            for (String method : pathItem.propertyNames()) {
                if (!HTTP_METHODS.contains(method)) {
                    continue;
                }
                Iterator<String> statuses = pathItem.get(method).path("responses").propertyNames().iterator();
                while (statuses.hasNext()) {
                    String status = statuses.next();
                    String key = key(method, path, Integer.parseInt(status));
                    if (!exercised.contains(key)) {
                        missing.add(key);
                    }
                }
            }
        }
        return missing;
    }

    private static String key(String method, String path, int status) {
        return method.toUpperCase() + " " + path + " " + status;
    }

    /** Escapes a JSON pointer segment (RFC 6901). */
    private static String escape(String segment) {
        return segment.replace("~", "~0").replace("/", "~1");
    }
}
