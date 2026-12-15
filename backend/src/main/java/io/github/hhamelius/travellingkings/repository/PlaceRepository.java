package io.github.hhamelius.travellingkings.repository;

import io.github.hhamelius.travellingkings.model.Location;
import io.github.hhamelius.travellingkings.model.Place;
import jakarta.enterprise.context.ApplicationScoped;
import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.ArrayList;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import javax.sql.DataSource;

@ApplicationScoped
public class PlaceRepository {

    private static final String PLACE_COLUMNS = """
            SELECT p.place_id, p.name, p.latitude, p.longitude, p.place_type, p.location_precision,
                   p.identification, p.uncertainty_radius_km, p.comment, p.review_reason
            FROM place p
            """;

    private final DataSource dataSource;

    public PlaceRepository(DataSource dataSource) {
        this.dataSource = dataSource;
    }

    /**
     * Places that occur in at least one charter, ordered by name.
     *
     * @param needsReview true for only places with a review reason, false for only those without,
     *                    null for all
     */
    public List<Place> listPlacesWithCharters(Boolean needsReview) {
        StringBuilder sql = new StringBuilder(PLACE_COLUMNS)
                .append("WHERE EXISTS (SELECT 1 FROM charter c WHERE c.place_id = p.place_id)\n");
        if (needsReview != null) {
            sql.append(needsReview ? "AND p.review_reason IS NOT NULL\n" : "AND p.review_reason IS NULL\n");
        }
        sql.append("ORDER BY p.name COLLATE ").append(Sql.SWEDISH_COLLATION).append(", p.place_id");
        try (Connection connection = dataSource.getConnection();
                PreparedStatement statement = connection.prepareStatement(sql.toString());
                ResultSet resultSet = statement.executeQuery()) {
            List<Place> places = new ArrayList<>();
            while (resultSet.next()) {
                places.add(mapPlace(resultSet));
            }
            return places;
        } catch (SQLException exception) {
            throw new DatabaseException("Could not list places", exception);
        }
    }

    public Optional<Place> findPlace(int placeId) {
        try (Connection connection = dataSource.getConnection();
                PreparedStatement statement = connection.prepareStatement(PLACE_COLUMNS + "WHERE p.place_id = ?")) {
            statement.setInt(1, placeId);
            try (ResultSet resultSet = statement.executeQuery()) {
                return resultSet.next() ? Optional.of(mapPlace(resultSet)) : Optional.empty();
            }
        } catch (SQLException exception) {
            throw new DatabaseException("Could not read place " + placeId, exception);
        }
    }

    /** The given places, each once, ordered by id. Used for the places list of charter responses. */
    public List<Place> findPlaces(Collection<Integer> placeIds) {
        if (placeIds.isEmpty()) {
            return List.of();
        }
        try (Connection connection = dataSource.getConnection();
                PreparedStatement statement = connection.prepareStatement(
                        PLACE_COLUMNS + "WHERE p.place_id = ANY (?) ORDER BY p.place_id")) {
            statement.setArray(1, connection.createArrayOf("integer", placeIds.toArray()));
            try (ResultSet resultSet = statement.executeQuery()) {
                List<Place> places = new ArrayList<>();
                while (resultSet.next()) {
                    places.add(mapPlace(resultSet));
                }
                return places;
            }
        } catch (SQLException exception) {
            throw new DatabaseException("Could not read places", exception);
        }
    }

    private static Place mapPlace(ResultSet resultSet) throws SQLException {
        Double latitude = Sql.getDouble(resultSet, "latitude");
        Double longitude = Sql.getDouble(resultSet, "longitude");
        // The schema guarantees that both or neither are set
        Location location = latitude == null || longitude == null ? null : new Location(latitude, longitude);
        return new Place(
                resultSet.getInt("place_id"),
                resultSet.getString("name"),
                location,
                resultSet.getString("place_type"),
                resultSet.getString("location_precision"),
                resultSet.getString("identification"),
                Sql.getDouble(resultSet, "uncertainty_radius_km"),
                resultSet.getString("comment"),
                resultSet.getString("review_reason"));
    }
}
