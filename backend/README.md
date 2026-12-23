# KLL Backend (Windows processes)

The backend runs as ten separate Node.js processes on loopback: API Gateway 5000, Identity 5001, Enquiry 5002, Loan/Eligibility 5003, EMI 5004, Content 5005, FAQ 5006, Feedback 5007, Partners/Rates 5008, and Media 5009. Each domain has its own MySQL database and generated Prisma client. The current local connection uses the existing MySQL 8.4.13 endpoint at `127.0.0.1:3309`; KLL scripts do not create, start, or manage containers.

## One-time setup

1. Install Node.js 20+ and make a MySQL 8 endpoint reachable from Windows.
2. Install packages: `npm.cmd install --prefix backend`.
3. In PowerShell, prompt for the existing MySQL administrative password without putting it in command history:

   ```powershell
   $admin = Get-Credential -UserName root -Message 'Native MySQL administrator'
   $env:KLL_DB_ADMIN_USER = $admin.UserName
   $env:KLL_DB_ADMIN_PASSWORD = $admin.GetNetworkCredential().Password
   npm.cmd --prefix backend run db:provision
   Remove-Item Env:KLL_DB_ADMIN_USER, Env:KLL_DB_ADMIN_PASSWORD
   ```

   Provisioning creates the nine KLL databases, a local application account, and ignored `backend/.env` containing generated local JWT keys and DB URLs. The password is not printed.
4. Apply migrations: `npm.cmd --prefix backend run db:migrate`.
5. Import existing JSON enquiries, eligibility settings, services, categories, and all 91 source FAQs: `npm.cmd --prefix backend run db:import-existing`.
6. Bootstrap the first administrator with `KLL_ADMIN_EMAIL` and `KLL_ADMIN_PASSWORD` set only in the current PowerShell process (password must be 12+ characters), then run `npm.cmd --prefix backend run admin:create`.
7. Build and start processes: `./start-all-services.ps1 -Build`.
8. Verify all `/ready` and gateway routes: `./health-check.ps1`.

## Process controls

- `./start-all-services.ps1` starts the supervisor; `-Build` generates clients and compiles first.
- `./stop-all-services.ps1` stops all service children and the supervisor.
- `./restart-all-services.ps1` restarts all services. `./restart-all-services.ps1 -Service faq` restarts only the named service.
- The Node supervisor restarts a child process after a crash and appends output to ignored `backend/logs/*.log`.
- OpenAPI/Swagger is at `http://127.0.0.1:5000/docs`; JSON is at `/openapi.json`.

## Database and data safety

The importer is idempotent. Enquiry reference IDs from JSON become MySQL references; FAQ source keys derive from source order/heading/question, so all five flagged repeats remain distinct and reruns update rather than duplicate them. Original JSON files are preserved as backup. No sample customers, testimonials, partners, or lender rates are seeded. Admin passwords are required at setup; no default login exists.

Migrations are generated per service and applied by Prisma. Run a verified MySQL backup before production migration. The current public frontend and legacy `server.js` have not yet been cut over to this backend; don’t switch production traffic until frontend integration, role review, backup/restore, and full tests are complete.

## Tests

- `npm.cmd --prefix backend test` runs Supertest API checks and actual MySQL integration checks; services and migrated databases must already be running.
- `npm.cmd --prefix backend run test:e2e` runs Playwright against the live gateway; install Chromium with `npm.cmd --prefix backend exec playwright install chromium` first if needed.
- The tests do not mock database responses. They verify source counts, duplicate preservation, and a disposable enquiry surviving a fresh Prisma connection.
