# KLL Database Account Isolation Plan

## Current boundary

The Spring services currently receive `MYSQL_APP_USER` and `MYSQL_APP_PASSWORD` through the service launcher. Confirm the grants for this account with the MySQL administrator before production. The application does not provision MySQL users or alter grants.

## Recommended verification

1. Review `SHOW GRANTS` for the configured runtime account using an administrator-controlled session.
2. Prefer one runtime account per service, each limited to its owned schema. Do not revoke current grants until replacements are configured and verified.
3. Keep the Flyway migration account separate and use it only for reviewed migrations.
4. Verify each service can access its owned schema and is denied access to the other eight schemas.
5. Check application health and safe read/write operations in staging before deployment.

No account or grant change is performed by the application release. Coordinate database permissions with the MySQL administrator.
