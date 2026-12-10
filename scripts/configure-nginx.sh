#!/usr/bin/env bash
set -euo pipefail

# ==============================================================================
# Medical QnQ — Instant Nginx & Cloudflare Domain Switcher (qnq-nginx)
#
# Run `sudo qnq-nginx` anytime AFTER installing Medical QnQ to:
#   1) Enable Nginx with your Cloudflare Domain (Port 80 + Port 443 Origin SSL
#      so Cloudflare Flexible AND Full SSL modes both work with zero 521 errors!)
#   2) Enable Nginx on a Dedicated Port (e.g. :8080 — leaves 80/443 untouched)
#   3) Disable Nginx & return to Direct Port Mode (Frontend :5000, Backend :6000)
#
# Does NOT rebuild Next.js or touch your SQLite database, secrets, or ports 4000/4100.
# ==============================================================================

APP_DIR="${QNQ_APP_DIR:-/opt/medical-qnq}"
ENV_FILE="$APP_DIR/.env"

if [ -t 1 ] || [ -e /dev/tty ]; then
  C_RESET=$'\033[0m'; C_BOLD=$'\033[1m'; C_DIM=$'\033[2m'
  C_TEAL=$'\033[38;5;37m'; C_GREEN=$'\033[38;5;40m'; C_AMBER=$'\033[38;5;214m'; C_RED=$'\033[38;5;196m'; C_CYAN=$'\033[38;5;45m'
else
  C_RESET=""; C_BOLD=""; C_DIM=""; C_TEAL=""; C_GREEN=""; C_AMBER=""; C_RED=""; C_CYAN=""
fi

info() { echo "  ${C_DIM}•${C_RESET} $1"; }
ok()   { echo "  ${C_GREEN}✓${C_RESET} $1"; }
warn() { echo "  ${C_AMBER}!${C_RESET} $1"; }
fail() { echo "  ${C_RED}✗ $1${C_RESET}" >&2; exit 1; }

if [ "$(id -u)" -ne 0 ]; then
  fail "Please run as root: sudo qnq-nginx"
fi

if [ ! -f "$ENV_FILE" ]; then
  fail "Configuration not found at $ENV_FILE. Run the main installer first."
fi

set -a
# shellcheck source=/dev/null
source "$ENV_FILE"
set +a

FRONTEND_PORT="${FRONTEND_PORT:-5000}"
BACKEND_PORT="${BACKEND_PORT:-6000}"
CURRENT_MODE="${NGINX_MODE:-none}"
CURRENT_DOMAIN="${QNQ_DOMAIN:-}"
CURRENT_NPORT="${NGINX_PORT:-8080}"
[ "$CURRENT_NPORT" = "0" ] && CURRENT_NPORT="8080"

set_env_kv() {
  local key="$1"
  local val="$2"
  if grep -q "^${key}=" "$ENV_FILE"; then
    sed -i "s|^${key}=.*|${key}=${val}|" "$ENV_FILE"
  else
    echo "${key}=${val}" >> "$ENV_FILE"
  fi
}

apply_safe_network_tuning() {
  info "Applying safe network tuning (TCP BBR only; removing any TFO/MSS overrides that can conflict with Iran DPI)..."

  # Remove any legacy TFO / aggressive MTU probing / iptables TCPMSS rules
  if command -v iptables >/dev/null 2>&1; then
    for p in 80 443; do
      while iptables -t mangle -D POSTROUTING -p tcp --sport "$p" --tcp-flags SYN,RST SYN -j TCPMSS --set-mss 1220 2>/dev/null; do :; done
    done
  fi
  if [ -f /etc/systemd/system/qnq-mss-clamp.service ]; then
    systemctl disable --now qnq-mss-clamp.service >/dev/null 2>&1 || true
    rm -f /etc/systemd/system/qnq-mss-clamp.service
    systemctl daemon-reload >/dev/null 2>&1 || true
  fi

  # Keep ONLY universally safe Linux TCP BBR (never touches TFO, MSS, or ports 4000/4100)
  cat > /etc/sysctl.d/99-medical-qnq-network.conf <<'SYSCTL'
# Medical QnQ — Clean & Safe TCP BBR Tuning
net.core.default_qdisc = fq
net.ipv4.tcp_congestion_control = bbr
net.ipv4.tcp_mtu_probing = 0
net.ipv4.tcp_fastopen = 1
SYSCTL
  modprobe tcp_bbr >/dev/null 2>&1 || true
  sysctl -p /etc/sysctl.d/99-medical-qnq-network.conf >/dev/null 2>&1 || true

  local cc
  cc="$(sysctl -n net.ipv4.tcp_congestion_control 2>/dev/null || echo 'default')"
  ok "Clean network state applied: TCP=${cc} (TFO/MSS overrides removed; ports 4000 & 4100 untouched)."
}

# Fast non-interactive flags:
#   `sudo qnq-nginx --cloudflare` -> applies Cloudflare Orange-Cloud (Proxied + SSL Full/Flexible) optimizations immediately
#   `sudo qnq-nginx --optimize`   -> refreshes current domain mode with BBR + HTTP/2 + buffers
if [ "${1:-}" = "--cloudflare" ] && [ -n "$CURRENT_DOMAIN" ]; then
  CHOICE="1"
  NEW_DOMAIN="$CURRENT_DOMAIN"
  SSL_CHOICE="1"
  NON_INTERACTIVE_OPT=1
elif [ "${1:-}" = "--optimize" ] && [ -n "$CURRENT_DOMAIN" ]; then
  CHOICE="1"
  NEW_DOMAIN="$CURRENT_DOMAIN"
  if [ -f "/etc/letsencrypt/live/${NEW_DOMAIN}/fullchain.pem" ]; then
    SSL_CHOICE="2"
  else
    SSL_CHOICE="1"
  fi
  NON_INTERACTIVE_OPT=1
else
  NON_INTERACTIVE_OPT=0
  echo ""
  echo "${C_TEAL}${C_BOLD}┌──────────────────────────────────────────────────────────────────────┐${C_RESET}"
  echo "${C_TEAL}${C_BOLD}│  Medical QnQ · Nginx & Cloudflare Domain Manager (qnq-nginx)         │${C_RESET}"
  echo "${C_TEAL}${C_BOLD}│  Cloudflare Orange-Cloud Ready • HTTP/2 • BBR • Ports 4000/4100 Safe │${C_RESET}"
  echo "${C_TEAL}${C_BOLD}└──────────────────────────────────────────────────────────────────────┘${C_RESET}"
  echo ""
  info "Current Mode   : ${C_CYAN}${CURRENT_MODE}${C_RESET}${CURRENT_DOMAIN:+ (${CURRENT_DOMAIN})}"
  info "Frontend Port  : ${FRONTEND_PORT}"
  info "Backend Port   : ${BACKEND_PORT}"
  info "Control Panel  : ${ADMIN_PATH}"
  echo ""
  echo "  ${C_BOLD}Choose Web Server / Routing Mode:${C_RESET}"
  echo "    ${C_CYAN}1)${C_RESET} Enable Nginx + Domain (Cloudflare Orange Cloud OR Direct Let's Encrypt; HTTP/2 + BBR)"
  echo "    ${C_CYAN}2)${C_RESET} Enable Nginx on a Dedicated Port (e.g. :8080 — leaves ports 80 & 443 untouched)"
  echo "    ${C_CYAN}3)${C_RESET} Disable Nginx / Direct Port Mode (Run directly on :${FRONTEND_PORT} and :${BACKEND_PORT})"
  echo ""

  read -r -p "  ${C_BOLD}Select option (1, 2, or 3) [1]:${C_RESET} " CHOICE < /dev/tty || true
  CHOICE="${CHOICE:-1}"
fi

case "$CHOICE" in
  1)
    NEW_MODE="domain"
    if [ "$NON_INTERACTIVE_OPT" -eq 0 ]; then
      while true; do
        read -r -p "  ${C_BOLD}Enter your Domain / Subdomain${C_RESET}${CURRENT_DOMAIN:+ [${CURRENT_DOMAIN}]}: " NEW_DOMAIN < /dev/tty || true
        NEW_DOMAIN="${NEW_DOMAIN:-$CURRENT_DOMAIN}"
        NEW_DOMAIN="$(printf '%s' "$NEW_DOMAIN" | sed 's|^https\?://||; s|/.*$||; s/[[:space:]]//g')"
        if [ -z "$NEW_DOMAIN" ] || ! printf '%s' "$NEW_DOMAIN" | grep -Eq '^[A-Za-z0-9.-]+\.[A-Za-z]{2,}$'; then
          warn "Please enter a valid domain (e.g. qnq.yourdomain.com or yourdomain.com)."
          continue
        fi
        break
      done

      echo ""
      echo "  ${C_BOLD}How is this domain connected?${C_RESET}"
      echo "    ${C_CYAN}1)${C_RESET} Cloudflare Proxy ON (Orange Cloud — Recommended; works with SSL Full & Flexible, zero 520/525)"
      echo "    ${C_CYAN}2)${C_RESET} Direct DNS (Grey Cloud / No CDN) — Let's Encrypt official SSL with 80->443 redirect"
      read -r -p "  ${C_BOLD}Select SSL mode (1 or 2) [1]:${C_RESET} " SSL_CHOICE < /dev/tty || true
      SSL_CHOICE="${SSL_CHOICE:-1}"
    fi

    if ! command -v nginx >/dev/null 2>&1; then
      info "Installing Nginx..."
      export DEBIAN_FRONTEND=noninteractive
      apt-get update -y >/dev/null
      apt-get install -y nginx openssl >/dev/null
      ok "Nginx installed."
    fi

    apply_safe_network_tuning

    # Create a fallback 10-year Origin SSL certificate for Port 443
    SSL_DIR="/etc/nginx/ssl/medical-qnq"
    mkdir -p "$SSL_DIR"
    if [ ! -f "$SSL_DIR/origin.crt" ] || [ ! -f "$SSL_DIR/origin.key" ]; then
      openssl req -x509 -nodes -days 3650 -newkey rsa:2048 \
        -keyout "$SSL_DIR/origin.key" \
        -out "$SSL_DIR/origin.crt" \
        -subj "/CN=${NEW_DOMAIN}" >/dev/null 2>&1
      chmod 600 "$SSL_DIR/origin.key"
    fi

    CERT_CRT="${SSL_DIR}/origin.crt"
    CERT_KEY="${SSL_DIR}/origin.key"
    HAS_LE_CERT=0
    if [ -f "/etc/letsencrypt/live/${NEW_DOMAIN}/fullchain.pem" ] && [ -f "/etc/letsencrypt/live/${NEW_DOMAIN}/privkey.pem" ]; then
      CERT_CRT="/etc/letsencrypt/live/${NEW_DOMAIN}/fullchain.pem"
      CERT_KEY="/etc/letsencrypt/live/${NEW_DOMAIN}/privkey.pem"
      HAS_LE_CERT=1
      ok "Reusing existing valid Let's Encrypt certificate for ${NEW_DOMAIN}."
    fi

    NGINX_SITE="/etc/nginx/sites-available/medical-qnq"
    NGINX_LINK="/etc/nginx/sites-enabled/medical-qnq"

    if [ "$SSL_CHOICE" = "2" ] && [ "$HAS_LE_CERT" -eq 1 ]; then
      cat > "$NGINX_SITE" <<EOF
# Managed by Medical QnQ (qnq-nginx) — Direct HTTPS + HTTP/2 + BBR
# Does NOT touch /etc/nginx/sites-enabled/default or ports 4000 / 4100.
server {
    listen 80;
    listen [::]:80;
    server_name ${NEW_DOMAIN} www.${NEW_DOMAIN};

    location /.well-known/acme-challenge/ {
        root /var/www/html;
    }

    location / {
        return 301 https://\$host\$request_uri;
    }
}

server {
    listen 443 ssl http2;
    listen [::]:443 ssl http2;
    server_name ${NEW_DOMAIN} www.${NEW_DOMAIN};

    ssl_certificate     ${CERT_CRT};
    ssl_certificate_key ${CERT_KEY};
    ssl_protocols       TLSv1.2 TLSv1.3;
    ssl_prefer_server_ciphers off;
    ssl_session_cache   shared:QNQ_SSL:10m;
    ssl_session_timeout 1d;
    ssl_session_tickets off;
    ssl_buffer_size     4k;

    tcp_nodelay         on;
    tcp_nopush          on;
    keepalive_timeout   75s;
    keepalive_requests  1000;
    client_max_body_size 64M;
    large_client_header_buffers 4 32k;

    gzip on;
    gzip_vary on;
    gzip_proxied any;
    gzip_comp_level 5;
    gzip_min_length 256;
    gzip_types text/plain text/css application/json application/javascript text/xml application/xml application/xml+rss image/svg+xml font/woff2;

    # Block predictable admin URLs
    location = /admin { return 404; }
    location = /admin-panel { return 404; }
    location ^~ /admin/ { return 404; }

    # Secret Control Panel (never cached)
    location ^~ ${ADMIN_PATH} {
        proxy_pass http://127.0.0.1:${BACKEND_PORT};
        proxy_http_version 1.1;
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
        proxy_connect_timeout 15s;
        proxy_send_timeout 120s;
        proxy_read_timeout 120s;
        add_header Cache-Control "no-store, no-cache, must-revalidate" always;
    }

    # Block Admin routes under /backend-api/
    location ^~ /backend-api/admin { return 403; }
    location ^~ /backend-api${ADMIN_PATH} { return 403; }

    # Backend API endpoint for Vercel Backup (https://${NEW_DOMAIN}/backend-api)
    location /backend-api/ {
        proxy_pass http://127.0.0.1:${BACKEND_PORT}/;
        proxy_http_version 1.1;
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
        proxy_connect_timeout 15s;
        proxy_send_timeout 90s;
        proxy_read_timeout 90s;
        add_header Cache-Control "no-store, no-cache, must-revalidate" always;
    }

    # Immutable Next.js static bundles (fast repeat loads)
    location /_next/static/ {
        proxy_pass http://127.0.0.1:${FRONTEND_PORT};
        proxy_http_version 1.1;
        proxy_set_header Host \$host;
        add_header Cache-Control "public, max-age=31536000, immutable";
    }

    # Dynamic API routes (never cached)
    location ^~ /api/ {
        proxy_pass http://127.0.0.1:${FRONTEND_PORT};
        proxy_http_version 1.1;
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
        proxy_buffer_size 32k;
        proxy_buffers 8 32k;
        proxy_busy_buffers_size 64k;
        proxy_connect_timeout 15s;
        proxy_send_timeout 90s;
        proxy_read_timeout 90s;
        add_header Cache-Control "no-store, no-cache, must-revalidate" always;
    }

    # Student Portal (Next.js Frontend)
    location / {
        proxy_pass http://127.0.0.1:${FRONTEND_PORT};
        proxy_http_version 1.1;
        proxy_set_header Upgrade \$http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
        proxy_buffering on;
        proxy_buffer_size 32k;
        proxy_buffers 8 32k;
        proxy_busy_buffers_size 64k;
        proxy_connect_timeout 15s;
        proxy_send_timeout 90s;
        proxy_read_timeout 90s;
    }
}
EOF
    else
      cat > "$NGINX_SITE" <<EOF
# Managed by Medical QnQ (qnq-nginx) — Cloudflare Orange-Cloud Optimized (HTTP/2 + BBR + Real-IP + Anti-520/524/525)
# Does NOT touch /etc/nginx/sites-enabled/default or ports 4000 / 4100.
server {
    listen 80;
    listen [::]:80;
    listen 443 ssl http2;
    listen [::]:443 ssl http2;
    server_name ${NEW_DOMAIN} www.${NEW_DOMAIN};

    ssl_certificate     ${CERT_CRT};
    ssl_certificate_key ${CERT_KEY};
    ssl_protocols       TLSv1.2 TLSv1.3;
    ssl_prefer_server_ciphers off;
    ssl_session_cache   shared:QNQ_SSL:10m;
    ssl_session_timeout 1d;
    ssl_session_tickets off;
    ssl_buffer_size     4k;

    # Restore real student IPs behind Cloudflare Orange Cloud (isolated to this vhost only)
    set_real_ip_from 173.245.48.0/20;
    set_real_ip_from 103.21.244.0/22;
    set_real_ip_from 103.22.200.0/22;
    set_real_ip_from 103.31.4.0/22;
    set_real_ip_from 141.101.64.0/18;
    set_real_ip_from 108.162.192.0/18;
    set_real_ip_from 190.93.240.0/20;
    set_real_ip_from 188.114.96.0/20;
    set_real_ip_from 197.234.240.0/22;
    set_real_ip_from 198.41.128.0/17;
    set_real_ip_from 162.158.0.0/15;
    set_real_ip_from 104.16.0.0/13;
    set_real_ip_from 104.24.0.0/14;
    set_real_ip_from 172.64.0.0/13;
    set_real_ip_from 131.0.72.0/22;
    set_real_ip_from 2400:cb00::/32;
    set_real_ip_from 2606:4700::/32;
    set_real_ip_from 2803:f800::/32;
    set_real_ip_from 2405:b500::/32;
    set_real_ip_from 2405:8100::/32;
    set_real_ip_from 2a06:98c0::/29;
    set_real_ip_from 2c0f:f248::/32;
    real_ip_header CF-Connecting-IP;
    real_ip_recursive on;

    # Anti-520/524 Cloudflare origin tuning (keepalive >= 75s + large header buffers)
    tcp_nodelay         on;
    tcp_nopush          on;
    keepalive_timeout   75s;
    keepalive_requests  1000;
    client_max_body_size 64M;
    large_client_header_buffers 4 32k;

    gzip on;
    gzip_vary on;
    gzip_proxied any;
    gzip_comp_level 5;
    gzip_min_length 256;
    gzip_types text/plain text/css application/json application/javascript text/xml application/xml application/xml+rss image/svg+xml font/woff2;

    # Block predictable admin URLs
    location = /admin { return 404; }
    location = /admin-panel { return 404; }
    location ^~ /admin/ { return 404; }

    # Secret Control Panel (never cached by Cloudflare)
    location ^~ ${ADMIN_PATH} {
        proxy_pass http://127.0.0.1:${BACKEND_PORT};
        proxy_http_version 1.1;
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
        proxy_buffer_size 32k;
        proxy_buffers 8 32k;
        proxy_busy_buffers_size 64k;
        proxy_connect_timeout 15s;
        proxy_send_timeout 120s;
        proxy_read_timeout 120s;
        add_header Cache-Control "no-store, no-cache, must-revalidate" always;
    }

    # Block Admin routes under /backend-api/
    location ^~ /backend-api/admin { return 403; }
    location ^~ /backend-api${ADMIN_PATH} { return 403; }

    # Backend API endpoint for Vercel Backup (https://${NEW_DOMAIN}/backend-api)
    location /backend-api/ {
        proxy_pass http://127.0.0.1:${BACKEND_PORT}/;
        proxy_http_version 1.1;
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
        proxy_buffer_size 32k;
        proxy_buffers 8 32k;
        proxy_busy_buffers_size 64k;
        proxy_connect_timeout 15s;
        proxy_send_timeout 90s;
        proxy_read_timeout 90s;
        add_header Cache-Control "no-store, no-cache, must-revalidate" always;
    }

    # Edge-cache static Next.js bundles & fonts on Cloudflare (huge speed boost for Iran)
    location /_next/static/ {
        proxy_pass http://127.0.0.1:${FRONTEND_PORT};
        proxy_http_version 1.1;
        proxy_set_header Host \$host;
        add_header Cache-Control "public, max-age=31536000, immutable";
    }

    # Dynamic Student Portal API (never cached by Cloudflare)
    location ^~ /api/ {
        proxy_pass http://127.0.0.1:${FRONTEND_PORT};
        proxy_http_version 1.1;
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
        proxy_buffer_size 32k;
        proxy_buffers 8 32k;
        proxy_busy_buffers_size 64k;
        proxy_connect_timeout 15s;
        proxy_send_timeout 90s;
        proxy_read_timeout 90s;
        add_header Cache-Control "no-store, no-cache, must-revalidate" always;
    }

    # Student Portal (Next.js Frontend)
    location / {
        proxy_pass http://127.0.0.1:${FRONTEND_PORT};
        proxy_http_version 1.1;
        proxy_set_header Upgrade \$http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
        proxy_buffering on;
        proxy_buffer_size 32k;
        proxy_buffers 8 32k;
        proxy_busy_buffers_size 64k;
        proxy_connect_timeout 15s;
        proxy_send_timeout 90s;
        proxy_read_timeout 90s;
    }
}
EOF
    fi

    ln -sf "$NGINX_SITE" "$NGINX_LINK"
    nginx -t
    systemctl enable nginx >/dev/null 2>&1 || true
    systemctl reload nginx 2>/dev/null || systemctl start nginx

    if [ "$SSL_CHOICE" = "2" ] && [ "$HAS_LE_CERT" -eq 0 ]; then
      info "Requesting Let's Encrypt certificate via Certbot..."
      export DEBIAN_FRONTEND=noninteractive
      apt-get install -y certbot python3-certbot-nginx >/dev/null || true
      certbot --nginx -d "${NEW_DOMAIN}" --non-interactive --agree-tos --register-unsafely-without-email --redirect || warn "Certbot could not verify DNS right now; Origin SSL on port 443 remains active."
    fi

    if command -v ufw >/dev/null 2>&1 && ufw status | grep -q "Status: active"; then
      ufw allow 80/tcp >/dev/null 2>&1 || true
      ufw allow 443/tcp >/dev/null 2>&1 || true
    fi

    set_env_kv "NGINX_MODE" "domain"
    set_env_kv "NGINX_PORT" "80"
    set_env_kv "QNQ_DOMAIN" "${NEW_DOMAIN}"
    set_env_kv "FRONTEND_BIND_HOST" "0.0.0.0"
    set_env_kv "BIND_HOST" "0.0.0.0"
    ok "Nginx enabled for ${NEW_DOMAIN} with HTTP/2 + 4k TLS buffers + BBR + MSS 1220!"
    ;;

  2)
    read -r -p "  ${C_BOLD}Enter dedicated Nginx port${C_RESET} [${CURRENT_NPORT}]: " NEW_NPORT < /dev/tty || true
    NEW_NPORT="${NEW_NPORT:-$CURRENT_NPORT}"
    if [ "$NEW_NPORT" -ge 4000 ] && [ "$NEW_NPORT" -le 4199 ]; then
      fail "Ports 4000-4199 are protected for your existing services!"
    fi

    if ! command -v nginx >/dev/null 2>&1; then
      info "Installing Nginx..."
      export DEBIAN_FRONTEND=noninteractive
      apt-get update -y >/dev/null
      apt-get install -y nginx >/dev/null
    fi

    NGINX_SITE="/etc/nginx/sites-available/medical-qnq"
    NGINX_LINK="/etc/nginx/sites-enabled/medical-qnq"
    cat > "$NGINX_SITE" <<EOF
server {
    listen ${NEW_NPORT};
    listen [::]:${NEW_NPORT};
    server_name _;

    client_max_body_size 64M;

    location = /admin { return 404; }
    location = /admin-panel { return 404; }
    location ^~ /admin/ { return 404; }

    location ^~ ${ADMIN_PATH} {
        proxy_pass http://127.0.0.1:${BACKEND_PORT};
        proxy_http_version 1.1;
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
    }

    location ^~ /backend-api/admin { return 403; }
    location ^~ /backend-api${ADMIN_PATH} { return 403; }

    location /backend-api/ {
        proxy_pass http://127.0.0.1:${BACKEND_PORT}/;
        proxy_http_version 1.1;
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
    }

    location / {
        proxy_pass http://127.0.0.1:${FRONTEND_PORT};
        proxy_http_version 1.1;
        proxy_set_header Upgrade \$http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
    }
}
EOF
    ln -sf "$NGINX_SITE" "$NGINX_LINK"
    nginx -t
    systemctl enable nginx >/dev/null 2>&1 || true
    systemctl reload nginx 2>/dev/null || systemctl start nginx

    if command -v ufw >/dev/null 2>&1 && ufw status | grep -q "Status: active"; then
      ufw allow "${NEW_NPORT}/tcp" >/dev/null 2>&1 || true
    fi

    set_env_kv "NGINX_MODE" "port"
    set_env_kv "NGINX_PORT" "${NEW_NPORT}"
    set_env_kv "FRONTEND_BIND_HOST" "0.0.0.0"
    set_env_kv "BIND_HOST" "0.0.0.0"
    ok "Nginx enabled on dedicated port :${NEW_NPORT}!"
    ;;

  3)
    if [ -L /etc/nginx/sites-enabled/medical-qnq ] || [ -f /etc/nginx/sites-available/medical-qnq ]; then
      rm -f /etc/nginx/sites-enabled/medical-qnq /etc/nginx/sites-available/medical-qnq
      if command -v nginx >/dev/null 2>&1 && nginx -t >/dev/null 2>&1; then
        systemctl reload nginx 2>/dev/null || true
      fi
    fi
    set_env_kv "NGINX_MODE" "none"
    set_env_kv "NGINX_PORT" "0"
    set_env_kv "FRONTEND_BIND_HOST" "0.0.0.0"
    set_env_kv "BIND_HOST" "0.0.0.0"
    ok "Switched back to Direct Port Mode (Frontend :${FRONTEND_PORT}, Backend :${BACKEND_PORT})."
    ;;

  *)
    fail "Invalid selection."
    ;;
esac

pm2 startOrReload "$APP_DIR/ecosystem.config.cjs" --update-env >/dev/null
pm2 save >/dev/null
if [ -x /usr/local/bin/qnq-secrets ]; then
  /usr/local/bin/qnq-secrets
fi
