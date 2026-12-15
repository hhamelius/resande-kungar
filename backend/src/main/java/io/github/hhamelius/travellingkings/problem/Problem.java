package io.github.hhamelius.travellingkings.problem;

import com.fasterxml.jackson.annotation.JsonInclude;

/** Problem details (RFC 9457). Fields without a value are left out. */
@JsonInclude(JsonInclude.Include.NON_NULL)
public record Problem(String type, String title, int status, String detail) {

    public static final String MEDIA_TYPE = "application/problem+json";
}
