#!/usr/bin/env bash
# RNF-09: restaura un respaldo creado por respaldo.sh. Uso: scripts/restaurar.sh respaldos/2026-12-09_0200
# Sobrescribe las bases y las evidencias actuales: detén la API antes de ejecutarlo.
set -euo pipefail

ORIGEN="${1:?Indica la carpeta del respaldo, por ejemplo respaldos/2026-12-09_0200}"
RAIZ="$(cd "$(dirname "$0")/.." && pwd)"
ENV_FILE="${ENV_FILE:-$RAIZ/backend/.env}"
if [ -f "$ENV_FILE" ]; then
  set -a
  # shellcheck disable=SC1090
  . <(sed -e 's/\r$//' "$ENV_FILE" | grep -E '^[A-Z_]+=')
  set +a
fi

USAR_DOCKER="${USAR_DOCKER:-1}"
MYSQL_CONTENEDOR="${MYSQL_CONTENEDOR:-failbook-mysql}"
MONGO_CONTENEDOR="${MONGO_CONTENEDOR:-failbook-mongo}"
MYSQL_DATABASE="${MYSQL_DATABASE:-failbook}"
MYSQL_USER="${MYSQL_USER:-failbook}"
MYSQL_PASSWORD="${MYSQL_PASSWORD:-failbook}"
MONGO_DB="${MONGO_DB:-failbook_logs}"
MONGO_URI="${MONGO_URI:-mongodb://localhost:27017}"
UPLOAD_DIR="${UPLOAD_DIR:-uploads}"
case "$UPLOAD_DIR" in /*|?:*) EVIDENCIAS="$UPLOAD_DIR" ;; *) EVIDENCIAS="$RAIZ/backend/$UPLOAD_DIR" ;; esac

for archivo in mysql.sql.gz mongo.archive.gz; do
  [ -s "$ORIGEN/$archivo" ] || { echo "ERROR: falta $ORIGEN/$archivo" >&2; exit 1; }
done

echo "Restaurando MySQL ($MYSQL_DATABASE)…"
if [ "$USAR_DOCKER" = "1" ]; then
  gunzip -c "$ORIGEN/mysql.sql.gz" | docker exec -i -e MYSQL_PWD="$MYSQL_PASSWORD" "$MYSQL_CONTENEDOR" mysql -u "$MYSQL_USER" "$MYSQL_DATABASE"
  echo "Restaurando MongoDB ($MONGO_DB)…"
  docker exec -i "$MONGO_CONTENEDOR" mongorestore --archive --gzip --drop --nsInclude="$MONGO_DB.*" --quiet < "$ORIGEN/mongo.archive.gz"
else
  gunzip -c "$ORIGEN/mysql.sql.gz" | MYSQL_PWD="$MYSQL_PASSWORD" mysql -h "${MYSQL_HOST:-localhost}" -P "${MYSQL_PORT:-3306}" -u "$MYSQL_USER" "$MYSQL_DATABASE"
  echo "Restaurando MongoDB ($MONGO_DB)…"
  mongorestore --uri "$MONGO_URI" --archive="$ORIGEN/mongo.archive.gz" --gzip --drop --nsInclude="$MONGO_DB.*" --quiet
fi

if [ -s "$ORIGEN/evidencias.tar.gz" ]; then
  echo "Restaurando evidencias en $EVIDENCIAS…"
  mkdir -p "$EVIDENCIAS"
  tar -xzf - -C "$EVIDENCIAS" < "$ORIGEN/evidencias.tar.gz"
fi
echo "Restauración terminada."
