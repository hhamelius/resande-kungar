package io.github.hhamelius.travellingkings.problem;

/** No resource with the requested id. Answered with 404. */
public class ResourceNotFoundException extends RuntimeException {

    public ResourceNotFoundException(String message) {
        super(message);
    }
}
