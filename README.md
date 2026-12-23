# KLL Project Architecture

## Application layout

- `frontend/`: React 19 application built with Vite. The frontend build uses Node.js/npm; no Node API service is shipped or started.
- `backend/spring-backend/`: ten Java 21 Spring Boot services (gateway plus identity, enquiry, loan, EMI, content, FAQ, feedback, partner and media).
- MySQL 8 stores nine service-owned schemas. Flyway migrations live with their Spring service modules.
- The gateway listens on port 5100; domain services use loopback ports 5101–5109. Nginx serves `frontend/dist` and proxies `/api/` to the gateway.

## Build and run

```bash
npm ci --prefix frontend
npm --prefix frontend run build
mvn -f backend/spring-backend/pom.xml clean package
bash backend/spring-backend/start-services.sh
```

For Ubuntu server deployment, use [the deployment runbook](deployment/DEPLOY_ON_UBUNTU.md). It builds React and all Spring services, installs systemd units, and verifies the gateway and frontend. Copy `backend/.env.example` to `/etc/kll/kll.env` and fill in the server's database credentials and unique secrets first. Never commit the real environment file.

Configure Java services through a protected environment file. Production values do not belong in Git. The current React entry hosts the existing KLL page renderer while route templates are migrated to individual React components.

## Status

React/Vite and all ten Spring Boot modules build successfully. MySQL startup, complete route parity, role/permission acceptance, browser regression after the framework transition, production TLS/storage, and rollback restore remain unverified. Do not claim production readiness or switch live traffic until those checks pass.
