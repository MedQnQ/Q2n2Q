# Medical QnQ — Vercel Backup Frontend

This directory is a standalone **Vercel Backup Frontend** connected to your main Ubuntu server backend. If the frontend on your main server ever goes down, students (and optionally administrators via the secret Control Panel path) can seamlessly use your Vercel backup URL.

## Multi-App Server Coexistence

If your Ubuntu server already runs other projects (for example on port `4000` behind Nginx), `scripts/install-server.sh` never deletes `/etc/nginx/sites-enabled/default` or modifies existing sites. Both safe Nginx modes work identically with Vercel Backup:

- **Dedicated Domain / Subdomain mode** (`qnq.yourdomain.com`):
  `UBUNTU_BACKEND_URL=https://qnq.yourdomain.com/backend-api`
- **Dedicated Port mode** (e.g. `:8080`, leaving ports `80`, `443`, and `4000` 100% untouched):
  `UBUNTU_BACKEND_URL=http://YOUR_SERVER_IP:8080/backend-api`

## Vercel Project Setup (One-Time)

1. Import your GitHub repository in Vercel.
2. In **Project Settings → General → Root Directory**, set:
   ```
   vercel-backup
   ```
3. In **Project Settings → Environment Variables**, add the exact values printed by `qnq-secrets` on your Ubuntu server:
   - `UBUNTU_BACKEND_URL` = `<value from qnq-secrets>`
   - `VERCEL_PROXY_SECRET` = `<exact value from qnq-secrets>`
   - `ADMIN_PATH` *(optional)* = `<exact random path from qnq-secrets, e.g. /cp-a9f3c7e2b1d4>`
     - When `ADMIN_PATH` is set, visiting `https://your-backup.vercel.app/<ADMIN_PATH>` opens the same minimalist HTML Control Panel connected to your main server.
     - `/admin` and `/admin-panel` always return `404`.
     - If you omit `ADMIN_PATH`, the Control Panel is completely disabled on Vercel.

## Automatic Sync on Every Git Push

Every Vercel deployment automatically runs `node sync-frontend.mjs` before `next build`, pulling the latest `components/`, `app/` pages, `lib/`, and `public/` assets from the repository root while preserving the production-only backup proxy and zero dev-demo UI.
