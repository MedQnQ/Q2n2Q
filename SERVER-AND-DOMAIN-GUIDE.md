# Medical QnQ — Server, Domain, Iran Network & CDN Operations Handoff Guide

> **Purpose:** Complete engineering handoff summarizing the production server architecture, protected ports, Iran/VPN networking lessons, CDN (ArvanCloud vs. Cloudflare vs. Direct) findings, and exact deployment/recovery commands for **Medical QnQ** (`medqnq.ir`).
> **Security Note:** Never commit real passwords, `ADMIN_SECRET`, `JWT_SECRET`, `VERCEL_PROXY_SECRET`, secret `ADMIN_PATH` (`/cp-xxxx`), or raw origin server IPs into this repository. Always read live secrets directly on the server via `sudo qnq-secrets`.

---

## 1. Server Constraints & Protected Resources (READ FIRST)

| Item | Production Value / Rule |
| :--- | :--- |
| **Server Specs** | 1 vCPU / 1 GB RAM Ubuntu VPS (+ 2 GB `/swapfile-qnq` swap created by installer) |
| **Protected Ports (NEVER TOUCH)** | **Ports `4000` and `4100`** (`4000–4199` reserved for pre-existing live services) |
| **Protected System Files** | Never delete or overwrite `/etc/nginx/sites-enabled/default`, other PM2 apps, or `/root/*` |
| **Medical QnQ Install Path** | `/opt/medical-qnq` (isolated directory) |
| **Medical QnQ Ports** | Frontend (Next.js): `5000` (`qnq-frontend`) · Backend (Express + SQLite): `6000` (`qnq-backend`) |
| **Nginx Config (Isolated)** | `/etc/nginx/sites-available/medical-qnq` → `/etc/nginx/sites-enabled/medical-qnq` |
| **Low-RAM Build & Heap Caps** | Build via `npm run build:lowram` (`QNQ_LOW_RAM_BUILD=1`, 1 worker, 512MB heap, `nice -n 19 ionice -c2 -n7`); PM2 caps: Backend `192MB`, Frontend `256MB` |

### Critical Codebase Caveats
1. **Node.js Undici Blocks Port `6000` (`WHATWG bad port`):**
   - Node's built-in `fetch()` rejects port `6000` (X11 port) with `TypeError: fetch failed (bad port)`, which causes `{"error":"Control panel backend unavailable"}`.
   - **Rule:** All server-side proxy calls to the backend MUST use `/lib/upstream-fetch.ts` (native `node:http` / `node:https`), never global `fetch()`.
2. **Git Update File-Mode Conflicts:**
   - `qnq-update` sets `git config core.fileMode false` and uses `git fetch` + `git reset --hard origin/main` so `chmod +x` on scripts never blocks updates.

---

## 2. Installed Server CLI Tools

| Command | What It Does |
| :--- | :--- |
| `sudo qnq-nginx` | Interactive Nginx/SSL/Domain switcher (~3 seconds, **zero Next.js rebuild**, never touches DB/secrets/ports `4000` & `4100`) |
| `sudo qnq-nginx --cloudflare` | Non-interactive instant Cloudflare Orange-Cloud optimization (HTTP/2, BBR, `CF-Connecting-IP`, anti-520/524 buffers, edge caching rules) |
| `sudo qnq-update` | Force-syncs latest GitHub commits, builds in low-RAM mode, and reloads only Medical QnQ PM2 processes |
| `sudo qnq-secrets` | Prints live Portal URL, secret Control Panel URL, passwords, and Vercel Backup env vars |
| `sudo qnq-stat` | Inspects users/licenses directly in terminal |
| `sudo qnq-uninstall` | Safely removes ONLY Medical QnQ without touching ports `4000`, `4100`, or other apps |

---

## 3. Domain, Iran Network & CDN Battle-Tested Findings

### A. `.ir` Domain & DNS Pitfalls
1. **Always Check Live Authoritative `NS` First:** Before debugging DNS records in Cloudflare or ArvanCloud, verify which nameservers `nic.ir` is actually publishing (`https://dns.google/resolve?name=medqnq.ir&type=NS`). Editing records on an inactive DNS provider has zero effect.
2. **IRNIC Propagation & Iranian ISP Caches:** `.ir` nameserver changes take **2–6 hours** (up to 24h) to publish, and Iranian operators (Hamrah-e-Aval, Irancell, Mokhaberat) refresh NS caches unevenly (ArvanCloud uses `TTL = 7200` / 2 hours). Wait at least 2–3 hours after an NS switch before judging operator reachability.
3. **Always Create Both `@` and `www` Records:** Missing a `www` `A` record causes `DNS_PROBE_FINISHED_NXDOMAIN`, and a Let's Encrypt cert issued only for `medqnq.ir` (without `-d www.medqnq.ir`) will fail SSL validation on `https://www.medqnq.ir` in direct (non-CDN) mode.

### B. Why Direct Foreign VPS IP (No CDN) Failed for Some Iran Users
- Datacenter monitoring nodes (`check-host.net` Tehran/Shiraz/Isfahan) returned `200 OK` on direct IP, **yet** residential/mobile Iranian ISPs and Qom (`ir6`) timed out even on raw HTTP port `5000` (no Nginx, no SSL).
- **Root Cause:** Foreign budget VPS IP ranges (e.g., Helsinki `Cloud Software FZCO`) are frequently throttled or partially filtered on Iranian mobile/residential networks. No Nginx setting can bypass ISP-level filtering of a foreign origin IP.

### C. ArvanCloud CDN Findings (Why We Moved Off It for This Foreign Origin)
1. **Recurring `504 Gateway Time-out` (15s):** ArvanCloud's Iranian PoPs repeatedly timed out after ~15s trying to reach the Finland origin while ArvanCloud's European/US PoPs succeeded in ~0.5s; at times one of ArvanCloud's two assigned CDN IPs (`185.143.233.x`) also timed out inside Iran while the other (`185.143.234.x`) worked.
2. **Cache Mode Trap:** Setting ArvanCloud Caching to *"Ignore QueryString / بدون QueryString"* breaks `/api/proxy?action=...`. If ArvanCloud is ever used again, its cache **MUST be set to Off (`خاموش`)**.
3. **Origin Protocol & Redirect Loop Trap:** Never combine ArvanCloud *"Force HTTPS"* with an origin-side `80 → 443` redirect when Origin Protocol is `HTTP`.

### D. Cloudflare CDN (Orange Cloud / Proxied) — Best Setup for a Foreign Origin
When running behind **Cloudflare Orange Cloud**, we verified `11/11` global + Iran nodes (`200 OK`) and zero `504` errors, **with one mandatory fix for Iran & VPN users:**

#### THE #1 CRITICAL FIX: Disable `HTTP/3 (with QUIC)` in Cloudflare!
- **Symptom:** `curl -vI https://medqnq.ir` on the exact same PC & VPN returns `HTTP/1.1 200 OK` in `88ms`, while Chrome/mobile browsers hang or fail to load on Iranian ISPs (Irancell/Mokhaberat) and TCP-only VPNs (V2Ray/Clash/TUN).
- **Root Cause:** Cloudflare sends `alt-svc: h3=":443"; ma=86400` by default. Browsers upgrade to **HTTP/3 (QUIC over UDP 443)**, which is blocked or dropped on many Iranian ISPs and TCP-only VPN tunnels.
- **Fix:** In Cloudflare Dashboard → **`Network`** (or **`Speed → Settings`**), turn **`HTTP/3 (with QUIC)` = OFF** while keeping **`HTTP/2` = ON** and **`HTTP/2 to Origin` = ON**. Immediately removes `alt-svc: h3` and forces reliable TCP `HTTP/2` for all browsers.
- *(Note: Browsers that already saw `alt-svc: h3` cache it for 24h; restart Chrome, test in Incognito, or click **Flush socket pools** at `chrome://net-internals/#sockets`.)*

#### Exact Cloudflare Dashboard Settings
| Section | Setting | Value |
| :--- | :--- | :--- |
| **DNS** | `A` `@` (`medqnq.ir`) and `A` `www` | `<ORIGIN_SERVER_IP>` · **Proxied (Orange Cloud ON)** |
| **SSL/TLS → Overview** | Encryption Mode | **`Full`** (origin has Let's Encrypt on 443 + open HTTP on 80) |
| **SSL/TLS → Edge Certificates** | `Always Use HTTPS` | **ON** (origin has NO 80→443 redirect in `--cloudflare` mode, so zero loop) |
| **SSL/TLS → Edge Certificates** | `TLS 1.3` & `Automatic HTTPS Rewrites` | **ON** |
| **SSL/TLS → Edge Certificates** | `Minimum TLS Version` | `1.2` (or default `1.0` if locked during pending activation) |
| **Network / Speed** | `HTTP/2` & `HTTP/2 to Origin` | **ON** |
| **Network / Speed** | `HTTP/3 (with QUIC)` | **OFF (CRITICAL for Iran & VPNs!)** |

#### Exact Server-Side Nginx & Kernel Tuning (`sudo qnq-nginx --cloudflare`)
- **Real Client IP Restoration:** Uses Cloudflare's official IPv4/IPv6 `set_real_ip_from` list + `real_ip_header CF-Connecting-IP` strictly inside `/etc/nginx/sites-available/medical-qnq` (so `/api/proxy` receives the student's real IP without affecting other apps).
- **Anti-520 / 524 / 525 Buffers:** `keepalive_timeout 75s`, `keepalive_requests 1000`, `large_client_header_buffers 4 32k`, `proxy_buffer_size 32k`, `proxy_buffers 8 32k`, `proxy_busy_buffers_size 64k`, `ssl_buffer_size 4k`, `http2`, `gzip`.
- **Smart Edge Caching:** `/_next/static/` sends `public, max-age=31536000, immutable` (fast edge delivery to Iran); `/api/`, `/backend-api/`, and `${ADMIN_PATH}` send `no-store, no-cache, must-revalidate`.
- **Kernel Tuning Warning (DO NOT OVER-TUNE FOR IRAN):**
  - **Safe & Recommended:** `net.core.default_qdisc = fq` and `net.ipv4.tcp_congestion_control = bbr`.
  - **AVOID:** `net.ipv4.tcp_fastopen = 3`, `net.ipv4.tcp_mtu_probing = 2`, and `iptables TCPMSS` clamping — these can stall behind Iranian DPI/firewalls and were explicitly removed from `configure-nginx.sh`.

---

## 4. Switching Back to Direct Mode (Grey Cloud) or Migrating to an Iran VPS

1. **Switching to Direct Mode (Turning Off Cloudflare CDN):**
   - The server already has a valid Let's Encrypt certificate for `medqnq.ir` on port `443`, so turning Cloudflare's Orange Cloud **OFF (Grey)** works immediately for `medqnq.ir`.
   - If direct SSL is also needed for `www.medqnq.ir`, run once after grey-clouding:
     ```bash
     sudo certbot --nginx -d medqnq.ir -d www.medqnq.ir --expand --non-interactive --agree-tos --register-unsafely-without-email
     ```
2. **Ultimate 100% Reliability Upgrade for Iran (Future Option):**
   - Cloudflare works well in normal conditions, but during severe international internet disruptions in Iran or operator-level Cloudflare IP throttling, **an Iranian VPS** (e.g., ArvanCloud Abrak, ParsPack, Asiatech) with no CDN proxy is the only 100% disruption-proof hosting option for all Iranian mobile/home ISPs + VPNs.

---

## 5. Vercel Backup Frontend (`vercel-backup/`)

The existing Vercel project URL is kept live as a backup/mirror frontend pointing to the same Ubuntu SQLite backend.

1. **Vercel Environment Variables** (copy exact values from `sudo qnq-secrets`):
   - `UBUNTU_BACKEND_URL` = `https://medqnq.ir/backend-api`
   - `VERCEL_PROXY_SECRET` = `<from qnq-secrets>`
   - `ADMIN_PATH` = *(optional; set to `/cp-xxxx` from `qnq-secrets` only if you want Control Panel on Vercel)*
2. **Deploying Updates to the Existing Vercel Project (keeps the same `*.vercel.app` URL):**
   - **Via Vercel Dashboard (Git):** Connect `MedQnQ/Q2n2Q`, set **Root Directory** = `vercel-backup`, enable *"Include files outside the root directory in the Build Step"*, and redeploy.
   - **Via PC CLI:**
     ```bash
     git clone https://github.com/MedQnQ/Q2n2Q.git
     cd Q2n2Q/vercel-backup
     npm run sync
     npx vercel login
     npx vercel link    # Link to existing project -> select original project name
     npx vercel --prod
     ```

---

## 6. Quick Health & Diagnostics Cheat Sheet

### On the Ubuntu Server
```bash
pm2 status && sudo nginx -t && sysctl net.ipv4.tcp_congestion_control && sudo grep -E "ssl_certificate |real_ip_header" /etc/nginx/sites-available/medical-qnq
```
Expected healthy output:
- `qnq-backend` & `qnq-frontend`: `online`
- `nginx`: `syntax is ok`
- `net.ipv4.tcp_congestion_control = bbr`
- `ssl_certificate /etc/letsencrypt/live/medqnq.ir/fullchain.pem`
- `real_ip_header CF-Connecting-IP`

### On Any Client PC (Debugging Local vs. Server Issues)
```cmd
ping -n 2 medqnq.ir
curl -vI https://medqnq.ir
```
- If `curl -vI` returns `200 OK` with `server: cloudflare` and **no** `alt-svc: h3`, the server & CDN are healthy; any browser-only issue is local DNS/socket/QUIC cache (`ipconfig /flushdns`, `chrome://net-internals/#dns`, `chrome://net-internals/#sockets`, or Incognito).
- To test from multiple Iranian & international cities without being in Iran, run an HTTP check on **`https://check-host.net`** for `https://medqnq.ir`.
