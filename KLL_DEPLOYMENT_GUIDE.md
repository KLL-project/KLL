# KLL Deployment Guide

## Runtime architecture

- Frontend: React 19 + Vite, built to `frontend/dist` and served by Nginx.
- Backend: Java 21 Spring Boot gateway and nine domain services. Gateway listens on `127.0.0.1:5100`; services use `5101`–`5109`.
- Database: MySQL 8 with nine KLL schemas. Each service owns its schema and has checked-in Flyway migrations.
- Node.js and npm are required only for the frontend Vite build and development server. There is no Node API runtime.

## Ubuntu 24.04 setup

Follow [deployment/DEPLOY_ON_UBUNTU.md](deployment/DEPLOY_ON_UBUNTU.md) for copyable clone, build, environment, systemd, firewall and health-check commands. Required tools are Java 21, Maven, Node.js 20.19+ or 22.12+, npm, curl and systemd. MySQL must already contain the nine schemas and dedicated `kll_app` and `kll_migrator` accounts. The setup does not create accounts, seed users or change permissions.

The checked-in service configs baseline existing non-empty Prisma schemas at Flyway V1. Partner baselines at V2 because the V2 columns are already in its existing schema. Media uses its existing Flyway V1/V2 history unchanged. Fresh empty schemas still run their normal V1 migrations. Back up all schemas before first service startup.

The setup starts the frontend preview on port 4173 and the gateway on loopback port 5100. For a production domain, use the provided Nginx example to proxy `/api/` to port 5100 and frontend requests to 4173, then add TLS. Keep ports 5100–5109 private to the host.

## Development

Start Spring services first with `bash backend/spring-backend/start-services.sh`. Then run `npm --prefix frontend run dev`; Vite listens on port `5173` and proxies `/api/` to port `5100`.

## Database and rollback

Spring starts Flyway with the migration account and uses the restricted application account for runtime queries. Back up the nine databases and rehearse restore on isolated schemas before release. Do not seed or change roles and permissions without approved data.

For rollback, restore the matching frontend artifact and Spring JAR set, restart `kll-spring`, and check gateway/service health. Restore a database only under an approved recovery decision because restore overwrites data.

## Current limits

The React entry still hosts the existing KLL renderer while its page templates move to JSX. The local frontend and Spring builds passed; current end-to-end browser acceptance, server MySQL migration, security acceptance and restore rehearsal remain unverified. No production traffic cutover has occurred.
