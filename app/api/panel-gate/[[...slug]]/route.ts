import { NextRequest, NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';
import { handlePreviewAdminApi } from '@/lib/preview-backend';
import {
  computePanelGateToken,
  getAdminPath,
  getBackendBaseUrl,
  getMainServerOrigin,
  isDemoPreviewMode,
  shouldProxyAdminToBackend
} from '@/lib/server-mode';

export const dynamic = 'force-dynamic';

function injectBaseScript(html: string, adminBase: string, isDemo: boolean): string {
  const safeBase = JSON.stringify(adminBase);
  const bootTag = `<script>window.__QNQ_ADMIN_BASE__=${safeBase};window.__QNQ_DEV_DEMO__=${isDemo ? 'true' : 'false'};</script>\n</head>`;
  return html.includes('</head>') ? html.replace('</head>', bootTag) : html;
}

async function handler(
  req: NextRequest,
  context: { params: Promise<{ slug?: string[] }> }
): Promise<NextResponse> {
  const adminPath = getAdminPath(process.env);
  if (!adminPath) {
    return new NextResponse('Not Found', { status: 404 });
  }

  // Strictly require the internal gate token set by proxy.ts when matching ADMIN_PATH
  const providedToken = req.headers.get('x-qnq-panel-token') || '';
  const expectedToken = computePanelGateToken(adminPath, process.env);
  if (!providedToken || providedToken !== expectedToken) {
    return new NextResponse('Not Found', { status: 404 });
  }

  const { slug } = await context.params;
  const segments = Array.isArray(slug) ? slug.filter(Boolean) : [];

  for (const seg of segments) {
    if (!/^[a-zA-Z0-9._-]+$/.test(seg) || seg.includes('..')) {
      return NextResponse.json({ error: 'Invalid path' }, { status: 400 });
    }
  }

  const isApiRequest = segments.length > 0 && segments[0] === 'api';
  const apiSubPath = isApiRequest ? segments.slice(1).join('/') : '';

  // Production Single-Server OR Vercel Backup (with ADMIN_PATH configured): proxy to main server's secret ADMIN_PATH
  if (shouldProxyAdminToBackend(process.env)) {
    const mainOrigin = getMainServerOrigin(getBackendBaseUrl(process.env), process.env);
    const subSuffix = segments.length ? `/${segments.join('/')}` : '';
    const qs = req.nextUrl.search || '';
    const targetUrl = `${mainOrigin}${adminPath}${subSuffix}${qs}`;

    try {
      const headers: Record<string, string> = {};
      const cookie = req.headers.get('cookie');
      if (cookie) headers['cookie'] = cookie;
      const adminSecret = req.headers.get('x-admin-secret');
      if (adminSecret) headers['x-admin-secret'] = adminSecret;
      const contentType = req.headers.get('content-type');
      if (contentType) headers['content-type'] = contentType;
      const proxySecret = String(process.env.VERCEL_PROXY_SECRET || '').trim();
      if (proxySecret) headers['x-vercel-proxy-secret'] = proxySecret;

      const init: RequestInit = {
        method: req.method,
        headers,
        cache: 'no-store',
        signal: AbortSignal.timeout(15000)
      };

      if (req.method !== 'GET' && req.method !== 'HEAD') {
        init.body = await req.arrayBuffer();
      }

      const upstream = await fetch(targetUrl, init);
      const buf = await upstream.arrayBuffer();
      const resHeaders = new Headers();
      const upType = upstream.headers.get('content-type');
      if (upType) resHeaders.set('content-type', upType);
      const upDisp = upstream.headers.get('content-disposition');
      if (upDisp) resHeaders.set('content-disposition', upDisp);
      const setCookie = upstream.headers.get('set-cookie');
      if (setCookie) resHeaders.set('set-cookie', setCookie);
      resHeaders.set('cache-control', 'no-store');

      return new NextResponse(buf, {
        status: upstream.status,
        headers: resHeaders
      });
    } catch {
      return NextResponse.json({ error: 'Control panel backend unavailable' }, { status: 502 });
    }
  }

  // Dev Server Demo Mode ONLY
  if (!isDemoPreviewMode(process.env)) {
    return new NextResponse('Not Found', { status: 404 });
  }

  if (segments.length === 0) {
    try {
      const htmlPath = path.join(process.cwd(), 'backend', 'side-admin-ui.html');
      const rawHtml = fs.readFileSync(htmlPath, 'utf8');
      const html = injectBaseScript(rawHtml, adminPath, true);
      return new NextResponse(html, {
        status: 200,
        headers: {
          'Content-Type': 'text/html; charset=utf-8',
          'Cache-Control': 'no-store'
        }
      });
    } catch {
      return new NextResponse('Admin UI file not found', { status: 500 });
    }
  }

  if (isApiRequest && apiSubPath) {
    return handlePreviewAdminApi(req, apiSubPath);
  }

  return new NextResponse('Not Found', { status: 404 });
}

export const GET = handler;
export const POST = handler;
