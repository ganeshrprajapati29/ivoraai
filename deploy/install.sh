#!/usr/bin/env bash
# Ivora AI — one-command server setup (Ubuntu 22.04 / 24.04 VPS).
#
#   1. Upload ivora-ai.zip to the server and unzip it
#   2. Point your domain (e.g. api.ivora.ai) A-record to this server's IP
#   3. Run:  sudo bash ivora-ai/deploy/install.sh
#
# The script asks for your keys right here on the server, writes backend/.env,
# installs Docker, and starts API + MongoDB + HTTPS. Keys never leave the server.
set -euo pipefail

cd "$(dirname "$0")"
DEPLOY_DIR="$(pwd)"
ENV_FILE="$DEPLOY_DIR/../backend/.env"

if [ "$(id -u)" -ne 0 ]; then echo "Please run with sudo"; exit 1; fi

ask() { # ask VAR "Question" [default] [secret]
  local var=$1 q=$2 def=${3:-} secret=${4:-} val
  if [ -n "$secret" ]; then read -r -s -p "$q: " val; echo; else read -r -p "$q${def:+ [$def]}: " val; fi
  printf -v "$var" '%s' "${val:-$def}"
}

echo "=== Ivora AI server setup ==="
ask DOMAIN "Backend domain (DNS must already point here), e.g. api.yourdomain.com"
ask OPENAI_API_KEY "OpenAI API key" "" secret
ask SIMLI_API_KEY "Simli API key" "" secret
ask SIMLI_FACE_ID "Simli face ID"
ask APITXT_API_KEY "apitxt API key" "" secret
echo "apitxt WhatsApp OTP send URL — use placeholders {API_KEY} {PHONE} {MOBILE} {OTP}"
ask APITXT_SEND_URL "apitxt send URL"
ask APITXT_METHOD "apitxt method (GET/POST)" "GET"
ask OTP_DEV_MODE "Print OTP in logs instead of WhatsApp? (true only for testing)" "false"

JWT_SECRET=$(head -c 48 /dev/urandom | od -An -tx1 | tr -d ' \n')

cat > "$ENV_FILE" <<EOF
NODE_ENV=production
PORT=4000
PUBLIC_BASE_URL=https://$DOMAIN
JWT_SECRET=$JWT_SECRET
JWT_EXPIRES_IN=30d
OPENAI_API_KEY=$OPENAI_API_KEY
OPENAI_REALTIME_MODEL=gpt-realtime
OPENAI_REALTIME_VOICE=marin
OPENAI_TRANSCRIBE_MODEL=gpt-4o-mini-transcribe
OPENAI_FEEDBACK_MODEL=gpt-4o-mini
SIMLI_API_KEY=$SIMLI_API_KEY
SIMLI_FACE_ID=$SIMLI_FACE_ID
SIMLI_API_URL=https://api.simli.ai
APITXT_SEND_URL=$APITXT_SEND_URL
APITXT_API_KEY=$APITXT_API_KEY
APITXT_METHOD=$APITXT_METHOD
APITXT_POST_BODY={"apikey":"{API_KEY}","mobile":"{PHONE}","otp":"{OTP}"}
OTP_DEV_MODE=$OTP_DEV_MODE
FREE_DAILY_MINUTES=5
PREMIUM_DAILY_MINUTES=60
MAX_CALL_SECONDS=900
EOF
chmod 600 "$ENV_FILE"
echo "✔ Saved backend/.env"

if ! command -v docker >/dev/null; then
  echo "Installing Docker…"
  curl -fsSL https://get.docker.com | sh
fi

# Firewall (if ufw is active)
if command -v ufw >/dev/null && ufw status | grep -q active; then ufw allow 80; ufw allow 443; fi

echo "DOMAIN=$DOMAIN" > "$DEPLOY_DIR/.env"
docker compose -f "$DEPLOY_DIR/docker-compose.yml" --env-file "$DEPLOY_DIR/.env" up -d --build

echo "Waiting for HTTPS certificate…"
for i in $(seq 1 30); do
  if curl -fsS "https://$DOMAIN/health" >/dev/null 2>&1; then
    echo "✔ Ivora backend is live: https://$DOMAIN/health"
    echo "   Build the live app with: --dart-define=API_BASE_URL=https://$DOMAIN"
    exit 0
  fi
  sleep 5
done
echo "Backend started, but https://$DOMAIN isn't reachable yet. Check the domain's DNS, then:"
echo "   docker compose -f $DEPLOY_DIR/docker-compose.yml logs -f"
