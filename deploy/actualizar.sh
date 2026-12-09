#!/usr/bin/env bash
# FailBook · publica la última versión de la rama en el servidor. Ejecutar como root: bash /opt/failbook/deploy/actualizar.sh
set -euo pipefail
DIR="${DIR:-/opt/failbook}"
RAMA="${RAMA:-dev}"
cd "$DIR"
git pull -q --ff-only origin "$RAMA"
docker compose -f docker-compose.prod.yml --env-file deploy/.env up -d --build
for _ in $(seq 1 40); do curl -fsS http://127.0.0.1:3000/health >/dev/null 2>&1 && break; sleep 3; done
docker compose -f docker-compose.prod.yml --env-file deploy/.env exec -T api node src/scripts/migrar.js
docker image prune -f >/dev/null
echo "Actualizado a $(git rev-parse --short HEAD)."
