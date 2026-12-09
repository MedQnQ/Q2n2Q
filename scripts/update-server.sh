#!/usr/bin/env bash
set -euo pipefail

# ==============================================================================
# Medical QnQ — One-Command Server Updater (qnq-update)
# Pulls latest commits from GitHub, installs any updated dependencies,
# rebuilds the Next.js frontend, and restarts PM2 services without touching
# .env secrets, ADMIN_PATH, SQLite database, or QDATA_DIR question banks.
# ==============================================================================

APP_DIR="${QNQ_APP_DIR:-/opt/medical-qnq}"

if [ -t 1 ]; then
  C_RESET=$'\033[0m'; C_BOLD=$'\033[1m'; C_TEAL=$'\033[38;5;37m'; C_GREEN=$'\033[38;5;40m'; C_RED=$'\033[38;5;196m'
else
  C_RESET=""; C_BOLD=""; C_TEAL=""; C_GREEN=""; C_RED=""
fi

if [ ! -d "$APP_DIR/.git" ]; then
  echo "${C_RED}✗ Git repository not found at $APP_DIR${C_RESET}" >&2
  exit 1
fi

run_low_priority() {
  if command -v ionice >/dev/null 2>&1; then
    nice -n 19 ionice -c2 -n7 "$@"
  else
    nice -n 19 "$@"
  fi
}

echo ""
echo "${C_TEAL}${C_BOLD}Medical QnQ · Low-RAM Safe Server Update${C_RESET}"
echo "${C_TEAL}▸ [1/4] Force-syncing latest commits from GitHub...${C_RESET}"
BRANCH="$(git -C "$APP_DIR" rev-parse --abbrev-ref HEAD 2>/dev/null || echo main)"
git -C "$APP_DIR" config core.fileMode false 2>/dev/null || true
if [ "${1:-}" != "--already-pulled" ]; then
  git -C "$APP_DIR" fetch origin "$BRANCH"
  git -C "$APP_DIR" reset --hard "origin/$BRANCH"
fi
chmod +x "$APP_DIR/scripts/install-server.sh" "$APP_DIR/scripts/update-server.sh" "$APP_DIR/scripts/configure-nginx.sh" 2>/dev/null || true

# Ensure /usr/local/bin/qnq-update is a standalone force-sync wrapper & install /usr/local/bin/qnq-nginx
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


echo "${C_TEAL}▸ [2/4] Checking backend dependencies (idle CPU priority)...${C_RESET}"
cp "$APP_DIR/backend/side-package.json" "$APP_DIR/backend/package.json"
if ! node -e "require('$APP_DIR/backend/node_modules/better-sqlite3'); require('$APP_DIR/backend/node_modules/express'); require('$APP_DIR/backend/node_modules/dotenv'); require('$APP_DIR/backend/node_modules/jsonwebtoken');" >/dev/null 2>&1; then
  if [ -d "/root/qnq-side-server/node_modules/better-sqlite3" ] && node -e "const D=require('/root/qnq-side-server/node_modules/better-sqlite3'); new D(':memory:').close();" >/dev/null 2>&1; then
    mkdir -p "$APP_DIR/backend/node_modules"
    cp -a /root/qnq-side-server/node_modules/. "$APP_DIR/backend/node_modules/"
  else
    (cd "$APP_DIR/backend" && run_low_priority env CFLAGS="-O1 -pipe" CXXFLAGS="-O1 -pipe" MAKEFLAGS="-j1" npm install --omit=dev --no-audit --no-fund --prefer-offline)
  fi
fi

echo "${C_TEAL}▸ [3/4] Building Next.js frontend (1-worker low-RAM mode)...${C_RESET}"
if [ ! -d "$APP_DIR/node_modules/next" ]; then
  (cd "$APP_DIR" && run_low_priority env NODE_OPTIONS="--max-old-space-size=512" UV_THREADPOOL_SIZE=1 npm install --no-audit --no-fund --prefer-offline)
fi
(cd "$APP_DIR" && run_low_priority npm run build:lowram)

echo "${C_TEAL}▸ [4/4] Reloading PM2 services...${C_RESET}"
pm2 startOrReload "$APP_DIR/ecosystem.config.cjs" --update-env
pm2 save >/dev/null

echo ""
echo "${C_GREEN}✓ Medical QnQ updated cleanly!${C_RESET}"
pm2 status
if [ -x /usr/local/bin/qnq-secrets ]; then
  /usr/local/bin/qnq-secrets
fi
