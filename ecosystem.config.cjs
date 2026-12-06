const fs = require('fs');
const path = require('path');

function loadEnvFile(filePath) {
  const out = {};
  if (!fs.existsSync(filePath)) return out;
  const lines = fs.readFileSync(filePath, 'utf8').split(/\r?\n/);
  for (const raw of lines) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq === -1) continue;
    const key = line.slice(0, eq).trim();
    let val = line.slice(eq + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (key) out[key] = val;
  }
  return out;
}

const rootDir = __dirname;
const envVars = loadEnvFile(path.join(rootDir, '.env'));

const backendPort = Number(envVars.BACKEND_PORT || envVars.PORT || 6000);
const frontendPort = Number(envVars.FRONTEND_PORT || 5000);
const nginxMode = String(envVars.NGINX_MODE || 'none').trim().toLowerCase();
const backendOnly = String(envVars.BACKEND_ONLY || '0').trim() === '1';
const defaultBindHost = nginxMode === 'none' || nginxMode === 'skip' ? '0.0.0.0' : '127.0.0.1';
const backendBindHost = (envVars.BIND_HOST || defaultBindHost).trim();
const frontendBindHost = (envVars.FRONTEND_BIND_HOST || defaultBindHost).trim();
const backendPm2Name = envVars.PM2_NAME || 'qnq-backend';
const frontendPm2Name = envVars.FRONTEND_PM2_NAME || 'qnq-frontend';
const qdataDir = envVars.QDATA_DIR || path.join(rootDir, 'qdata');
const dbPath = envVars.DB_PATH || path.join(rootDir, 'data', 'qnq_side_db.sqlite');
const adminPath = envVars.ADMIN_PATH || '';

const apps = [
  {
    name: backendPm2Name,
    script: path.join(rootDir, 'backend', 'qnq-side-server.js'),
    cwd: path.join(rootDir, 'backend'),
    exec_mode: 'fork',
    instances: 1,
    node_args: '--max-old-space-size=192',
    autorestart: true,
    watch: false,
    max_memory_restart: '260M',
    env: {
      NODE_ENV: 'production',
      UV_THREADPOOL_SIZE: '2',
      BIND_HOST: backendBindHost,
      PORT: backendPort,
      BACKEND_PORT: String(backendPort),
      PM2_NAME: backendPm2Name,
      QDATA_DIR: qdataDir,
      DB_PATH: dbPath,
      ADMIN_PATH: adminPath,
      JWT_SECRET: envVars.JWT_SECRET || '',
      VERCEL_PROXY_SECRET: envVars.VERCEL_PROXY_SECRET || '',
      ADMIN_SECRET: envVars.ADMIN_SECRET || ''
    }
  }
];

if (!backendOnly) {
  apps.push({
    name: frontendPm2Name,
    script: path.join(rootDir, 'node_modules', 'next', 'dist', 'bin', 'next'),
    args: `start -p ${frontendPort} -H ${frontendBindHost}`,
    cwd: rootDir,
    exec_mode: 'fork',
    instances: 1,
    node_args: '--max-old-space-size=256',
    autorestart: true,
    watch: false,
    max_memory_restart: '320M',
    env: {
      NODE_ENV: 'production',
      NEXT_TELEMETRY_DISABLED: '1',
      UV_THREADPOOL_SIZE: '2',
      NODE_OPTIONS: '--max-old-space-size=256',
      PORT: frontendPort,
      FRONTEND_PORT: String(frontendPort),
      FRONTEND_BIND_HOST: frontendBindHost,
      SINGLE_SERVER: '1',
      DISABLE_DEMO_MODE: '1',
      BACKEND_PORT: String(backendPort),
      SIDE_BACKEND_URL: envVars.SIDE_BACKEND_URL || `http://127.0.0.1:${backendPort}`,
      UBUNTU_BACKEND_URL: envVars.UBUNTU_BACKEND_URL || `http://127.0.0.1:${backendPort}`,
      ADMIN_PATH: adminPath,
      ADMIN_SECRET: envVars.ADMIN_SECRET || '',
      VERCEL_PROXY_SECRET: envVars.VERCEL_PROXY_SECRET || ''
    }
  });
}

module.exports = { apps };
