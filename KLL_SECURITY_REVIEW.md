# KLL Security Review

Date: 2026-12-21. Reviewed on `codex/kll-prisma7-jest-security`; not merged.

## Spring migration branch

Spring Boot 4.2.1 dependencies and Java 21 builds have passed. The Java gateway remains shadow-only; Identity, Enquiry, FAQ, Content, Feedback, Partner and Media route groups use Java to their tested scope. Twice-run live Media gateway checks cover upload validation, consent, moderation, role denial, privacy and reference-safe deletion. Persisted RolePermission records are not authoritative across every service, refresh tokens are returned in JSON rather than HttpOnly cookies, production rate limiting/HTTPS controls are not accepted, and all services share one broad MySQL runtime account. This is not production security acceptance.

Spring Boot 4.2.1 is the latest 4.2 patch as of this review and includes upstream CVE fixes listed in the official [4.2.1 release announcement](https://spring.io/blog/2026/12/17/spring-boot-4-2-1-available-now). A complete Maven dependency vulnerability scan (for example, OWASP Dependency-Check with current advisory data) has not yet run; do not claim the Java dependency graph is vulnerability-free.

## Verified

- Backend uses Helmet, bounded JSON parsing, rate limits, Zod validation, JWTs, bcrypt password hashes and route role middleware.
- Protected requests resolve active users and current role assignments from MySQL. User role changes are reflected without trusting stale JWT role claims.
- Identity schema inspection found 3 Role rows, 0 Permission rows and 0 RolePermission links. Applying a permission matrix would grant or revoke access and needs an approved mapping before live assignment.
- Live tests cover auth, role denials, content CRUD, Java media validation/privacy/reference checks through gateway, and MySQL persistence.
- Prisma and `@prisma/client` are 7.10.1 using the MySQL-compatible MariaDB adapter; Jest is 30.5.2. Reviewed npm overrides for `effect`, `glob`, and `minimatch` were validated with build and test runs. `npm audit --audit-level=low` reported 0 vulnerabilities.

## Open findings

- Role assignment works, but authorization is based on role names and coarse `ADMIN`/`SUPER_ADMIN` bypasses. Persisted `RolePermission` records are not authoritative and permission CRUD/complete route matrix remain incomplete.
- Browser tokens use sessionStorage. Move refresh tokens to HttpOnly, Secure, SameSite cookies before production.
- HTTPS/reverse proxy, CSRF policy, production CORS, monitoring, and deployment controls need production-environment verification.
- Java Media validates upload size/type/signature; twice-tested gateway integration confirmed 401/403 authorization, consent privacy, and reference-safe deletion across current BlogImage, feedback/testimonial, and partner logo references. The gateway proxies multipart bytes without parsing and only permits Spring ERROR redispatches; normal endpoint authorization remains enforced. Local filesystem storage configured through `KLL_MEDIA_STORAGE_DIR`, replicated production storage, and malware scanning remain unverified.
- Read-only `SHOW GRANTS` confirmed that all nine DB URLs resolve to one account with SELECT/INSERT/UPDATE/DELETE on every KLL schema (no global privileges beyond USAGE and no GRANT OPTION). Each configured service credential can access the other service databases. No grants were changed; see the scoped account plan.
- Backup was generated and hash-checked, but isolated restore has not been tested. Its script requires a separately scoped account and empty isolated target databases.
- Partner/rate facts, public claims and customer display/photo consent need approved source evidence.

## Decision

**NOT READY FOR PRODUCTION APPROVAL.** Keep production traffic unchanged until the remaining requirements, isolated restore, security controls and acceptance evidence pass. No production cutover was performed.

