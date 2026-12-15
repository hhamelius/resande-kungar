package io.github.hhamelius.travellingkings.api;

import io.github.hhamelius.travellingkings.problem.InvalidParameterException;
import java.time.LocalDate;
import java.time.format.DateTimeParseException;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import java.util.regex.Pattern;

/**
 * Parses query parameters, which arrive as strings. JAX-RS would answer a malformed number with
 * 404 and read any word other than "true" as false; the contract wants 400, so parsing is done
 * here.
 */
final class QueryParameters {

    static final Pattern RULER_ID = Pattern.compile("^[a-z0-9_]+$");
    static final Set<String> DATE_PRECISIONS = Set.of("day", "month", "year", "range");

    private QueryParameters() {
    }

    static LocalDate date(String name, String value) {
        if (value == null) {
            return null;
        }
        try {
            return LocalDate.parse(value);
        } catch (DateTimeParseException exception) {
            throw new InvalidParameterException(name + " must be a date in the form YYYY-MM-DD");
        }
    }

    /** Checks that the period from–to is not reversed. */
    static void period(LocalDate from, LocalDate to) {
        if (from != null && to != null && from.isAfter(to)) {
            throw new InvalidParameterException("from must not be after to");
        }
    }

    static Integer integer(String name, String value, Integer defaultValue, Integer minimum, Integer maximum) {
        if (value == null) {
            return defaultValue;
        }
        int number;
        try {
            number = Integer.parseInt(value);
        } catch (NumberFormatException exception) {
            throw new InvalidParameterException(name + " must be an integer");
        }
        if (minimum != null && number < minimum) {
            throw new InvalidParameterException(name + " must be at least " + minimum);
        }
        if (maximum != null && number > maximum) {
            throw new InvalidParameterException(name + " must be at most " + maximum);
        }
        return number;
    }

    static Boolean bool(String name, String value) {
        if (value == null) {
            return null;
        }
        return switch (value) {
            case "true" -> true;
            case "false" -> false;
            default -> throw new InvalidParameterException(name + " must be true or false");
        };
    }

    static String rulerId(String name, String value) {
        if (value != null && !RULER_ID.matcher(value).matches()) {
            throw new InvalidParameterException(name + " must match " + RULER_ID.pattern());
        }
        return value;
    }

    /** A comma-separated list of date precisions, e.g. day,month. */
    static List<String> datePrecisions(String name, String value) {
        if (value == null) {
            return null;
        }
        List<String> precisions = new ArrayList<>();
        for (String precision : value.split(",", -1)) {
            if (!DATE_PRECISIONS.contains(precision)) {
                throw new InvalidParameterException(name + " must be a comma-separated list of "
                        + String.join(", ", DATE_PRECISIONS.stream().sorted().toList()));
            }
            precisions.add(precision);
        }
        return precisions;
    }
}
