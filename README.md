# KLL Financial & Marketing Services

## Application layout

- `frontend/` is the React 19 + Vite frontend. Vite uses Node.js/npm for development and builds; there is no Node API server in the active runtime.
- `backend/spring-backend/` contains ten Java 21 Spring Boot services: gateway, identity, enquiry, loan, EMI, content, FAQ, feedback, partner and media.
- The gateway listens on `5100`; domain services listen on `5101`–`5109` on loopback. The frontend and admin use same-origin `/api/` requests.
- Each Spring service owns one MySQL schema and applies its Flyway migrations at startup. Runtime and migration MySQL accounts are separate.
- `backend/` also contains the former Node implementation for transition/reference. Root scripts do not build or start those Node APIs.

## Local development

Install Java 21, Maven, Node.js 20+ and MySQL 8. Configure the nine schema URLs, application and migration credentials, JWT secrets, media path and public origin in a local `backend/.env`.

Build the frontend and Java backend separately:

```bash
npm ci --prefix frontend
npm run build
mvn -f backend/spring-backend/pom.xml clean package
```

Start Spring Boot services:

```bash
bash backend/spring-backend/start-services.sh
```

For Vite development, start the Java services first, then run `npm run frontend:dev`. Vite proxies `/api/` to the Spring gateway on port `5100`.

For deployment requirements, database setup, Nginx and systemd configuration, see [KLL Deployment Guide](KLL_DEPLOYMENT_GUIDE.md). The current React mount preserves the existing approved page templates while they are migrated into individual React components; it does not claim that every page template has already been rewritten as JSX.
