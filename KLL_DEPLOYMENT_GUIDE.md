# KLL Deployment Guide

## Runtime architecture

- Frontend: React 19 + Vite, built to `frontend/dist` and served as static files by Nginx.
- Backend: ten Java 21 Spring Boot services. The API gateway listens on `127.0.0.1:5100`; identity, enquiry, loan, EMI, content, FAQ, feedback, partner and media use `5101`–`5109`.
- Database: MySQL 8 with nine KLL schemas. Flyway applies each service’s SQL migrations at startup.
- Node.js is used only by Vite/npm to build and serve the frontend during development. No Node API service is used by this runtime.

## Ubuntu 24.04 setup

Install Java 21, Maven, Node.js 20+, npm, Nginx, curl and MySQL client tools. The MySQL server must already contain the nine schemas and the `kll_app` and `kll_migrator` accounts described in the database setup instructions. Do not reuse an unrelated application’s database account.

Clone and build:

```bash
git clone --branch main https://github.com/KLL-project/KLL-Frontend.git /opt/kll/app
cd /opt/kll/app
npm ci --prefix frontend
npm run build
mvn -f backend/spring-backend/pom.xml clean package
```

Create a protected server environment file, outside the public repository, containing `MYSQL_HOST`, `MYSQL_PORT`, `MYSQL_APP_USER`, `MYSQL_APP_PASSWORD`, `MYSQL_MIGRATION_USER`, `MYSQL_MIGRATION_PASSWORD`, `JWT_ACCESS_SECRET`, `PUBLIC_ORIGIN` and `KLL_MEDIA_STORAGE_DIR`. Use unique random secrets and your actual HTTPS domain in `PUBLIC_ORIGIN`. Keep the env file readable by the service account only.

Install the service account and systemd unit from `deployment/systemd/kll-spring.service.example`. Set its working directory to the clone path and `KLL_ENV_FILE` to the protected environment file. The unit starts all ten Java services and restarts the group if a service exits.

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now kll-spring
sudo systemctl status kll-spring --no-pager
curl -fsS http://127.0.0.1:5100/api/v1/health
```

Configure Nginx to serve `/opt/kll/app/frontend/dist`, use `/index.html` as the SPA fallback and proxy `/api/` to `http://127.0.0.1:5100` without removing the `/api` prefix. Apply TLS for the real domain. The Nginx and IIS examples are under `deployment/`; replace their domain and certificate paths before use. Keep ports `5101`–`5109` private.

## Vite development

Start Spring services, then run `npm run frontend:dev` from the repository root. Vite listens on port `5173` and proxies `/api/` to gateway port `5100`.

## Database and rollback

The Spring services run Flyway migrations using the migration account, scoped to their individual KLL schemas. Runtime queries use the separate CRUD account. Do not run the former Node/Prisma provisioning or migration commands. Back up the nine databases and rehearse restore to isolated schemas before production release. Do not change permission assignments or seed roles without explicit approval.

For application rollback, restore the prior frontend artifact and Spring JARs, then restart `kll-spring`. Restore a database only as part of an approved recovery plan; that overwrites current data.

## Current limitations

- The React mount currently preserves the approved page renderer while page templates are migrated to individual React components; a complete JSX rewrite is not finished.
- Admin login and role acceptance were previously blocked by missing/invalid QA credentials. Verify those workflows against the new schemas before production sign-off.
- The current server IP setup is HTTP and development-mode. Use a domain with TLS and production secrets before public launch.
- No production traffic cutover has occurred.
