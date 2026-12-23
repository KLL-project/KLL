# KLL Java backend

This directory contains the Java 21 Spring Boot backend under `spring-backend/`. It includes the gateway and nine domain services. No Node API source, Prisma schemas, or Node service supervisor is retained here.

Build with:

```bash
mvn -f spring-backend/pom.xml clean package
```

Run on Linux with:

```bash
bash spring-backend/start-services.sh
```

The launcher reads database, JWT and media settings from the protected environment file and waits for all ten readiness endpoints. Runtime queries use `MYSQL_APP_USER`; Flyway uses `MYSQL_MIGRATION_USER`. Each service applies the SQL migrations in its own `src/main/resources/db/migration/` folder.

Node/npm is used by the separate React frontend toolchain only.
