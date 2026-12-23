# KLL Deployment Guide

Date: 2026-12-23

## Release status

This guide prepares the current app for a staging server. It does not deploy or switch production traffic. The active frontend is a static vanilla JavaScript/HTML/CSS build, and the active APIs are the ten Node.js services. The Spring Boot services are a separate shadow implementation; the frontend is not integrated with them. This is not the requested React + Vite + Spring production architecture, so production approval remains blocked.

The workspace deployment archive is intentionally separated from live data. It excludes `.env`, local enquiry JSON, database backups, uploads, logs, and `node_modules`.

## Server requirements

- Node.js 20+ and npm.
- Reachable MySQL 8 with all nine existing KLL schemas and an operator-approved service account.
- HTTPS reverse proxy / static web server (Nginx or IIS with ARR and URL Rewrite).
- Persistent media directory outside the release folder, included in backups.
- Secret manager or protected operator workflow to create `backend/.env` on the server.

Java 21 and Maven are required only for building/testing the separate Spring shadow project. Those JARs are not the active production API target.

## Build and stage

From the repository root:

```powershell
npm.cmd run build
npm.cmd run backend:node-build
npm.cmd run start:check
powershell.exe -ExecutionPolicy Bypass -File .\prepare-release.ps1
```

The release script repeats the builds and preflight, then writes an archive under `releases/`. The verified bundle prepared on 2026-12-23 is `releases/KLL-staging-20261223.zip` (262,191,439 bytes; SHA-256 `502ED335FFCFD556D13D5394D1D4D05437BA9E939D5A6F0CD497E85CEAC3CA96`). It does not provision or migrate the database. Install Node dependencies on the server from the backend lockfile; the archive includes compiled service code and generated Prisma clients.

## Server configuration

1. Extract the archive to a versioned application directory.
2. Create `backend/.env` from the variable names in `backend/.env.example` using server-specific secret values. Never copy the workspace `.env`.
3. Set `NODE_ENV=production`, distinct random JWT secrets (at least 32 characters), all nine database URLs, HTTPS `PUBLIC_ORIGIN`, and `KLL_MEDIA_STORAGE_DIR` to persistent storage outside the release directory.
4. Install runtime dependencies with `npm.cmd ci --prefix backend --omit=dev` (Windows) or `npm ci --prefix backend --omit=dev` (Linux).
5. Run `npm.cmd run start:check` / `npm run start:check`. It validates configuration and performs read-only `SELECT 1` checks against all nine databases.
6. Start services with `npm.cmd start` / `npm start`. The launcher checks the same prerequisites and starts the Node supervisor.
7. Configure the static host to serve `frontend/dist`, use `index.html` as the SPA fallback, and proxy `/api/` to `127.0.0.1:5000` without removing the `/api` prefix. Do not expose ports 5001–5009.
8. Configure TLS at the web server/load balancer and run `health-check.ps1` (Windows) or check all nine `/ready` routes plus `/api/v1/health` from the host.
9. Run the staging browser/API smoke suite before any production approval.

Example web-server templates are under `deployment/`. Replace all example domains and certificate paths before use.

## Database safety

- Do not run `db:provision` against established databases.
- Do not run migrations or `db:import-existing` as part of routine release startup.
- Take an encrypted backup, rehearse restore to isolated staging schemas, and verify row counts and application behavior before production maintenance.
- Do not change MySQL grants or seed role/permission records without approval.
- A valid admin acceptance account is required before release sign-off; the current local QA login returned 401.

## Health and rollback

For a staging failure, stop the new Node supervisor, route the staging proxy back to the previous static/API artifact, restore its environment configuration, restart it, then verify readiness and smoke tests. Do not restore a database unless an approved recovery decision calls for it; restoring overwrites data.

Useful commands on Windows: `restart-all-services.ps1`, `stop-all-services.ps1`, and `health-check.ps1`. On Linux, use the configured service manager to restart or stop the Node launcher; do not run multiple supervisors on the same ports.

## Go-live blockers

- Current runtime is not React + Vite + Spring Boot, and no production Java cutover has been accepted.
- Admin QA account is rejected; complete role and permission workflows are unverified in the current pass.
- Isolated backup restore rehearsal has not passed.
- Role-permission assignments are not authoritative across services.
- Production media durability/security acceptance and complete end-to-end security review remain open.
- The exact server OS, domain, TLS configuration, and secret-management integration have not been supplied, so this workspace cannot configure or deploy to a specific server yet.

No production deployment or traffic cutover has been performed.

