#!/usr/bin/env bash
set -Eeuo pipefail

ROOT="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)"
ENV_FILE="${KLL_ENV_FILE:-/etc/kll/kll.env}"
NPM_BIN="$(command -v npm || true)"

if [[ "${EUID}" -ne 0 ]]; then echo 'Run with sudo.' >&2; exit 1; fi
if [[ ! -f "$ENV_FILE" ]]; then echo "Missing $ENV_FILE; copy backend/.env.example there and fill in real values." >&2; exit 1; fi
if grep -q 'CHANGE_ME\|YOUR_DOMAIN_OR_SERVER_IP' "$ENV_FILE"; then echo "Replace template values in $ENV_FILE first." >&2; exit 1; fi
if [[ -z "$NPM_BIN" ]]; then echo 'npm is required to serve the built frontend.' >&2; exit 1; fi
if [[ ! -d "$ROOT/frontend/dist" ]]; then echo 'Frontend build missing; run deployment/build-release.sh first.' >&2; exit 1; fi
if [[ ! -f "$ROOT/backend/spring-backend/gateway/target/kll-gateway-service-1.0.0-SNAPSHOT.jar" ]]; then echo 'Spring build missing; run deployment/build-release.sh first.' >&2; exit 1; fi

id kll >/dev/null 2>&1 || useradd --system --home-dir /var/lib/kll --create-home --shell /usr/sbin/nologin kll
install -d -o kll -g kll /var/lib/kll/uploads "$ROOT/backend/spring-backend/run" "$ROOT/backend/spring-backend/logs"
chown -R kll:kll "$ROOT/backend/spring-backend/run" "$ROOT/backend/spring-backend/logs"
install -d -o root -g kll -m 0750 /etc/kll
chown root:kll "$ENV_FILE"
chmod 0640 "$ENV_FILE"

cat > /etc/systemd/system/kll-spring.service <<UNIT
[Unit]
Description=KLL Spring Boot microservices
After=network.target mysql.service

[Service]
Type=simple
User=kll
Group=kll
WorkingDirectory=$ROOT
Environment=KLL_ENV_FILE=$ENV_FILE
ExecStart=/bin/bash $ROOT/backend/spring-backend/start-services.sh
Restart=on-failure
RestartSec=5
KillMode=control-group
TimeoutStopSec=30
NoNewPrivileges=true
PrivateTmp=true

[Install]
WantedBy=multi-user.target
UNIT

cat > /etc/systemd/system/kll-frontend.service <<UNIT
[Unit]
Description=KLL React frontend preview server
After=network.target kll-spring.service

[Service]
Type=simple
User=kll
Group=kll
WorkingDirectory=$ROOT
ExecStart=$NPM_BIN --prefix frontend run preview -- --host 0.0.0.0 --port 4173 --strictPort
Restart=on-failure
RestartSec=5
NoNewPrivileges=true
PrivateTmp=true

[Install]
WantedBy=multi-user.target
UNIT

systemctl daemon-reload
systemctl enable --now kll-spring.service kll-frontend.service

echo 'KLL services installed. Checking local endpoints...'
for _ in $(seq 1 150); do
  if curl -fsS --max-time 2 http://127.0.0.1:5100/actuator/health/readiness >/dev/null \
    && curl -fsSI --max-time 2 http://127.0.0.1:4173/ >/dev/null; then
    echo 'KLL frontend and Spring gateway are responding.'
    exit 0
  fi
  sleep 2
done
echo 'Startup timed out. Check: journalctl -u kll-spring -u kll-frontend -n 100 --no-pager' >&2
exit 1
