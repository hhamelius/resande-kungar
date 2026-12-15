package io.github.hhamelius.travellingkings.repository;

import io.github.hhamelius.travellingkings.model.Charter;
import io.github.hhamelius.travellingkings.model.CharterFilter;
import io.github.hhamelius.travellingkings.model.CharterSource;
import io.github.hhamelius.travellingkings.model.DateRange;
import io.github.hhamelius.travellingkings.model.Place;
import jakarta.enterprise.context.ApplicationScoped;
import java.sql.Connection;
import java.sql.Date;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.TreeSet;
import java.util.stream.Collectors;
import javax.sql.DataSource;

/**
 * Reads charters. A list of charters is read with a fixed number of queries regardless of its
 * length: one for the charters, one each for their issuers, sources and places. All queries for
 * one response run in the same snapshot of the data.
 */
@ApplicationScoped
public class CharterRepository {

    static final String STROMBERG_SOURCE = "Strömberg";

    private static final String CHARTER_COLUMNS = """
            SELECT c.charter_id, c.sdhk_id, c.date_from, c.date_to, c.date_precision, c.place_id,
                   c.place_evidence, c.place_source_text, c.place_certainty, c.coordinate_certainty,
                   c.recipient_and_content, c.note
            FROM charter c
            """;

    /**
     * Travel order: by the midpoint of the date range, then by date_from, then by id. Ordering by
     * the sum of the day numbers of from and to gives the same order as the midpoint without
     * computing a fractional day. The midpoint is never returned or stored.
     */
    private static final String TRAVEL_ORDER = """
            ORDER BY (c.date_from - DATE '0001-01-01') + (c.date_to - DATE '0001-01-01'),
                     c.date_from, c.charter_id
            """;

    private final DataSource dataSource;

    public CharterRepository(DataSource dataSource) {
        this.dataSource = dataSource;
    }

    /** Charters and each place they reference, once, ordered by id. */
    public record ChartersWithPlaces(List<Charter> charters, List<Place> places) {
    }

    public record Page(List<Charter> charters, List<Place> places, long total) {
    }

    /** One page of charters matching the filter, ordered by date_from, then by id. */
    public Page listCharters(CharterFilter filter, int limit, int offset) {
        List<Object> parameters = new ArrayList<>();
        String where = whereClause(filter, parameters);
        try (Connection connection = snapshotConnection()) {
            long total;
            try (PreparedStatement statement = connection.prepareStatement(
                    "SELECT count(*) FROM charter c " + where)) {
                bind(connection, statement, parameters);
                try (ResultSet resultSet = statement.executeQuery()) {
                    resultSet.next();
                    total = resultSet.getLong(1);
                }
            }
            List<Object> pageParameters = new ArrayList<>(parameters);
            pageParameters.add(limit);
            pageParameters.add(offset);
            List<Charter> charters = queryCharters(connection,
                    CHARTER_COLUMNS + where + "ORDER BY c.date_from, c.charter_id LIMIT ? OFFSET ?",
                    pageParameters);
            List<Place> places = PlaceRepository.findPlaces(connection, placeIdsOf(charters));
            connection.commit();
            return new Page(charters, places, total);
        } catch (SQLException exception) {
            throw new DatabaseException("Could not list charters", exception);
        }
    }

    public Optional<Charter> findCharter(int charterId) {
        try (Connection connection = snapshotConnection()) {
            List<Charter> charters = queryCharters(connection, CHARTER_COLUMNS + "WHERE c.charter_id = ?",
                    List.of(charterId));
            connection.commit();
            return charters.stream().findFirst();
        } catch (SQLException exception) {
            throw new DatabaseException("Could not read charter " + charterId, exception);
        }
    }

    /**
     * A ruler's charters in travel order, optionally limited to those overlapping a period.
     * Charters without a known place are included.
     */
    public ChartersWithPlaces listItinerary(String rulerId, LocalDate from, LocalDate to) {
        List<Object> parameters = new ArrayList<>();
        String where = whereClause(new CharterFilter(rulerId, null, from, to, null), parameters);
        try (Connection connection = snapshotConnection()) {
            List<Charter> charters = queryCharters(connection, CHARTER_COLUMNS + where + TRAVEL_ORDER, parameters);
            List<Place> places = PlaceRepository.findPlaces(connection, placeIdsOf(charters));
            connection.commit();
            return new ChartersWithPlaces(charters, places);
        } catch (SQLException exception) {
            throw new DatabaseException("Could not read the itinerary of " + rulerId, exception);
        }
    }

    /**
     * A connection whose queries all see the same snapshot of the data (REPEATABLE READ), so that
     * the count, the charters, their issuers, sources and places agree even if the ETL reloads
     * the data in between. The pool resets auto-commit and isolation when the connection is returned.
     */
    private Connection snapshotConnection() throws SQLException {
        Connection connection = dataSource.getConnection();
        try {
            connection.setAutoCommit(false);
            connection.setTransactionIsolation(Connection.TRANSACTION_REPEATABLE_READ);
            return connection;
        } catch (SQLException exception) {
            connection.close();
            throw exception;
        }
    }

    /** Each place referenced by the charters, once. */
    private static TreeSet<Integer> placeIdsOf(List<Charter> charters) {
        return charters.stream()
                .map(Charter::placeId)
                .filter(Objects::nonNull)
                .collect(Collectors.toCollection(TreeSet::new));
    }

    private static String whereClause(CharterFilter filter, List<Object> parameters) {
        List<String> conditions = new ArrayList<>();
        if (filter.rulerId() != null) {
            conditions.add("EXISTS (SELECT 1 FROM charter_issuer ci"
                    + " WHERE ci.charter_id = c.charter_id AND ci.ruler_id = ?)");
            parameters.add(filter.rulerId());
        }
        if (filter.placeId() != null) {
            conditions.add("c.place_id = ?");
            parameters.add(filter.placeId());
        }
        // Overlap with the period: the charter may lie in it
        if (filter.from() != null) {
            conditions.add("c.date_to >= ?");
            parameters.add(Date.valueOf(filter.from()));
        }
        if (filter.to() != null) {
            conditions.add("c.date_from <= ?");
            parameters.add(Date.valueOf(filter.to()));
        }
        if (filter.precisions() != null) {
            conditions.add("c.date_precision = ANY (?)");
            parameters.add(filter.precisions().toArray(String[]::new));
        }
        return conditions.isEmpty() ? "" : "WHERE " + String.join("\n  AND ", conditions) + "\n";
    }

    private static void bind(Connection connection, PreparedStatement statement, List<Object> parameters)
            throws SQLException {
        for (int index = 0; index < parameters.size(); index++) {
            Object parameter = parameters.get(index);
            if (parameter instanceof String[] values) {
                statement.setArray(index + 1, connection.createArrayOf("text", values));
            } else {
                statement.setObject(index + 1, parameter);
            }
        }
    }

    /** Runs a charter query and adds issuers and sources with one query each. */
    private static List<Charter> queryCharters(Connection connection, String sql, List<Object> parameters)
            throws SQLException {
        List<CharterRow> rows = new ArrayList<>();
        try (PreparedStatement statement = connection.prepareStatement(sql)) {
            bind(connection, statement, parameters);
            try (ResultSet resultSet = statement.executeQuery()) {
                while (resultSet.next()) {
                    rows.add(CharterRow.from(resultSet));
                }
            }
        }
        if (rows.isEmpty()) {
            return List.of();
        }
        Integer[] charterIds = rows.stream().map(CharterRow::charterId).toArray(Integer[]::new);
        Map<Integer, List<String>> issuers = readIssuers(connection, charterIds);
        Map<Integer, List<CharterSource>> sources = readSources(connection, charterIds);
        List<Charter> charters = new ArrayList<>(rows.size());
        for (CharterRow row : rows) {
            List<CharterSource> charterSources = sources.getOrDefault(row.charterId(), List.of());
            charters.add(row.toCharter(issuers.getOrDefault(row.charterId(), List.of()), charterSources,
                    inStromberg(charterSources)));
        }
        return charters;
    }

    private static Map<Integer, List<String>> readIssuers(Connection connection, Integer[] charterIds)
            throws SQLException {
        Map<Integer, List<String>> issuers = new HashMap<>();
        try (PreparedStatement statement = connection.prepareStatement(
                "SELECT charter_id, ruler_id FROM charter_issuer WHERE charter_id = ANY (?)"
                        + " ORDER BY charter_id, ruler_id")) {
            statement.setArray(1, connection.createArrayOf("integer", charterIds));
            try (ResultSet resultSet = statement.executeQuery()) {
                while (resultSet.next()) {
                    issuers.computeIfAbsent(resultSet.getInt("charter_id"), id -> new ArrayList<>())
                            .add(resultSet.getString("ruler_id"));
                }
            }
        }
        return issuers;
    }

    private static Map<Integer, List<CharterSource>> readSources(Connection connection, Integer[] charterIds)
            throws SQLException {
        Map<Integer, List<CharterSource>> sources = new HashMap<>();
        try (PreparedStatement statement = connection.prepareStatement(
                "SELECT charter_id, source, status, detail FROM charter_source WHERE charter_id = ANY (?)"
                        + " ORDER BY charter_id, source, source_file")) {
            statement.setArray(1, connection.createArrayOf("integer", charterIds));
            try (ResultSet resultSet = statement.executeQuery()) {
                while (resultSet.next()) {
                    sources.computeIfAbsent(resultSet.getInt("charter_id"), id -> new ArrayList<>())
                            .add(new CharterSource(resultSet.getString("source"), resultSet.getString("status"),
                                    resultSet.getString("detail")));
                }
            }
        }
        return sources;
    }

    /**
     * Whether the charter is in Strömberg's book, from its Strömberg source rows. With several rows
     * (from different source files) yes wins over no, and no over unknown, as in the itinerary
     * view. Without any Strömberg row the answer is unknown, never guessed.
     */
    static String inStromberg(List<CharterSource> sources) {
        boolean anyNo = false;
        for (CharterSource source : sources) {
            if (STROMBERG_SOURCE.equals(source.source())) {
                if ("yes".equals(source.status())) {
                    return "yes";
                }
                anyNo |= "no".equals(source.status());
            }
        }
        return anyNo ? "no" : "unknown";
    }

    private record CharterRow(
            int charterId,
            Integer sdhkId,
            DateRange date,
            Integer placeId,
            String placeEvidence,
            String placeSourceText,
            String placeCertainty,
            String coordinateCertainty,
            String recipientAndContent,
            String note) {

        static CharterRow from(ResultSet resultSet) throws SQLException {
            return new CharterRow(
                    resultSet.getInt("charter_id"),
                    Sql.getInteger(resultSet, "sdhk_id"),
                    new DateRange(
                            resultSet.getObject("date_from", LocalDate.class),
                            resultSet.getObject("date_to", LocalDate.class),
                            resultSet.getString("date_precision")),
                    Sql.getInteger(resultSet, "place_id"),
                    resultSet.getString("place_evidence"),
                    resultSet.getString("place_source_text"),
                    resultSet.getString("place_certainty"),
                    resultSet.getString("coordinate_certainty"),
                    resultSet.getString("recipient_and_content"),
                    resultSet.getString("note"));
        }

        Charter toCharter(List<String> issuers, List<CharterSource> sources, String inStromberg) {
            return new Charter(charterId, sdhkId, date, issuers, placeId, placeEvidence, placeSourceText,
                    placeCertainty, coordinateCertainty, inStromberg, recipientAndContent, note, sources);
        }
    }
}
