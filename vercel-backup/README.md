# Medical QnQ — Vercel Backup Frontend

This directory is a standalone **Vercel Backup Frontend** connected to your main Ubuntu server backend. It works cleanly whether you run your server **without Nginx / without a domain (Direct Test Mode)** or behind **Nginx**.

## Supported Main Server Modes

Ports `4000` and `4100` (the entire `4000–4199` range and any other listening services) are automatically protected by `scripts/install-server.sh`, and Medical QnQ defaults to ports `5000` (Frontend) and `6000` (Backend). Copy the exact `UBUNTU_BACKEND_URL` printed by `qnq-secrets`:

- **Direct Mode (No Nginx, No Domain — great for testing)**:
  `UBUNTU_BACKEND_URL=http://YOUR_SERVER_IP:6000`
- **Nginx Dedicated Port Mode** (e.g. `:8080`):
  `UBUNTU_BACKEND_URL=http://YOUR_SERVER_IP:8080/backend-api`
- **Nginx Dedicated Domain + HTTPS Mode**:
  `UBUNTU_BACKEND_URL=https://qnq.yourdomain.com/backend-api`

## Vercel Project Setup (One-Time)

1. Import your GitHub repository in Vercel.
2. In **Project Settings → General → Root Directory**, set:
   ```
   vercel-backup
   ```
3. In **Project Settings → Environment Variables**, add the values printed by `qnq-secrets`:
   - `UBUNTU_BACKEND_URL` = `<value from qnq-secrets>`
   - `VERCEL_PROXY_SECRET` = `<exact value from qnq-secrets>`
   - `ADMIN_PATH` *(optional)* = `<exact random path from qnq-secrets, e.g. /cp-a9f3c7e2b1d4>`
     - When `ADMIN_PATH` is set, visiting `https://your-backup.vercel.app/<ADMIN_PATH>` opens the minimalist HTML Control Panel connected to your main server.
     - `/admin` and `/admin-panel` always return `404`.
     - If you omit `ADMIN_PATH`, the Control Panel is completely disabled on Vercel.

## Automatic Sync on Every Git Push

Every Vercel deployment automatically runs `node sync-frontend.mjs` before `next build`, pulling the latest `components/`, `app/` pages, `lib/`, and `public/` assets from the repository root while preserving the production-only backup proxy and zero dev-demo UI.
