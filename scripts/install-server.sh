#!/usr/bin/env bash
set -euo pipefail

# ==============================================================================
# Medical QnQ — Multi-App-Safe Interactive Single-Server Installer (Ubuntu/Debian)
#
# Built for servers that already run other projects (e.g. ports 4000 & 4100)
# AND supports running completely WITHOUT Nginx and WITHOUT a domain (test mode):
#   • Optional Nginx: choose whether to install/configure Nginx or skip it completely
#   • Zero-Nginx Direct Mode: runs directly on free public ports (5000 / 6000, no domain needed),
#     works out-of-the-box with Student Portal, Secret Control Panel & Vercel Backup!
#   • Live TCP port scanner protects ports 4000, 4100 (entire 4000-4199 range) & every active port
#   • If Nginx IS enabled: never deletes 'default' or touches existing sites,
#     validates with `nginx -t` + automatic rollback & graceful `reload`
#   • Custom-or-random secret Control Panel path (ADMIN_PATH) & all passwords
#
# Quick 1-Line Install:
#   curl -fsSL https://raw.githubusercontent.com/MedQnQ/Q2n2Q/main/scripts/install-server.sh | sudo bash
#
# Non-Interactive Examples:
#   # Direct mode (NO Nginx, NO domain — ideal for testing):
#   curl -fsSL https://raw.githubusercontent.com/MedQnQ/Q2n2Q/main/scripts/install-server.sh \
#     | sudo QNQ_NON_INTERACTIVE=1 QNQ_NGINX_MODE=none bash
#
#   # With Nginx + Dedicated Domain:
#   curl -fsSL https://raw.githubusercontent.com/MedQnQ/Q2n2Q/main/scripts/install-server.sh \
#     | sudo QNQ_NON_INTERACTIVE=1 QNQ_NGINX_MODE=domain QNQ_DOMAIN=qnq.example.com bash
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
  echo "${C_TEAL}${C_BOLD}│  Optional Nginx • No-Domain Mode • Ports 4000 & 4100 Protected      │${C_RESET}"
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

DEFAULT_REPO_URL="https://github.com/MedQnQ/Q2n2Q.git"
ARG_REPO=""
ARG_DOMAIN=""
ARG_BRANCH=""
FORCE_CLEAN_RESET="${QNQ_CLEAN_RESET:-0}"
FORCE_UNINSTALL="${QNQ_UNINSTALL:-0}"
for arg in "$@"; do
  case "$arg" in
    --non-interactive|-y)
      NON_INTERACTIVE=1
      CAN_PROMPT=0
      ;;
    --clean|--reset)
      FORCE_CLEAN_RESET=1
      ;;
    --uninstall|--remove)
      FORCE_UNINSTALL=1
      ;;
    -*)
      # Ignore any unknown flag rather than mistaking it for REPO_URL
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

  [ -z "$val" ] && val="$default_val"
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
is_protected_port() {
  local port="$1"
  case "$port" in
    4000|4001|4100) return 0 ;;
  esac
  if printf '%s' "$port" | grep -Eq '^[0-9]+$' && [ "$port" -ge 4000 ] && [ "$port" -le 4199 ]; then
    return 0
  fi
  return 1
}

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
    if [ "$p" != "$skip_port" ] && ! is_protected_port "$p" && ! is_port_listening "$p"; then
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
  [ "${#files[@]}" -eq 0 ] && return 1
  grep -Eqs "server_name[^;]*[[:space:]]${dom}([[:space:]]|;)" "${files[@]}" 2>/dev/null
}

validate_admin_path() {
  local raw="$1"
  local clean
  clean="$(printf '%s' "$raw" | sed 's:^/*::; s:/*$::')"
  [ -z "$clean" ] && return 1
  printf '%s' "$clean" | grep -Eq '^[A-Za-z0-9][A-Za-z0-9_-]{3,63}$' || return 1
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

# Run heavy npm/build commands at lowest CPU (nice 19) & disk I/O (ionice idle) priority
# so existing live services on ports 4000 & 4100 ALWAYS get 100% CPU immediately.
run_low_priority() {
  if command -v ionice >/dev/null 2>&1; then
    nice -n 19 ionice -c2 -n7 "$@"
  else
    nice -n 19 "$@"
  fi
}

get_total_ram_mb() {
  awk '/MemTotal/ {print int($2/1024)}' /proc/meminfo 2>/dev/null || echo 1024
}

get_total_swap_mb() {
  awk '/SwapTotal/ {print int($2/1024)}' /proc/meminfo 2>/dev/null || echo 0
}

ensure_safe_swap() {
  local ram_mb
  local swap_mb
  ram_mb="$(get_total_ram_mb)"
  swap_mb="$(get_total_swap_mb)"
  if [ "$ram_mb" -lt 2400 ] && [ "$swap_mb" -lt 1500 ]; then
    local swap_file="/swapfile-qnq"
    if [ -f /swapfile ] && ! swapon --show=NAME 2>/dev/null | grep -q '/swapfile'; then
      swap_file="/swapfile-qnq"
    fi
    info "Low-RAM server detected (${ram_mb} MB RAM, ${swap_mb} MB Swap). Creating 2GB safety Swap at ${swap_file} so build never runs out of memory..."
    if ! swapon --show=NAME 2>/dev/null | grep -q "$swap_file"; then
      rm -f "$swap_file" 2>/dev/null || true
      if command -v fallocate >/dev/null 2>&1; then
        fallocate -l 2G "$swap_file" 2>/dev/null || dd if=/dev/zero of="$swap_file" bs=1M count=2048 status=none
      else
        dd if=/dev/zero of="$swap_file" bs=1M count=2048 status=none
      fi
      chmod 600 "$swap_file"
      mkswap "$swap_file" >/dev/null
      swapon "$swap_file" || true
      if ! grep -q "$swap_file" /etc/fstab 2>/dev/null; then
        echo "${swap_file} none swap sw 0 0" >> /etc/fstab
      fi
      sysctl -w vm.swappiness=20 >/dev/null 2>&1 || true
    fi
    ok "2GB Swap active (Total Swap now: $(get_total_swap_mb) MB) — existing apps on 4000 & 4100 protected from OOM."
  else
    ok "Memory check passed (${ram_mb} MB RAM, ${swap_mb} MB Swap)."
  fi
}

# ---------- Pre-Flight Server Environment Scan ----------
print_banner

TOTAL_RAM_MB="$(get_total_ram_mb)"
TOTAL_SWAP_MB="$(get_total_swap_mb)"
CPU_CORES="$(nproc 2>/dev/null || echo 1)"

NGINX_INSTALLED=0
if command -v nginx >/dev/null 2>&1; then
  NGINX_INSTALLED=1
fi

EXISTING_SITES="$(detect_existing_nginx_sites || true)"
HAS_EXISTING_NGINX=0
[ -n "$EXISTING_SITES" ] && HAS_EXISTING_NGINX=1

echo "${C_BOLD}  Server Status Check:${C_RESET}"
info "Hardware: ${C_CYAN}${CPU_CORES} vCPU / ${TOTAL_RAM_MB} MB RAM / ${TOTAL_SWAP_MB} MB Swap${C_RESET} (Low-RAM 1-Worker & CPU-Throttled Build enabled)"
if [ "$NGINX_INSTALLED" -eq 1 ]; then
  info "Nginx: ${C_CYAN}Installed${C_RESET}$([ "$HAS_EXISTING_NGINX" -eq 1 ] && echo ' (existing sites detected & protected)' || echo '')"
else
  info "Nginx: ${C_GREEN}Not installed${C_RESET} (you can keep it uninstalled and run directly on ports)"
fi
is_port_listening 4000 && info "Port 4000: ${C_AMBER}Active (protected — will NOT be touched)${C_RESET}" || info "Port 4000: ${C_DIM}Protected${C_RESET}"
is_port_listening 4100 && info "Port 4100: ${C_AMBER}Active (protected — will NOT be touched)${C_RESET}" || info "Port 4100: ${C_DIM}Protected${C_RESET}"
echo ""

# Auto-detect guaranteed-free ports far from 4000/4100 (defaults: 5000 Frontend, 6000 Backend)
APP_DIR="${QNQ_APP_DIR:-/opt/medical-qnq}"
ENV_FILE="$APP_DIR/.env"

# Safety guard: only allow wiping isolated /opt/* medical-qnq path, never / or /root
safe_wipe_qnq_dir() {
  local target="$1"
  if [ -z "$target" ] || [ "$target" = "/" ] || [ "$target" = "/root" ] || [ "$target" = "/opt" ] || [ "$target" = "/home" ]; then
    fail "Refusing to wipe unsafe directory: $target"
  fi
  local old_pm2_back="qnq-backend"
  local old_pm2_front="qnq-frontend"
  if [ -f "$target/.env" ]; then
    old_pm2_back="$(grep -E '^PM2_NAME=' "$target/.env" | head -n1 | cut -d= -f2- | tr -d '[:space:]' || echo 'qnq-backend')"
    old_pm2_front="$(grep -E '^FRONTEND_PM2_NAME=' "$target/.env" | head -n1 | cut -d= -f2- | tr -d '[:space:]' || echo 'qnq-frontend')"
  fi
  if command -v pm2 >/dev/null 2>&1; then
    [ -n "$old_pm2_back" ] && pm2 delete "$old_pm2_back" 2>/dev/null || true
    [ -n "$old_pm2_front" ] && pm2 delete "$old_pm2_front" 2>/dev/null || true
    pm2 save >/dev/null 2>&1 || true
  fi
  rm -rf "$target"
  ok "Cleaned only $target (ports 4000, 4100 & all other server folders/PM2 apps untouched)."
}

safe_uninstall_qnq_only() {
  local target="$1"
  echo "${C_AMBER}${C_BOLD}  Uninstalling Medical QnQ ONLY (ports 4000 & 4100 and other apps untouched)...${C_RESET}"
  safe_wipe_qnq_dir "$target"
  if [ -L /etc/nginx/sites-enabled/medical-qnq ] || [ -f /etc/nginx/sites-available/medical-qnq ]; then
    rm -f /etc/nginx/sites-enabled/medical-qnq /etc/nginx/sites-available/medical-qnq
    if command -v nginx >/dev/null 2>&1 && nginx -t >/dev/null 2>&1; then
      systemctl reload nginx 2>/dev/null || true
    fi
    ok "Removed isolated /etc/nginx/sites-enabled/medical-qnq config."
  fi
  rm -rf /etc/nginx/ssl/medical-qnq 2>/dev/null || true
  rm -f /usr/local/bin/qnq-update /usr/local/bin/qnq-nginx /usr/local/bin/qnq-secrets /usr/local/bin/qnq-stat /usr/local/bin/qnq-uninstall
  ok "Medical QnQ removed cleanly. Your other projects on ports 4000 & 4100 were not touched."
  exit 0
}

if [ "$FORCE_UNINSTALL" = "1" ]; then
  safe_uninstall_qnq_only "$APP_DIR"
fi

if [ "$FORCE_CLEAN_RESET" = "1" ] && [ -d "$APP_DIR" ]; then
  safe_wipe_qnq_dir "$APP_DIR"
elif [ -d "$APP_DIR" ]; then
  if [ ! -f "$APP_DIR/.install-complete" ]; then
    warn "Incomplete / interrupted previous installation detected at ${APP_DIR} (e.g. stopped with Ctrl+C)."
    info "Your other projects on ports 4000 & 4100 were NOT affected."
    CLEAN_INTERRUPTED=1
    if [ "$CAN_PROMPT" -eq 1 ]; then
      prompt_yes_no "Clean up interrupted ${APP_DIR} folder and start fresh on ports 5000 & 6000?" "y" CLEAN_INTERRUPTED
    fi
    if [ "$CLEAN_INTERRUPTED" -eq 1 ]; then
      safe_wipe_qnq_dir "$APP_DIR"
    fi
  elif [ "$CAN_PROMPT" -eq 1 ]; then
    echo "  ${C_BOLD}Existing Medical QnQ installation found at ${APP_DIR}:${C_RESET}"
    echo "    ${C_CYAN}1)${C_RESET} Update / Reconfigure existing installation"
    echo "    ${C_CYAN}2)${C_RESET} Clean Reset (Wipe ONLY ${APP_DIR} & reinstall fresh — ports 4000/4100 untouched)"
    echo "    ${C_CYAN}3)${C_RESET} Uninstall Medical QnQ completely & exit (ports 4000/4100 untouched)"
    EXISTING_ACTION="1"
    prompt_input "Choose action (1, 2, or 3)" "1" "" EXISTING_ACTION
    case "$EXISTING_ACTION" in
      2) safe_wipe_qnq_dir "$APP_DIR" ;;
      3) safe_uninstall_qnq_only "$APP_DIR" ;;
      *) info "Continuing with existing installation in ${APP_DIR}..." ;;
    esac
  fi
fi

EXISTING_FRONT_PORT=""
EXISTING_BACK_PORT=""
EXISTING_NGINX_PORT=""
if [ -f "$ENV_FILE" ]; then
  EXISTING_FRONT_PORT="$(grep -E '^FRONTEND_PORT=' "$ENV_FILE" | head -n1 | cut -d= -f2- | tr -d '[:space:]' || true)"
  EXISTING_BACK_PORT="$(grep -E '^BACKEND_PORT=' "$ENV_FILE" | head -n1 | cut -d= -f2- | tr -d '[:space:]' || true)"
  EXISTING_NGINX_PORT="$(grep -E '^NGINX_PORT=' "$ENV_FILE" | head -n1 | cut -d= -f2- | tr -d '[:space:]' || true)"
  # Never reuse legacy 3000 or protected 4000-4199 ports from an older script run
  if [ "$EXISTING_FRONT_PORT" = "3000" ] || is_protected_port "$EXISTING_FRONT_PORT"; then EXISTING_FRONT_PORT=""; fi
  if is_protected_port "$EXISTING_BACK_PORT"; then EXISTING_BACK_PORT=""; fi
fi

if [ -n "${QNQ_FRONTEND_PORT:-}" ]; then
  SUGGESTED_FRONTEND_PORT="$QNQ_FRONTEND_PORT"
elif [ -n "$EXISTING_FRONT_PORT" ]; then
  SUGGESTED_FRONTEND_PORT="$EXISTING_FRONT_PORT"
elif ! is_port_listening 5000; then
  SUGGESTED_FRONTEND_PORT=5000
else
  SUGGESTED_FRONTEND_PORT="$(find_next_free_port 5001)"
fi

if [ -n "${QNQ_BACKEND_PORT:-}" ]; then
  SUGGESTED_BACKEND_PORT="$QNQ_BACKEND_PORT"
elif [ -n "$EXISTING_BACK_PORT" ]; then
  SUGGESTED_BACKEND_PORT="$EXISTING_BACK_PORT"
elif ! is_port_listening 6000; then
  SUGGESTED_BACKEND_PORT=6000
else
  SUGGESTED_BACKEND_PORT="$(find_next_free_port 6001 "$SUGGESTED_FRONTEND_PORT")"
fi

if [ -n "${QNQ_NGINX_PORT:-}" ]; then
  SUGGESTED_NGINX_PORT="$QNQ_NGINX_PORT"
elif [ -n "$EXISTING_NGINX_PORT" ] && [ "$EXISTING_NGINX_PORT" != "0" ]; then
  SUGGESTED_NGINX_PORT="$EXISTING_NGINX_PORT"
else
  SUGGESTED_NGINX_PORT="$(find_next_free_port 8080)"
fi

# ---------- Interactive Configuration Wizard ----------
DEFAULT_REPO_URL="https://github.com/MedQnQ/Q2n2Q.git"
REPO_URL="${ARG_REPO:-${QNQ_REPO_URL:-$DEFAULT_REPO_URL}}"
BRANCH="${ARG_BRANCH:-${QNQ_BRANCH:-main}}"
DOMAIN="${ARG_DOMAIN:-${QNQ_DOMAIN:-}}"
NGINX_MODE="${QNQ_NGINX_MODE:-}"    # none | domain | port
NGINX_PORT="$SUGGESTED_NGINX_PORT"
FRONTEND_PORT="$SUGGESTED_FRONTEND_PORT"
BACKEND_PORT="$SUGGESTED_BACKEND_PORT"
EXPOSE_BACKEND_PUBLIC="${QNQ_EXPOSE_BACKEND:-1}"
ENABLE_SSL="${QNQ_ENABLE_SSL:-1}"
PM2_NAME="${QNQ_PM2_NAME:-qnq-backend}"
FRONTEND_PM2_NAME="${QNQ_FRONTEND_PM2_NAME:-qnq-frontend}"

if [ "$CAN_PROMPT" -eq 1 ]; then
  echo "${C_BOLD}  1. Repository & Web Server Mode${C_RESET}"
  echo "${C_DIM}  ──────────────────────────────────────────────────────────────${C_RESET}"
  prompt_input "GitHub Repository URL" "$REPO_URL" "" REPO_URL
  prompt_input "Git Branch" "$BRANCH" "" BRANCH

  echo ""
  # Clear first-class Yes/No choice on whether to install/configure Nginx at all!
  DEFAULT_WANT_NGINX="n"
  [ -n "$DOMAIN" ] && DEFAULT_WANT_NGINX="y"
  if [ "$NGINX_INSTALLED" -eq 0 ]; then
    info "For testing without a domain (or keeping your server clean), choose 'n' to skip Nginx."
  fi
  prompt_yes_no "Install / configure Nginx reverse proxy?" "$DEFAULT_WANT_NGINX" WANT_NGINX

  if [ "$WANT_NGINX" -eq 0 ]; then
    NGINX_MODE="none"
    NGINX_PORT=0
    ENABLE_SSL=0
    DOMAIN=""
    ok "Direct Port Mode selected: Nginx will NOT be installed or touched. No domain needed!"
  else
    echo ""
    echo "  ${C_BOLD}Choose Nginx Routing Mode:${C_RESET}"
    echo "    ${C_CYAN}1)${C_RESET} Dedicated Domain / Subdomain (Port 80/443 + optional HTTPS SSL)"
    echo "    ${C_CYAN}2)${C_RESET} Dedicated Nginx Port (e.g. :${SUGGESTED_NGINX_PORT} — no domain required; ports 80/443 untouched)"

    DEFAULT_MODE_CHOICE="2"
    [ -n "$DOMAIN" ] && DEFAULT_MODE_CHOICE="1"
    while true; do
      MODE_CHOICE=""
      prompt_input "Select Nginx Mode (1 or 2)" "$DEFAULT_MODE_CHOICE" "" MODE_CHOICE
      case "$MODE_CHOICE" in
        1) NGINX_MODE="domain"; break ;;
        2) NGINX_MODE="port"; break ;;
        *) warn "Please enter 1 or 2." ;;
      esac
    done

    if [ "$NGINX_MODE" = "domain" ]; then
      while true; do
        prompt_input "Dedicated Domain / Subdomain for Medical QnQ" "$DOMAIN" "e.g. qnq.yourdomain.com" DOMAIN
        if [ -z "$DOMAIN" ]; then
          warn "A domain is required for Mode 1 (otherwise choose Mode 2 or skip Nginx)."
          continue
        fi
        if ! printf '%s' "$DOMAIN" | grep -Eq '^[A-Za-z0-9.-]+\.[A-Za-z]{2,}$'; then
          warn "Invalid domain format: $DOMAIN"
          DOMAIN=""
          continue
        fi
        if domain_used_by_other_nginx_site "$DOMAIN"; then
          warn "Domain '${DOMAIN}' is ALREADY used in another Nginx site! Pick a separate subdomain."
          DOMAIN=""
          continue
        fi
        break
      done
      NGINX_PORT=80
      prompt_yes_no "Enable Automatic HTTPS (Let's Encrypt Certbot) for ${DOMAIN}?" "y" ENABLE_SSL
    else
      ENABLE_SSL=0
      while true; do
        prompt_input "Public Nginx Port for Medical QnQ" "$NGINX_PORT" "Free port; leaves 80/443/4000/4100 untouched" NGINX_PORT
        if ! printf '%s' "$NGINX_PORT" | grep -Eq '^[0-9]{2,5}$' || [ "$NGINX_PORT" -lt 81 ] || [ "$NGINX_PORT" -gt 65535 ]; then
          warn "Enter a valid port between 81 and 65535."
          continue
        fi
        if [ "$NGINX_PORT" = "443" ] || is_protected_port "$NGINX_PORT"; then
          warn "Port ${NGINX_PORT} is protected. Choose another port (e.g. 8080)."
          continue
        fi
        if [ "$NGINX_PORT" != "${EXISTING_NGINX_PORT:-}" ] && is_port_listening "$NGINX_PORT"; then
          warn "Port ${NGINX_PORT} is already in use ($(describe_port_owner "$NGINX_PORT")). Pick another port."
          continue
        fi
        break
      done
      prompt_input "Optional Domain (for display only — leave blank for Server IP)" "$DOMAIN" "Enter = Server IP" DOMAIN
    fi
  fi
else
  # Non-interactive defaults: if no domain provided, default to zero-Nginx Direct Mode (`none`)!
  if [ -z "$NGINX_MODE" ]; then
    if [ -n "$DOMAIN" ] && ! domain_used_by_other_nginx_site "$DOMAIN"; then
      NGINX_MODE="domain"
      NGINX_PORT=80
    else
      NGINX_MODE="none"
      NGINX_PORT=0
      ENABLE_SSL=0
    fi
  fi
  if [ "$NGINX_MODE" = "skip" ]; then NGINX_MODE="none"; fi
  if [ "$NGINX_MODE" = "domain" ]; then
    [ -z "$DOMAIN" ] && fail "QNQ_DOMAIN is required when QNQ_NGINX_MODE=domain."
    domain_used_by_other_nginx_site "$DOMAIN" && fail "Domain '${DOMAIN}' is already used by another Nginx site."
    NGINX_PORT=80
  elif [ "$NGINX_MODE" = "none" ]; then
    ENABLE_SSL=0
    NGINX_PORT=0
  else
    ENABLE_SSL=0
  fi
fi

# Validate Repo / Branch / Domain (Always fall back to https://github.com/MedQnQ/Q2n2Q.git if blank)
[ -z "$REPO_URL" ] && REPO_URL="$DEFAULT_REPO_URL"
printf '%s' "$REPO_URL" | grep -Eq '^(https?://|git@)[A-Za-z0-9._:/@-]+$' || fail "Invalid repository URL format: $REPO_URL"
printf '%s' "$BRANCH" | grep -Eq '^[A-Za-z0-9._/-]+$' || fail "Invalid branch name: $BRANCH"
if [ -n "$DOMAIN" ] && ! printf '%s' "$DOMAIN" | grep -Eq '^[A-Za-z0-9.-]+\.[A-Za-z]{2,}$'; then
  fail "Invalid domain format: $DOMAIN"
fi

# Section 2: Ports & Data Paths
CUSTOM_QDATA="${QNQ_QDATA_DIR:-}"
CUSTOM_DB="${QNQ_DB_PATH:-}"
if [ "$CAN_PROMPT" -eq 1 ]; then
  echo ""
  echo "${C_BOLD}  2. Ports, Vercel Exposure & Data Paths${C_RESET}"
  echo "${C_DIM}  ──────────────────────────────────────────────────────────────${C_RESET}"
  info "Auto-selected free ports: Frontend=${C_CYAN}${FRONTEND_PORT}${C_RESET}, Backend=${C_CYAN}${BACKEND_PORT}${C_RESET} (Ports 4000 & 4100 protected)"

  if [ "$NGINX_MODE" = "none" ]; then
    prompt_input "Student Portal & Control Panel Port (Public HTTP)" "$FRONTEND_PORT" "Accessed via http://SERVER_IP:PORT" FRONTEND_PORT
    prompt_input "Backend API Port" "$BACKEND_PORT" "Cannot be 4000-4199" BACKEND_PORT
    prompt_yes_no "Expose Backend Port (${BACKEND_PORT}) publicly for Vercel Backup? (Protected by VERCEL_PROXY_SECRET)" "y" EXPOSE_BACKEND_PUBLIC
  fi

  prompt_yes_no "Customize install directory, PM2 names, or data paths?" "n" WANT_ADV
  if [ "$WANT_ADV" -eq 1 ]; then
    prompt_input "Install Directory" "$APP_DIR" "" APP_DIR
    ENV_FILE="$APP_DIR/.env"
    if [ "$NGINX_MODE" != "none" ]; then
      prompt_input "Next.js Internal Port (127.0.0.1)" "$FRONTEND_PORT" "" FRONTEND_PORT
      prompt_input "Express Backend Internal Port (127.0.0.1)" "$BACKEND_PORT" "" BACKEND_PORT
    fi
    prompt_input "Backend PM2 Process Name" "$PM2_NAME" "" PM2_NAME
    prompt_input "Frontend PM2 Process Name" "$FRONTEND_PM2_NAME" "" FRONTEND_PM2_NAME
    prompt_input "Question Banks Directory (QDATA_DIR)" "$CUSTOM_QDATA" "Enter = isolated inside $APP_DIR/qdata" CUSTOM_QDATA
    prompt_input "SQLite Database Path (DB_PATH)" "$CUSTOM_DB" "Enter = isolated inside $APP_DIR/data" CUSTOM_DB
  fi
fi

# Hard-guard ports against 4000, 4100 (4000-4199), and any currently listening process
if ! printf '%s' "$FRONTEND_PORT" | grep -Eq '^[0-9]{2,5}$' || ! printf '%s' "$BACKEND_PORT" | grep -Eq '^[0-9]{2,5}$'; then
  fail "Ports must be valid numbers."
fi
if [ "$FRONTEND_PORT" = "$BACKEND_PORT" ]; then
  fail "Frontend and Backend ports must be different."
fi
if is_protected_port "$FRONTEND_PORT" || is_protected_port "$BACKEND_PORT"; then
  fail "Ports 4000-4199 (including 4000 & 4100) are protected for your existing services! Choose other ports (e.g. 5000 and 6000)."
fi
if [ "$FRONTEND_PORT" != "${EXISTING_FRONT_PORT:-}" ] && is_port_listening "$FRONTEND_PORT"; then
  fail "Frontend port ${FRONTEND_PORT} is already in use by another process ($(describe_port_owner "$FRONTEND_PORT")). Choose a free port."
fi
if [ "$BACKEND_PORT" != "${EXISTING_BACK_PORT:-}" ] && is_port_listening "$BACKEND_PORT"; then
  fail "Backend port ${BACKEND_PORT} is already in use by another process ($(describe_port_owner "$BACKEND_PORT")). Choose a free port."
fi

# Determine bind hosts cleanly based on Nginx mode
if [ "$NGINX_MODE" = "none" ]; then
  FRONTEND_BIND_HOST="0.0.0.0"
  if [ "$EXPOSE_BACKEND_PUBLIC" -eq 1 ]; then
    BACKEND_BIND_HOST="0.0.0.0"
  else
    BACKEND_BIND_HOST="127.0.0.1"
  fi
else
  FRONTEND_BIND_HOST="127.0.0.1"
  BACKEND_BIND_HOST="127.0.0.1"
fi

# Existing .env handling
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
    validate_admin_path "$ADMIN_PATH" || fail "Invalid or predictable ADMIN_PATH: $ADMIN_PATH (cannot be /admin or /admin-panel)."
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

# Pre-Install Confirmation Summary
echo ""
echo "${C_TEAL}┌──────────────────────────────────────────────────────────────────────┐${C_RESET}"
echo "${C_TEAL}│${C_RESET} ${C_BOLD}Safe Coexistence Installation Plan${C_RESET}"
echo "${C_TEAL}├──────────────────────────────────────────────────────────────────────┤${C_RESET}"
echo "${C_TEAL}│${C_RESET}  Repository       : ${C_CYAN}${REPO_URL}${C_RESET} (${BRANCH})"
echo "${C_TEAL}│${C_RESET}  Install Dir      : ${APP_DIR}"
echo "${C_TEAL}│${C_RESET}  Frontend Service : ${FRONTEND_BIND_HOST}:${FRONTEND_PORT} (PM2: ${FRONTEND_PM2_NAME})"
echo "${C_TEAL}│${C_RESET}  Backend Service  : ${BACKEND_BIND_HOST}:${BACKEND_PORT} (PM2: ${PM2_NAME})"
if [ "$NGINX_MODE" = "none" ]; then
  echo "${C_TEAL}│${C_RESET}  Nginx            : ${C_GREEN}NOT installed / NOT touched (Direct Port Mode)${C_RESET}"
elif [ "$NGINX_MODE" = "domain" ]; then
  echo "${C_TEAL}│${C_RESET}  Nginx            : Dedicated Domain (${DOMAIN}) — isolated vhost only"
else
  echo "${C_TEAL}│${C_RESET}  Nginx            : Dedicated Port :${NGINX_PORT} (ports 80 & 443 untouched)"
fi
echo "${C_TEAL}│${C_RESET}  CPU & RAM Guard  : ${C_GREEN}Auto 2GB Swap + nice 19 idle CPU + 1-worker build${C_RESET}"
echo "${C_TEAL}│${C_RESET}  Protected Ports  : ${C_GREEN}4000 & 4100 untouched · other PM2 apps untouched${C_RESET}"
if [ "$KEEP_EXISTING_ENV" -eq 1 ]; then
  echo "${C_TEAL}│${C_RESET}  Secrets          : Preserve existing .env"
else
  echo "${C_TEAL}│${C_RESET}  Panel Path       : ${C_GREEN}${ADMIN_PATH}${C_RESET} (/admin & /admin-panel return 404)"
fi
echo "${C_TEAL}└──────────────────────────────────────────────────────────────────────┘${C_RESET}"

if [ "$CAN_PROMPT" -eq 1 ]; then
  prompt_yes_no "Proceed with installation?" "y" PROCEED_INSTALL
  if [ "$PROCEED_INSTALL" -ne 1 ]; then
    warn "Installation cancelled by user. Zero changes were made."
    exit 0
  fi
fi

export DEBIAN_FRONTEND=noninteractive
TOTAL_STEPS=8

step 1 $TOTAL_STEPS "Ensuring 2GB Swap safety buffer & checking required system packages..."
ensure_safe_swap
MISSING_PKGS=()
for pkg in curl git ca-certificates gnupg build-essential python3 sqlite3 openssl; do
  dpkg -s "$pkg" >/dev/null 2>&1 || MISSING_PKGS+=("$pkg")
done
if [ "$NGINX_MODE" != "none" ]; then
  dpkg -s nginx >/dev/null 2>&1 || MISSING_PKGS+=("nginx")
fi
if [ "${#MISSING_PKGS[@]}" -gt 0 ]; then
  run_low_priority apt-get update -y >/dev/null
  run_low_priority apt-get install -y "${MISSING_PKGS[@]}" >/dev/null
  ok "Installed missing packages: ${MISSING_PKGS[*]}"
else
  ok "All required system packages are already installed."
fi

step 2 $TOTAL_STEPS "Checking Node.js 20+ (safe check for existing Node apps on 4000/4100)..."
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
        fail "Aborted to protect your existing Node.js ${EXISTING_NODE_VER} projects."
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
  git -C "$APP_DIR" config core.fileMode false 2>/dev/null || true
  git -C "$APP_DIR" remote set-url origin "$REPO_URL"
  git -C "$APP_DIR" fetch origin "$BRANCH"
  git -C "$APP_DIR" checkout -f "$BRANCH"
  git -C "$APP_DIR" reset --hard "origin/$BRANCH"
  ok "Repository force-synced to latest origin/$BRANCH."
else
  if [ -d "$APP_DIR" ] && [ -n "$(ls -A "$APP_DIR" 2>/dev/null || true)" ]; then
    fail "$APP_DIR already exists and is not a git repo. Move it or pick a different install directory."
  fi
  git clone --branch "$BRANCH" --single-branch "$REPO_URL" "$APP_DIR"
  git -C "$APP_DIR" config core.fileMode false 2>/dev/null || true
  ok "Repository cloned."
fi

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
FRONTEND_BIND_HOST=${FRONTEND_BIND_HOST}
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
  for kv in \
    "NGINX_MODE=${NGINX_MODE}" \
    "NGINX_PORT=${NGINX_PORT}" \
    "BACKEND_PORT=${BACKEND_PORT}" \
    "PORT=${BACKEND_PORT}" \
    "FRONTEND_PORT=${FRONTEND_PORT}" \
    "BIND_HOST=${BACKEND_BIND_HOST}" \
    "FRONTEND_BIND_HOST=${FRONTEND_BIND_HOST}" \
    "SIDE_BACKEND_URL=http://127.0.0.1:${BACKEND_PORT}" \
    "UBUNTU_BACKEND_URL=http://127.0.0.1:${BACKEND_PORT}"; do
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
  if grep -q '^QNQ_DOMAIN=' "$ENV_FILE"; then
    sed -i "s|^QNQ_DOMAIN=.*|QNQ_DOMAIN=${DOMAIN}|" "$ENV_FILE"
  else
    echo "QNQ_DOMAIN=${DOMAIN}" >> "$ENV_FILE"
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

BACKEND_PORT="${BACKEND_PORT:-6000}"
FRONTEND_PORT="${FRONTEND_PORT:-5000}"
NGINX_MODE="${NGINX_MODE:-none}"
NGINX_PORT="${NGINX_PORT:-0}"
PM2_NAME="${PM2_NAME:-qnq-backend}"
FRONTEND_PM2_NAME="${FRONTEND_PM2_NAME:-qnq-frontend}"

step 6 $TOTAL_STEPS "Installing dependencies & building in Low-RAM Idle-CPU mode (ports 4000/4100 unaffected)..."
cp "$APP_DIR/backend/side-package.json" "$APP_DIR/backend/package.json"

# Smart Zero-Compile Optimization: if /root/qnq-side-server/node_modules already has a working
# pre-compiled better-sqlite3 binary for this exact Node.js version, copy it so we don't compile
# 250,000 lines of sqlite3.c with gcc on a 1-vCPU server!
REUSED_BACKEND_MODULES=0
if [ -d "/root/qnq-side-server/node_modules/better-sqlite3" ]; then
  if node -e "const D=require('/root/qnq-side-server/node_modules/better-sqlite3'); const db=new D(':memory:'); db.close();" >/dev/null 2>&1; then
    info "Detected compatible pre-compiled better-sqlite3 in /root/qnq-side-server/node_modules — copying to avoid C++ compile..."
    mkdir -p "$APP_DIR/backend/node_modules"
    cp -a /root/qnq-side-server/node_modules/. "$APP_DIR/backend/node_modules/"
    if node -e "require('$APP_DIR/backend/node_modules/better-sqlite3'); require('$APP_DIR/backend/node_modules/express'); require('$APP_DIR/backend/node_modules/dotenv'); require('$APP_DIR/backend/node_modules/jsonwebtoken');" >/dev/null 2>&1; then
      REUSED_BACKEND_MODULES=1
      ok "Reused pre-compiled backend modules in 0.1s (0% CPU compilation skipped!)."
    fi
  fi
fi

if [ "$REUSED_BACKEND_MODULES" -eq 0 ]; then
  info "Installing backend packages with low-CPU C compiler flags (-O1) and idle priority (nice 19)..."
  (cd "$APP_DIR/backend" && run_low_priority env CFLAGS="-O1 -pipe" CXXFLAGS="-O1 -pipe" MAKEFLAGS="-j1" npm install --omit=dev --no-audit --no-fund --prefer-offline)
fi

info "Installing frontend packages (idle CPU priority)..."
(cd "$APP_DIR" && run_low_priority env NODE_OPTIONS="--max-old-space-size=512" UV_THREADPOOL_SIZE=1 npm install --no-audit --no-fund --prefer-offline)
info "Building Next.js production bundle (1-worker Low-RAM mode)..."
(cd "$APP_DIR" && run_low_priority npm run build:lowram)
ok "Backend & Frontend built cleanly using 1 worker and background CPU priority."

step 7 $TOTAL_STEPS "Starting isolated Medical QnQ services with PM2..."
pm2 delete "${PM2_NAME}" 2>/dev/null || true
pm2 delete "${FRONTEND_PM2_NAME}" 2>/dev/null || true
pm2 start "$APP_DIR/ecosystem.config.cjs"
pm2 save >/dev/null
if ! ls /etc/systemd/system/pm2-*.service >/dev/null 2>&1; then
  pm2 startup systemd -u root --hp /root >/dev/null 2>&1 || true
fi
ok "PM2 services online (${PM2_NAME} on ${BIND_HOST:-0.0.0.0}:${BACKEND_PORT} + ${FRONTEND_PM2_NAME} on ${FRONTEND_BIND_HOST:-0.0.0.0}:${FRONTEND_PORT})."

step 8 $TOTAL_STEPS "Configuring firewall / optional Nginx & CLI helpers..."
if [ "$NGINX_MODE" = "none" ]; then
  ok "Nginx skipped — nothing installed or modified in /etc/nginx/."
  if command -v ufw >/dev/null 2>&1 && ufw status | grep -q "Status: active"; then
    ufw allow "${FRONTEND_PORT}/tcp" >/dev/null 2>&1 || true
    if [ "${BIND_HOST:-127.0.0.1}" = "0.0.0.0" ]; then
      ufw allow "${BACKEND_PORT}/tcp" >/dev/null 2>&1 || true
    fi
    ok "Allowed Medical QnQ port(s) in UFW (ports 4000 & 4100 untouched)."
  fi
else
  NGINX_SITE="/etc/nginx/sites-available/medical-qnq"
  NGINX_LINK="/etc/nginx/sites-enabled/medical-qnq"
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

  if ! nginx -t >/dev/null 2>&1; then
    warn "nginx -t failed! Rolling back Medical QnQ Nginx config..."
    if [ -n "$NGINX_BACKUP" ] && [ -f "$NGINX_BACKUP" ]; then
      mv "$NGINX_BACKUP" "$NGINX_SITE"
    else
      rm -f "$NGINX_SITE"
    fi
    [ "$HAD_PREV_LINK" -eq 0 ] && rm -f "$NGINX_LINK"
    nginx -t || true
    fail "Nginx validation failed and was safely rolled back."
  fi
  rm -f "${NGINX_BACKUP:-}" 2>/dev/null || true

  systemctl enable nginx >/dev/null 2>&1 || true
  if systemctl is-active --quiet nginx; then
    systemctl reload nginx
  else
    systemctl start nginx
  fi
  ok "Nginx configured safely ($([ "$NGINX_MODE" = "domain" ] && echo "domain ${QNQ_DOMAIN}" || echo "port :${NGINX_PORT}"))."

  if [ "$NGINX_MODE" = "domain" ] && [ -n "${QNQ_DOMAIN:-}" ] && [ "$ENABLE_SSL" -eq 1 ]; then
    info "Issuing HTTPS certificate via Let's Encrypt for ${QNQ_DOMAIN}..."
    apt-get install -y certbot python3-certbot-nginx >/dev/null || true
    if certbot --nginx -d "${QNQ_DOMAIN}" --non-interactive --agree-tos --register-unsafely-without-email --redirect >/dev/null 2>&1; then
      ok "HTTPS SSL certificate enabled for ${QNQ_DOMAIN}."
    else
      warn "Certbot could not issue SSL right now. Retry later: sudo certbot --nginx -d ${QNQ_DOMAIN}"
    fi
  fi

  if command -v ufw >/dev/null 2>&1 && ufw status | grep -q "Status: active"; then
    if [ "$NGINX_MODE" = "domain" ]; then
      ufw allow 80/tcp >/dev/null 2>&1 || true
      ufw allow 443/tcp >/dev/null 2>&1 || true
    else
      ufw allow "${NGINX_PORT}/tcp" >/dev/null 2>&1 || true
    fi
  fi
fi

# Install convenient global CLI helpers
chmod +x "$APP_DIR/scripts/install-server.sh" "$APP_DIR/scripts/update-server.sh" "$APP_DIR/scripts/configure-nginx.sh" 2>/dev/null || true
rm -f /usr/local/bin/qnq-update
cat > /usr/local/bin/qnq-update <<EOF
#!/usr/bin/env bash
set -euo pipefail
APP_DIR="${APP_DIR}"
BRANCH="\$(git -C "\$APP_DIR" rev-parse --abbrev-ref HEAD 2>/dev/null || echo main)"
git -C "\$APP_DIR" config core.fileMode false 2>/dev/null || true
git -C "\$APP_DIR" fetch origin "\$BRANCH"
git -C "\$APP_DIR" reset --hard "origin/\$BRANCH"
chmod +x "\$APP_DIR/scripts/install-server.sh" "\$APP_DIR/scripts/update-server.sh" "\$APP_DIR/scripts/configure-nginx.sh" 2>/dev/null || true
exec bash "\$APP_DIR/scripts/update-server.sh" --already-pulled
EOF
chmod +x /usr/local/bin/qnq-update

cat > /usr/local/bin/qnq-nginx <<EOF
#!/usr/bin/env bash
set -euo pipefail
exec bash "${APP_DIR}/scripts/configure-nginx.sh" "\$@"
EOF
chmod +x /usr/local/bin/qnq-nginx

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
MODE="\${NGINX_MODE:-none}"
NPORT="\${NGINX_PORT:-0}"
FPORT="\${FRONTEND_PORT:-5000}"
BPORT="\${BACKEND_PORT:-6000}"
BHOST="\${BIND_HOST:-0.0.0.0}"
PANEL_PATH="\${ADMIN_PATH:-}"

if [ "\$MODE" = "domain" ] && [ -n "\${QNQ_DOMAIN:-}" ]; then
  if [ -d "/etc/letsencrypt/live/\${QNQ_DOMAIN}" ] || [ -f "/etc/nginx/ssl/medical-qnq/origin.crt" ]; then
    BASE_URL="https://\${QNQ_DOMAIN}"
  else
    BASE_URL="http://\${QNQ_DOMAIN}"
  fi
  VERCEL_BACKEND="\${BASE_URL}/backend-api"
elif [ "\$MODE" = "port" ]; then
  HOST_VAL="\${QNQ_DOMAIN:-\$PUBLIC_IP}"
  BASE_URL="http://\${HOST_VAL}:\${NPORT}"
  VERCEL_BACKEND="\${BASE_URL}/backend-api"
else
  BASE_URL="http://\${PUBLIC_IP}:\${FPORT}"
  if [ "\$BHOST" = "0.0.0.0" ]; then
    VERCEL_BACKEND="http://\${PUBLIC_IP}:\${BPORT}"
  else
    VERCEL_BACKEND="(Backend bound to 127.0.0.1 only — run: sudo qnq-nginx to switch mode)"
  fi
fi

echo ""
echo "┌──────────────────────────────────────────────────────────────────────┐"
echo "│  Medical QnQ · Server URLs, Control Panel & Secrets                  │"
echo "├──────────────────────────────────────────────────────────────────────┤"
echo "│  Mode                 : \${MODE} (Ports 4000 & 4100 untouched)"
echo "│  Student Portal       : \${BASE_URL}"
echo "│  Control Panel URL    : \${BASE_URL}\${PANEL_PATH}"
echo "│  ADMIN_PATH           : \${PANEL_PATH}"
echo "│  ADMIN_SECRET         : \${ADMIN_SECRET}"
echo "│  JWT_SECRET           : \${JWT_SECRET}"
echo "│  VERCEL_PROXY_SECRET  : \${VERCEL_PROXY_SECRET}"
echo "│  Running Ports        : Frontend=\${FRONTEND_BIND_HOST:-0.0.0.0}:\${FPORT}  Backend=\${BHOST}:\${BPORT}"
echo "│  QDATA_DIR            : \${QDATA_DIR}"
echo "│  DB_PATH              : \${DB_PATH}"
echo "├──────────────────────────────────────────────────────────────────────┤"
echo "│  Vercel Backup Env Vars (Root Directory = vercel-backup)             │"
echo "│    UBUNTU_BACKEND_URL  = \${VERCEL_BACKEND}"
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

cat > /usr/local/bin/qnq-uninstall <<EOF
#!/usr/bin/env bash
set -euo pipefail
exec bash "${APP_DIR}/scripts/install-server.sh" --uninstall
EOF
chmod +x /usr/local/bin/qnq-uninstall

date -u +%FT%TZ > "$APP_DIR/.install-complete"

# Local Health Verification
sleep 2
echo ""
echo "${C_BOLD}  Running Health Checks...${C_RESET}"
if curl -fsS -H "x-vercel-proxy-secret: ${VERCEL_PROXY_SECRET}" "http://127.0.0.1:${BACKEND_PORT}/courses" >/dev/null; then
  ok "Backend API responding on :${BACKEND_PORT}"
else
  warn "Backend API check failed — inspect with: pm2 logs ${PM2_NAME}"
fi

if curl -fsS "http://127.0.0.1:${FRONTEND_PORT}/api/proxy?action=courses" >/dev/null; then
  ok "Next.js Frontend responding on :${FRONTEND_PORT}"
else
  warn "Frontend check failed — inspect with: pm2 logs ${FRONTEND_PM2_NAME}"
fi

if curl -fsS "http://127.0.0.1:${FRONTEND_PORT}${ADMIN_PATH}" >/dev/null; then
  ok "Control Panel responding at secret path ${ADMIN_PATH}"
else
  warn "Control Panel check failed on ${ADMIN_PATH}"
fi

/usr/local/bin/qnq-secrets

echo "${C_DIM}  Useful Commands:${C_RESET}"
echo "    ${C_CYAN}qnq-nginx${C_RESET}       Enable/switch Nginx & Cloudflare Domain (or back to direct ports) anytime"
echo "    ${C_CYAN}qnq-update${C_RESET}      Pull latest GitHub commits, rebuild & restart Medical QnQ only"
echo "    ${C_CYAN}qnq-secrets${C_RESET}     Print Control Panel URL, passwords & Vercel Backup env vars"
echo "    ${C_CYAN}qnq-stat${C_RESET}        Inspect users/licenses directly in terminal"
echo "    ${C_CYAN}qnq-uninstall${C_RESET}   Remove ONLY Medical QnQ safely (leaves ports 4000/4100 untouched)"
echo "    ${C_CYAN}pm2 status${C_RESET}      Check all PM2 services"
echo ""
