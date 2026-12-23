# KLL Database Account Isolation Plan

Status: proposed, not applied. Read-only `SHOW GRANTS` checks were run for each of the nine database URLs on 2026-12-21. They all resolve to one MySQL account. That account has `SELECT, INSERT, UPDATE, DELETE` on every one of the nine KLL schemas, so each configured service credential can access other service databases. It has only `USAGE` globally and no `GRANT OPTION`. This plan makes no permission changes.

## Runtime accounts

Create one account for each service, bound to the verified MySQL client host pattern:

| Service | Database | Runtime account | Runtime privileges |
|---|---|---|---|
| identity | `kll_identity_db` | `kll_identity_runtime` | SELECT, INSERT, UPDATE, DELETE on this schema only |
| enquiry | `kll_enquiry_db` | `kll_enquiry_runtime` | SELECT, INSERT, UPDATE, DELETE on this schema only |
| loan and eligibility | `kll_loan_db` | `kll_loan_runtime` | SELECT, INSERT, UPDATE, DELETE on this schema only |
| EMI | `kll_calculator_db` | `kll_calculator_runtime` | SELECT, INSERT, UPDATE, DELETE on this schema only |
| content | `kll_content_db` | `kll_content_runtime` | SELECT, INSERT, UPDATE, DELETE on this schema only |
| FAQ | `kll_faq_db` | `kll_faq_runtime` | SELECT, INSERT, UPDATE, DELETE on this schema only |
| feedback | `kll_feedback_db` | `kll_feedback_runtime` | SELECT, INSERT, UPDATE, DELETE on this schema only |
| partner | `kll_partner_db` | `kll_partner_runtime` | SELECT, INSERT, UPDATE, DELETE on this schema only |
| media | `kll_media_db` | `kll_media_runtime` | SELECT, INSERT, UPDATE, DELETE on this schema only |

Runtime accounts must have no global privileges, no CREATE/ALTER/DROP privileges, and no `GRANT OPTION`. Provision random secrets directly into the approved local secret store and each service's own environment variables. Do not put passwords in this plan or source control.

## Migration credentials

No migration currently runs in the Spring applications (`spring.jpa.hibernate.ddl-auto=none`; Flyway is disabled). Keep migration accounts separate from runtime accounts. When schema migration becomes necessary, create a time-limited account scoped to one target schema with only the DDL privileges required by the reviewed migration (`CREATE`, `ALTER`, `INDEX`, `REFERENCES` and required DML). Do not grant `DROP` or `GRANT OPTION` by default. Run migrations first against an isolated restored database, inspect the SQL, and obtain explicit approval before any source schema migration.

## Verification gate

Before replacing the shared account:

1. `backend/scripts/inspect-kll-runtime-grants.mjs` recorded `CURRENT_USER()` and `SHOW GRANTS` for each database URL without printing usernames or passwords. Result: one distinct account; DML on all nine KLL schemas; no global privilege beyond USAGE; no grant option.
2. Have the MySQL administrator create the nine scoped accounts and grants below only after this plan is approved. Do not revoke or narrow the shared account as part of this step.
3. Set each service's distinct runtime environment variables and verify `CURRENT_USER()` from each process without logging usernames or secrets.
4. For each account, verify the owning schema's health query and a safe read; verify a `SELECT` against a different KLL schema fails with permission denied.
5. Verify each service starts and completes its read/write integration tests. Each new runtime account must fail a read against every other KLL schema. Keep the existing shared account configured for rollback until those checks pass; do not widen its grants.

## MySQL administrator action required

The administrator must use the actual service-host value observed in step 1 in place of `<verified-host>` and provision secrets through the local secret store. For each row above, execute the equivalent scoped statements (example for FAQ):

```sql
CREATE USER 'kll_faq_runtime'@'<verified-host>' IDENTIFIED BY '<secret-manager-generated-secret>';
GRANT SELECT, INSERT, UPDATE, DELETE ON `kll_faq_db`.* TO 'kll_faq_runtime'@'<verified-host>';
```

Repeat with the matching account and database from the table. Do not run `GRANT ALL`, global grants, or `GRANT OPTION`. The migration account must be provisioned separately only when an isolated migration is scheduled.

## Current blocker

The active environment has not supplied or approved nine per-service credentials. Cross-database access is verified for the current account: it has DML on all nine KLL schemas. Per-service denial cannot pass until separate credentials are provisioned and injected. No account or grant changes were performed.
