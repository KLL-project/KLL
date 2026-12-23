# KLL Database Migration Report

## Current state — 2026-12-23

Spring Boot is the active backend. Nine KLL MySQL schemas are owned by the Java identity, enquiry, loan, EMI, content, FAQ, feedback, partner and media services. Flyway SQL migrations are stored with those modules and use a separate migration account from runtime queries.

## Preserving existing data

The application release does not seed business data. Keep current enquiries, FAQs, loan settings, calculator profiles, users, roles, partners, testimonials and media records. Back up all nine schemas before applying a migration and verify restoration on isolated targets. The current build does not prove restore safety or production database compatibility.

The service startup reads `MYSQL_HOST`, `MYSQL_PORT`, `MYSQL_APP_USER`, `MYSQL_APP_PASSWORD`, `MYSQL_MIGRATION_USER` and `MYSQL_MIGRATION_PASSWORD`. External MySQL grants and database creation remain operator-managed.

## Migration verification status

Flyway migration files are packaged with their owning Spring services. The Spring Maven package build passed locally with tests skipped in the final packaging run. No live server database migration or production data change was run as part of this repository update. Validate schema compatibility, current row counts, database grants and application workflows against staging before deployment.

## Remaining database work

- Verify runtime grants are least-privilege per service.
- Restore a full backup into isolated schemas and record checksums/counts.
- Run Flyway against that isolated restore and compare schema/data.
- Exercise read/write flows and rollback against staging before any production release.
