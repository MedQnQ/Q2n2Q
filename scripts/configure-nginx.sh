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

apply_iran_vpn_network_tuning() {
  info "Applying Iran + VPN network optimizations (BBR + PMTU Blackhole & MSS fix for ports 80/443 only)..."

  # 1. Kernel TCP BBR + MTU Probing (fixes "SSL accepted but content hangs / ERR_TIMED_OUT" over VPNs & Iran 4G/ADSL)
  cat > /etc/sysctl.d/99-medical-qnq-network.conf <<'SYSCTL'
# Medical QnQ — Iran & VPN Anti-Timeout Network Tuning (safe for all existing apps)
net.core.default_qdisc = fq
net.ipv4.tcp_congestion_control = bbr
net.ipv4.tcp_mtu_probing = 2
net.ipv4.tcp_base_mss = 1024
net.ipv4.tcp_slow_start_after_idle = 0
net.ipv4.tcp_fastopen = 3
SYSCTL
  modprobe tcp_bbr >/dev/null 2>&1 || true
  sysctl --system >/dev/null 2>&1 || sysctl -p /etc/sysctl.d/99-medical-qnq-network.conf >/dev/null 2>&1 || true

  # 2. TCP MSS Clamping (1220 bytes) ONLY on Nginx outgoing SYN+ACK ports 80 & 443
  # Ensures client->server upload packets also fit WireGuard/OpenVPN/V2Ray/Iran 4G/PPPoE (MTU 1280-1420)
  # Leaves ports 4000 & 4100 completely untouched!
  if command -v iptables >/dev/null 2>&1; then
    for p in 80 443; do
      while iptables -t mangle -D POSTROUTING -p tcp --sport "$p" --tcp-flags SYN,RST SYN -j TCPMSS --set-mss 1220 2>/dev/null; do :; done
      iptables -t mangle -A POSTROUTING -p tcp --sport "$p" --tcp-flags SYN,RST SYN -j TCPMSS --set-mss 1220 2>/dev/null || true
    done
    # Persist MSS clamping across server reboots via lightweight oneshot service
    cat > /etc/systemd/system/qnq-mss-clamp.service <<'UNIT'
[Unit]
Description=Medical QnQ TCP MSS Clamping for Iran & VPN (Ports 80/443 only)
After=network-online.target
Wants=network-online.target

[Service]
Type=oneshot
RemainAfterExit=yes
ExecStart=/bin/sh -c 'iptables -t mangle -C POSTROUTING -p tcp --sport 80 --tcp-flags SYN,RST SYN -j TCPMSS --set-mss 1220 2>/dev/null || iptables -t mangle -A POSTROUTING -p tcp --sport 80 --tcp-flags SYN,RST SYN -j TCPMSS --set-mss 1220; iptables -t mangle -C POSTROUTING -p tcp --sport 443 --tcp-flags SYN,RST SYN -j TCPMSS --set-mss 1220 2>/dev/null || iptables -t mangle -A POSTROUTING -p tcp --sport 443 --tcp-flags SYN,RST SYN -j TCPMSS --set-mss 1220'

[Install]
WantedBy=multi-user.target
UNIT
    systemctl daemon-reload >/dev/null 2>&1 || true
    systemctl enable qnq-mss-clamp.service >/dev/null 2>&1 || true
  fi

  local cc
  cc="$(sysctl -n net.ipv4.tcp_congestion_control 2>/dev/null || echo 'default')"
  ok "Network tuned: TCP=${cc}, tcp_mtu_probing=2 (base_mss=1024), TCPMSS=1220 on :80/:443 (ports 4000 & 4100 untouched)."
}

# Fast non-interactive flag: `sudo qnq-nginx --optimize` applies BBR + MSS + HTTP/2 + 4k TLS buffers immediately
if [ "${1:-}" = "--optimize" ] && [ -n "$CURRENT_DOMAIN" ]; then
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
  echo "${C_TEAL}${C_BOLD}│  Medical QnQ · Nginx & Domain Manager (qnq-nginx)                    │${C_RESET}"
  echo "${C_TEAL}${C_BOLD}│  Iran+VPN BBR/MSS • HTTP/2 • Zero Rebuild • Ports 4000/4100 Safe     │${C_RESET}"
  echo "${C_TEAL}${C_BOLD}└──────────────────────────────────────────────────────────────────────┘${C_RESET}"
  echo ""
  info "Current Mode   : ${C_CYAN}${CURRENT_MODE}${C_RESET}${CURRENT_DOMAIN:+ (${CURRENT_DOMAIN})}"
  info "Frontend Port  : ${FRONTEND_PORT}"
  info "Backend Port   : ${BACKEND_PORT}"
  info "Control Panel  : ${ADMIN_PATH}"
  echo ""
  echo "  ${C_BOLD}Choose Web Server / Routing Mode:${C_RESET}"
  echo "    ${C_CYAN}1)${C_RESET} Enable Nginx + Domain (Direct DNS + Let's Encrypt OR CDN Proxy; HTTP/2 + Iran/VPN BBR & MSS fix)"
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
      echo "    ${C_CYAN}1)${C_RESET} CDN Proxy ON (Cloudflare / ArvanCloud Cloud ON) — Origin SSL on Port 80 & 443"
      echo "    ${C_CYAN}2)${C_RESET} Direct DNS (Grey Cloud / No CDN — Best with Iran+VPN BBR/MSS fix) — Let's Encrypt official SSL"
      read -r -p "  ${C_BOLD}Select SSL mode (1 or 2) [2]:${C_RESET} " SSL_CHOICE < /dev/tty || true
      SSL_CHOICE="${SSL_CHOICE:-2}"
    fi

    if ! command -v nginx >/dev/null 2>&1; then
      info "Installing Nginx..."
      export DEBIAN_FRONTEND=noninteractive
      apt-get update -y >/dev/null
      apt-get install -y nginx openssl >/dev/null
      ok "Nginx installed."
    fi

    apply_iran_vpn_network_tuning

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
    if [ "$SSL_CHOICE" = "2" ] && [ -f "/etc/letsencrypt/live/${NEW_DOMAIN}/fullchain.pem" ] && [ -f "/etc/letsencrypt/live/${NEW_DOMAIN}/privkey.pem" ]; then
      CERT_CRT="/etc/letsencrypt/live/${NEW_DOMAIN}/fullchain.pem"
      CERT_KEY="/etc/letsencrypt/live/${NEW_DOMAIN}/privkey.pem"
      HAS_LE_CERT=1
      ok "Reusing existing valid Let's Encrypt certificate for ${NEW_DOMAIN}."
    fi

    NGINX_SITE="/etc/nginx/sites-available/medical-qnq"
    NGINX_LINK="/etc/nginx/sites-enabled/medical-qnq"

    if [ "$SSL_CHOICE" = "2" ] && [ "$HAS_LE_CERT" -eq 1 ]; then
      cat > "$NGINX_SITE" <<EOF
# Managed by Medical QnQ (qnq-nginx) — Direct HTTPS + HTTP/2 + Iran/VPN Optimized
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
    keepalive_timeout   65;
    client_max_body_size 64M;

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

    # Secret Control Panel
    location ^~ ${ADMIN_PATH} {
        proxy_pass http://127.0.0.1:${BACKEND_PORT};
        proxy_http_version 1.1;
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
        proxy_read_timeout 120s;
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
        proxy_read_timeout 60s;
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
        proxy_buffer_size 16k;
        proxy_buffers 8 16k;
        proxy_read_timeout 60s;
    }
}
EOF
    else
      cat > "$NGINX_SITE" <<EOF
# Managed by Medical QnQ (qnq-nginx) — isolated domain vhost (HTTP/2 + Iran/VPN Optimized).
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

    tcp_nodelay         on;
    tcp_nopush          on;
    keepalive_timeout   65;
    client_max_body_size 64M;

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

    # Secret Control Panel
    location ^~ ${ADMIN_PATH} {
        proxy_pass http://127.0.0.1:${BACKEND_PORT};
        proxy_http_version 1.1;
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
        proxy_read_timeout 120s;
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
        proxy_read_timeout 60s;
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
        proxy_buffer_size 16k;
        proxy_buffers 8 16k;
        proxy_read_timeout 60s;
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
