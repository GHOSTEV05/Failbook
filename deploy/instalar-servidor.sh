#!/usr/bin/env bash
# FailBook · instalación en un servidor Ubuntu 22.04/24.04 limpio (docs/03). Ejecutar como root:
#   DOMINIO=failbook.midominio.com CORREO_CERTBOT=tu@correo.com bash instalar-servidor.sh
# Es idempotente: se puede volver a ejecutar (por ejemplo, después de completar el SMTP en deploy/.env).
set -euo pipefail

DOMINIO="${DOMINIO:?Indica DOMINIO, por ejemplo DOMINIO=failbook.midominio.com}"
CORREO_CERTBOT="${CORREO_CERTBOT:?Indica CORREO_CERTBOT (Let’s Encrypt avisa ahí si el certificado va a vencer)}"
REPO="${REPO:-https://github.com/GHOSTEV05/Failbook.git}"
RAMA="${RAMA:-dev}"
DIR="${DIR:-/opt/failbook}"
RESPALDOS="${RESPALDOS:-/opt/failbook-respaldos}"

[ "$(id -u)" -eq 0 ] || { echo "Ejecuta este script como root (sudo -i)." >&2; exit 1; }
paso() { echo; echo "==> $*"; }

paso "Paquetes del sistema (Nginx, certbot, firewall, Git)"
export DEBIAN_FRONTEND=noninteractive
apt-get update -q
apt-get install -y -q ca-certificates curl git nginx certbot python3-certbot-nginx ufw openssl

if ! command -v docker >/dev/null 2>&1; then
  paso "Docker"
  curl -fsSL https://get.docker.com | sh
fi
systemctl enable --now docker

paso "Firewall: solo SSH, HTTP y HTTPS (MySQL, Mongo y la API no se exponen)"
ufw allow OpenSSH
ufw allow 'Nginx Full'
ufw --force enable

paso "Código en $DIR (rama $RAMA)"
if [ -d "$DIR/.git" ]; then
  git -C "$DIR" fetch -q origin "$RAMA"
  git -C "$DIR" checkout -q "$RAMA"
  git -C "$DIR" pull -q --ff-only origin "$RAMA"
else
  git clone -q --branch "$RAMA" "$REPO" "$DIR"
fi
cd "$DIR"

ENV_FILE="$DIR/deploy/.env"
if [ ! -f "$ENV_FILE" ]; then
  paso "Generando deploy/.env con secretos aleatorios"
  secreto() { openssl rand -base64 32 | tr -d '\n'; }
  sed -e "s|^URL_PUBLICA=.*|URL_PUBLICA=https://$DOMINIO|" \
      -e "s|^JWT_SECRET=.*|JWT_SECRET=$(secreto)|" \
      -e "s|^DATOS_CLAVE_CIFRADO=.*|DATOS_CLAVE_CIFRADO=$(secreto)|" \
      -e "s|^MYSQL_ROOT_PASSWORD=.*|MYSQL_ROOT_PASSWORD=$(openssl rand -hex 24)|" \
      -e "s|^MYSQL_PASSWORD=.*|MYSQL_PASSWORD=$(openssl rand -hex 24)|" \
      -e "s|^SEMILLA_PASSWORD=.*|SEMILLA_PASSWORD=Fb$(openssl rand -hex 6)|" \
      -e "s|^DIRECTORIO_EVIDENCIAS=.*|DIRECTORIO_EVIDENCIAS=$DIR/datos/evidencias|" \
      deploy/.env.example > "$ENV_FILE"
  chmod 600 "$ENV_FILE"
fi

if ! grep -qE '^SMTP_HOST=.+' "$ENV_FILE"; then
  echo
  echo "Falta el correo saliente. Edita $ENV_FILE (SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASSWORD, SMTP_FROM)"
  echo "y vuelve a ejecutar este script. Sin SMTP las cuentas nuevas no reciben el correo de confirmación."
  exit 2
fi

paso "Contenedores (MySQL, MongoDB y API)"
mkdir -p "$DIR/datos/evidencias"
chown -R 1000:1000 "$DIR/datos/evidencias"   # usuario «node» de la imagen
docker compose -f docker-compose.prod.yml --env-file "$ENV_FILE" up -d --build
for _ in $(seq 1 60); do
  curl -fsS http://127.0.0.1:3000/health >/dev/null 2>&1 && break
  sleep 3
done
curl -fsS http://127.0.0.1:3000/health >/dev/null || { echo "La API no respondió. Revisa: docker compose -f docker-compose.prod.yml logs api" >&2; exit 1; }

paso "Esquema y cuentas iniciales"
docker compose -f docker-compose.prod.yml --env-file "$ENV_FILE" exec -T api node src/scripts/migrar.js
docker compose -f docker-compose.prod.yml --env-file "$ENV_FILE" exec -T api node src/scripts/semilla.js

paso "Nginx para $DOMINIO"
sed "s|DOMINIO|$DOMINIO|g" deploy/nginx/failbook.conf > /etc/nginx/sites-available/failbook
ln -sf /etc/nginx/sites-available/failbook /etc/nginx/sites-enabled/failbook
rm -f /etc/nginx/sites-enabled/default
nginx -t
systemctl reload nginx

paso "Certificado HTTPS (Let's Encrypt)"
certbot --nginx -d "$DOMINIO" --non-interactive --agree-tos -m "$CORREO_CERTBOT" --redirect

paso "Respaldo diario a las 02:00 en $RESPALDOS"
mkdir -p "$RESPALDOS"
chmod 700 "$RESPALDOS"
chmod +x scripts/*.sh deploy/*.sh
cat > /etc/cron.d/failbook-respaldo <<CRON
0 2 * * * root ENV_FILE=$ENV_FILE MYSQL_CONTENEDOR=failbook-prod-mysql MONGO_CONTENEDOR=failbook-prod-mongo UPLOAD_DIR=$DIR/datos/evidencias RESPALDO_DIR=$RESPALDOS $DIR/scripts/respaldo.sh >> /var/log/failbook-respaldo.log 2>&1
CRON

echo
echo "FailBook quedó en https://$DOMINIO  (prueba: https://$DOMINIO/health)"
echo "Cuentas de la semilla: gestor@$(grep ^DOMINIO_CORREO "$ENV_FILE" | cut -d= -f2) y una por dependencia."
echo "Contraseña inicial (cámbiala): $(grep ^SEMILLA_PASSWORD "$ENV_FILE" | cut -d= -f2)"
echo "Guarda una copia de DATOS_CLAVE_CIFRADO fuera del servidor: sin ella los respaldos no se pueden leer."
