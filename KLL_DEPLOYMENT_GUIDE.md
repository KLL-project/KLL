# KLL Deployment Guide

## Runtime architecture

- Frontend: React 19 + Vite, built to `frontend/dist` and served by Nginx.
- Backend: Java 21 Spring Boot gateway and nine domain services. Gateway listens on `127.0.0.1:5100`; services use `5101`–`5109`.
- Database: MySQL 8 with nine KLL schemas. Each service owns its schema and has checked-in Flyway migrations.
- Node.js and npm are required only for the frontend Vite build and development server. There is no Node API runtime.

## Ubuntu 24.04 setup

Install Java 21, Maven, Node.js 20+, npm, Nginx, curl and MySQL client tools. The MySQL server must already contain the nine schemas and `kll_app` and `kll_migrator` accounts. Do not reuse an unrelated application database account.

```bash
git clone --branch main https://github.com/KLL-project/KLL-Frontend.git /opt/kll/app
cd /opt/kll/app
npm ci --prefix frontend
npm --prefix frontend run build
mvn -f backend/spring-backend/pom.xml -DskipTests package
```

Create a protected server environment file outside the repository with `MYSQL_HOST`, `MYSQL_PORT`, `MYSQL_APP_USER`, `MYSQL_APP_PASSWORD`, `MYSQL_MIGRATION_USER`, `MYSQL_MIGRATION_PASSWORD`, `JWT_ACCESS_SECRET` and `KLL_MEDIA_STORAGE_DIR`. Use unique random secrets and restrict file permissions to the service account.

Install the service account and systemd unit from `deployment/systemd/kll-spring.service.example`. Set the working directory to the clone and `KLL_ENV_FILE` to the protected environment file.

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now kll-spring
sudo systemctl status kll-spring --no-pager
curl -fsS http://127.0.0.1:5100/actuator/health/readiness
```

Configure Nginx to serve `/opt/kll/app/frontend/dist`, use `/index.html` as the SPA fallback and proxy `/api/` to `http://127.0.0.1:5100`. Enable TLS for the production domain. Keep ports `5101`–`5109` private.

## Development

Start Spring services first with `bash backend/spring-backend/start-services.sh`. Then run `npm --prefix frontend run dev`; Vite listens on port `5173` and proxies `/api/` to port `5100`.

## Database and rollback

Spring starts Flyway with the migration account and uses the restricted application account for runtime queries. Back up the nine databases and rehearse restore on isolated schemas before release. Do not seed or change roles and permissions without approved data.

For rollback, restore the matching frontend artifact and Spring JAR set, restart `kll-spring`, and check gateway/service health. Restore a database only under an approved recovery decision because restore overwrites data.

## Current limits

The React entry still hosts the existing KLL renderer while its page templates move to JSX. The local frontend and Spring builds passed; current end-to-end browser acceptance, server MySQL migration, security acceptance and restore rehearsal remain unverified. No production traffic cutover has occurred.
