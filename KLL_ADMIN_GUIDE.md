# KLL Admin Guide

## Access

The React admin app is served at `/admin-login.html` and `/admin.html`. In development, start Spring Boot first, then run `npm run frontend:dev`; Vite proxies `/api/` to the Spring gateway at port `5100`.

## Active backend

Admin authentication, enquiry management, FAQs, content, feedback/testimonials, partners, media and loan operations are implemented in the Spring services under `backend/spring-backend`. The gateway is port `5100`; domain services are loopback-only ports `5101`–`5109`.

The existing frontend renderer is hosted by React while page templates are being migrated to JSX. Do not start the former Node API supervisor. Root start/stop/health PowerShell scripts delegate to the Spring service scripts.

## Roles and production checks

Spring service authorization must be checked against the approved database role and permission assignments. Do not seed or alter the permission matrix without approval. Validate admin login, role denial, enquiry CRUD, moderation and media access against staging MySQL before launch. This guide does not claim full admin permission parity or production readiness.
