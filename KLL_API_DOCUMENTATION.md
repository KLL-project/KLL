# KLL API Documentation

## Active API runtime

The active API is the Java 21 Spring Boot gateway at `http://127.0.0.1:5100` (loopback only). The React frontend uses same-origin `/api/` requests; Vite proxies these requests to the gateway on port 5100 during development. The nine domain services listen privately on ports 5101–5109.

The API keeps the existing versioned `/api/v1` contract. The gateway routes identity/auth, enquiries, loan eligibility, EMI, content, FAQ, feedback/testimonials, partners/rates and media to their corresponding Spring services. Route ownership and implementation are in `backend/spring-backend/gateway` and each domain module. Unknown `/api/v1` routes return 404.

## Health

- `GET /actuator/health/readiness` on the gateway and each service reports readiness.
- `GET /api/v1/health` on the gateway checks all nine domain services.

## Database behavior

Each service connects to its own KLL MySQL schema. Spring Boot starts Flyway with `MYSQL_MIGRATION_USER` / `MYSQL_MIGRATION_PASSWORD`; application queries use `MYSQL_APP_USER` / `MYSQL_APP_PASSWORD`. SQL migrations are checked in under each module's `src/main/resources/db/migration/` directory. Do not use Prisma or the former Node migration commands.

## API contract notes

Request and response DTOs, validation and access checks are defined in the Spring controllers. This document describes the active runtime and does not claim every former Node admin workflow has parity. Before a production cutover, exercise each controller operation and role against the deployed MySQL schemas. Do not seed permissions or roles without approved client data.
