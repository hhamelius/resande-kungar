package io.github.hhamelius.travellingkings.repository;

/** A database error. Mapped to 500 without exposing details to the client. */
public class DatabaseException extends RuntimeException {

    public DatabaseException(String message, Throwable cause) {
        super(message, cause);
    }
}
