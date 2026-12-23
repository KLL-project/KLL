# KLL Spring Boot Architecture

## Current architecture

The Java 21 / Spring Boot backend consists of a gateway and nine services. The gateway is on `127.0.0.1:5100`; domain services are on `127.0.0.1:5101`–`5109`. The gateway routes API requests to Java only. Each service owns a MySQL schema and applies its checked-in Flyway migrations.

| Service | Port | Database |
|---|---:|---|
| Gateway | 5100 | none |
| Identity | 5101 | `kll_identity_db` |
| Enquiry | 5102 | `kll_enquiry_db` |
| Loan | 5103 | `kll_loan_db` |
| EMI | 5104 | `kll_calculator_db` |
| Content | 5105 | `kll_content_db` |
| FAQ | 5106 | `kll_faq_db` |
| Feedback | 5107 | `kll_feedback_db` |
| Partner | 5108 | `kll_partner_db` |
| Media | 5109 | `kll_media_db` |

The separate React/Vite frontend is in `frontend/`. Vite development proxies `/api/` to port 5100; production Nginx serves the built `frontend/dist` and proxies `/api/` to the gateway. Node/npm is a frontend build requirement only, not a backend runtime.

## Build and startup

```bash
mvn -f backend/spring-backend/pom.xml clean package
bash backend/spring-backend/start-services.sh
```

The launcher takes settings from `KLL_ENV_FILE` or `backend/.env`, exports database/JWT/media settings for Java, applies Flyway migrations at service startup and checks readiness. Use the example systemd unit for a persistent Linux service.

## Verification limits

The local React build and Java package build passed. The latest Java package run skipped tests. Server MySQL migration, full route/role parity, security acceptance, production storage and browser acceptance against the deployed gateway remain to be verified. Keep production traffic unchanged until staging checks and rollback rehearsal pass.
