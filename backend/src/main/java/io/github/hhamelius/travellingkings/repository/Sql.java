package io.github.hhamelius.travellingkings.repository;

import java.sql.ResultSet;
import java.sql.SQLException;

/** Small JDBC helpers shared by the repositories. */
final class Sql {

    /**
     * Names are sorted in Swedish order (å, ä, ö after z). The ICU collation is part of the
     * official Postgres images.
     */
    static final String SWEDISH_COLLATION = "\"sv-SE-x-icu\"";

    private Sql() {
    }

    static Integer getInteger(ResultSet resultSet, String column) throws SQLException {
        int value = resultSet.getInt(column);
        return resultSet.wasNull() ? null : value;
    }

    static Double getDouble(ResultSet resultSet, String column) throws SQLException {
        double value = resultSet.getDouble(column);
        return resultSet.wasNull() ? null : value;
    }
}
