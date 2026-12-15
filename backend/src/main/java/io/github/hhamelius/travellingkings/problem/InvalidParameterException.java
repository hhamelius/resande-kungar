package io.github.hhamelius.travellingkings.problem;

/** A request parameter that cannot be used. Answered with 400. */
public class InvalidParameterException extends RuntimeException {

    public InvalidParameterException(String message) {
        super(message);
    }
}
