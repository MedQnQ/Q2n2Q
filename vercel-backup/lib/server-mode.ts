export interface RuntimeEnvLike {
  [key: string]: string | undefined;
}

export const DEMO_ADMIN_PATH = '/cp-demo-preview';

const FORBIDDEN_ADMIN_SEGMENTS = new Set([
  'admin',
  'admin-panel',
  'administrator',
  'panel',
  'api',
  '_next',
  'backend-api',
  'login',
  'register',
  'dashboard',
  'sessions',
  'exams',
  'builder',
  'saved',
  'traps',
  'analytics',
  'settings',
  'search',
  'fonts',
  'icons',
  'css',
  'js',
  's',
  'e',
  'r',
  'q',
  'run',
  'list'
]);

export function isVercelRuntime(env: RuntimeEnvLike = process.env): boolean {
  return Boolean(env.VERCEL || env.NEXT_PUBLIC_VERCEL_ENV);
}

export function isSingleServerMode(env: RuntimeEnvLike = process.env): boolean {
  if (isVercelRuntime(env)) return false;
  const flag = String(env.SINGLE_SERVER || '').trim().toLowerCase();
  return flag === '1' || flag === 'true' || flag === 'yes';
}

export function getBackendBaseUrl(env: RuntimeEnvLike = process.env): string {
  const explicit = (
    env.SIDE_BACKEND_URL ||
    env.UBUNTU_BACKEND_URL ||
    env.QB_BACKEND_URL ||
    env.BACKEND_URL ||
    ''
  )
    .trim()
    .replace(/\/+$/, '');

  if (explicit) return explicit;

  if (isSingleServerMode(env)) {
    const port = String(env.BACKEND_PORT || '6000').trim() || '6000';
    return `http://127.0.0.1:${port}`;
  }

  return '';
}

export function isDemoPreviewMode(env: RuntimeEnvLike = process.env): boolean {
  if (isVercelRuntime(env)) return false;
  if (isSingleServerMode(env)) return false;

  const disableFlag = String(env.DISABLE_DEMO_MODE || '').trim().toLowerCase();
  if (disableFlag === '1' || disableFlag === 'true' || disableFlag === 'yes') {
    return false;
  }

  const devDemoFlag = String(env.QNQ_DEV_DEMO || '').trim().toLowerCase();
  if (devDemoFlag === '1' || devDemoFlag === 'true') {
    return true;
  }

  return !getBackendBaseUrl(env);
}

export function isForbiddenAdminPath(normalizedPath: string): boolean {
  const seg = normalizedPath.replace(/^\/+|\/+$/g, '').toLowerCase();
  if (!seg || seg.includes('/')) return true;
  return FORBIDDEN_ADMIN_SEGMENTS.has(seg);
}

export function normalizeAdminPath(raw?: string): string {
  const cleaned = String(raw || '').trim().replace(/^\/+|\/+$/g, '');
  if (!cleaned) return '';
  if (!/^[a-zA-Z0-9][a-zA-Z0-9_-]{3,63}$/.test(cleaned)) return '';
  const withSlash = `/${cleaned}`;
  if (isForbiddenAdminPath(withSlash)) return '';
  return withSlash;
}

export function getAdminPath(env: RuntimeEnvLike = process.env): string {
  const configured = normalizeAdminPath(env.ADMIN_PATH);
  if (configured) return configured;
  if (isDemoPreviewMode(env)) return DEMO_ADMIN_PATH;
  return '';
}

export function getMainServerOrigin(backendUrl: string, env: RuntimeEnvLike = process.env): string {
  const explicitOrigin = String(env.ADMIN_BACKEND_ORIGIN || '').trim().replace(/\/+$/, '');
  if (explicitOrigin) return explicitOrigin;
  const trimmed = String(backendUrl || '').trim().replace(/\/+$/, '');
  if (!trimmed) return '';
  return trimmed.replace(/\/backend-api$/i, '');
}

export function shouldProxyAdminToBackend(env: RuntimeEnvLike = process.env): boolean {
  if (isDemoPreviewMode(env)) return false;
  const adminPath = getAdminPath(env);
  if (!adminPath) return false;
  return Boolean(getMainServerOrigin(getBackendBaseUrl(env), env));
}

export function computePanelGateToken(adminPath: string, env: RuntimeEnvLike = process.env): string {
  const seed = `${adminPath}|${env.VERCEL_PROXY_SECRET || ''}|${env.ADMIN_SECRET || ''}|qnq-gate-v2`;
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < seed.length; i++) {
    const c = seed.charCodeAt(i);
    h1 ^= c;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= c + i;
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  return `${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0).toString(16).padStart(8, '0')}`;
}
