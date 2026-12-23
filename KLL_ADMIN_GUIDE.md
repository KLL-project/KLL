# KLL Admin Guide

## Access

The React admin app is served at `/admin-login.html` and `/admin.html`. During development, start the Spring Boot services and then run `npm --prefix frontend run dev`; Vite proxies `/api/` to the Java gateway on port `5100`.

## Backend

Admin authentication, enquiries, FAQs, content, feedback/testimonials, partners, media and loan operations are implemented in the Spring services under `backend/spring-backend`. The gateway listens on `5100`; domain services use private loopback ports `5101`–`5109`.

The existing KLL page renderer currently mounts through React while page templates migrate to JSX. Validate admin login, role restrictions, CRUD and moderation against staging MySQL before production use.

## Roles and production checks

Spring service authorization must be checked against the approved role and permission assignments. Do not seed or alter the permission matrix without approval. This guide does not claim complete permission parity or production readiness.
