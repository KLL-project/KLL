# KLL Admin Guide

## Local access

The admin app is served at `http://127.0.0.1:5500/admin-login.html`; gateway docs are at `http://127.0.0.1:5000/docs`. Provision users through the local admin workflow or environment-based setup. Do not put credentials in source, reports or chat.

## Available modules

- Enquiries: list/search, update status and notes, export currently loaded records (API cap 500).
- FAQ and blog: list and manage drafts/publication; repeated imported FAQ occurrences are preserved as separate records.
- Content pages, services and loan products: admin CRUD screens/API. About and ITR still need dedicated field/public-page integration.
- Partners and rates: CRUD, ordering and publication; partner publication requires source and verification date. Public rate filtering requires source, verification and effective dates.
- Media: upload/list/moderate/delete. Customer photos require consent and approval before public serving.
- Users: SUPER_ADMIN can create/delete users and assign supported role names.

## Authorization limits

Protected API middleware checks active database user and current role assignments. `SUPER_ADMIN` manages users; content, enquiry and review modules check their corresponding roles. Authorization still uses role-name checks and broad admin bypasses; database `RolePermission` records are not authoritative. Keep access to trusted local users and do not treat this as complete production-grade permission administration.

Access tokens are currently held in sessionStorage. Moving refresh tokens to HttpOnly cookies is a production requirement.

## Spring migration environment

The Java services are available for local shadow checks at ports 5100–5109. The Java gateway routes FAQ public/admin operations to Java; other unmigrated CMS/admin routes still forward to original Node processes. FAQ admin APIs require a signed access token carrying CONTENT_MANAGER, ADMIN or SUPER_ADMIN. The visible admin dashboard still uses Node. Use `build-all-services.ps1`, `start-spring-services.ps1`, `health-check-spring.ps1`, `restart-spring-services.ps1`, and `stop-spring-services.ps1` for Java shadow processes. These scripts do not stop Node or MySQL.

