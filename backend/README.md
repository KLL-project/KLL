# KLL Java backend

The active backend is under `spring-backend/` and contains ten Java 21 Spring Boot services. The API gateway is port `5100`; services are bound to loopback ports `5101`–`5109`.

Build with `mvn -f spring-backend/pom.xml clean package`. Run on Linux with `bash spring-backend/start-services.sh`. That script reads the KLL runtime configuration, supplies JDBC settings to the Java processes, and waits for all readiness endpoints.

Flyway owns schema creation and updates. Each service has its SQL migrations in `spring-backend/<service>/src/main/resources/db/migration/`. Runtime services use the restricted `kll_app` account; Flyway uses the separate `kll_migrator` account.

Other top-level files in this folder are from the previous Node implementation. They are not referenced by the root build or start commands and are retained only during the backend transition.
