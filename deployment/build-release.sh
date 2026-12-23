#!/usr/bin/env bash
set -Eeuo pipefail

ROOT="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

command -v java >/dev/null || { echo 'Install Java 21 first.' >&2; exit 1; }
command -v mvn >/dev/null || { echo 'Install Maven first.' >&2; exit 1; }
command -v node >/dev/null || { echo 'Install Node.js 20.19+ or 22.12+ first.' >&2; exit 1; }
command -v npm >/dev/null || { echo 'Install npm first.' >&2; exit 1; }

JAVA_MAJOR="$(java -version 2>&1 | sed -n '1s/.*version "\([0-9]*\).*/\1/p')"
NODE_MAJOR="$(node -p 'process.versions.node.split(".")[0]')"
NODE_MINOR="$(node -p 'process.versions.node.split(".")[1]')"
if [[ "$JAVA_MAJOR" != 21 ]]; then echo "Java 21 required; found ${JAVA_MAJOR:-unknown}." >&2; exit 1; fi
if (( NODE_MAJOR < 20 || (NODE_MAJOR == 20 && NODE_MINOR < 19) )); then
  echo "Node.js 20.19+ or 22.12+ required; found $(node --version)." >&2
  exit 1
fi

npm ci --prefix frontend
npm --prefix frontend run build
mvn -f backend/spring-backend/pom.xml -DskipTests clean package

echo 'Release artifacts built: frontend/dist and all Spring service JARs.'
