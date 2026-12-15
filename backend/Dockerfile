# Image for the backend. Built from the backend directory:
#   docker build -t resande-kungar-backend backend
# The base images exist for both amd64 (the server) and arm64 (Apple Silicon).

# The build stage runs on the build machine's own platform: the result (Java bytecode) is the
# same for every platform, so only the runtime stage below is built per platform
FROM --platform=$BUILDPLATFORM eclipse-temurin:21-jdk AS build
# The Maven wrapper needs unzip: without it, it fetches a tar.gz that does not match its checksum
RUN apt-get update \
    && apt-get install -y --no-install-recommends unzip \
    && rm -rf /var/lib/apt/lists/*
WORKDIR /build
# Dependencies first, so that they are cached as long as pom.xml is unchanged
COPY .mvn .mvn
COPY mvnw pom.xml ./
RUN ./mvnw -B -q dependency:go-offline
COPY src src
# The tests need Docker (Testcontainers) and are run by CI and ./mvnw verify, not here
RUN ./mvnw -B -q package -DskipTests

FROM eclipse-temurin:21-jre
WORKDIR /app
COPY --from=build /build/target/quarkus-app/ ./
USER ubuntu
EXPOSE 8080
# The connection is given with QUARKUS_DATASOURCE_JDBC_URL, QUARKUS_DATASOURCE_USERNAME and
# QUARKUS_DATASOURCE_PASSWORD (see README.md)
ENV QUARKUS_HTTP_HOST=0.0.0.0
CMD ["java", "-jar", "quarkus-run.jar"]
