# KLL Financial & Marketing Services

## Current application

- Frontend: static vanilla JavaScript, HTML and CSS generated from `frontend/` into `frontend/dist/`.
- Active APIs: ten Node.js/TypeScript services in `backend/`, connected to nine MySQL schemas.
- `backend/spring-backend/` contains a Java 21 / Spring Boot shadow migration. It is not the active frontend API stack.
- No production traffic is managed or switched by this repository.

## Build and verify

```powershell
npm.cmd run build
npm.cmd run backend:node-build
npm.cmd run start:check
```

`start:check` validates environment variables and runs read-only `SELECT 1` checks against all nine configured KLL schemas. It does not create, migrate, or seed databases.

## Start the current APIs

Create `backend/.env` from `backend/.env.example` with the correct environment-specific values, then run:

```powershell
npm.cmd start
```

The launcher checks environment and database connectivity before starting the Node supervisor. It does not serve the frontend. Serve `frontend/dist/` through a static web server and proxy same-origin `/api/` requests to `127.0.0.1:5000`. Keep service ports 5001–5009 private. Stop/restart and health scripts are in the repository root.

Do not use `backend/legacy-server.mjs` as a production server; it is the old file-backed demo and is no longer the root `npm start` target. The root start target does not create or reset admin users; administrator accounts are database-managed.

## Prepare a staging archive

```powershell
powershell.exe -ExecutionPolicy Bypass -File .\prepare-release.ps1
```

This builds the static frontend and Node APIs, runs the local preflight, then writes a timestamped archive and SHA-256 file under `releases/`. It excludes `.env`, local enquiry records, database backups, uploaded media and `node_modules`. Follow `KLL_DEPLOYMENT_GUIDE.md` and replace example domains/TLS settings before staging.

## Tests

- `npm.cmd --prefix backend test` — backend Jest/Supertest tests; some current admin-auth cases fail because the configured test login is rejected.
- `npx.cmd --prefix backend playwright test` — public, responsive and admin browser suites.
- `node --test backend/tests/faq-import.test.mjs` — verifies 91 FAQ import records and preserved duplicate entries.
- `powershell.exe -ExecutionPolicy Bypass -File .\build-all-services.ps1` — builds/tests the Spring shadow modules.

Read `KLL_TEST_REPORT.md`, `KLL_SECURITY_REVIEW.md`, and `KLL_DEPLOYMENT_GUIDE.md` for scope and outstanding blockers. This project is not yet accepted as the requested React + Vite + Spring Boot production stack; no deployment should be represented as production-ready until those blockers are closed.
