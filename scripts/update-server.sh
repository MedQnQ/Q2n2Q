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

echo ""
echo "${C_TEAL}${C_BOLD}Medical QnQ · Server Update${C_RESET}"
echo "${C_TEAL}▸ [1/4] Pulling latest commits from GitHub...${C_RESET}"
git -C "$APP_DIR" pull --ff-only

echo "${C_TEAL}▸ [2/4] Updating backend dependencies...${C_RESET}"
cp "$APP_DIR/backend/side-package.json" "$APP_DIR/backend/package.json"
(cd "$APP_DIR/backend" && npm install --omit=dev)

echo "${C_TEAL}▸ [3/4] Installing frontend dependencies & building Next.js...${C_RESET}"
(cd "$APP_DIR" && npm install && npm run build)

echo "${C_TEAL}▸ [4/4] Reloading PM2 services...${C_RESET}"
pm2 startOrReload "$APP_DIR/ecosystem.config.cjs" --update-env
pm2 save >/dev/null

echo ""
echo "${C_GREEN}✓ Medical QnQ updated cleanly!${C_RESET}"
pm2 status
if [ -x /usr/local/bin/qnq-secrets ]; then
  /usr/local/bin/qnq-secrets
fi
