#!/usr/bin/env bash
set -euo pipefail

# ==============================================================================
# Medical QnQ — Multi-App-Safe Interactive Single-Server Installer (Ubuntu/Debian)
#
# Designed to coexist safely on servers that ALREADY run other projects
# (e.g. Node/Vercel-proxied backends on port 4000 and existing Nginx configs):
#   • NEVER deletes /etc/nginx/sites-enabled/default or touches existing sites
#   • Live TCP port scan prevents collisions with port 4000 or any active service
#   • Supports 3 safe Nginx modes:
#       1) Dedicated Domain / Subdomain (isolated vhost, never default_server)
#       2) Dedicated Port (e.g. :8080 — leaves ports 80 & 443 100% untouched)
#       3) Skip Nginx (PM2 only — prints manual Nginx snippet)
#   • Atomic `nginx -t` check with automatic rollback + graceful `reload`
#   • Custom-or-random secret Control Panel path (ADMIN_PATH) & all passwords
#
# Quick 1-Line Install:
#   curl -fsSL https://raw.githubusercontent.com/<USER>/<REPO>/main/scripts/install-server.sh \
#     | sudo bash -s -- https://github.com/<USER>/<REPO>.git
#
# Non-Interactive / Automated Install:
#   QNQ_NON_INTERACTIVE=1 QNQ_NGINX_MODE=port QNQ_NGINX_PORT=8080 \
#     sudo -E bash scripts/install-server.sh https://github.com/<USER>/<REPO>.git
# ==============================================================================

# ---------- Styled Terminal Output ----------
if [ -t 1 ] || [ -e /dev/tty ]; then
  C_RESET=$'\033[0m'
  C_BOLD=$'\033[1m'
  C_DIM=$'\033[2m'
  C_TEAL=$'\033[38;5;37m'
  C_GREEN=$'\033[38;5;40m'
  C_AMBER=$'\033[38;5;214m'
  C_RED=$'\033[38;5;196m'
  C_CYAN=$'\033[38;5;45m'
else
  C_RESET=""; C_BOLD=""; C_DIM=""; C_TEAL=""; C_GREEN=""; C_AMBER=""; C_RED=""; C_CYAN=""
fi

print_banner() {
  echo ""
  echo "${C_TEAL}${C_BOLD}┌──────────────────────────────────────────────────────────────────────┐${C_RESET}"
  echo "${C_TEAL}${C_BOLD}│  Medical QnQ · Multi-App-Safe Single-Server Installer               │${C_RESET}"
  echo "${C_TEAL}${C_BOLD}│  Isolated Ports • Zero-Destruction Nginx • Secret Control Panel     │${C_RESET}"
  echo "${C_TEAL}${C_BOLD}└──────────────────────────────────────────────────────────────────────┘${C_RESET}"
  echo ""
}

step() {
  echo ""
  echo "${C_TEAL}${C_BOLD}▸ [$1/$2] $3${C_RESET}"
}

info() { echo "  ${C_DIM}•${C_RESET} $1"; }
ok()   { echo "  ${C_GREEN}✓${C_RESET} $1"; }
warn() { echo "  ${C_AMBER}!${C_RESET} $1"; }
fail() { echo "  ${C_RED}✗ $1${C_RESET}" >&2; exit 1; }

# ---------- Root Check ----------
if [ "$(id -u)" -ne 0 ]; then
  fail "Please run this installer as root (use: sudo bash ...)."
fi

# ---------- Interactive TTY Detection ----------
NON_INTERACTIVE="${QNQ_NON_INTERACTIVE:-0}"
CAN_PROMPT=0
if [ "$NON_INTERACTIVE" != "1" ]; then
  if [ -t 0 ]; then
    CAN_PROMPT=1
  elif [ -r /dev/tty ] && [ -w /dev/tty ]; then
    CAN_PROMPT=1
  fi
fi

# Parse CLI flags / positional args
ARG_REPO=""
ARG_DOMAIN=""
ARG_BRANCH=""
for arg in "$@"; do
  case "$arg" in
    --non-interactive|-y)
      NON_INTERACTIVE=1
      CAN_PROMPT=0
      ;;
    *)
      if [ -z "$ARG_REPO" ]; then
        ARG_REPO="$arg"
      elif [ -z "$ARG_DOMAIN" ]; then
        ARG_DOMAIN="$arg"
      elif [ -z "$ARG_BRANCH" ]; then
        ARG_BRANCH="$arg"
      fi
      ;;
  esac
done

prompt_input() {
  local label="$1"
  local default_val="${2:-}"
  local hint="${3:-}"
  local out_var="$4"
  local val=""

  if [ "$CAN_PROMPT" -eq 0 ]; then
    printf -v "$out_var" '%s' "$default_val"
    return
  fi

  local prompt_str="  ${C_BOLD}${label}${C_RESET}"
  if [ -n "$hint" ]; then
    prompt_str="${prompt_str} ${C_DIM}(${hint})${C_RESET}"
  elif [ -n "$default_val" ]; then
    prompt_str="${prompt_str} ${C_DIM}[${default_val}]${C_RESET}"
  fi
  prompt_str="${prompt_str}: "

  if [ -t 0 ]; then
    read -r -p "$prompt_str" val || true
  else
    read -r -p "$prompt_str" val < /dev/tty || true
  fi

  if [ -z "$val" ]; then
    val="$default_val"
  fi
  printf -v "$out_var" '%s' "$val"
}

prompt_secret() {
  local label="$1"
  local env_default="$2"
  local gen_cmd="$3"
  local out_var="$4"
  local val=""

  if [ -n "$env_default" ]; then
    printf -v "$out_var" '%s' "$env_default"
    return
  fi

  if [ "$CAN_PROMPT" -eq 1 ]; then
    local prompt_str="  ${C_BOLD}${label}${C_RESET} ${C_DIM}(Enter = random)${C_RESET}: "
    if [ -t 0 ]; then
      read -r -s -p "$prompt_str" val || true
      echo ""
    else
      read -r -s -p "$prompt_str" val < /dev/tty || true
      echo "" > /dev/tty
    fi
  fi

  if [ -z "$val" ]; then
    val="$(eval "$gen_cmd")"
    info "${label}: ${C_GREEN}auto-generated random secret${C_RESET}"
  else
    info "${label}: ${C_CYAN}custom secret configured${C_RESET}"
  fi
  printf -v "$out_var" '%s' "$val"
}

prompt_yes_no() {
  local label="$1"
  local default_yn="$2"
  local out_var="$3"
  local ans=""

  if [ "$CAN_PROMPT" -eq 0 ]; then
    [ "$default_yn" = "y" ] && printf -v "$out_var" '1' || printf -v "$out_var" '0'
    return
  fi

  local suffix="[y/N]"
  [ "$default_yn" = "y" ] && suffix="[Y/n]"
  local prompt_str="  ${C_BOLD}${label}${C_RESET} ${C_DIM}${suffix}${C_RESET}: "

  if [ -t 0 ]; then
    read -r -p "$prompt_str" ans || true
  else
    read -r -p "$prompt_str" ans < /dev/tty || true
  fi
  ans="${ans:-$default_yn}"
  case "$ans" in
    y|Y|yes|YES) printf -v "$out_var" '1' ;;
    *) printf -v "$out_var" '0' ;;
  esac
}

# ---------- Port & Existing Server Inspection Helpers ----------
is_port_listening() {
  local port="$1"
  if command -v ss >/dev/null 2>&1; then
    ss -tlnH "sport = :${port}" 2>/dev/null | grep -q .
    return $?
  elif command -v lsof >/dev/null 2>&1; then
    lsof -nP -iTCP:"${port}" -sTCP:LISTEN >/dev/null 2>&1
    return $?
  fi
  return 1
}

describe_port_owner() {
  local port="$1"
  if command -v ss >/dev/null 2>&1; then
    ss -tlnpH "sport = :${port}" 2>/dev/null | head -n 1 | awk '{print $NF}'
  else
    echo "in use"
  fi
}

find_next_free_port() {
  local start_port="$1"
  local skip_port="${2:-0}"
  local p="$start_port"
  while [ "$p" -lt 65000 ]; do
    if [ "$p" != "$skip_port" ] && [ "$p" != "4000" ] && ! is_port_listening "$p"; then
      echo "$p"
      return 0
    fi
    p=$((p + 1))
  done
  echo "$start_port"
}

detect_existing_nginx_sites() {
  local sites=()
  if [ -d /etc/nginx/sites-enabled ]; then
    for f in /etc/nginx/sites-enabled/*; do
      [ -e "$f" ] || continue
      local base
      base="$(basename "$f")"
      [ "$base" = "medical-qnq" ] && continue
      sites+=("$base")
    done
  fi
  if [ -d /etc/nginx/conf.d ]; then
    for f in /etc/nginx/conf.d/*.conf; do
      [ -e "$f" ] || continue
      local base
      base="$(basename "$f")"
      [ "$base" = "medical-qnq.conf" ] && continue
      sites+=("conf.d/$base")
    done
  fi
  if [ "${#sites[@]}" -gt 0 ]; then
    printf '%s\n' "${sites[@]}"
  fi
}

domain_used_by_other_nginx_site() {
  local dom="$1"
  [ -z "$dom" ] && return 1
  local files=()
  for f in /etc/nginx/sites-enabled/* /etc/nginx/conf.d/*.conf; do
    [ -f "$f" ] || continue
    local base
    base="$(basename "$f")"
    [ "$base" = "medical-qnq" ] && continue
    [ "$base" = "medical-qnq.conf" ] && continue
    files+=("$f")
  done
  if [ "${#files[@]}" -eq 0 ]; then
    return 1
  fi
  grep -Eqs "server_name[^;]*[[:space:]]${dom}([[:space:]]|;)" "${files[@]}" 2>/dev/null
}

validate_admin_path() {
  local raw="$1"
  local clean
  clean="$(printf '%s' "$raw" | sed 's:^/*::; s:/*$::')"
  if [ -z "$clean" ]; then return 1; fi
  if ! printf '%s' "$clean" | grep -Eq '^[A-Za-z0-9][A-Za-z0-9_-]{3,63}$'; then return 1; fi
  local low
  low="$(printf '%s' "$clean" | tr '[:upper:]' '[:lower:]')"
  case "$low" in
    admin|admin-panel|administrator|panel|api|_next|backend-api|login|register|dashboard|sessions|exams|builder|saved|traps|analytics|settings|search)
      return 1 ;;
  esac
  return 0
}

generate_random_admin_path() {
  if command -v openssl >/dev/null 2>&1; then
    echo "/cp-$(openssl rand -hex 6)"
  else
    echo "/cp-$(tr -dc 'a-f0-9' </dev/urandom | head -c 12)"
  fi
}

generate_hex_secret() {
  local bytes="$1"
  if command -v openssl >/dev/null 2>&1; then
    openssl rand -hex "$bytes"
  else
    tr -dc 'a-f0-9' </dev/urandom | head -c $((bytes * 2))
  fi
}

# ---------- Pre-Flight Server Environment Scan ----------
print_banner

EXISTING_SITES="$(detect_existing_nginx_sites || true)"
HAS_EXISTING_NGINX=0
if [ -n "$EXISTING_SITES" ]; then
  HAS_EXISTING_NGINX=1
  echo "${C_AMBER}${C_BOLD}  Existing Nginx Sites Detected (Protected — Will NOT Be Modified):${C_RESET}"
  while IFS= read -r s; do
    [ -n "$s" ] && info "Active Nginx config: ${C_CYAN}${s}${C_RESET}"
  done <<< "$EXISTING_SITES"
  ok "Medical QnQ will NEVER delete 'default' or overwrite any existing site."
  echo ""
fi

# Suggest guaranteed-free internal ports (never colliding with 4000 or active services)
APP_DIR="${QNQ_APP_DIR:-/opt/medical-qnq}"
ENV_FILE="$APP_DIR/.env"
EXISTING_FRONT_PORT=""
EXISTING_BACK_PORT=""
EXISTING_NGINX_PORT=""
if [ -f "$ENV_FILE" ]; then
  EXISTING_FRONT_PORT="$(grep -E '^FRONTEND_PORT=' "$ENV_FILE" | head -n1 | cut -d= -f2- | tr -d '[:space:]' || true)"
  EXISTING_BACK_PORT="$(grep -E '^BACKEND_PORT=' "$ENV_FILE" | head -n1 | cut -d= -f2- | tr -d '[:space:]' || true)"
  EXISTING_NGINX_PORT="$(grep -E '^NGINX_PORT=' "$ENV_FILE" | head -n1 | cut -d= -f2- | tr -d '[:space:]' || true)"
fi

if [ -n "${QNQ_FRONTEND_PORT:-}" ]; then
  SUGGESTED_FRONTEND_PORT="$QNQ_FRONTEND_PORT"
elif [ -n "$EXISTING_FRONT_PORT" ]; then
  SUGGESTED_FRONTEND_PORT="$EXISTING_FRONT_PORT"
elif ! is_port_listening 3000; then
  SUGGESTED_FRONTEND_PORT=3000
else
  SUGGESTED_FRONTEND_PORT="$(find_next_free_port 3100)"
fi

if [ -n "${QNQ_BACKEND_PORT:-}" ]; then
  SUGGESTED_BACKEND_PORT="$QNQ_BACKEND_PORT"
elif [ -n "$EXISTING_BACK_PORT" ]; then
  SUGGESTED_BACKEND_PORT="$EXISTING_BACK_PORT"
elif ! is_port_listening 4100; then
  SUGGESTED_BACKEND_PORT=4100
else
  SUGGESTED_BACKEND_PORT="$(find_next_free_port 4101 "$SUGGESTED_FRONTEND_PORT")"
fi

if [ -n "${QNQ_NGINX_PORT:-}" ]; then
  SUGGESTED_NGINX_PORT="$QNQ_NGINX_PORT"
elif [ -n "$EXISTING_NGINX_PORT" ]; then
  SUGGESTED_NGINX_PORT="$EXISTING_NGINX_PORT"
else
  SUGGESTED_NGINX_PORT="$(find_next_free_port 8080)"
fi

# ---------- Interactive Configuration Wizard ----------
REPO_URL="${ARG_REPO:-${QNQ_REPO_URL:-}}"
BRANCH="${ARG_BRANCH:-${QNQ_BRANCH:-main}}"
DOMAIN="${ARG_DOMAIN:-${QNQ_DOMAIN:-}}"
NGINX_MODE="${QNQ_NGINX_MODE:-}"   # domain | port | skip
NGINX_PORT="$SUGGESTED_NGINX_PORT"
FRONTEND_PORT="$SUGGESTED_FRONTEND_PORT"
BACKEND_PORT="$SUGGESTED_BACKEND_PORT"
ENABLE_SSL="${QNQ_ENABLE_SSL:-1}"
PM2_NAME="${QNQ_PM2_NAME:-qnq-backend}"
FRONTEND_PM2_NAME="${QNQ_FRONTEND_PM2_NAME:-qnq-frontend}"

if [ "$CAN_PROMPT" -eq 1 ]; then
  echo "${C_BOLD}  1. Repository & Nginx Coexistence Mode${C_RESET}"
  echo "${C_DIM}  ──────────────────────────────────────────────────────────────${C_RESET}"
  while [ -z "$REPO_URL" ]; do
    prompt_input "GitHub Repository URL" "" "e.g. https://github.com/user/repo.git" REPO_URL
    [ -z "$REPO_URL" ] && warn "Repository URL is required."
  done
  prompt_input "Git Branch" "$BRANCH" "" BRANCH

  echo ""
  echo "  ${C_BOLD}Choose how Nginx should expose Medical QnQ (100% safe for existing apps):${C_RESET}"
  echo "    ${C_CYAN}1)${C_RESET} Dedicated Domain / Subdomain (Port 80/443 — isolated server_name, never touches other sites)"
  echo "    ${C_CYAN}2)${C_RESET} Dedicated Port (e.g. :${SUGGESTED_NGINX_PORT} — leaves Ports 80, 443 & 4000 completely untouched!)"
  echo "    ${C_CYAN}3)${C_RESET} Skip Nginx (Install & run PM2 services only; prints copy-paste Nginx snippet)"

  DEFAULT_MODE_CHOICE="2"
  if [ -n "$DOMAIN" ]; then
    DEFAULT_MODE_CHOICE="1"
  elif [ "$HAS_EXISTING_NGINX" -eq 0 ]; then
    DEFAULT_MODE_CHOICE="1"
  fi

  while true; do
    MODE_CHOICE=""
    prompt_input "Select Nginx Mode (1, 2, or 3)" "$DEFAULT_MODE_CHOICE" "" MODE_CHOICE
    case "$MODE_CHOICE" in
      1) NGINX_MODE="domain"; break ;;
      2) NGINX_MODE="port"; break ;;
      3) NGINX_MODE="skip"; break ;;
      *) warn "Please enter 1, 2, or 3." ;;
    esac
  done

  if [ "$NGINX_MODE" = "domain" ]; then
    while true; do
      prompt_input "Dedicated Domain / Subdomain for Medical QnQ" "$DOMAIN" "e.g. qnq.yourdomain.com" DOMAIN
      if [ -z "$DOMAIN" ]; then
        warn "A dedicated domain is required for Mode 1 so existing Nginx sites are never affected."
        warn "If you don't have a separate domain yet, press Ctrl+C or re-run and pick Mode 2 (Dedicated Port)."
        continue
      fi
      if ! printf '%s' "$DOMAIN" | grep -Eq '^[A-Za-z0-9.-]+\.[A-Za-z]{2,}$'; then
        warn "Invalid domain format: $DOMAIN"
        DOMAIN=""
        continue
      fi
      if domain_used_by_other_nginx_site "$DOMAIN"; then
        warn "Domain '${DOMAIN}' is ALREADY configured in another Nginx site! Choose a different subdomain (e.g. qnq.${DOMAIN})."
        DOMAIN=""
        continue
      fi
      break
    done
    NGINX_PORT=80
    prompt_yes_no "Enable Automatic HTTPS (Let's Encrypt Certbot) for ${DOMAIN}?" "y" ENABLE_SSL
  elif [ "$NGINX_MODE" = "port" ]; then
    ENABLE_SSL=0
    while true; do
      prompt_input "Public Nginx Port for Medical QnQ" "$NGINX_PORT" "Free port; keeps 80/443 untouched" NGINX_PORT
      if ! printf '%s' "$NGINX_PORT" | grep -Eq '^[0-9]{2,5}$' || [ "$NGINX_PORT" -lt 81 ] || [ "$NGINX_PORT" -gt 65535 ]; then
        warn "Enter a valid port between 81 and 65535."
        continue
      fi
      if [ "$NGINX_PORT" = "443" ] || [ "$NGINX_PORT" = "4000" ]; then
        warn "Port ${NGINX_PORT} is reserved to avoid conflicting with existing services."
        continue
      fi
      if [ "$NGINX_PORT" != "${EXISTING_NGINX_PORT:-}" ] && is_port_listening "$NGINX_PORT"; then
        warn "Port ${NGINX_PORT} is currently in use ($(describe_port_owner "$NGINX_PORT")). Pick another port."
        continue
      fi
      break
    done
    prompt_input "Optional Domain pointing to this server (for URL display only)" "$DOMAIN" "Leave blank for Server IP" DOMAIN
  else
    ENABLE_SSL=0
    NGINX_PORT=0
  fi
else
  # Non-interactive defaults (safe by default!)
  if [ -z "$NGINX_MODE" ]; then
    if [ -n "$DOMAIN" ] && ! domain_used_by_other_nginx_site "$DOMAIN"; then
      NGINX_MODE="domain"
      NGINX_PORT=80
    else
      NGINX_MODE="port"
      ENABLE_SSL=0
    fi
  fi
  if [ "$NGINX_MODE" = "domain" ]; then
    [ -z "$DOMAIN" ] && fail "QNQ_DOMAIN is required when QNQ_NGINX_MODE=domain."
    domain_used_by_other_nginx_site "$DOMAIN" && fail "Domain '${DOMAIN}' is already used by another Nginx site."
    NGINX_PORT=80
  elif [ "$NGINX_MODE" = "skip" ]; then
    ENABLE_SSL=0
    NGINX_PORT=0
  else
    ENABLE_SSL=0
  fi
fi

# Validate Repo / Branch / Domain
if [ -z "$REPO_URL" ]; then
  fail "GitHub repository URL is required. Pass it as the first argument or set QNQ_REPO_URL."
fi
if ! printf '%s' "$REPO_URL" | grep -Eq '^(https?://|git@)[A-Za-z0-9._:/@-]+$'; then
  fail "Invalid repository URL format: $REPO_URL"
fi
if ! printf '%s' "$BRANCH" | grep -Eq '^[A-Za-z0-9._/-]+$'; then
  fail "Invalid branch name: $BRANCH"
fi
if [ -n "$DOMAIN" ] && ! printf '%s' "$DOMAIN" | grep -Eq '^[A-Za-z0-9.-]+\.[A-Za-z]{2,}$'; then
  fail "Invalid domain format: $DOMAIN"
fi

# Optional Advanced Paths & Internal Ports
CUSTOM_QDATA="${QNQ_QDATA_DIR:-}"
CUSTOM_DB="${QNQ_DB_PATH:-}"
if [ "$CAN_PROMPT" -eq 1 ]; then
  echo ""
  echo "${C_BOLD}  2. Isolated Internal Ports & Data Paths${C_RESET}"
  echo "${C_DIM}  ──────────────────────────────────────────────────────────────${C_RESET}"
  info "Auto-selected free internal ports: Frontend=${C_CYAN}${FRONTEND_PORT}${C_RESET}, Backend=${C_CYAN}${BACKEND_PORT}${C_RESET} (Port 4000 untouched)"
  prompt_yes_no "Customize install directory, internal ports, PM2 names, or data paths?" "n" WANT_ADV
  if [ "$WANT_ADV" -eq 1 ]; then
    prompt_input "Install Directory" "$APP_DIR" "" APP_DIR
    ENV_FILE="$APP_DIR/.env"
    prompt_input "Next.js Internal Port (127.0.0.1)" "$FRONTEND_PORT" "" FRONTEND_PORT
    prompt_input "Express Backend Internal Port" "$BACKEND_PORT" "" BACKEND_PORT
    prompt_input "Backend PM2 Process Name" "$PM2_NAME" "" PM2_NAME
    prompt_input "Frontend PM2 Process Name" "$FRONTEND_PM2_NAME" "" FRONTEND_PM2_NAME
    prompt_input "Question Banks Directory (QDATA_DIR)" "$CUSTOM_QDATA" "Enter = isolated inside $APP_DIR/qdata" CUSTOM_QDATA
    prompt_input "SQLite Database Path (DB_PATH)" "$CUSTOM_DB" "Enter = isolated inside $APP_DIR/data" CUSTOM_DB
  fi
fi

# Hard-guard internal ports against collisions with existing services
if ! printf '%s' "$FRONTEND_PORT" | grep -Eq '^[0-9]{2,5}$' || ! printf '%s' "$BACKEND_PORT" | grep -Eq '^[0-9]{2,5}$'; then
  fail "Internal ports must be valid numbers."
fi
if [ "$FRONTEND_PORT" = "$BACKEND_PORT" ]; then
  fail "Frontend and Backend ports must be different."
fi
if [ "$FRONTEND_PORT" = "4000" ] || [ "$BACKEND_PORT" = "4000" ]; then
  fail "Port 4000 is protected for your existing services. Choose a different port (e.g. 3000/3100 and 4100)."
fi
if [ "$FRONTEND_PORT" != "${EXISTING_FRONT_PORT:-}" ] && is_port_listening "$FRONTEND_PORT"; then
  fail "Frontend port ${FRONTEND_PORT} is already in use by another process ($(describe_port_owner "$FRONTEND_PORT")). Choose a free port."
fi
if [ "$BACKEND_PORT" != "${EXISTING_BACK_PORT:-}" ] && is_port_listening "$BACKEND_PORT"; then
  fail "Backend port ${BACKEND_PORT} is already in use by another process ($(describe_port_owner "$BACKEND_PORT")). Choose a free port."
fi

# Check if existing .env is present
KEEP_EXISTING_ENV=0
if [ -f "$ENV_FILE" ]; then
  echo ""
  warn "Existing Medical QnQ configuration detected at $ENV_FILE"
  if [ "$CAN_PROMPT" -eq 1 ]; then
    prompt_yes_no "Keep existing secrets & control panel path?" "y" KEEP_EXISTING_ENV
  else
    KEEP_EXISTING_ENV=1
  fi
fi

ADMIN_PATH="${QNQ_ADMIN_PATH:-}"
ADMIN_SECRET="${QNQ_ADMIN_SECRET:-}"
JWT_SECRET="${QNQ_JWT_SECRET:-}"
VERCEL_PROXY_SECRET="${QNQ_PROXY_SECRET:-${QNQ_VERCEL_PROXY_SECRET:-}}"

if [ "$KEEP_EXISTING_ENV" -eq 0 ]; then
  echo ""
  echo "${C_BOLD}  3. Control Panel Secret Path & Security Passwords${C_RESET}"
  echo "${C_DIM}  ──────────────────────────────────────────────────────────────${C_RESET}"
  info "Leave any field blank and press Enter to auto-generate a secure random value."

  if [ -n "$ADMIN_PATH" ]; then
    if ! validate_admin_path "$ADMIN_PATH"; then
      fail "Invalid or predictable ADMIN_PATH: $ADMIN_PATH (cannot be /admin or /admin-panel)."
    fi
    ADMIN_PATH="/$(printf '%s' "$ADMIN_PATH" | sed 's:^/*::; s:/*$::')"
  elif [ "$CAN_PROMPT" -eq 1 ]; then
    while true; do
      RAW_PATH=""
      prompt_input "Control Panel Secret Path" "" "Enter = random e.g. /cp-a9f3c7e2b1d4" RAW_PATH
      if [ -z "$RAW_PATH" ]; then
        ADMIN_PATH="$(generate_random_admin_path)"
        ok "Generated secret Control Panel path: ${C_CYAN}${ADMIN_PATH}${C_RESET}"
        break
      elif validate_admin_path "$RAW_PATH"; then
        ADMIN_PATH="/$(printf '%s' "$RAW_PATH" | sed 's:^/*::; s:/*$::')"
        ok "Using custom Control Panel path: ${C_CYAN}${ADMIN_PATH}${C_RESET}"
        break
      else
        warn "Path must be 4-64 chars (letters, numbers, - or _) and cannot be /admin or /admin-panel."
      fi
    done
  else
    ADMIN_PATH="$(generate_random_admin_path)"
  fi

  prompt_secret "ADMIN_SECRET (Control Panel Password)" "$ADMIN_SECRET" "echo QnQAdmin_\$(generate_hex_secret 12)" ADMIN_SECRET
  prompt_secret "JWT_SECRET (Student Session Key)" "$JWT_SECRET" "generate_hex_secret 32" JWT_SECRET
  prompt_secret "VERCEL_PROXY_SECRET (Vercel Backup Key)" "$VERCEL_PROXY_SECRET" "generate_hex_secret 24" VERCEL_PROXY_SECRET
fi

# Determine Backend Bind Host (loopback 127.0.0.1 when behind Nginx; 0.0.0.0 only if user skips Nginx)
BACKEND_BIND_HOST="127.0.0.1"
if [ "$NGINX_MODE" = "skip" ]; then
  BACKEND_BIND_HOST="127.0.0.1"
fi

# Pre-Install Confirmation Summary
echo ""
echo "${C_TEAL}┌──────────────────────────────────────────────────────────────────────┐${C_RESET}"
echo "${C_TEAL}│${C_RESET} ${C_BOLD}Safe Coexistence Installation Plan${C_RESET}"
echo "${C_TEAL}├──────────────────────────────────────────────────────────────────────┤${C_RESET}"
echo "${C_TEAL}│${C_RESET}  Repository     : ${C_CYAN}${REPO_URL}${C_RESET} (${BRANCH})"
echo "${C_TEAL}│${C_RESET}  Install Dir    : ${APP_DIR}"
echo "${C_TEAL}│${C_RESET}  Internal Ports : Frontend 127.0.0.1:${FRONTEND_PORT} · Backend 127.0.0.1:${BACKEND_PORT}"
echo "${C_TEAL}│${C_RESET}  PM2 Processes  : ${PM2_NAME}, ${FRONTEND_PM2_NAME} (other PM2 apps untouched)"
if [ "$NGINX_MODE" = "domain" ]; then
  echo "${C_TEAL}│${C_RESET}  Nginx Mode     : Dedicated Domain (${DOMAIN}) — isolated vhost only"
elif [ "$NGINX_MODE" = "port" ]; then
  echo "${C_TEAL}│${C_RESET}  Nginx Mode     : Dedicated Port :${NGINX_PORT} (ports 80, 443 & 4000 untouched)"
else
  echo "${C_TEAL}│${C_RESET}  Nginx Mode     : Skipped (existing /etc/nginx/ 100% untouched)"
fi
echo "${C_TEAL}│${C_RESET}  Existing Sites : ${C_GREEN}Protected (default & other sites NEVER deleted)${C_RESET}"
if [ "$KEEP_EXISTING_ENV" -eq 1 ]; then
  echo "${C_TEAL}│${C_RESET}  Secrets        : Preserve existing .env"
else
  echo "${C_TEAL}│${C_RESET}  Panel Path     : ${C_GREEN}${ADMIN_PATH}${C_RESET} (/admin & /admin-panel blocked with 404)"
fi
echo "${C_TEAL}└──────────────────────────────────────────────────────────────────────┘${C_RESET}"

if [ "$CAN_PROMPT" -eq 1 ]; then
  prompt_yes_no "Proceed with safe installation?" "y" PROCEED_INSTALL
  if [ "$PROCEED_INSTALL" -ne 1 ]; then
    warn "Installation cancelled by user. Zero changes were made."
    exit 0
  fi
fi

export DEBIAN_FRONTEND=noninteractive
TOTAL_STEPS=8

step 1 $TOTAL_STEPS "Checking required system packages (non-destructive)..."
MISSING_PKGS=()
for pkg in curl git ca-certificates gnupg build-essential python3 sqlite3 openssl; do
  dpkg -s "$pkg" >/dev/null 2>&1 || MISSING_PKGS+=("$pkg")
done
if [ "$NGINX_MODE" != "skip" ]; then
  dpkg -s nginx >/dev/null 2>&1 || MISSING_PKGS+=("nginx")
fi
if [ "${#MISSING_PKGS[@]}" -gt 0 ]; then
  apt-get update -y >/dev/null
  apt-get install -y "${MISSING_PKGS[@]}" >/dev/null
  ok "Installed missing packages: ${MISSING_PKGS[*]}"
else
  ok "All required system packages are already installed."
fi

step 2 $TOTAL_STEPS "Checking Node.js 20+ (safe check for existing Node apps)..."
NEED_NODE=1
EXISTING_NODE_VER=""
if command -v node >/dev/null 2>&1; then
  EXISTING_NODE_VER="$(node -v)"
  NODE_MAJOR="$(echo "$EXISTING_NODE_VER" | sed 's/^v//' | cut -d. -f1)"
  if [ "${NODE_MAJOR:-0}" -ge 20 ]; then
    NEED_NODE=0
  fi
fi
if [ "$NEED_NODE" -eq 1 ]; then
  if [ -n "$EXISTING_NODE_VER" ]; then
    warn "Server currently has Node.js ${EXISTING_NODE_VER} (Medical QnQ requires Node.js >= 20)."
    warn "Upgrading system Node.js could require rebuilding native modules in your other projects."
    if [ "$CAN_PROMPT" -eq 1 ]; then
      prompt_yes_no "Upgrade system Node.js from ${EXISTING_NODE_VER} to Node 20 LTS?" "n" ALLOW_NODE_UPGRADE
      if [ "$ALLOW_NODE_UPGRADE" -ne 1 ]; then
        fail "Aborted to protect your existing Node.js ${EXISTING_NODE_VER} projects. Consider upgrading Node.js safely first."
      fi
    fi
  fi
  info "Installing Node.js 20 LTS..."
  mkdir -p /etc/apt/keyrings
  curl -fsSL https://deb.nodesource.com/gpgkey/nodesource-repo.gpg.key \
    | gpg --dearmor --yes -o /etc/apt/keyrings/nodesource.gpg
  echo "deb [signed-by=/etc/apt/keyrings/nodesource.gpg] https://deb.nodesource.com/node_20.x nodistro main" \
    > /etc/apt/sources.list.d/nodesource.list
  apt-get update -y >/dev/null
  apt-get install -y nodejs >/dev/null
  ok "Installed Node.js $(node -v)."
else
  ok "Node.js ${EXISTING_NODE_VER} already installed (untouched)."
fi

step 3 $TOTAL_STEPS "Checking PM2 process manager..."
if ! command -v pm2 >/dev/null 2>&1; then
  npm install -g pm2 >/dev/null
  ok "Installed PM2."
else
  ok "PM2 already installed (existing PM2 apps untouched)."
fi

step 4 $TOTAL_STEPS "Cloning / updating repository into $APP_DIR..."
mkdir -p "$(dirname "$APP_DIR")"
if [ -d "$APP_DIR/.git" ]; then
  git -C "$APP_DIR" remote set-url origin "$REPO_URL"
  git -C "$APP_DIR" fetch origin "$BRANCH"
  git -C "$APP_DIR" checkout "$BRANCH"
  git -C "$APP_DIR" pull --ff-only origin "$BRANCH"
  ok "Repository updated."
else
  if [ -d "$APP_DIR" ] && [ -n "$(ls -A "$APP_DIR" 2>/dev/null || true)" ]; then
    fail "$APP_DIR already exists and is not a git repo. Move it or pick a different install directory."
  fi
  git clone --branch "$BRANCH" --single-branch "$REPO_URL" "$APP_DIR"
  ok "Repository cloned."
fi

# Isolated data paths by default; ask explicitly before reusing legacy /root/qdata-side
DEFAULT_QDATA_DIR="$APP_DIR/qdata"
if [ -n "$CUSTOM_QDATA" ]; then
  DEFAULT_QDATA_DIR="$CUSTOM_QDATA"
elif [ -d "/root/qdata-side" ] && [ -n "$(ls -A /root/qdata-side 2>/dev/null || true)" ] && [ "$CAN_PROMPT" -eq 1 ]; then
  prompt_yes_no "Existing /root/qdata-side detected. Reuse it for Medical QnQ?" "y" REUSE_QDATA
  [ "$REUSE_QDATA" -eq 1 ] && DEFAULT_QDATA_DIR="/root/qdata-side"
fi

DEFAULT_DB_PATH="$APP_DIR/data/qnq_side_db.sqlite"
if [ -n "$CUSTOM_DB" ]; then
  DEFAULT_DB_PATH="$CUSTOM_DB"
elif [ -f "/root/qnq-side-server/qnq_side_db.sqlite" ] && [ "$CAN_PROMPT" -eq 1 ]; then
  prompt_yes_no "Existing /root/qnq-side-server/qnq_side_db.sqlite detected. Reuse it?" "y" REUSE_DB
  [ "$REUSE_DB" -eq 1 ] && DEFAULT_DB_PATH="/root/qnq-side-server/qnq_side_db.sqlite"
fi

mkdir -p "$DEFAULT_QDATA_DIR" "$(dirname "$DEFAULT_DB_PATH")" "$APP_DIR/backend/backups"

step 5 $TOTAL_STEPS "Writing isolated environment configuration (.env)..."
if [ "$KEEP_EXISTING_ENV" -eq 0 ] || [ ! -f "$ENV_FILE" ]; then
  cat > "$ENV_FILE" <<EOF
NODE_ENV=production
SINGLE_SERVER=1
DISABLE_DEMO_MODE=1
BIND_HOST=${BACKEND_BIND_HOST}
PORT=${BACKEND_PORT}
BACKEND_PORT=${BACKEND_PORT}
FRONTEND_PORT=${FRONTEND_PORT}
NGINX_MODE=${NGINX_MODE}
NGINX_PORT=${NGINX_PORT}
PM2_NAME=${PM2_NAME}
FRONTEND_PM2_NAME=${FRONTEND_PM2_NAME}
SIDE_BACKEND_URL=http://127.0.0.1:${BACKEND_PORT}
UBUNTU_BACKEND_URL=http://127.0.0.1:${BACKEND_PORT}
QDATA_DIR=${DEFAULT_QDATA_DIR}
DB_PATH=${DEFAULT_DB_PATH}
ADMIN_PATH=${ADMIN_PATH}
JWT_SECRET=${JWT_SECRET}
VERCEL_PROXY_SECRET=${VERCEL_PROXY_SECRET}
ADMIN_SECRET=${ADMIN_SECRET}
QNQ_DOMAIN=${DOMAIN}
EOF
  chmod 600 "$ENV_FILE"
  ok "Saved configuration to $ENV_FILE (chmod 600)."
else
  # Update routing fields if re-installed while preserving existing secrets
  for kv in "NGINX_MODE=${NGINX_MODE}" "NGINX_PORT=${NGINX_PORT}" "BACKEND_PORT=${BACKEND_PORT}" "PORT=${BACKEND_PORT}" "FRONTEND_PORT=${FRONTEND_PORT}" "BIND_HOST=${BACKEND_BIND_HOST}"; do
    k="${kv%%=*}"
    if grep -q "^${k}=" "$ENV_FILE"; then
      sed -i "s|^${k}=.*|${kv}|" "$ENV_FILE"
    else
      echo "${kv}" >> "$ENV_FILE"
    fi
  done
  if ! grep -q '^ADMIN_PATH=' "$ENV_FILE" || [ -z "$(grep '^ADMIN_PATH=' "$ENV_FILE" | cut -d= -f2-)" ]; then
    AUTO_UPGRADE_PATH="$(generate_random_admin_path)"
    echo "ADMIN_PATH=${AUTO_UPGRADE_PATH}" >> "$ENV_FILE"
    ok "Added secret ADMIN_PATH (${AUTO_UPGRADE_PATH}) to existing .env."
  else
    ok "Preserved existing secrets in $ENV_FILE."
  fi
  if [ -n "$DOMAIN" ]; then
    if grep -q '^QNQ_DOMAIN=' "$ENV_FILE"; then
      sed -i "s|^QNQ_DOMAIN=.*|QNQ_DOMAIN=${DOMAIN}|" "$ENV_FILE"
    else
      echo "QNQ_DOMAIN=${DOMAIN}" >> "$ENV_FILE"
    fi
  fi
fi

ln -sf "$ENV_FILE" "$APP_DIR/backend/.env"

set -a
# shellcheck source=/dev/null
source "$ENV_FILE"
set +a

if ! validate_admin_path "${ADMIN_PATH:-}"; then
  ADMIN_PATH="$(generate_random_admin_path)"
  if grep -q '^ADMIN_PATH=' "$ENV_FILE"; then
    sed -i "s|^ADMIN_PATH=.*|ADMIN_PATH=${ADMIN_PATH}|" "$ENV_FILE"
  else
    echo "ADMIN_PATH=${ADMIN_PATH}" >> "$ENV_FILE"
  fi
else
  ADMIN_PATH="/$(printf '%s' "$ADMIN_PATH" | sed 's:^/*::; s:/*$::')"
fi

BACKEND_PORT="${BACKEND_PORT:-4100}"
FRONTEND_PORT="${FRONTEND_PORT:-3000}"
NGINX_MODE="${NGINX_MODE:-port}"
NGINX_PORT="${NGINX_PORT:-8080}"
PM2_NAME="${PM2_NAME:-qnq-backend}"
FRONTEND_PM2_NAME="${FRONTEND_PM2_NAME:-qnq-frontend}"

step 6 $TOTAL_STEPS "Installing dependencies and building Next.js production bundle..."
cp "$APP_DIR/backend/side-package.json" "$APP_DIR/backend/package.json"
(cd "$APP_DIR/backend" && npm install --omit=dev)
(cd "$APP_DIR" && npm install)
(cd "$APP_DIR" && npm run build)
ok "Backend & Frontend built cleanly."

step 7 $TOTAL_STEPS "Starting isolated Medical QnQ services with PM2..."
pm2 delete "${PM2_NAME}" 2>/dev/null || true
pm2 delete "${FRONTEND_PM2_NAME}" 2>/dev/null || true
pm2 start "$APP_DIR/ecosystem.config.cjs"
pm2 save >/dev/null
# Only configure pm2 startup if no PM2 systemd unit already exists (avoids overwriting existing PM2 user setup)
if ! ls /etc/systemd/system/pm2-*.service >/dev/null 2>&1; then
  pm2 startup systemd -u root --hp /root >/dev/null 2>&1 || true
fi
ok "PM2 services online (${PM2_NAME} on :${BACKEND_PORT} + ${FRONTEND_PM2_NAME} on :${FRONTEND_PORT})."

step 8 $TOTAL_STEPS "Configuring Nginx safely (zero-destruction + auto-rollback) & CLI helpers..."
NGINX_SITE="/etc/nginx/sites-available/medical-qnq"
NGINX_LINK="/etc/nginx/sites-enabled/medical-qnq"

if [ "$NGINX_MODE" = "skip" ]; then
  ok "Skipped Nginx modification as requested. Existing /etc/nginx/ is 100% untouched."
else
  # Backup previous medical-qnq config if it existed
  NGINX_BACKUP=""
  HAD_PREV_LINK=0
  [ -L "$NGINX_LINK" ] || [ -f "$NGINX_LINK" ] && HAD_PREV_LINK=1
  if [ -f "$NGINX_SITE" ]; then
    NGINX_BACKUP="/tmp/medical-qnq-nginx-backup-$(date +%s).conf"
    cp "$NGINX_SITE" "$NGINX_BACKUP"
  fi

  if [ "$NGINX_MODE" = "domain" ]; then
    LISTEN_BLOCK=$'    listen 80;\n    listen [::]:80;'
    SERVER_NAME_LINE="    server_name ${QNQ_DOMAIN};"
  else
    LISTEN_BLOCK=$"    listen ${NGINX_PORT};\n    listen [::]:${NGINX_PORT};"
    SERVER_NAME_LINE="    server_name ${QNQ_DOMAIN:-_};"
  fi

  cat > "$NGINX_SITE" <<EOF
# Managed by Medical QnQ installer — isolated site block.
# Does NOT touch /etc/nginx/sites-enabled/default or any other server apps.
server {
${LISTEN_BLOCK}
${SERVER_NAME_LINE}

    client_max_body_size 64M;

    # Block predictable admin URLs explicitly
    location = /admin { return 404; }
    location = /admin-panel { return 404; }
    location ^~ /admin/ { return 404; }

    # Secret Control Panel (served directly by Express backend at random ADMIN_PATH)
    location ^~ ${ADMIN_PATH} {
        proxy_pass http://127.0.0.1:${BACKEND_PORT};
        proxy_http_version 1.1;
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
        proxy_read_timeout 120s;
    }

    # Block Admin routes under the /backend-api/ prefix
    location ^~ /backend-api/admin { return 403; }
    location ^~ /backend-api${ADMIN_PATH} { return 403; }

    # Dedicated Backend API Endpoint for Vercel Backup Frontend
    # (Protected by x-vercel-proxy-secret header inside qnq-side-server.js)
    location /backend-api/ {
        proxy_pass http://127.0.0.1:${BACKEND_PORT}/;
        proxy_http_version 1.1;
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
        proxy_read_timeout 60s;
    }

    # Main Student Portal (Next.js Frontend)
    location / {
        proxy_pass http://127.0.0.1:${FRONTEND_PORT};
        proxy_http_version 1.1;
        proxy_set_header Upgrade \$http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
        proxy_read_timeout 60s;
    }
}
EOF

  ln -sf "$NGINX_SITE" "$NGINX_LINK"

  # Validate Nginx atomically — roll back automatically if anything fails!
  if ! nginx -t >/dev/null 2>&1; then
    warn "nginx -t failed! Rolling back Medical QnQ Nginx config so existing sites stay 100% safe..."
    if [ -n "$NGINX_BACKUP" ] && [ -f "$NGINX_BACKUP" ]; then
      mv "$NGINX_BACKUP" "$NGINX_SITE"
    else
      rm -f "$NGINX_SITE"
    fi
    if [ "$HAD_PREV_LINK" -eq 0 ]; then
      rm -f "$NGINX_LINK"
    fi
    nginx -t || true
    fail "Nginx validation failed and was safely rolled back. Your existing sites were NOT disrupted."
  fi
  rm -f "${NGINX_BACKUP:-}" 2>/dev/null || true

  systemctl enable nginx >/dev/null 2>&1 || true
  if systemctl is-active --quiet nginx; then
    systemctl reload nginx
  else
    systemctl start nginx
  fi

  if [ "$NGINX_MODE" = "domain" ]; then
    ok "Nginx gracefully reloaded for isolated domain '${QNQ_DOMAIN}' (existing sites untouched)."
  else
    ok "Nginx gracefully reloaded on dedicated port :${NGINX_PORT} (ports 80, 443 & 4000 untouched)."
  fi

  # Optional Let's Encrypt HTTPS ONLY in dedicated domain mode
  if [ "$NGINX_MODE" = "domain" ] && [ -n "${QNQ_DOMAIN:-}" ] && [ "$ENABLE_SSL" -eq 1 ]; then
    info "Issuing HTTPS certificate via Let's Encrypt for ${QNQ_DOMAIN}..."
    apt-get install -y certbot python3-certbot-nginx >/dev/null || true
    if certbot --nginx -d "${QNQ_DOMAIN}" --non-interactive --agree-tos --register-unsafely-without-email --redirect >/dev/null 2>&1; then
      ok "HTTPS SSL certificate enabled for ${QNQ_DOMAIN}."
    else
      warn "Certbot could not issue SSL right now (verify DNS A-record points here). Retry later: sudo certbot --nginx -d ${QNQ_DOMAIN}"
    fi
  fi

  # Safely allow only the needed port in UFW (if UFW is active)
  if command -v ufw >/dev/null 2>&1; then
    if ufw status | grep -q "Status: active"; then
      if [ "$NGINX_MODE" = "domain" ]; then
        ufw allow 80/tcp >/dev/null 2>&1 || true
        ufw allow 443/tcp >/dev/null 2>&1 || true
      else
        ufw allow "${NGINX_PORT}/tcp" >/dev/null 2>&1 || true
      fi
    fi
  fi
fi

# Install convenient global CLI helpers
chmod +x "$APP_DIR/scripts/install-server.sh" "$APP_DIR/scripts/update-server.sh"
ln -sf "$APP_DIR/scripts/update-server.sh" /usr/local/bin/qnq-update

cat > /usr/local/bin/qnq-secrets <<EOF
#!/usr/bin/env bash
set -euo pipefail
ENV_FILE="${ENV_FILE}"
if [ ! -f "\$ENV_FILE" ]; then
  echo "Env file not found at \$ENV_FILE" >&2
  exit 1
fi
set -a
# shellcheck source=/dev/null
source "\$ENV_FILE"
set +a
PUBLIC_IP="\$(curl -fsS --max-time 4 https://api.ipify.org 2>/dev/null || hostname -I | awk '{print \$1}')"
MODE="\${NGINX_MODE:-port}"
NPORT="\${NGINX_PORT:-8080}"
if [ "\$MODE" = "domain" ] && [ -n "\${QNQ_DOMAIN:-}" ]; then
  if [ -d "/etc/letsencrypt/live/\${QNQ_DOMAIN}" ]; then
    BASE_URL="https://\${QNQ_DOMAIN}"
  else
    BASE_URL="http://\${QNQ_DOMAIN}"
  fi
elif [ "\$MODE" = "port" ]; then
  HOST_VAL="\${QNQ_DOMAIN:-\$PUBLIC_IP}"
  BASE_URL="http://\${HOST_VAL}:\${NPORT}"
else
  BASE_URL="http://127.0.0.1:\${FRONTEND_PORT:-3000} (Nginx skipped — configure your reverse proxy)"
fi
PANEL_PATH="\${ADMIN_PATH:-}"
echo ""
echo "┌──────────────────────────────────────────────────────────────────────┐"
echo "│  Medical QnQ · Server URLs, Control Panel & Secrets                  │"
echo "├──────────────────────────────────────────────────────────────────────┤"
echo "│  Student Portal       : \${BASE_URL}"
if [ "\$MODE" != "skip" ]; then
echo "│  Control Panel URL    : \${BASE_URL}\${PANEL_PATH}"
else
echo "│  Local Control Panel  : http://127.0.0.1:\${BACKEND_PORT:-4100}\${PANEL_PATH}"
fi
echo "│  ADMIN_PATH           : \${PANEL_PATH}"
echo "│  ADMIN_SECRET         : \${ADMIN_SECRET}"
echo "│  JWT_SECRET           : \${JWT_SECRET}"
echo "│  VERCEL_PROXY_SECRET  : \${VERCEL_PROXY_SECRET}"
echo "│  Internal Ports       : Frontend=127.0.0.1:\${FRONTEND_PORT:-3000}  Backend=127.0.0.1:\${BACKEND_PORT:-4100}"
echo "│  QDATA_DIR            : \${QDATA_DIR}"
echo "│  DB_PATH              : \${DB_PATH}"
echo "├──────────────────────────────────────────────────────────────────────┤"
echo "│  Vercel Backup Env Vars (Root Directory = vercel-backup)             │"
if [ "\$MODE" != "skip" ]; then
echo "│    UBUNTU_BACKEND_URL  = \${BASE_URL}/backend-api"
else
echo "│    UBUNTU_BACKEND_URL  = https://<your-domain-or-proxy>/backend-api"
fi
echo "│    VERCEL_PROXY_SECRET = \${VERCEL_PROXY_SECRET}"
echo "│    ADMIN_PATH          = \${PANEL_PATH}   (optional: enables Control Panel on Vercel)"
echo "└──────────────────────────────────────────────────────────────────────┘"
echo ""
EOF
chmod +x /usr/local/bin/qnq-secrets

cat > /usr/local/bin/qnq-stat <<EOF
#!/usr/bin/env bash
set -euo pipefail
set -a
# shellcheck source=/dev/null
source "${ENV_FILE}"
set +a
exec node "${APP_DIR}/backend/qstat-side.js"
EOF
chmod +x /usr/local/bin/qnq-stat

# Local Health Verification
sleep 2
echo ""
echo "${C_BOLD}  Running Health Checks...${C_RESET}"
if curl -fsS -H "x-vercel-proxy-secret: ${VERCEL_PROXY_SECRET}" "http://127.0.0.1:${BACKEND_PORT}/courses" >/dev/null; then
  ok "Backend API responding on 127.0.0.1:${BACKEND_PORT}"
else
  warn "Backend API check failed — inspect with: pm2 logs ${PM2_NAME}"
fi

if curl -fsS "http://127.0.0.1:${FRONTEND_PORT}/api/proxy?action=courses" >/dev/null; then
  ok "Next.js Frontend responding on 127.0.0.1:${FRONTEND_PORT}"
else
  warn "Frontend check failed — inspect with: pm2 logs ${FRONTEND_PM2_NAME}"
fi

if curl -fsS "http://127.0.0.1:${BACKEND_PORT}${ADMIN_PATH}" >/dev/null; then
  ok "Control Panel responding at secret path ${ADMIN_PATH}"
else
  warn "Control Panel check failed on ${ADMIN_PATH}"
fi

/usr/local/bin/qnq-secrets

if [ "$NGINX_MODE" = "skip" ]; then
  echo "${C_AMBER}  Manual Nginx Snippet (since Nginx was skipped):${C_RESET}"
  cat <<SNIP
    location ^~ ${ADMIN_PATH} { proxy_pass http://127.0.0.1:${BACKEND_PORT}; proxy_set_header Host \$host; }
    location /backend-api/    { proxy_pass http://127.0.0.1:${BACKEND_PORT}/; proxy_set_header Host \$host; }
    location /                { proxy_pass http://127.0.0.1:${FRONTEND_PORT}; proxy_set_header Host \$host; }
SNIP
  echo ""
fi

echo "${C_DIM}  Useful Commands:${C_RESET}"
echo "    ${C_CYAN}qnq-update${C_RESET}    Pull latest GitHub commits, rebuild & restart Medical QnQ only"
echo "    ${C_CYAN}qnq-secrets${C_RESET}   Print Control Panel URL, passwords & Vercel Backup env vars"
echo "    ${C_CYAN}qnq-stat${C_RESET}      Inspect users/licenses directly in terminal"
echo "    ${C_CYAN}pm2 status${C_RESET}    Check all PM2 services"
echo ""
