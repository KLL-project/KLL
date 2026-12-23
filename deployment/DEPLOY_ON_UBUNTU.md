# Deploy KLL on Ubuntu 24.04

This procedure deploys the checked-in React/Vite frontend and Java 21 Spring Boot services. It uses systemd (not PM2) and does not modify MySQL grants or seed/change the roles and permissions table.

## 1. Install server tools

Install Java 21, Maven, Node.js 20.19+ or 22.12+, npm, curl and Git. Confirm versions:

```bash
java -version
mvn -version
node --version
npm --version
```

The project requires Java 21 and Node.js 20.19+ or 22.12+. Keep the database service and its existing KLL database accounts in place.

## 2. Clone the complete repository

```bash
sudo mkdir -p /opt/kll
sudo chown "$USER":"$USER" /opt/kll
git clone --branch main https://github.com/KLL-project/KLL-Frontend.git /opt/kll/app
cd /opt/kll/app
```

## 3. Configure secrets and database access

Copy the template outside the repository and edit its values. Use the existing database account passwords and generate a unique JWT secret. Set CORS to the exact public origin users will open, including scheme and port (for example `http://91.90.82.210:4173` during an IP smoke test).

```bash
sudo install -d -o root -g root -m 0755 /etc/kll
sudo install -o root -g root -m 0600 backend/.env.example /etc/kll/kll.env
sudo nano /etc/kll/kll.env
```

Required settings are shown in `backend/.env.example`. Do not commit `/etc/kll/kll.env` or paste its contents into support chats. The service installer changes it to `root:kll` mode `0640` so systemd and the service account can read it.

## 4. Build and install services

```bash
cd /opt/kll/app
bash deployment/build-release.sh
sudo KLL_ENV_FILE=/etc/kll/kll.env bash deployment/install-systemd.sh
```

The build script creates `frontend/dist` and all ten Spring service JARs. The installer creates `kll-spring` and `kll-frontend` systemd units, starts them, and waits for local health checks. Spring uses the restricted app user for runtime operations and the migration user for Flyway.

### Install a prepared release archive

The Windows `prepare-release.ps1` script creates a ZIP containing `frontend/dist`, the frontend package manifests, all ten Spring JARs, and the deployment scripts. Verify the accompanying SHA-256 file before extracting the archive into `/opt/kll/app`. Then install the frontend runtime dependencies and configure `/etc/kll/kll.env` as described above:

```bash
cd /opt/kll/app
npm ci --prefix frontend
sudo KLL_ENV_FILE=/etc/kll/kll.env bash deployment/install-systemd.sh
```

The archive does not include environment secrets, database rows, or backups. Keep the package and checksum together when transferring it.

## 5. Open the smoke-test frontend

For a direct IP smoke test on port 4173:

```bash
sudo ufw allow 4173/tcp
sudo systemctl status kll-spring kll-frontend --no-pager
curl -fsS http://127.0.0.1:5100/actuator/health/readiness
curl -I http://127.0.0.1:4173/
```

Open `http://SERVER_IP:4173/` in a browser. Do not expose backend ports 5100–5109; only the frontend port should be public for this smoke test.

## Domain and TLS setup

Use `deployment/nginx-kll.conf.example` as a site configuration after replacing `YOUR_DOMAIN_OR_SERVER_IP`. Proxy `/api/` to `http://127.0.0.1:5100/api/` and frontend traffic to `http://127.0.0.1:4173`. Validate with `sudo nginx -t` before reload. Configure TLS for the domain and update `KLL_GATEWAY_CORS_ALLOWED_ORIGINS` to the final HTTPS origin, then restart `kll-spring`.

## Routine commands

```bash
sudo systemctl restart kll-spring kll-frontend
sudo systemctl status kll-spring kll-frontend --no-pager
sudo journalctl -u kll-spring -u kll-frontend -n 100 --no-pager
```

## Database migration behavior

Existing non-empty schemas without Flyway history are baselined at V1 for identity, enquiry, loan, EMI, content, FAQ and feedback. Partner baselines at V2 because its V2 columns already exist. Media retains its existing Flyway V1/V2 history. Flyway then applies any versions newer than each baseline. Take and verify a database backup before first startup. Never drop tables to work around migration errors.

## Limits

This runbook prepares and starts the application; it does not establish that every route, admin permission, form, or production security requirement has passed end-to-end acceptance. Confirm the gateway readiness response, then perform the documented browser and API checks before production use.
