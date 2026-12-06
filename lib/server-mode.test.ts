import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { upstreamRequest } from './upstream-fetch';
import {
  DEMO_ADMIN_PATH,
  computePanelGateToken,
  getAdminPath,
  getBackendBaseUrl,
  getMainServerOrigin,
  isDemoPreviewMode,
  isSingleServerMode,
  isVercelRuntime,
  normalizeAdminPath,
  shouldProxyAdminToBackend
} from './server-mode';

test('single-server mode disables demo mode and resolves local loopback backend', () => {
  const env = {
    SINGLE_SERVER: '1',
    BACKEND_PORT: '6000',
    ADMIN_PATH: '/cp-9a4e1c7b2f8d'
  };
  assert.equal(isVercelRuntime(env), false);
  assert.equal(isSingleServerMode(env), true);
  assert.equal(isDemoPreviewMode(env), false);
  assert.equal(getBackendBaseUrl(env), 'http://127.0.0.1:6000');
  assert.equal(getBackendBaseUrl({ SINGLE_SERVER: '1' }), 'http://127.0.0.1:6000');
  assert.equal(getAdminPath(env), '/cp-9a4e1c7b2f8d');
  assert.equal(shouldProxyAdminToBackend(env), true);
});

test('Vercel backup runtime disables demo mode and proxies admin ONLY when ADMIN_PATH is explicitly set', () => {
  const envWithoutAdmin = {
    VERCEL: '1',
    UBUNTU_BACKEND_URL: 'https://qnq.example.com/backend-api/'
  };
  assert.equal(isVercelRuntime(envWithoutAdmin), true);
  assert.equal(isDemoPreviewMode(envWithoutAdmin), false);
  assert.equal(getBackendBaseUrl(envWithoutAdmin), 'https://qnq.example.com/backend-api');
  assert.equal(getAdminPath(envWithoutAdmin), '');
  assert.equal(shouldProxyAdminToBackend(envWithoutAdmin), false);

  const envWithAdmin = {
    ...envWithoutAdmin,
    ADMIN_PATH: '/cp-7f2a8c91d4e0'
  };
  assert.equal(getAdminPath(envWithAdmin), '/cp-7f2a8c91d4e0');
  assert.equal(getMainServerOrigin(getBackendBaseUrl(envWithAdmin)), 'https://qnq.example.com');
  assert.equal(shouldProxyAdminToBackend(envWithAdmin), true);
});

test('dev server enables demo preview mode and uses non-guessable demo path', () => {
  const env = { QNQ_DEV_DEMO: '1', UBUNTU_BACKEND_URL: 'http://legacy-unreachable:6000' };
  assert.equal(isDemoPreviewMode(env), true);
  assert.equal(getAdminPath(env), DEMO_ADMIN_PATH);
  assert.equal(shouldProxyAdminToBackend(env), false);
});

test('DISABLE_DEMO_MODE=1 disables demo preview even without backend URL', () => {
  const env = { DISABLE_DEMO_MODE: '1', QNQ_DEV_DEMO: '1' };
  assert.equal(isDemoPreviewMode(env), false);
  assert.equal(getAdminPath(env), '');
});

test('normalizeAdminPath rejects predictable or malformed paths and accepts random secret paths', () => {
  assert.equal(normalizeAdminPath('/admin'), '');
  assert.equal(normalizeAdminPath('/admin-panel'), '');
  assert.equal(normalizeAdminPath('admin'), '');
  assert.equal(normalizeAdminPath('/panel'), '');
  assert.equal(normalizeAdminPath('/api'), '');
  assert.equal(normalizeAdminPath('/a/b'), '');
  assert.equal(normalizeAdminPath('/ab'), '');
  assert.equal(normalizeAdminPath('/../etc'), '');
  assert.equal(normalizeAdminPath('cp-a9f3c7e2b1d4'), '/cp-a9f3c7e2b1d4');
  assert.equal(normalizeAdminPath('/cp-a9f3c7e2b1d4/'), '/cp-a9f3c7e2b1d4');
  assert.equal(normalizeAdminPath('/my_secret_console_99'), '/my_secret_console_99');
});

test('computePanelGateToken is deterministic and sensitive to adminPath', () => {
  const t1 = computePanelGateToken('/cp-aaa111', { VERCEL_PROXY_SECRET: 's1' });
  const t2 = computePanelGateToken('/cp-aaa111', { VERCEL_PROXY_SECRET: 's1' });
  const t3 = computePanelGateToken('/cp-bbb222', { VERCEL_PROXY_SECRET: 's1' });
  assert.equal(t1, t2);
  assert.notEqual(t1, t3);
});

test('getMainServerOrigin supports dedicated-port mode and explicit ADMIN_BACKEND_ORIGIN', () => {
  assert.equal(getMainServerOrigin('http://203.0.113.10:8080/backend-api/', {}), 'http://203.0.113.10:8080');
  assert.equal(getMainServerOrigin('https://qnq.example.com/backend-api', {}), 'https://qnq.example.com');
  assert.equal(getMainServerOrigin('http://127.0.0.1:6000', {}), 'http://127.0.0.1:6000');
  assert.equal(
    getMainServerOrigin('https://shared.example.com/custom-api', { ADMIN_BACKEND_ORIGIN: 'https://qnq-panel.example.com/' }),
    'https://qnq-panel.example.com'
  );
});

test('upstreamRequest succeeds on port 6000 (bypassing Undici WHATWG bad-port block)', async () => {
  const srv = http.createServer((req, res) => {
    res.writeHead(200, {
      'Content-Type': 'text/html; charset=utf-8',
      'Set-Cookie': 'qnq_side_admin_sess=ok; Path=/; HttpOnly'
    });
    res.end(`<html><body>Control Panel OK at ${req.url}</body></html>`);
  });

  await new Promise<void>((resolve) => srv.listen(6000, '127.0.0.1', () => resolve()));
  try {
    const res = await upstreamRequest('http://127.0.0.1:6000/cp-6e8453d3c809');
    assert.equal(res.status, 200);
    assert.match(res.text(), /Control Panel OK at \/cp-6e8453d3c809/);
    assert.ok(res.headers['set-cookie']);
  } finally {
    await new Promise<void>((resolve) => srv.close(() => resolve()));
  }
});
