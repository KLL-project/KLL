# KLL Deployment and Rollback

## Runtime

- Frontend: React + Vite static build in `frontend/dist`.
- Backend: Java 21 Spring Boot gateway and nine Spring services under `backend/spring-backend`.
- Database: MySQL 8; Flyway applies the checked-in SQL migrations at service startup.
- Node.js is used only as the React/Vite build toolchain. No Node API process is part of the active runtime.

## Build

```bash
npm ci --prefix frontend
npm --prefix frontend run build
mvn -f backend/spring-backend/pom.xml clean package
```

Deploy `frontend/dist`, the ten Spring Boot JARs, the launcher, and the Nginx/systemd configuration. Keep the runtime environment file outside the repository at `/etc/kll/kll.env`, owned by the service account and mode `0600`.

Required runtime settings: `MYSQL_HOST`, `MYSQL_PORT`, `MYSQL_APP_USER`, `MYSQL_APP_PASSWORD`, `MYSQL_MIGRATION_USER`, `MYSQL_MIGRATION_PASSWORD`, `JWT_ACCESS_SECRET`, and `KLL_MEDIA_STORAGE_DIR`. Use nine already provisioned KLL schemas and a restricted app account. Do not put production values in Git.

## Start and health check

```bash
sudo systemctl enable --now kll-spring
sudo systemctl status kll-spring --no-pager
curl -fsS http://127.0.0.1:5100/actuator/health/readiness
```

Nginx should serve `frontend/dist` and proxy `/api/` to `http://127.0.0.1:5100`. Keep backend ports `5101`–`5109` private. Enable HTTPS before public service.

## Rollback

1. Restore the previous frontend artifact and the matching Spring JAR set.
2. Restart `kll-spring` and check gateway and service readiness.
3. Restore a database backup only under an approved recovery decision; restoring overwrites current data.

Back up all nine schemas and rehearse restore in isolated schemas before launch. No production traffic cutover is performed by these scripts.

## Current verification limits

The frontend production build and Spring Maven build have passed locally. Live Spring-to-server-MySQL startup, end-to-end browser QA, secure deployment configuration, and production traffic cutover have not been verified here. The React entry currently hosts the existing KLL renderer while its page templates are migrated into React components.
