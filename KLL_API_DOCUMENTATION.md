# KLL API Documentation

## Active API runtime

The active API is the Java 21 Spring Boot gateway at `http://127.0.0.1:5100` (loopback only). The React frontend uses same-origin `/api/` requests; Vite proxies those requests to the gateway on port 5100 during development. Nine domain services listen privately on ports 5101–5109.

The API retains the versioned `/api/v1` contract. The gateway routes identity/auth, enquiries, loan eligibility, EMI, content, FAQ, feedback/testimonials, partners/rates and media to Spring services. Route ownership and request/response validation are defined in `backend/spring-backend/gateway` and each domain module. Unknown `/api/v1` routes return 404.

## Health

- `GET /actuator/health/readiness` on the gateway and each service reports readiness.
- `GET /api/v1/health` on the gateway checks all nine domain services.

## Database behavior

Each service connects to its own KLL MySQL schema. Spring Boot starts Flyway with `MYSQL_MIGRATION_USER` and `MYSQL_MIGRATION_PASSWORD`; application queries use `MYSQL_APP_USER` and `MYSQL_APP_PASSWORD`. SQL migrations are checked in under each module's `src/main/resources/db/migration/` directory.

This document does not claim every former admin workflow has parity. Exercise each controller operation and role against staging MySQL before production.
