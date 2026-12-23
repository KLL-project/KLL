# KLL Security Review

Review update: 2026-12-23

## Runtime boundaries

The API runtime is Java 21 Spring Boot only. The old Node API implementation, Prisma backend and backend npm package were removed. Node/npm remains necessary to build and develop the React/Vite frontend. Production values belong in a protected server environment file, not source control.

## Open security work

- Validate all Spring endpoint authorization against the approved role/permission matrix; do not seed or change permissions without approval.
- Verify refresh-token storage, cookie attributes and CSRF protections before public production use.
- Configure HTTPS, CORS, rate limits, monitoring and log retention in the server environment.
- Confirm each service's MySQL account has only required schema privileges; the current launcher configuration uses a shared application account.
- Validate upload storage durability, malware scanning, size/type limits and public moderation rules.
- Rehearse database backup restoration and Flyway rollout on isolated staging schemas.
- Run a current Java dependency vulnerability scan and full security review before production approval.

## Decision

**NOT READY FOR PRODUCTION APPROVAL.** Local frontend/backend builds passed, but the latest Java packaging skipped tests and no live server or database validation occurred in this update.
