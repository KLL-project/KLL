# KLL Project Audit

Audit update: 2026-12-23

## Current project layout

- React 19 + Vite frontend in `frontend/`.
- Java 21 Spring Boot gateway and nine services in `backend/spring-backend/`.
- MySQL 8 with nine KLL schemas and per-service Flyway migration resources.
- Former Node API, Prisma backend and backend-specific Node scripts removed from the repository. Node/npm remains a frontend build/development dependency for Vite.

## Evidence

- Vite production build passed.
- Maven packaged all ten Spring Boot applications successfully with tests skipped in the final packaging run.
- Spring launcher shell syntax and PowerShell script parsing passed.
- No deployment to the customer server, live MySQL migration, live data write, or production traffic switch was performed in this update.

## Open acceptance items

- Migrate the existing renderer/page templates to native React components.
- Validate every route, API operation, form, admin permission and responsive viewport against the current gateway.
- Verify Flyway and MySQL persistence on staging; confirm least-privilege grants and test restore.
- Review HTTPS, cookie/CSRF behavior, secret handling, media durability and monitoring.

Status: **PARTIALLY COMPLETE; NOT PRODUCTION READY.**
