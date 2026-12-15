package io.github.hhamelius.travellingkings.repository;

import io.github.hhamelius.travellingkings.model.Dynasty;
import io.github.hhamelius.travellingkings.model.Ruler;
import jakarta.enterprise.context.ApplicationScoped;
import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import javax.sql.DataSource;

@ApplicationScoped
public class RulerRepository {

    private static final String RULER_COLUMNS = """
            SELECT r.ruler_id, r.name, r.role, r.is_formal_ruler, r.reign_start, r.reign_end, r.note,
                   d.dynasty_id, d.name AS dynasty_name
            FROM ruler r
            LEFT JOIN dynasty d ON d.dynasty_id = r.dynasty_id
            """;

    private final DataSource dataSource;

    public RulerRepository(DataSource dataSource) {
        this.dataSource = dataSource;
    }

    public List<Dynasty> listDynasties() {
        String sql = "SELECT dynasty_id, name FROM dynasty ORDER BY name COLLATE " + Sql.SWEDISH_COLLATION
                + ", dynasty_id";
        try (Connection connection = dataSource.getConnection();
                PreparedStatement statement = connection.prepareStatement(sql);
                ResultSet resultSet = statement.executeQuery()) {
            List<Dynasty> dynasties = new ArrayList<>();
            while (resultSet.next()) {
                dynasties.add(new Dynasty(resultSet.getInt("dynasty_id"), resultSet.getString("name")));
            }
            return dynasties;
        } catch (SQLException exception) {
            throw new DatabaseException("Could not list dynasties", exception);
        }
    }

    /** All rulers ordered by start of reign; unknown start last, ties by id. */
    public List<Ruler> listRulers() {
        String sql = RULER_COLUMNS + "ORDER BY r.reign_start NULLS LAST, r.ruler_id";
        try (Connection connection = dataSource.getConnection();
                PreparedStatement statement = connection.prepareStatement(sql);
                ResultSet resultSet = statement.executeQuery()) {
            List<Ruler> rulers = new ArrayList<>();
            while (resultSet.next()) {
                rulers.add(mapRuler(resultSet));
            }
            return rulers;
        } catch (SQLException exception) {
            throw new DatabaseException("Could not list rulers", exception);
        }
    }

    public Optional<Ruler> findRuler(String rulerId) {
        String sql = RULER_COLUMNS + "WHERE r.ruler_id = ?";
        try (Connection connection = dataSource.getConnection();
                PreparedStatement statement = connection.prepareStatement(sql)) {
            statement.setString(1, rulerId);
            try (ResultSet resultSet = statement.executeQuery()) {
                return resultSet.next() ? Optional.of(mapRuler(resultSet)) : Optional.empty();
            }
        } catch (SQLException exception) {
            throw new DatabaseException("Could not read ruler " + rulerId, exception);
        }
    }

    private static Ruler mapRuler(ResultSet resultSet) throws SQLException {
        Integer dynastyId = Sql.getInteger(resultSet, "dynasty_id");
        Dynasty dynasty = dynastyId == null ? null : new Dynasty(dynastyId, resultSet.getString("dynasty_name"));
        return new Ruler(
                resultSet.getString("ruler_id"),
                resultSet.getString("name"),
                resultSet.getString("role"),
                resultSet.getBoolean("is_formal_ruler"),
                dynasty,
                Sql.getInteger(resultSet, "reign_start"),
                Sql.getInteger(resultSet, "reign_end"),
                resultSet.getString("note"));
    }
}
