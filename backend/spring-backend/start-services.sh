#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
APP_ROOT="$(cd -- "$SCRIPT_DIR/../.." && pwd)"
ENV_FILE="${KLL_ENV_FILE:-$APP_ROOT/backend/.env}"
RUN_DIR="$SCRIPT_DIR/run"
LOG_DIR="$SCRIPT_DIR/logs"

if [[ ! -f "$ENV_FILE" ]]; then
  echo "Missing $ENV_FILE" >&2
  exit 1
fi

set -a
# shellcheck disable=SC1090
source "$ENV_FILE"
set +a

command -v java >/dev/null || { echo 'Java 21 is required.' >&2; exit 1; }
command -v curl >/dev/null || { echo 'curl is required for readiness checks.' >&2; exit 1; }

JAVA_MAJOR="$(java -version 2>&1 | sed -n '1s/.*version "\([0-9]*\).*/\1/p')"
if [[ "$JAVA_MAJOR" != '21' ]]; then
  echo "Java 21 is required; found ${JAVA_MAJOR:-unknown}." >&2
  exit 1
fi

DB_HOST="${MYSQL_HOST:-127.0.0.1}"
DB_PORT="${MYSQL_PORT:-3306}"
DB_USER="${MYSQL_APP_USER:?MYSQL_APP_USER is missing from backend/.env}"
DB_PASSWORD="${MYSQL_APP_PASSWORD:?MYSQL_APP_PASSWORD is missing from backend/.env}"
export KLL_MIGRATION_USER="${MYSQL_MIGRATION_USER:?MYSQL_MIGRATION_USER is missing from backend/.env}"
export KLL_MIGRATION_PASSWORD="${MYSQL_MIGRATION_PASSWORD:?MYSQL_MIGRATION_PASSWORD is missing from backend/.env}"
export KLL_JWT_ACCESS_SECRET="${JWT_ACCESS_SECRET:?JWT_ACCESS_SECRET is missing from backend/.env}"
export KLL_MEDIA_STORAGE_DIR="${KLL_MEDIA_STORAGE_DIR:-$APP_ROOT/backend/uploads}"

declare -a DATABASES=(
  'IDENTITY:kll_identity_db:identity'
  'ENQUIRY:kll_enquiry_db:enquiry'
  'LOAN:kll_loan_db:loan'
  'CALCULATOR:kll_calculator_db:emi'
  'CONTENT:kll_content_db:content'
  'FAQ:kll_faq_db:faq'
  'FEEDBACK:kll_feedback_db:feedback'
  'PARTNER:kll_partner_db:partner'
  'MEDIA:kll_media_db:media'
)

for entry in "${DATABASES[@]}"; do
  IFS=: read -r prefix database _service <<<"$entry"
  export "KLL_${prefix}_DB_JDBC_URL=jdbc:mysql://${DB_HOST}:${DB_PORT}/${database}?useSSL=false&allowPublicKeyRetrieval=true"
  export "KLL_${prefix}_DB_USER=$DB_USER"
  export "KLL_${prefix}_DB_PASSWORD=$DB_PASSWORD"
done

mkdir -p "$RUN_DIR" "$LOG_DIR" "$KLL_MEDIA_STORAGE_DIR"
if [[ -e "$RUN_DIR/spring-services.pid" ]] && kill -0 "$(cat "$RUN_DIR/spring-services.pid")" 2>/dev/null; then
  echo "KLL Spring services already run under PID $(cat "$RUN_DIR/spring-services.pid")."
  exit 0
fi
rm -f "$RUN_DIR/spring-services.pid"

jar_missing=false
for entry in "${DATABASES[@]}" 'GATEWAY::gateway'; do
  IFS=: read -r _ _ service <<<"$entry"
  jar="$SCRIPT_DIR/$service/target/kll-$service-service-1.0.0-SNAPSHOT.jar"
  [[ -f "$jar" ]] || jar_missing=true
done
if [[ "$jar_missing" == true ]]; then
  command -v mvn >/dev/null || { echo 'Maven is required because one or more Spring artifacts are missing.' >&2; exit 1; }
  mvn -f "$SCRIPT_DIR/pom.xml" -DskipTests package
fi

declare -a PIDS=()
cleanup() {
  rm -f "$RUN_DIR/spring-services.pid"
  for pid in "${PIDS[@]:-}"; do kill "$pid" 2>/dev/null || true; done
  for pid in "${PIDS[@]:-}"; do wait "$pid" 2>/dev/null || true; done
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

SERVICES=(identity enquiry loan emi content faq feedback partner media gateway)
for service in "${SERVICES[@]}"; do
  jar="$SCRIPT_DIR/$service/target/kll-$service-service-1.0.0-SNAPSHOT.jar"
  if [[ ! -f "$jar" ]]; then echo "Missing Spring artifact: $jar" >&2; exit 1; fi
  java -jar "$jar" >>"$LOG_DIR/$service.log" 2>&1 &
  PIDS+=("$!")
done
printf '%s\n' "$$" >"$RUN_DIR/spring-services.pid"

ready=false
for _ in $(seq 1 120); do
  count=0
  for port in 5101 5102 5103 5104 5105 5106 5107 5108 5109 5100; do
    if curl -fsS --max-time 1 "http://127.0.0.1:$port/actuator/health/readiness" >/dev/null 2>&1; then count=$((count + 1)); fi
  done
  if [[ "$count" -eq 10 ]]; then ready=true; break; fi
  sleep 1
done

if [[ "$ready" != true ]]; then
  echo 'Spring services did not all become ready. Recent logs:' >&2
  for service in "${SERVICES[@]}"; do echo "--- $service ---" >&2; tail -n 30 "$LOG_DIR/$service.log" >&2 || true; done
  exit 1
fi

echo 'All 10 Spring Boot services are ready; gateway is on port 5100.'
set +e
wait -n "${PIDS[@]}"
status=$?
set -e
echo "A Spring service exited (status $status); stopping the service group." >&2
exit 1
