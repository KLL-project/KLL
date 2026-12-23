# KLL Deployment and Rollback

## Current preparation status — 2026-12-23

The root `npm start` now points to `backend/scripts/start-production.mjs`, which validates required settings and checks all nine MySQL schemas using read-only `SELECT 1` before starting services. `npm run start:check` performs those checks without starting services. Node media storage now honors `KLL_MEDIA_STORAGE_DIR`; production configuration must set it to persistent storage outside the release directory.

`prepare-release.ps1` builds the static frontend and Node services, runs the local preflight, and creates a timestamped archive plus SHA-256 file under `releases/`. The archive excludes `.env`, local enquiry data, database backups, uploads and `node_modules`. It targets the current static frontend + Node API deployment, not the Spring shadow stack.

Production is still not accepted or deployed. The server OS/hostname/TLS and secret-manager settings are unknown; admin QA login is blocked; isolated database restore is unverified; and the requested React + Vite + Spring runtime is not the application currently integrated with the public site.

Production release and traffic cutover have not been authorized. Use only after acceptance and explicit approval.

The Spring Boot 4.2.1 migration runs in shadow on 5100–5109; Identity, Enquiry, FAQ, Content, Feedback, Partner and Media route groups use Java to differing tested scopes, and the Node gateway remains the frontend entry. All ten Java readiness checks passed after Media changes. Media multipart upload and lifecycle checks passed twice through the gateway. Media uses local disk and has not passed production storage durability acceptance. Do not retire Node or point the website to Spring until the remaining API, security and data migration tests pass. Flyway is disabled on the source databases.

## Deployment

Current branch verification is documented in `KLL_TEST_REPORT.md`. Latest backup output: `backend/run/backups/final`; its nine SQL files are non-empty and SHA-256 recorded in `manifest.json`. A restore rehearsal has not passed because a separate restore-only account and explicit confirmation are still required. Do not treat backup creation as restore verification.

1. Record application revisions and environment variable names without secret values.
2. Verify all ten readiness endpoints and the externally managed MySQL connection.
3. Back up all nine KLL databases to encrypted, access-controlled storage.
4. Restore the backup to staging and verify it. Rehearse reviewed migrations there first.
5. Build/deploy app artifacts behind HTTPS, then run health, API and browser smoke checks.
6. Enable traffic only with explicit approval and monitor logs and database errors.

## Rollback

1. Route traffic to the prior frontend artifact or disable the new gateway proxy route.
2. If needed, stop KLL Node services with `stop-all-services.ps1`; this does not manage MySQL.
3. Restore prior app artifacts/configuration, start services, and run `health-check.ps1`.
4. Restore a database backup only under an approved recovery decision; restore overwrites current data and requires a maintenance window.

## MySQL backup / restore command shape

Use installed MySQL 8 client tools and an operator-protected option file. Never put passwords in command arguments or shell history. Test restore on a disposable/staging target first.

```text
mysqldump --defaults-extra-file=<protected-option-file> --host=<mysql-host> --port=<mysql-port> --single-transaction --databases kll_identity_db kll_enquiry_db kll_loan_db kll_calculator_db kll_content_db kll_faq_db kll_feedback_db kll_partner_db kll_media_db > <protected-backup-file>
mysql --defaults-extra-file=<protected-option-file> --host=<mysql-host> --port=<mysql-port> < <protected-backup-file>
```
