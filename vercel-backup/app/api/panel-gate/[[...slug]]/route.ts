import { NextRequest, NextResponse } from 'next/server';
import {
  computePanelGateToken,
  getBackendBaseUrl,
  getMainServerOrigin,
  normalizeAdminPath
} from '@/lib/server-mode';
import { upstreamRequest } from '@/lib/upstream-fetch';

export const dynamic = 'force-dynamic';

async function handler(
  req: NextRequest,
  context: { params: Promise<{ slug?: string[] }> }
): Promise<NextResponse> {
  // Strictly disabled unless a valid non-guessable ADMIN_PATH is configured in Vercel Env Vars
  const adminPath = normalizeAdminPath(process.env.ADMIN_PATH);
  if (!adminPath) {
    return new NextResponse('Not Found', { status: 404 });
  }

  const providedToken = req.headers.get('x-qnq-panel-token') || '';
  const expectedToken = computePanelGateToken(adminPath, process.env);
  if (!providedToken || providedToken !== expectedToken) {
    return new NextResponse('Not Found', { status: 404 });
  }

  const mainOrigin = getMainServerOrigin(getBackendBaseUrl(process.env), process.env);
  if (!mainOrigin) {
    return NextResponse.json(
      { error: 'UBUNTU_BACKEND_URL is not configured in Vercel environment variables.' },
      { status: 503 }
    );
  }

  const { slug } = await context.params;
  const segments = Array.isArray(slug) ? slug.filter(Boolean) : [];
  for (const seg of segments) {
    if (!/^[a-zA-Z0-9._-]+$/.test(seg) || seg.includes('..')) {
      return NextResponse.json({ error: 'Invalid path' }, { status: 400 });
    }
  }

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

    const body =
      req.method !== 'GET' && req.method !== 'HEAD'
        ? Buffer.from(await req.arrayBuffer())
        : undefined;

    const upstream = await upstreamRequest(targetUrl, {
      method: req.method,
      headers,
      body,
      timeoutMs: 15000
    });

    const resHeaders = new Headers();
    const upType = upstream.headers['content-type'];
    if (typeof upType === 'string') resHeaders.set('content-type', upType);
    const upDisp = upstream.headers['content-disposition'];
    if (typeof upDisp === 'string') resHeaders.set('content-disposition', upDisp);
    const setCookie = upstream.headers['set-cookie'];
    if (Array.isArray(setCookie)) {
      for (const c of setCookie) resHeaders.append('set-cookie', c);
    } else if (typeof setCookie === 'string') {
      resHeaders.set('set-cookie', setCookie);
    }
    resHeaders.set('cache-control', 'no-store');

    return new NextResponse(new Uint8Array(upstream.body), {
      status: upstream.status,
      headers: resHeaders
    });
  } catch {
    return NextResponse.json({ error: 'Main server control panel unreachable' }, { status: 502 });
  }
}

export const GET = handler;
export const POST = handler;
