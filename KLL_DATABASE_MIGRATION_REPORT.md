# KLL Database Migration Report

Date: 2026-12-21. The current migration is additive at the application layer; existing MySQL databases and Node Prisma tables have not been altered for Spring.

## Existing sources

The nine existing databases are `kll_identity_db`, `kll_enquiry_db`, `kll_loan_db`, `kll_calculator_db`, `kll_content_db`, `kll_faq_db`, `kll_feedback_db`, `kll_partner_db`, and `kll_media_db` on the externally managed MySQL endpoint `127.0.0.1:3309`. Current Prisma schema files are under `backend/prisma/services/<service>/schema.prisma`; their migration histories remain intact.

Imported baseline counts previously verified against the live service: 8 enquiries, 91 FAQs in 18 categories (including the five flagged repeated occurrences), 12 loan categories, 19 services, one eligibility settings row and three EMI profiles. These are historical baseline values; final current counts must be re-queried before any cutover.

## Preservation and backups

The latest Node-era full backup set is `backend/run/backups/final`. All nine SQL dumps are non-empty and SHA-256 values were independently rechecked against `manifest.json`. This confirms backup-file integrity, not successful database restoration.

The restore script targets only the fixed isolated names `kll_restore_test_20261221_<service>_db`. It has not run because the separately scoped restore account is not configured/confirmed. The source databases were not used as restore targets. No production or source restore was performed.

## Flyway plan

- Do not replay Prisma migration SQL automatically as Flyway.
- Do not enable Hibernate schema creation or automatic Flyway migrations on the nine source databases.
- First restore into isolated target databases using a dedicated account limited to those databases.
- Compare `information_schema` columns, indexes, constraints, current record counts, and representative FAQ/enquiry/settings records against the backup/source.
- Design one Flyway baseline per service from the inspected live schema. Verify Hibernate mappings against the isolated copy with DDL validation only.
- Record Flyway history only on isolated targets first. Source database baseline/write requires a separately reviewed maintenance plan and explicit approval.

## Current Spring status

Spring Boot 4.2.1 services are running on separate shadow ports and all nine service readiness probes report a live MySQL connection. JPA is configured with schema generation disabled; Flyway remains disabled. The Java EMI service reads three profiles and Java loan reads the active eligibility settings. Java FAQ reads the live 91 FAQ rows. These are read-only validations; no Flyway migrations or schema changes have been applied.

Read-only grant inspection (`node backend/scripts/inspect-kll-runtime-grants.mjs`) found one distinct account across the nine URLs. It has SELECT/INSERT/UPDATE/DELETE on all nine KLL schemas, USAGE globally, and no GRANT OPTION. Thus cross-database access is not isolated. The proposed scoped-account plan and exact administrator action are documented in [KLL_DATABASE_ACCOUNT_ISOLATION_PLAN.md](KLL_DATABASE_ACCOUNT_ISOLATION_PLAN.md). No accounts or grants were changed.

The proposed non-applied nine-account plan and exact administrator action are documented in [KLL_DATABASE_ACCOUNT_ISOLATION_PLAN.md](KLL_DATABASE_ACCOUNT_ISOLATION_PLAN.md). The local session did not have MySQL client tools or administrator grant output, so current grants and cross-database access could not be inspected. No accounts or grants were changed. Java FAQ CRUD was exercised against the existing FAQ schema; no schema migration ran.

