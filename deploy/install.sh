#!/usr/bin/env bash
# Ivora AI — server setup / update (Ubuntu 22.04 / 24.04).
#
# Two ways to run it:
#  A) Automatic: the "Deploy backend to VPS" GitHub workflow uploads the code + backend/.env and runs this.
#  B) Manual:    sudo bash ivora-ai/deploy/install.sh   (asks for keys and writes backend/.env)
#
# Starts API + MongoDB + automatic HTTPS (Caddy). If you don't have a domain, it uses
# <your-ip>.sslip.io, which gives a free working HTTPS address.
set -euo pipefail

cd "$(dirname "$0")"
DEPLOY_DIR="$(pwd)"
ROOT_DIR="$(cd .. && pwd)"
ENV_FILE="$ROOT_DIR/backend/.env"
STATE_DIR=/etc/ivora
mkdir -p "$STATE_DIR"

if [ "$(id -u)" -ne 0 ]; then echo "Please run as root (sudo)"; exit 1; fi

PUBLIC_IP=$(curl -fsS https://api.ipify.org || hostname -I | awk '{print $1}')
DEFAULT_DOMAIN="$(echo "$PUBLIC_IP" | tr '.' '-').sslip.io"

ask() { # ask VAR "Question" [default] [secret]
  local var=$1 q=$2 def=${3:-} secret=${4:-} val
  if [ -n "${!var:-}" ]; then return; fi
  if [ -n "$secret" ]; then read -r -s -p "$q: " val; echo; else read -r -p "$q${def:+ [$def]}: " val; fi
  printf -v "$var" '%s' "${val:-$def}"
}

if [ ! -f "$ENV_FILE" ] || [ "${IVORA_REWRITE_ENV:-}" = "1" ]; then
  echo "=== Ivora AI server setup ==="
  ask DOMAIN "Backend domain (leave empty to use $DEFAULT_DOMAIN)" "$DEFAULT_DOMAIN"
  ask OPENAI_API_KEY "OpenAI API key" "" secret
  ask SIMLI_API_KEY "Simli API key" "" secret
  ask SIMLI_FACE_ID "Simli face ID"
  ask APITXT_API_KEY "apitxt API key" "" secret
  echo "apitxt WhatsApp OTP send URL — use placeholders {API_KEY} {PHONE} {MOBILE} {OTP}"
  ask APITXT_SEND_URL "apitxt send URL"
  ask APITXT_METHOD "apitxt method (GET/POST)" "GET"
  ask OTP_DEV_MODE "Print OTP in server logs instead of WhatsApp? (true only for testing)" "false"
  cat > "$ENV_FILE" <<EOF
DOMAIN=$DOMAIN
OPENAI_API_KEY=$OPENAI_API_KEY
SIMLI_API_KEY=$SIMLI_API_KEY
SIMLI_FACE_ID=$SIMLI_FACE_ID
APITXT_API_KEY=$APITXT_API_KEY
APITXT_SEND_URL=$APITXT_SEND_URL
APITXT_METHOD=$APITXT_METHOD
OTP_DEV_MODE=$OTP_DEV_MODE
EOF
fi

# Read DOMAIN from the env file (written by the workflow or above)
DOMAIN=$(grep -E '^DOMAIN=' "$ENV_FILE" | cut -d= -f2- || true)
DOMAIN=${DOMAIN:-$DEFAULT_DOMAIN}

# JWT secret is created once and kept, so users stay logged in across updates
if [ ! -s "$STATE_DIR/jwt_secret" ]; then head -c 48 /dev/urandom | od -An -tx1 | tr -d ' \n' > "$STATE_DIR/jwt_secret"; chmod 600 "$STATE_DIR/jwt_secret"; fi

# Fixed production settings (added only if not already in the file)
add() { grep -qE "^$1=" "$ENV_FILE" || echo "$1=$2" >> "$ENV_FILE"; }
sed -i '/^JWT_SECRET=/d;/^PUBLIC_BASE_URL=/d' "$ENV_FILE"
echo "JWT_SECRET=$(cat "$STATE_DIR/jwt_secret")" >> "$ENV_FILE"
echo "PUBLIC_BASE_URL=https://$DOMAIN" >> "$ENV_FILE"
add NODE_ENV production
add PORT 4000
add JWT_EXPIRES_IN 30d
add OPENAI_REALTIME_MODEL gpt-realtime
add OPENAI_REALTIME_VOICE marin
add OPENAI_TRANSCRIBE_MODEL gpt-4o-mini-transcribe
add OPENAI_FEEDBACK_MODEL gpt-4o-mini
add SIMLI_API_URL https://api.simli.ai
add APITXT_METHOD GET
add APITXT_CHANNEL whatsapp
add OTP_DEV_MODE false
add FREE_DAILY_MINUTES 5
add PREMIUM_DAILY_MINUTES 60
add MAX_CALL_SECONDS 900
# Admin console password: from GitHub secret ADMIN_PASSWORD, else one generated once and kept on the server
if ! grep -qE '^ADMIN_PASSWORD=.{8,}' "$ENV_FILE"; then
  [ -s "$STATE_DIR/admin_password" ] || { head -c 18 /dev/urandom | base64 | tr -d '/+=' | head -c 20 > "$STATE_DIR/admin_password"; chmod 600 "$STATE_DIR/admin_password"; }
  sed -i '/^ADMIN_PASSWORD=/d' "$ENV_FILE"
  echo "ADMIN_PASSWORD=$(cat "$STATE_DIR/admin_password")" >> "$ENV_FILE"
fi
chmod 600 "$ENV_FILE"

if ! command -v docker >/dev/null; then
  echo "Installing Docker…"
  curl -fsSL https://get.docker.com | sh
fi

LOCAL_PORT=4777
echo "DOMAIN=$DOMAIN" > "$DEPLOY_DIR/.env"
echo "IVORA_LOCAL_PORT=$LOCAL_PORT" >> "$DEPLOY_DIR/.env"
COMPOSE="docker compose -f $DEPLOY_DIR/docker-compose.yml --env-file $DEPLOY_DIR/.env -p ivora"

# Who owns port 80? (ignore our own Caddy container)
OWNER=$(ss -ltnpH 'sport = :80' 2>/dev/null | grep -v docker-proxy | grep -oE 'users:\(\("[^"]+' | head -1 | sed 's/users:(("//' || true)
if [ -n "$OWNER" ]; then MODE=nginx; else MODE=caddy; fi
echo "Port 80 owner: ${OWNER:-none} → mode: $MODE"

if command -v ufw >/dev/null && ufw status | grep -q active; then ufw allow 80 >/dev/null; ufw allow 443 >/dev/null; fi

if [ "$MODE" = caddy ]; then
  $COMPOSE --profile caddy up -d --build --remove-orphans
else
  if [ "$OWNER" != "nginx" ]; then
    echo "::error::Port 80 is used by '$OWNER' (not nginx). Ivora can sit behind nginx automatically; for '$OWNER' it needs a manual proxy rule."
    exit 2
  fi
  $COMPOSE up -d --build --remove-orphans
  # Make sure our Caddy isn't left running from an earlier attempt
  $COMPOSE --profile caddy rm -sf caddy >/dev/null 2>&1 || true

  CONF_DIR=/etc/nginx/conf.d
  CONF="$CONF_DIR/ivora.conf"
  BACKUP=""
  [ -f "$CONF" ] && BACKUP=$(mktemp) && cp "$CONF" "$BACKUP"
  write_http_conf() {
    cat > "$CONF" <<NGINX
# Ivora AI — added by deploy/install.sh. Only answers for $DOMAIN.
server {
    listen 80;
    server_name $DOMAIN;
    client_max_body_size 50m;
    location / {
        proxy_pass http://127.0.0.1:$LOCAL_PORT;
        proxy_http_version 1.1;
        proxy_set_header Upgrade \$http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host \$host;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
        proxy_read_timeout 300s;
    }
}
NGINX
  }
  # Keep an existing certbot-managed file (it already has SSL); only (re)write it the first time
  if [ -z "$BACKUP" ] || ! grep -q "ssl_certificate" "$CONF"; then write_http_conf; fi
  if ! nginx -t 2>/tmp/ivora-nginx-test; then
    cat /tmp/ivora-nginx-test
    if [ -n "$BACKUP" ]; then cp "$BACKUP" "$CONF"; else rm -f "$CONF"; fi
    echo "::error::nginx config test failed — your existing sites were left untouched."
    exit 2
  fi
  systemctl reload nginx

  if ! grep -q "ssl_certificate" "$CONF"; then
    echo "Getting HTTPS certificate for $DOMAIN…"
    command -v certbot >/dev/null || { apt-get update -qq && DEBIAN_FRONTEND=noninteractive apt-get install -y -qq certbot python3-certbot-nginx; }
    certbot --nginx -d "$DOMAIN" --non-interactive --agree-tos --register-unsafely-without-email --redirect \
      || echo "::warning::certbot failed — check that $DOMAIN points to this server and port 80 is open."
  fi
fi

# ---- Extra domains (ivoraai.io, admin., api.) → this backend; replaces the old site on those names ----
EXTRA=$(grep -E '^EXTRA_DOMAINS=' "$ENV_FILE" | cut -d= -f2- || true)
if [ "$MODE" = nginx ] && [ -n "$EXTRA" ]; then
  # Only names that really point at this server (otherwise certbot fails for all of them)
  NAMES=""
  for d in $EXTRA; do
    ip=$(getent ahostsv4 "$d" | awk 'NR==1{print $1}')
    if [ "$ip" = "$PUBLIC_IP" ]; then NAMES="$NAMES $d"; else echo "::warning::$d points to '${ip:-nothing}', not $PUBLIC_IP — skipped"; fi
  done
  NAMES=$(echo $NAMES)
  if [ -n "$NAMES" ]; then
    # Move any other site that answers for these names out of the way (kept as a backup, never deleted)
    BK=/root/ivora-nginx-backup/$(date +%Y%m%d-%H%M%S)
    for f in /etc/nginx/sites-enabled/* /etc/nginx/conf.d/*.conf; do
      [ -e "$f" ] || continue
      case "$f" in */ivora.conf|*/ivora-domains.conf) continue;; esac
      for d in $NAMES; do
        if grep -qE "server_name[^;]*[[:space:]]$d([[:space:];]|$)" "$f" 2>/dev/null; then
          mkdir -p "$BK"; cp -a "$f" "$BK/"; rm -f "$f"; echo "Old site config moved to $BK: $(basename "$f")"; break
        fi
      done
    done
    DCONF=/etc/nginx/conf.d/ivora-domains.conf
    if ! grep -q "ssl_certificate" "$DCONF" 2>/dev/null || ! grep -q "server_name $NAMES;" "$DCONF"; then
      cat > "$DCONF" <<NGINX
# Ivora AI — admin console + API on the main domains (added by deploy/install.sh)
server {
    listen 80;
    server_name $NAMES;
    client_max_body_size 50m;
    location / {
        proxy_pass http://127.0.0.1:$LOCAL_PORT;
        proxy_http_version 1.1;
        proxy_set_header Upgrade \$http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host \$host;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
        proxy_read_timeout 300s;
    }
}
NGINX
      if nginx -t 2>/tmp/ivora-nginx-test; then
        systemctl reload nginx
        CERTARGS=""; for d in $NAMES; do CERTARGS="$CERTARGS -d $d"; done
        command -v certbot >/dev/null || { apt-get update -qq && DEBIAN_FRONTEND=noninteractive apt-get install -y -qq certbot python3-certbot-nginx; }
        certbot --nginx --cert-name ivora-domains $CERTARGS --non-interactive --agree-tos --register-unsafely-without-email --redirect --expand \
          || echo "::warning::certbot failed for $NAMES"
      else
        cat /tmp/ivora-nginx-test
        rm -f "$DCONF"
        [ -d "$BK" ] && cp -a "$BK"/* /etc/nginx/sites-enabled/ 2>/dev/null
        nginx -t && systemctl reload nginx
        echo "::warning::nginx rejected the domains config — old sites restored"
      fi
    fi
    for d in $NAMES; do
      code=$(curl -s -o /dev/null -w '%{http_code}' "https://$d/health" || true)
      echo "https://$d/health → $code"
    done
    echo "ADMIN_URL=https://$(echo $NAMES | awk '{print $1}')/admin/"
  fi
fi

echo "Waiting for HTTPS…"
for i in $(seq 1 36); do
  if curl -fsS "https://$DOMAIN/health" >/dev/null 2>&1; then
    echo "IVORA_URL=https://$DOMAIN"
    echo "✔ Ivora backend is live: https://$DOMAIN/health"
    exit 0
  fi
  sleep 5
done
echo "::error::Backend started, but https://$DOMAIN isn't answering yet."
$COMPOSE ps
$COMPOSE logs --tail 40 backend | sed 's/^/::warning::/'
curl -sS "http://127.0.0.1:$LOCAL_PORT/health" || true
exit 3
