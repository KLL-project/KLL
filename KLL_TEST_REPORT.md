# KLL Website QA Report

## Stack separation build check — 2026-12-23

| Check | Result | Evidence |
|---|---|---|
| React/Vite production build | PASS | Vite built public, admin and admin-login entries. |
| Spring Boot packaging | PASS | Gateway and nine Java services packaged with `-DskipTests`. |
| Linux launcher syntax | PASS | `bash -n backend/spring-backend/start-services.sh`. |
| PowerShell script syntax | PASS | Deployment scripts parsed using PowerShell's AST parser. |
| Live server MySQL / Flyway startup | NOT RUN | This workspace update did not connect to the customer server. |
| Current React/browser/API regression | NOT RUN | Prior screenshots and browser checks predate this React/Vite transition. |
| Production deployment / traffic change | NOT RUN | No server deployment or traffic switch was made. |

The old Node API and its Node-specific test harness were removed. The latest Java build skipped tests, so this report does not claim current end-to-end acceptance. Earlier browser or API evidence should be treated as historical until rerun against the Spring gateway and current frontend build.

## Remaining blockers

Verify staging MySQL migrations and data persistence, admin authentication/roles, every form and route, responsive layouts, media storage, HTTPS/security controls and restore/rollback before production approval.
