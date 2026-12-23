# KLL Implementation Report

## Stack separation — 2026-12-23

- React 19 + Vite frontend source is under `frontend/`; assets are served from `frontend/public/assets/`.
- Java 21 / Spring Boot backend is under `backend/spring-backend/`; gateway plus nine domain services use ports 5100–5109.
- Removed the former Node API, Prisma schemas, API supervisor, backend npm manifest and legacy Node test harness from the repository. The frontend still uses Node/npm as its React/Vite development and build toolchain; no Node API process is required or started.
- Added Flyway migration files to each Java service and changed gateway configuration to route API areas to Spring services.
- Updated Windows service wrappers, Linux launcher, systemd example, release package script and deployment/API documentation to use Spring Boot.

## Build evidence

- React/Vite frontend production build: PASS (2026-12-23).
- Spring Boot reactor packaging: PASS for gateway and nine domain modules (2026-12-23; `-DskipTests`).
- Linux launcher Bash syntax: PASS.
- PowerShell deployment scripts parsed without syntax errors.

## Remaining work

The React application still hosts the existing KLL renderer while individual page templates are migrated to JSX. Full API/browser parity, staging MySQL migrations and persistence, admin roles, security acceptance, mobile visual regression, durable media storage and backup restoration remain unverified. The code has not been deployed or switched to production traffic. This is not a production-readiness claim.
