#!/usr/bin/env bash
# RNF-09: respaldo diario de MySQL, MongoDB y evidencias. Programarlo con cron, por ejemplo a las 02:00:
#   0 2 * * * /opt/failbook/scripts/respaldo.sh >> /var/log/failbook-respaldo.log 2>&1
# Variables (opcionales):
#   RESPALDO_DIR     carpeta destino (por defecto ./respaldos; en producción, otro disco)
#   RETENCION_DIAS   días que se conservan los respaldos (por defecto 14)
#   USAR_DOCKER      1 = bases en los contenedores de docker-compose (por defecto); 0 = servicios locales
set -euo pipefail

RAIZ="$(cd "$(dirname "$0")/.." && pwd)"
ENV_FILE="${ENV_FILE:-$RAIZ/backend/.env}"
if [ -f "$ENV_FILE" ]; then
  set -a
  # shellcheck disable=SC1090
  . <(sed -e 's/\r$//' "$ENV_FILE" | grep -E '^[A-Z_]+=')
  set +a
fi

RESPALDO_DIR="${RESPALDO_DIR:-$RAIZ/respaldos}"
RETENCION_DIAS="${RETENCION_DIAS:-14}"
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

DESTINO="$RESPALDO_DIR/$(date +%Y-%m-%d_%H%M)"
mkdir -p "$DESTINO"
echo "[$(date '+%F %T')] Respaldo en $DESTINO"

# La contraseña viaja por variable de entorno, no en la línea de comandos.
if [ "$USAR_DOCKER" = "1" ]; then
  docker exec -e MYSQL_PWD="$MYSQL_PASSWORD" "$MYSQL_CONTENEDOR" \
    mysqldump -u "$MYSQL_USER" --single-transaction --no-tablespaces --routines "$MYSQL_DATABASE" | gzip > "$DESTINO/mysql.sql.gz"
  docker exec "$MONGO_CONTENEDOR" mongodump --db "$MONGO_DB" --archive --gzip --quiet > "$DESTINO/mongo.archive.gz"
else
  MYSQL_PWD="$MYSQL_PASSWORD" mysqldump -h "${MYSQL_HOST:-localhost}" -P "${MYSQL_PORT:-3306}" -u "$MYSQL_USER" \
    --single-transaction --no-tablespaces --routines "$MYSQL_DATABASE" | gzip > "$DESTINO/mysql.sql.gz"
  mongodump --uri "$MONGO_URI" --db "$MONGO_DB" --archive="$DESTINO/mongo.archive.gz" --gzip --quiet
fi

if [ -d "$EVIDENCIAS" ]; then
  tar -czf - -C "$EVIDENCIAS" . > "$DESTINO/evidencias.tar.gz"
fi

# Un respaldo vacío es un respaldo fallido.
for archivo in mysql.sql.gz mongo.archive.gz; do
  if [ ! -s "$DESTINO/$archivo" ]; then
    echo "ERROR: $archivo quedó vacío" >&2
    exit 1
  fi
done

find "$RESPALDO_DIR" -mindepth 1 -maxdepth 1 -type d -mtime +"$RETENCION_DIAS" -exec rm -rf {} +
echo "[$(date '+%F %T')] Respaldo terminado: $(du -sh "$DESTINO" | cut -f1)"
