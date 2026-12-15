package io.github.hhamelius.travellingkings;

import io.quarkus.test.common.QuarkusTestResourceLifecycleManager;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.SQLException;
import java.sql.Statement;
import java.util.Map;
import org.flywaydb.core.Flyway;
import org.testcontainers.postgresql.PostgreSQLContainer;

/**
 * A real Postgres (same major version as db/compose.yaml) with the schema from the Flyway
 * migrations in db/migrations and the test data in test-data.sql.
 */
public class PostgresTestResource implements QuarkusTestResourceLifecycleManager {

    private PostgreSQLContainer postgres;

    @Override
    public Map<String, String> start() {
        postgres = new PostgreSQLContainer("postgres:17");
        postgres.start();
        Path migrations = Path.of(System.getProperty("migrations.path", "../db/migrations")).toAbsolutePath();
        if (!Files.isDirectory(migrations)) {
            throw new IllegalStateException("No migrations at " + migrations);
        }
        Flyway.configure()
                .dataSource(postgres.getJdbcUrl(), postgres.getUsername(), postgres.getPassword())
                .locations("filesystem:" + migrations)
                .load()
                .migrate();
        loadTestData();
        return Map.of(
                "quarkus.datasource.jdbc.url", postgres.getJdbcUrl(),
                "quarkus.datasource.username", postgres.getUsername(),
                "quarkus.datasource.password", postgres.getPassword());
    }

    private void loadTestData() {
        try (InputStream input = PostgresTestResource.class.getResourceAsStream("/test-data.sql");
                Connection connection = DriverManager.getConnection(postgres.getJdbcUrl(), postgres.getUsername(),
                        postgres.getPassword());
                Statement statement = connection.createStatement()) {
            statement.execute(new String(input.readAllBytes(), StandardCharsets.UTF_8));
        } catch (IOException | SQLException exception) {
            throw new IllegalStateException("Could not load test data", exception);
        }
    }

    @Override
    public void stop() {
        if (postgres != null) {
            postgres.stop();
        }
    }
}
